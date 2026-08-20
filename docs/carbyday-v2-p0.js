(function(){
  'use strict';
  const q=(selector,root=document)=>root.querySelector(selector);
  const qa=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const round1=value=>Math.round((Number(value)||0)*10)/10;
  const number=value=>Number.parseFloat(value);
  const format=value=>Number.isInteger(round1(value))?String(round1(value)):round1(value).toFixed(1);
  const escapeHtml=value=>String(value).replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
  const nowTime=()=>new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const typeLabels={hi:'高碳',mid:'中碳',low:'低碳'};
  const typeCopy={hi:'优先补足碳水，保持蛋白质目标',mid:'平衡碳水与脂肪，维持日常活动',low:'保持稳定记录，按恢复节奏执行'};
  const baseSchedule=[['一','mid','上肢'],['二','hi','下肢'],['三','low','休息'],['四','hi','全身'],['五','low','休息'],['六','mid','有氧'],['日','mid','恢复']];
  const carbWeights={hi:1.3,mid:1,low:.7};
  const fatWeights={hi:.9,mid:1,low:1.1};
  const maxCalorieDeviation=.2;
  const defaultMacroState={weight:59,carb:2,protein:1.2,fat:.8};
  const presetFoods=[
    {id:'rice',name:'杂粮米饭',carb:44,protein:3.6,fat:1.2,kcal:212,custom:false},
    {id:'oats',name:'燕麦',carb:77.4,protein:10,fat:.2,kcal:390,custom:false},
    {id:'chicken',name:'鸡胸肉',carb:0,protein:20.7,fat:3.3,kcal:133,custom:false}
  ];
  let customFoods=[
    {id:'custom-oat-cup',name:'自制燕麦杯',carb:25,protein:8,fat:5,kcal:180,custom:true},
    {id:'custom-yogurt',name:'高蛋白酸奶',carb:6,protein:10,fat:2.5,kcal:86,custom:true}
  ];
  let records=[
    {id:'r1',time:'12:40',name:'杂粮米饭 200g',carb:88,protein:7.2,fat:2.4,kcal:424,source:'food'},
    {id:'r2',time:'08:15',name:'燕麦 50g',carb:38.7,protein:5,fat:.1,kcal:195,source:'food'}
  ];
  let currentDayType='hi';
  let selectedType='low';
  let selectedReason='';
  let selectedStrategy='redistribute';
  let dynamicApplied=false;
  let planTab='base';
  let sheetDirty=false;
  let lastTrigger=null;
  let deletedRecord=null;
  let undoTimer=null;
  let offline=false;
  let setupState={...defaultMacroState};
  let setupSchedule=baseSchedule.map(item=>item.slice());
  let personalState={...defaultMacroState};
  let goals=calculateCycleTargets(personalState,baseSchedule);

  const phone=q('.phone');
  const sheetWrap=q('#sheet');
  const sheetBody=q('#sheetBody');
  const toastNode=q('#toast');
  const recordCard=q('.record-card');
  const todayTitles=qa('#today .section-title');
  const intakeTitle=todayTitles[0];
  const recordTitle=todayTitles[1];
  intakeTitle.id='intakeHeading';
  recordTitle.id='recordHeading';
  recordCard.setAttribute('aria-labelledby','recordHeading');
  q('#todayHero').setAttribute('aria-labelledby','todayType');
  toastNode.setAttribute('role','status');
  toastNode.setAttribute('aria-live','polite');
  sheetWrap.setAttribute('aria-hidden','true');
  sheetBody.setAttribute('role','dialog');
  sheetBody.setAttribute('aria-modal','true');
  phone.insertAdjacentHTML('afterbegin','<div class="network-banner" id="networkBanner" role="alert"><span>网络连接不可用，输入内容已保留。</span><button id="p0RetryNetwork">重新连接</button></div>');
  phone.insertAdjacentHTML('beforeend','<div class="undo-toast" id="undoToast" role="status" aria-live="polite"><span>记录已删除</span><button id="p0UndoDelete">撤销</button></div>');

  function calculateCycleTargets(settings,schedule){
    const counts={hi:0,mid:0,low:0};
    schedule.forEach(item=>counts[item[1]]++);
    if(Object.values(counts).some(count=>count===0))return null;
    const weekly={carb:settings.weight*settings.carb*7,protein:settings.weight*settings.protein*7,fat:settings.weight*settings.fat*7};
    const protein=Math.round(settings.weight*settings.protein);
    const build=intensity=>{
      const activeCarb={},activeFat={};
      ['hi','mid','low'].forEach(type=>{activeCarb[type]=1+(carbWeights[type]-1)*intensity;activeFat[type]=1+(fatWeights[type]-1)*intensity});
      const carbTotal=['hi','mid','low'].reduce((total,type)=>total+activeCarb[type]*counts[type],0);
      const fatTotal=['hi','mid','low'].reduce((total,type)=>total+activeFat[type]*counts[type],0);
      const value={counts,weekly:{carb:Math.round(weekly.carb),protein:Math.round(weekly.protein),fat:Math.round(weekly.fat)}};
      ['hi','mid','low'].forEach(type=>{const carb=Math.round(weekly.carb*activeCarb[type]/carbTotal),fat=Math.round(weekly.fat*activeFat[type]/fatTotal);value[type]={carb,protein,fat,kcal:carb*4+protein*4+fat*9}});
      return value;
    };
    const deviation=value=>{const average=['hi','mid','low'].reduce((sum,type)=>sum+value[type].kcal*counts[type],0)/7;return Math.max(...['hi','mid','low'].map(type=>Math.abs(value[type].kcal-average)/average))};
    let intensity=1,result=build(intensity);
    if(deviation(result)>maxCalorieDeviation){let safe=0,unsafe=1;result=build(safe);for(let index=0;index<24;index++){const candidate=(safe+unsafe)/2,value=build(candidate);if(deviation(value)<=maxCalorieDeviation){safe=candidate;result=value}else unsafe=candidate}intensity=safe}
    result.guardrail={adjusted:intensity<.999,intensity:Math.round(intensity*1000)/1000};
    return result;
  }
  function refreshGoals(){
    const calculated=calculateCycleTargets(personalState,baseSchedule);
    if(calculated)goals=calculated;
  }
  function calculateCalorieGap(calculated,settings){
    const weeklyCalories=['hi','mid','low'].reduce((sum,type)=>sum+calculated[type].kcal*calculated.counts[type],0);
    const average=Math.round(weeklyCalories/7);
    const maintenance=Math.round(settings.weight*30);
    return {average,maintenance,gap:maintenance-average};
  }

  function totals(){
    return records.reduce((sum,item)=>({carb:sum.carb+item.carb,protein:sum.protein+item.protein,fat:sum.fat+item.fat,kcal:sum.kcal+item.kcal}),{carb:0,protein:0,fat:0,kcal:0});
  }
  function toast(message){
    toastNode.textContent=message;
    toastNode.classList.add('show');
    clearTimeout(toastNode._timer);
    toastNode._timer=setTimeout(()=>toastNode.classList.remove('show'),1900);
  }
  function updateProgress(row,value,goal){
    const line=q('.macro-line',row);
    const label=q('b',line);
    const bar=q('.bar',row);
    const fill=q('i',bar);
    const over=value>goal;
    label.innerHTML=over?`${format(value)} <small class="macro-over">已超出 ${format(value-goal)}g</small>`:`${format(value)} <small>/ ${goal}g</small>`;
    bar.classList.toggle('over',over);
    fill.style.width=Math.min(100,value/goal*100)+'%';
  }
  function renderToday(){
    const sum=totals();
    const goal=goals[currentDayType];
    const macroRows=qa('#today .card:not(.record-card) .macro');
    updateProgress(macroRows[0],sum.carb,goal.carb);
    updateProgress(macroRows[1],sum.protein,goal.protein);
    updateProgress(macroRows[2],sum.fat,goal.fat);
    q('.calorie-total').innerHTML=`<b>${Math.round(sum.kcal).toLocaleString('zh-CN')}</b> / ${goal.kcal.toLocaleString('zh-CN')} kcal`;
    const calorieTrack=q('.calorie-track');
    const over=sum.kcal>goal.kcal;
    calorieTrack.classList.toggle('over',over);
    calorieTrack.setAttribute('aria-valuenow',Math.round(sum.kcal));
    calorieTrack.setAttribute('aria-valuemax',goal.kcal);
    q('i',calorieTrack).style.width=Math.min(100,sum.kcal/goal.kcal*100)+'%';
    q('span',recordTitle).textContent=records.length+' 条';
    renderRecords();
    renderTodayHistory();
  }
  function renderRecords(){
    if(!records.length){
      recordCard.innerHTML='<div class="empty-state"><i aria-hidden="true"></i><b>还没有饮食记录</b><p>从真实吃下的第一样食物开始记录，不需要选择餐次。</p></div>';
      return;
    }
    recordCard.innerHTML=records.map(item=>`<div class="entry" data-record-id="${item.id}"><div class="record-main"><b>${escapeHtml(item.time)} · ${escapeHtml(item.name)}</b><small>碳水 ${format(item.carb)}g · 蛋白质 ${format(item.protein)}g · 脂肪 ${format(item.fat)}g · ${Math.round(item.kcal)} kcal</small></div><div class="record-actions"><button class="icon-button" data-p0-edit-record="${item.id}" aria-label="编辑 ${escapeHtml(item.time)} ${escapeHtml(item.name)}">⋯</button></div></div>`).join('');
  }
  function renderTodayHistory(){
    const row=q('[data-history="today"]');
    if(!row)return;
    const sum=totals();
    row.setAttribute('data-p0-history','today');
    row.removeAttribute('data-history');
    q('b',row).textContent=`今天 · ${typeLabels[currentDayType]}日`;
    q('small',row).textContent=`已记录 ${records.length} 条 · ${Math.round(sum.kcal)} kcal · 碳水 ${format(sum.carb)}g / ${goals[currentDayType].carb}g`;
  }
  function openSheet(html,{dirty=false,label='操作面板'}={}){
    lastTrigger=document.activeElement;
    sheetDirty=dirty;
    sheetBody.innerHTML='<div class="handle"></div>'+html;
    sheetBody.setAttribute('aria-label',label);
    sheetBody.removeAttribute('aria-busy');
    sheetWrap.classList.add('open');
    sheetWrap.setAttribute('aria-hidden','false');
    requestAnimationFrame(()=>{const focus=q('input,select,button',sheetBody);if(focus)focus.focus()});
  }
  function closeSheet(force=false){
    if(sheetDirty&&!force){showDiscardConfirm();return}
    sheetDirty=false;
    sheetWrap.classList.remove('open');
    sheetWrap.setAttribute('aria-hidden','true');
    if(lastTrigger&&lastTrigger.focus)lastTrigger.focus();
  }
  function showInlineConfirm(title,description,onConfirm,confirmLabel='确认删除'){
    q('.sheet-confirm',sheetBody)?.remove();
    const panel=document.createElement('div');
    panel.className='sheet-confirm';
    panel.innerHTML=`<div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p><div class="confirm-actions"><button class="secondary" data-p0-confirm-cancel>取消</button><button class="danger" data-p0-confirm-ok>${escapeHtml(confirmLabel)}</button></div></div>`;
    sheetBody.appendChild(panel);
    q('[data-p0-confirm-cancel]',panel).onclick=()=>panel.remove();
    q('[data-p0-confirm-ok]',panel).onclick=()=>{panel.remove();onConfirm()};
    q('[data-p0-confirm-ok]',panel).focus();
  }
  function showDiscardConfirm(){
    showInlineConfirm('放弃本次修改？','当前输入尚未保存，离开后将不会保留。',()=>closeSheet(true),'放弃修改');
  }
  function markDirty(){sheetDirty=true}
  function setError(id,message){
    const input=q('#'+id);
    const error=q(`[data-error-for="${id}"]`);
    if(input)input.setAttribute('aria-invalid',message?'true':'false');
    if(error)error.textContent=message||'';
  }
  function validNumber(id,{min=0,max=999,required=true}={}){
    const input=q('#'+id);
    const value=number(input.value);
    let message='';
    if(required&&input.value.trim()==='')message='请填写此项';
    else if(!Number.isFinite(value))message='请输入有效数字';
    else if(value<min||value>max)message=`请输入 ${min}–${max} 之间的数值`;
    setError(id,message);
    return message?null:value;
  }
  function field(id,label,value,{type='number',step='.1',min='0',max='999',suffix=''}={}){
    return `<label class="field" for="${id}"><span>${escapeHtml(label)}${suffix?` · ${escapeHtml(suffix)}`:''}</span><input id="${id}" type="${type}" value="${escapeHtml(value)}" step="${step}" min="${min}" max="${max}" aria-describedby="${id}Error"><small class="field-error" id="${id}Error" data-error-for="${id}"></small></label>`;
  }
  function openAddRecord(){
    openSheet('<h3>添加饮食记录</h3><p>只按时间记录实际摄入，不需要选择早餐、午餐或晚餐。</p><div class="options"><button class="option" id="p0Manual"><b>手动营养素</b><small>直接输入碳水、蛋白质和脂肪</small></button><button class="option" id="p0Food"><b>按食材记录</b><small>选择食物并按克数自动换算</small></button></div><button class="cancel" data-p0-close>取消</button>',{label:'添加饮食记录'});
  }
  function openManual(record=null){
    const item=record||{time:nowTime(),carb:'',protein:'',fat:''};
    openSheet(`<h3>${record?'编辑':'手动'}营养素</h3><p>热量将根据三大营养素自动换算，保存后立即更新今日进度。</p><div class="form">${field('p0RecordTime','记录时间',item.time,{type:'time',step:'60'})}<div class="form-grid three macro-input-grid">${field('p0ManualCarb','碳水',item.carb,{suffix:'g'})}${field('p0ManualProtein','蛋白质',item.protein,{suffix:'g'})}${field('p0ManualFat','脂肪',item.fat,{suffix:'g'})}</div><div class="preview-card" id="p0ManualPreview"><b>预计热量 0 kcal</b><small>碳水与蛋白质按 4 kcal/g，脂肪按 9 kcal/g 换算。</small></div></div><button class="primary" data-p0-save-manual="${record?record.id:''}">${record?'保存修改':'保存记录'}</button>${record?'<button class="danger" data-p0-delete-record="'+record.id+'">删除这条记录</button>':''}<button class="cancel" data-p0-close>取消</button>`,{dirty:false,label:record?'编辑饮食记录':'手动记录营养素'});
    updateManualPreview();
  }
  function updateManualPreview(){
    const carb=number(q('#p0ManualCarb')?.value)||0,protein=number(q('#p0ManualProtein')?.value)||0,fat=number(q('#p0ManualFat')?.value)||0;
    const preview=q('#p0ManualPreview b');
    if(preview)preview.textContent=`预计热量 ${Math.round(carb*4+protein*4+fat*9)} kcal`;
  }
  function saveManual(id){
    const carb=validNumber('p0ManualCarb',{min:0,max:500}),protein=validNumber('p0ManualProtein',{min:0,max:300}),fat=validNumber('p0ManualFat',{min:0,max:300});
    const time=q('#p0RecordTime').value;
    setError('p0RecordTime',time?'':'请选择记录时间');
    if(carb===null||protein===null||fat===null||!time)return;
    if(carb+protein+fat<=0){setError('p0ManualCarb','至少填写一种营养素');return}
    if(offline){showNetworkError();return}
    const item={id:id||'r'+Date.now(),time,name:'手动营养素',carb:round1(carb),protein:round1(protein),fat:round1(fat),kcal:Math.round(carb*4+protein*4+fat*9),source:'manual'};
    if(id){const index=records.findIndex(record=>record.id===id);records[index]=item}else records.unshift(item);
    closeSheet(true);renderToday();toast(id?'记录已更新':'饮食记录已保存');
  }
  function foodOptions(){return [...presetFoods,...customFoods].map(food=>`<option value="${food.id}">${escapeHtml(food.name)}${food.custom?' · 自定义':''}</option>`).join('')}
  function openFoodRecord(){
    openSheet(`<h3>按食材记录</h3><p>营养数据按每 100g 快照保存；之后编辑食物不会改写历史记录。</p><div class="form"><label class="field" for="p0FoodSelect"><span>选择食物</span><select id="p0FoodSelect">${foodOptions()}</select><small class="field-error"></small></label><div class="form-grid">${field('p0FoodWeight','实际重量','',{suffix:'g',min:'1',max:'2000'})}${field('p0FoodTime','记录时间',nowTime(),{type:'time',step:'60'})}</div><div class="preview-card" id="p0FoodPreview"><b>输入重量后查看营养</b><small>碳水 0g · 蛋白质 0g · 脂肪 0g · 0 kcal</small></div></div><button class="primary" id="p0SaveFoodRecord">保存记录</button><button class="cancel" data-p0-close>取消</button>`,{label:'按食材记录'});
    updateFoodPreview();
  }
  function selectedFood(){const id=q('#p0FoodSelect')?.value;return [...presetFoods,...customFoods].find(food=>food.id===id)}
  function updateFoodPreview(){
    const food=selectedFood(),weight=number(q('#p0FoodWeight')?.value)||0,ratio=weight/100;
    if(!food)return;
    const box=q('#p0FoodPreview');
    q('b',box).textContent=weight?`${food.name} ${format(weight)}g`:'输入重量后查看营养';
    q('small',box).textContent=`碳水 ${format(food.carb*ratio)}g · 蛋白质 ${format(food.protein*ratio)}g · 脂肪 ${format(food.fat*ratio)}g · ${Math.round(food.kcal*ratio)} kcal`;
  }
  function saveFoodRecord(){
    const weight=validNumber('p0FoodWeight',{min:1,max:2000}),time=q('#p0FoodTime').value,food=selectedFood();
    setError('p0FoodTime',time?'':'请选择记录时间');
    if(weight===null||!time||!food)return;
    if(offline){showNetworkError();return}
    const ratio=weight/100;
    records.unshift({id:'r'+Date.now(),time,name:`${food.name} ${format(weight)}g`,carb:round1(food.carb*ratio),protein:round1(food.protein*ratio),fat:round1(food.fat*ratio),kcal:Math.round(food.kcal*ratio),source:'food',foodSnapshot:{...food}});
    closeSheet(true);renderToday();toast('饮食记录已保存');
  }
  function deleteRecord(id){
    const index=records.findIndex(item=>item.id===id);
    if(index<0)return;
    deletedRecord={item:records[index],index};
    records.splice(index,1);
    closeSheet(true);renderToday();
    const undo=q('#undoToast');undo.classList.add('show');
    clearTimeout(undoTimer);undoTimer=setTimeout(()=>{undo.classList.remove('show');deletedRecord=null},4500);
  }
  function undoDelete(){
    if(!deletedRecord)return;
    records.splice(deletedRecord.index,0,deletedRecord.item);deletedRecord=null;clearTimeout(undoTimer);q('#undoToast').classList.remove('show');renderToday();toast('已恢复记录');
  }
  function openTodayHistory(){
    const sum=totals();
    openSheet(`<h3>今天 · ${typeLabels[currentDayType]}日</h3><p>进行中 · ${records.length} 条记录 · ${Math.round(sum.kcal)} kcal</p><div class="version"><b>当天营养素</b><small>碳水 ${format(sum.carb)} / ${goals[currentDayType].carb}g · 蛋白质 ${format(sum.protein)} / ${goals[currentDayType].protein}g · 脂肪 ${format(sum.fat)} / ${goals[currentDayType].fat}g</small></div><div class="section-title" style="margin-top:16px"><b>饮食记录</b><span>按时间倒序</span></div><div class="card">${records.length?records.map(item=>`<div class="entry"><div><b>${escapeHtml(item.time)} · ${escapeHtml(item.name)}</b><small>碳水 ${format(item.carb)}g · 蛋白质 ${format(item.protein)}g · 脂肪 ${format(item.fat)}g · ${Math.round(item.kcal)} kcal</small></div></div>`).join(''):'<div class="empty-state"><b>还没有饮食记录</b></div>'}</div><button class="secondary" data-p0-close>关闭</button>`,{label:'今日历史详情'});
  }
  function openAdjust(){
    const choices=[['hi','高碳日','补足训练能量'],['mid','中碳日','平衡碳水与脂肪'],['low','低碳日','按恢复节奏执行']].filter(item=>item[0]!==currentDayType);
    if(selectedType===currentDayType||!choices.some(item=>item[0]===selectedType))selectedType=choices[0][0];
    openSheet(`<h3>调整今天计划</h3><p>当前为${typeLabels[currentDayType]}。先选择今天的碳日类型，再补充变化原因并预览本周影响。</p><p>今天改为</p><div class="options" id="p0Types">${choices.map(([value,title,desc])=>`<button class="option ${selectedType===value?'selected':''}" data-p0-type="${value}"><b>${title}</b><small>${desc}</small></button>`).join('')}</div><label class="field" for="p0CustomReason" id="p0CustomReasonField"><span>调整原因</span><input id="p0CustomReason" maxlength="30" value="${escapeHtml(selectedReason)}" placeholder="例如：临时出差、聚餐或增加训练"><small class="field-error" data-error-for="p0CustomReason"></small></label><button class="primary" id="p0ToPreview">查看本周调整预览</button><button class="cancel" data-p0-close>取消</button>`,{label:'调整今日碳日'});
  }
  function weeklyBudget(){return {carb:goals.weekly.carb,fat:goals.weekly.fat}}
  function previewRows(){
    if(selectedStrategy==='swap'){
      const counterpart=baseSchedule.find((item,index)=>index>1&&item[1]===selectedType);
      return counterpart?[['今天',typeLabels[currentDayType]+' '+goals[currentDayType].carb+'g',typeLabels[selectedType]+' '+goals[selectedType].carb+'g'],['周'+counterpart[0],typeLabels[selectedType]+' '+goals[selectedType].carb+'g',typeLabels[currentDayType]+' '+goals[currentDayType].carb+'g']]:[['未来日期','无同类型日期','保持不变']];
    }
    if(selectedStrategy==='gentle')return [['今天',typeLabels[currentDayType]+' '+goals[currentDayType].carb+'g',typeLabels[selectedType]+' '+goals[selectedType].carb+'g'],['未来日期','原计划','不变']];
    const delta=goals[currentDayType].carb-goals[selectedType].carb;
    return [['今天',typeLabels[currentDayType]+' '+goals[currentDayType].carb+'g',typeLabels[selectedType]+' '+goals[selectedType].carb+'g'],['周四','高碳 '+goals.hi.carb+'g','高碳 '+Math.round(goals.hi.carb+delta*.6)+'g'],['周六','中碳 '+goals.mid.carb+'g','中碳 '+Math.round(goals.mid.carb+delta*.4)+'g']];
  }
  function openPreview(){
    const custom=q('#p0CustomReason')?.value.trim();
    if(!custom){setError('p0CustomReason','请补充调整原因');return}
    selectedReason=custom;
    const sum=totals(),budget=weeklyBudget();
    const gentle=selectedStrategy==='gentle';
    const after={carb:budget.carb+(gentle?goals[selectedType].carb-goals[currentDayType].carb:0),fat:budget.fat+(gentle?goals[selectedType].fat-goals[currentDayType].fat:0)};
    const rows=previewRows();
    openSheet(`<h3>本周调整预览</h3><p>今天从${typeLabels[currentDayType]}日变为${typeLabels[selectedType]}日。确认前不会改写基准计划。</p><div class="budget"><div><small>本周基准预算</small><b>碳水 ${budget.carb}g · 脂肪 ${budget.fat}g</b></div><div><small>今天已摄入</small><b>碳水 ${format(sum.carb)}g · 脂肪 ${format(sum.fat)}g</b></div><div class="wide"><small>确认后的周预算</small><b>碳水 ${format(after.carb)}g · 脂肪 ${format(after.fat)}g</b></div></div><div class="diff"><div><b>日期</b><b>调整前</b><b>调整后</b></div>${rows.map(row=>`<div><span>${row[0]}</span><span>${row[1]}</span><strong>${row[2]}</strong></div>`).join('')}</div><div class="options" id="p0Strategies">${[['redistribute','重新分配剩余周预算','推荐 · 保持本周整体预算'],['swap','交换碳日','与未来同类型碳日交换'],['gentle','只改今天，不补偿','温和模式 · 未来计划不变']].map(([value,title,desc])=>`<button class="option ${selectedStrategy===value?'selected':''}" data-p0-strategy="${value}"><b>${title}</b><small>${desc}</small></button>`).join('')}</div><p class="strategy-note">既有饮食记录不会被修改；只有确认后才生成动态计划版本。</p><button class="primary" id="p0ApplyPlan">确认并生成动态计划</button><button class="cancel" id="p0BackAdjust">返回</button>`,{label:'本周调整预览'});
  }
  function applyPlan(){
    if(offline){showNetworkError();return}
    currentDayType=selectedType;dynamicApplied=true;planTab='dynamic';
    const hero=q('#todayHero');hero.classList.remove('mid','low');if(currentDayType!=='hi')hero.classList.add(currentDayType);
    q('#todayType').textContent=typeLabels[currentDayType]+'日';q('#todayTitle').textContent=typeCopy[currentDayType];
    renderToday();renderPlan();closeSheet(true);window.go('plan');toast('动态计划 V2 已生效');
  }
  function renderPlan(){
    const dynamic=planTab==='dynamic'&&dynamicApplied;
    q('#versionSubtitle').textContent=dynamic?'动态计划 V2':'教练基准版本';
    qa('[data-version]').forEach(button=>button.classList.toggle('active',button.dataset.version===planTab));
    q('#versionMark').textContent=dynamicApplied?'· V2':'';
    q('#versionCard').innerHTML=dynamic?`<b>动态计划 V2</b><span>已确认</span><small>因“${escapeHtml(selectedReason)}”生成；${selectedStrategy==='redistribute'?'已重新分配剩余预算。':selectedStrategy==='swap'?'已交换未来同类型碳日。':'只调整今天，未来计划不变。'}</small>`:'<b>教练基准计划</b><span>不可覆盖</span><small>本周总预算基于教练初始安排，始终保留。</small>';
    const schedule=baseSchedule.map((item,index)=>dynamic&&index===1?[item[0],currentDayType,'已调整']:item);
    q('#weekGrid').innerHTML=schedule.map((item,index)=>`<button class="day ${index===1?'active':''}" aria-label="周${item[0]} ${typeLabels[item[1]]}日 ${item[2]}">周${item[0]}<b class="${item[1]==='low'?'lowtag':item[1]}">${typeLabels[item[1]]}</b><small>${item[2]}</small></button>`).join('');
    const nutrientRows=[['carb','碳水'],['protein','蛋白'],['fat','脂肪']];
    q('#weekMacroPlan').innerHTML=`<span class="macro-plan-label unit">目标</span>${schedule.map((item,index)=>`<b class="macro-plan-day ${item[1]} ${index===1?'today':''}">周${item[0]}</b>`).join('')}${nutrientRows.map(([key,label])=>`<span class="macro-plan-label ${key}"><i></i>${label}</span>${schedule.map((item,index)=>`<span class="macro-plan-value ${index===1?'today':''}">${goals[item[1]][key]}</span>`).join('')}`).join('')}`;
  }
  function setupCalculation(){
    return calculateCycleTargets(setupState,setupSchedule);
  }
  function setupFieldsHtml(){
    return `<div class="top"><div><h2>设置营养基准</h2><p>首次设置 · 1 / 3</p></div></div><div class="section-title"><b>个人信息</b><span>必填</span></div><div class="form">${field('p0SetupWeight','体重',setupState.weight,{suffix:'kg',min:'30',max:'250'})}<div class="section-title" style="margin:4px 0 0"><b>三大营养素基准</b><span>按体重倍数</span></div><div class="form-grid three baseline-input-grid">${field('p0SetupCarb','碳水',setupState.carb,{suffix:'g/kg',min:'.5',max:'5'})}${field('p0SetupProtein','蛋白质',setupState.protein,{suffix:'g/kg',min:'.5',max:'4'})}${field('p0SetupFat','脂肪',setupState.fat,{suffix:'g/kg',min:'.2',max:'3'})}</div><div class="form-note">碳水可按当前状态设置为 2、2.5 或 3 g/kg。系统会结合一周高／中／低碳日数量自动分配。</div><div class="preview-card" id="p0SetupPreview"></div></div><button class="primary" id="p0SetupNext">下一步：安排一周</button><button class="secondary" id="p0ExitSetup">暂不设置，返回我的</button>`;
  }
  function renderSetup1(){q('#setup1').innerHTML=setupFieldsHtml();updateSetupPreview()}
  function readSetup(){
    const fields={weight:['p0SetupWeight',30,250],carb:['p0SetupCarb',.5,5],protein:['p0SetupProtein',.5,4],fat:['p0SetupFat',.2,3]};
    let ok=true;Object.entries(fields).forEach(([key,[id,min,max]])=>{const value=validNumber(id,{min,max});if(value===null)ok=false;else setupState[key]=value});
    return ok;
  }
  function updateSetupPreview(){
    const values={weight:number(q('#p0SetupWeight')?.value)||setupState.weight,carb:number(q('#p0SetupCarb')?.value)||setupState.carb,protein:number(q('#p0SetupProtein')?.value)||setupState.protein,fat:number(q('#p0SetupFat')?.value)||setupState.fat};
    const old={...setupState};Object.assign(setupState,values);const calc=setupCalculation();Object.assign(setupState,old);
    const box=q('#p0SetupPreview');if(box&&calc)box.innerHTML=`<b>按当前 ${calc.counts.hi} 高／${calc.counts.mid} 中／${calc.counts.low} 低计算</b><small>周碳水 ${calc.weekly.carb}g · 周脂肪 ${calc.weekly.fat}g · 每日蛋白质 ${calc.hi.protein}g<br>高碳：碳 ${calc.hi.carb}g · 脂 ${calc.hi.fat}g · ${calc.hi.kcal} kcal<br>中碳：碳 ${calc.mid.carb}g · 脂 ${calc.mid.fat}g · ${calc.mid.kcal} kcal<br>低碳：碳 ${calc.low.carb}g · 脂 ${calc.low.fat}g · ${calc.low.kcal} kcal</small>`;
  }
  function renderSetup2(){
    q('#setup2').innerHTML='<div class="top"><div><h2>安排这一周</h2><p>首次设置 · 2 / 3</p></div></div><p style="margin:0 3px 14px;font-size:12px;color:var(--muted);line-height:1.6">点击日期卡片，依次切换低碳、中碳和高碳日。</p><div class="week" id="p0SetupWeek"></div><div class="week-summary" id="p0WeekSummary"></div><button class="primary" id="p0SetupPreviewButton">查看计划预览</button><button class="secondary" id="p0SetupBack">上一步</button>';
    const nextLabel={low:'中碳',mid:'高碳',hi:'低碳'};
    q('#p0SetupWeek').innerHTML=setupSchedule.map((item,index)=>`<button class="day" data-p0-setup-day="${index}" aria-label="周${item[0]}当前${typeLabels[item[1]]}，点击切换为${nextLabel[item[1]]}">周${item[0]}<b class="${item[1]==='low'?'lowtag':item[1]}">${typeLabels[item[1]]}</b><small>${item[2]}</small></button>`).join('');
    const counts={hi:0,mid:0,low:0};setupSchedule.forEach(item=>counts[item[1]]++);q('#p0WeekSummary').innerHTML=`<span class="hi">高碳 ${counts.hi} 天</span><span class="mid">中碳 ${counts.mid} 天</span><span class="low">低碳 ${counts.low} 天</span>`;
  }
  function cycleSetupDay(index){
    const next={low:'mid',mid:'hi',hi:'low'};
    setupSchedule[index][1]=next[setupSchedule[index][1]];
    const changed=setupSchedule[index];
    renderSetup2();
    toast(`周${changed[0]}已切换为${typeLabels[changed[1]]}日`);
  }
  function renderSetup3(){
    const calc=setupCalculation();
    if(!calc)return;
    q('#setup3').innerHTML=`<div class="top"><div><h2>确认你的计划</h2><p>首次设置 · 3 / 3</p></div></div><div class="hero"><span class="eyebrow">本周营养预算</span><h3>碳水 ${calc.weekly.carb}g · 脂肪 ${calc.weekly.fat}g</h3><p>每日蛋白质固定 ${calc.hi.protein}g；碳水负荷权重为 1.3／1／0.7，脂肪温和反向为 0.9／1／1.1。${calc.guardrail.adjusted?`热量保护已将循环强度收窄至 ${Math.round(calc.guardrail.intensity*100)}%。`:'三类日热量保持在日均值上下 20% 内。'}</p></div><div class="section-title"><b>三种目标预览</b><span>自动计算</span></div><div class="card">${['hi','mid','low'].map(type=>`<div class="entry"><div><b>${typeLabels[type]}日 · ${calc[type].kcal} kcal</b><small>碳水 ${calc[type].carb}g · 蛋白质 ${calc[type].protein}g · 脂肪 ${calc[type].fat}g</small></div><span class="tag ${type==='low'?'lowtag':type}">${typeLabels[type]}</span></div>`).join('')}</div><button class="primary" id="p0FinishSetup">生成我的计划</button><button class="secondary" id="p0PreviewBack">上一步</button>`;
  }
  function renderMine(){
    q('#mine').innerHTML=`<div class="top"><div><h2>我的</h2><p>个人默认参数与食物库</p></div></div><div class="section-title"><b>营养基准</b><span>个人当前值</span></div><div class="card"><div class="setting"><span>体重</span><b>${format(personalState.weight)} kg</b></div><div class="setting"><span>碳水基准</span><b>${format(personalState.carb)} g/kg</b><small>周总量 ${goals.weekly.carb}g；负荷权重 1.3／1／0.7</small></div><div class="setting"><span>蛋白质基准</span><b>${format(personalState.protein)} g/kg</b><small>每日固定目标 ${goals.hi.protein}g</small></div><div class="setting"><span>脂肪基准</span><b>${format(personalState.fat)} g/kg</b><small>周总量 ${goals.weekly.fat}g；温和反向 0.9／1／1.1</small></div></div><button class="primary" id="p0AdjustParams">调整营养基准</button><div class="section-title"><b>首次设置</b><span>3 步完成</span></div><div class="card"><div class="setting"><span>重新查看完整引导</span><small>依次设置营养基准、安排一周并预览三种碳日目标；完成前不会修改当前计划。</small></div></div><button class="secondary" id="p0OpenSetup">查看首次设置流程</button><div class="section-title"><b>我的食物</b><div class="section-actions"><span>${customFoods.length} 种</span><button class="chip" id="p0AddFood">新增</button></div></div><div class="card food-library">${customFoods.length?customFoods.map(food=>`<div class="entry"><div><b>${escapeHtml(food.name)}</b><small>每 100g · 碳水 ${format(food.carb)}g · 蛋白质 ${format(food.protein)}g · 脂肪 ${format(food.fat)}g · ${food.kcal} kcal</small></div><button class="chip" data-p0-edit-food="${food.id}">编辑</button></div>`).join(''):'<div class="empty-state"><b>还没有自定义食物</b><p>新增后可在“按食材记录”中选择。</p></div>'}</div><div class="section-title"><b>原型状态检查</b><span>P0</span></div><div class="prototype-state"><button id="p0ShowLoading">加载与失败</button><button id="p0ToggleOffline">${offline?'恢复网络':'模拟离线'}</button></div>`;
    q('#p0ToggleOffline').onclick=event=>{event.stopPropagation();offline=!offline;q('#networkBanner').classList.toggle('show',offline);renderMine();toast(offline?'已进入离线演示':'网络已恢复')};
    q('#p0ShowLoading').onclick=event=>{event.stopPropagation();showLoadingState()};
  }
  function openParams(){
    openSheet(`<h3>调整营养基准</h3><p>只设置每公斤体重的基准倍数；三种碳日目标与热量由系统自动计算。</p><div class="form">${field('p0ParamWeight','体重',personalState.weight,{suffix:'kg',min:'30',max:'250'})}<div class="form-grid three baseline-input-grid">${field('p0ParamCarb','碳水',personalState.carb,{suffix:'g/kg',min:'.5',max:'5'})}${field('p0ParamProtein','蛋白质',personalState.protein,{suffix:'g/kg',min:'.5',max:'4'})}${field('p0ParamFat','脂肪',personalState.fat,{suffix:'g/kg',min:'.2',max:'3'})}</div><div class="form-note">碳水可根据当下状态调整为 2、2.5 或 3 g/kg；脂肪也可调整。保存后只重新计算未来计划。</div><div class="preview-card" id="p0ParamPreview"></div><div class="preview-card"><b>影响范围</b><small>历史日期与已记录食物保留原始快照，不随基准变化。</small></div></div><button class="primary" id="p0SaveParams">保存参数</button><button class="secondary" id="p0RestoreParams">恢复默认基准</button><button class="cancel" data-p0-close>取消</button>`,{label:'调整营养基准'});updateParamPreview();
  }
  function updateParamPreview(){
    const settings={weight:number(q('#p0ParamWeight')?.value)||personalState.weight,carb:number(q('#p0ParamCarb')?.value)||personalState.carb,protein:number(q('#p0ParamProtein')?.value)||personalState.protein,fat:number(q('#p0ParamFat')?.value)||personalState.fat};
    const calc=calculateCycleTargets(settings,baseSchedule),box=q('#p0ParamPreview');
    if(box&&calc){
      const calorie=calculateCalorieGap(calc,settings),gapLabel=calorie.gap>=0?'预计日均热量缺口':'高于估算维持热量';
      box.innerHTML=`<b>重新计算后的目标</b><small>高碳 ${calc.hi.carb}/${calc.hi.protein}/${calc.hi.fat}g · ${calc.hi.kcal} kcal<br>中碳 ${calc.mid.carb}/${calc.mid.protein}/${calc.mid.fat}g · ${calc.mid.kcal} kcal<br>低碳 ${calc.low.carb}/${calc.low.protein}/${calc.low.fat}g · ${calc.low.kcal} kcal</small><div class="calorie-gap"><span>7 日平均计划热量<strong>${calorie.average.toLocaleString('zh-CN')} kcal/天</strong></span><span>${gapLabel}<strong>${Math.abs(calorie.gap).toLocaleString('zh-CN')} kcal/天</strong></span></div><small class="calorie-gap-note">对照值暂按体重 × 30 估算为 ${calorie.maintenance.toLocaleString('zh-CN')} kcal/天，仅用于原型展示。</small>`;
    }
  }
  function readParams(){
    const fields={weight:['p0ParamWeight',30,250],carb:['p0ParamCarb',.5,5],protein:['p0ParamProtein',.5,4],fat:['p0ParamFat',.2,3]};let ok=true,next={};
    Object.entries(fields).forEach(([key,[id,min,max]])=>{const value=validNumber(id,{min,max});if(value===null)ok=false;else next[key]=value});
    return ok?next:null;
  }
  function openFoodEditor(food=null){
    const value=food||{name:'',carb:'',protein:'',fat:''};
    openSheet(`<h3>${food?'编辑':'新增'}自定义食物</h3><p>营养数据按每 100g 填写；修改只影响之后新增的记录。</p><div class="form"><label class="field" for="p0FoodName"><span>食物名称</span><input id="p0FoodName" value="${escapeHtml(value.name)}" maxlength="20"><small class="field-error" data-error-for="p0FoodName"></small></label><div class="form-grid three">${field('p0FoodCarb','碳水',value.carb,{suffix:'g',min:'0',max:'100'})}${field('p0FoodProtein','蛋白质',value.protein,{suffix:'g',min:'0',max:'100'})}${field('p0FoodFat','脂肪',value.fat,{suffix:'g',min:'0',max:'100'})}</div><div class="preview-card" id="p0FoodEditorPreview"></div></div><button class="primary" data-p0-save-food="${food?food.id:''}">${food?'保存修改':'新增食物'}</button>${food?`<button class="danger" data-p0-delete-food="${food.id}">删除自定义食物</button>`:''}<button class="cancel" data-p0-close>取消</button>`,{label:food?'编辑自定义食物':'新增自定义食物'});updateFoodEditorPreview();
  }
  function updateFoodEditorPreview(){
    const carb=number(q('#p0FoodCarb')?.value)||0,protein=number(q('#p0FoodProtein')?.value)||0,fat=number(q('#p0FoodFat')?.value)||0,kcal=Math.round(carb*4+protein*4+fat*9);const box=q('#p0FoodEditorPreview');if(box)box.innerHTML=`<b>每 100g · ${kcal} kcal</b><small>历史条目会保留记录当时的营养快照。</small>`;
  }
  function saveCustomFood(id){
    const name=q('#p0FoodName').value.trim(),carb=validNumber('p0FoodCarb',{min:0,max:100}),protein=validNumber('p0FoodProtein',{min:0,max:100}),fat=validNumber('p0FoodFat',{min:0,max:100});
    setError('p0FoodName',name?'': '请输入食物名称');if(!name||carb===null||protein===null||fat===null)return;
    if(carb+protein+fat>100){setError('p0FoodFat','三项合计不能超过 100g');return}
    if(offline){showNetworkError();return}
    const item={id:id||'food-'+Date.now(),name,carb:round1(carb),protein:round1(protein),fat:round1(fat),kcal:Math.round(carb*4+protein*4+fat*9),custom:true};
    if(id){const index=customFoods.findIndex(food=>food.id===id);customFoods[index]=item}else customFoods.push(item);
    closeSheet(true);renderMine();toast(id?'食物已更新，仅影响之后记录':'自定义食物已新增');
  }
  function deleteCustomFood(id){
    customFoods=customFoods.filter(food=>food.id!==id);closeSheet(true);renderMine();toast('食物已删除，历史记录保持不变');
  }
  function showNetworkError(){q('#networkBanner').classList.add('show');toast('保存失败，输入内容已保留')}
  function showLoadingState(){
    openSheet('<h3>同步数据</h3><p>正在获取最新计划与记录…</p><div class="card"><div class="setting skeleton">加载占位内容</div><div class="setting skeleton">加载占位内容</div><div class="setting skeleton">加载占位内容</div></div>',{label:'加载状态'});sheetBody.setAttribute('aria-busy','true');
    setTimeout(()=>{if(!sheetWrap.classList.contains('open'))return;sheetBody.removeAttribute('aria-busy');sheetBody.innerHTML='<div class="handle"></div><h3>暂时无法加载</h3><p>你的本地记录没有丢失。检查网络后可以重新尝试。</p><div class="empty-state"><i aria-hidden="true"></i><b>连接失败</b><p>我们不会清空尚未同步的输入。</p></div><button class="primary" id="p0RetryLoad">重新加载</button><button class="cancel" data-p0-close>稍后再试</button>'},850);
  }
  function trapFocus(event){
    if(event.key==='Escape'&&sheetWrap.classList.contains('open')){event.preventDefault();closeSheet();return}
    if(event.key!=='Tab'||!sheetWrap.classList.contains('open'))return;
    const focusable=qa('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]',sheetBody).filter(node=>!node.hidden);
    if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }

  q('#addRecord').onclick=openAddRecord;
  q('#adjustToday').onclick=openAdjust;
  qa('[data-version]').forEach(button=>button.onclick=()=>{planTab=button.dataset.version;if(planTab==='dynamic'&&!dynamicApplied){toast('还没有动态计划版本');planTab='base'}renderPlan()});
  qa('[data-go]').forEach(button=>button.onclick=()=>{if(sheetDirty){showDiscardConfirm();return}window.go(button.dataset.go);if(button.dataset.go==='mine')renderMine()});
  q('#openParams').onclick=openParams;
  q('#setup1').addEventListener('input',event=>{if(event.target.matches('[id^="p0Setup"]'))updateSetupPreview()});
  sheetWrap.addEventListener('click',event=>{if(event.target===sheetWrap)closeSheet()});
  sheetBody.addEventListener('input',event=>{if(event.target.matches('input,select'))markDirty();if(event.target.matches('#p0ManualCarb,#p0ManualProtein,#p0ManualFat'))updateManualPreview();if(event.target.matches('#p0FoodSelect,#p0FoodWeight'))updateFoodPreview();if(event.target.matches('[id^="p0Setup"]'))updateSetupPreview();if(event.target.matches('[id^="p0Param"]'))updateParamPreview();if(event.target.matches('#p0FoodCarb,#p0FoodProtein,#p0FoodFat'))updateFoodEditorPreview()});
  document.addEventListener('keydown',trapFocus);
  document.addEventListener('click',event=>{
    const target=event.target;
    if(target.closest('[data-p0-close]'))closeSheet();
    if(target.closest('#p0Manual'))openManual();
    if(target.closest('#p0Food'))openFoodRecord();
    const saveManualButton=target.closest('[data-p0-save-manual]');if(saveManualButton)saveManual(saveManualButton.dataset.p0SaveManual||null);
    if(target.closest('#p0SaveFoodRecord'))saveFoodRecord();
    const editRecord=target.closest('[data-p0-edit-record]');if(editRecord){const item=records.find(record=>record.id===editRecord.dataset.p0EditRecord);if(item)openManual(item)}
    const deleteRecordButton=target.closest('[data-p0-delete-record]');if(deleteRecordButton)showInlineConfirm('删除这条记录？','删除后今日合计会立即更新，并提供短暂撤销。',()=>deleteRecord(deleteRecordButton.dataset.p0DeleteRecord));
    if(target.closest('#p0UndoDelete'))undoDelete();
    if(target.closest('[data-p0-history="today"]'))openTodayHistory();
    const type=target.closest('[data-p0-type]');if(type){selectedType=type.dataset.p0Type;qa('#p0Types .option').forEach(item=>item.classList.toggle('selected',item===type));markDirty()}
    if(target.closest('#p0ToPreview'))openPreview();
    const strategy=target.closest('[data-p0-strategy]');if(strategy){selectedStrategy=strategy.dataset.p0Strategy;openPreview()}
    if(target.closest('#p0ApplyPlan'))applyPlan();
    if(target.closest('#p0BackAdjust'))openAdjust();
    if(target.closest('#p0SetupNext')){if(readSetup()){renderSetup2();window.go('setup2')}}
    if(target.closest('#p0OpenSetup')){setupState={...personalState};setupSchedule=baseSchedule.map(item=>item.slice());renderSetup1();window.go('setup1')}
    if(target.closest('#p0ExitSetup')){renderMine();window.go('mine')}
    const setupDay=target.closest('[data-p0-setup-day]');if(setupDay)cycleSetupDay(+setupDay.dataset.p0SetupDay);
    if(target.closest('#p0SetupPreviewButton')){if(!setupCalculation()){toast('高、中、低碳日至少各安排 1 天');return}renderSetup3();window.go('setup3')}
    if(target.closest('#p0SetupBack')){renderSetup1();window.go('setup1')}
    if(target.closest('#p0PreviewBack')){renderSetup2();window.go('setup2')}
    if(target.closest('#p0FinishSetup')){personalState={...setupState};baseSchedule.splice(0,baseSchedule.length,...setupSchedule.map(item=>item.slice()));currentDayType=baseSchedule[1][1];refreshGoals();const hero=q('#todayHero');hero.classList.remove('mid','low');if(currentDayType!=='hi')hero.classList.add(currentDayType);q('#todayType').textContent=typeLabels[currentDayType]+'日';q('#todayTitle').textContent=typeCopy[currentDayType];renderMine();renderToday();renderPlan();window.go('today');toast('首周计划已生成')}
    if(target.closest('#p0AdjustParams'))openParams();
    if(target.closest('#p0SaveParams')){const next=readParams();if(next){if(offline){showNetworkError();return}personalState=next;refreshGoals();closeSheet(true);renderMine();renderToday();renderPlan();toast('营养基准已保存，未来目标已更新')}}
    if(target.closest('#p0RestoreParams')){showInlineConfirm('恢复默认基准？','恢复为碳水 2、蛋白质 1.2、脂肪 0.8 g/kg；历史记录不会改变。',()=>{personalState={...defaultMacroState};refreshGoals();closeSheet(true);renderMine();renderToday();renderPlan();toast('已恢复默认营养基准')},'确认恢复')}
    if(target.closest('#p0AddFood'))openFoodEditor();
    const editFood=target.closest('[data-p0-edit-food]');if(editFood){const food=customFoods.find(item=>item.id===editFood.dataset.p0EditFood);if(food)openFoodEditor(food)}
    const saveFood=target.closest('[data-p0-save-food]');if(saveFood)saveCustomFood(saveFood.dataset.p0SaveFood||null);
    const deleteFood=target.closest('[data-p0-delete-food]');if(deleteFood)showInlineConfirm('删除自定义食物？','之后不能再选择它；历史记录会保留原始营养快照。',()=>deleteCustomFood(deleteFood.dataset.p0DeleteFood));
    if(target.closest('#p0ToggleOffline')){offline=!offline;q('#networkBanner').classList.toggle('show',offline);renderMine();toast(offline?'已进入离线演示':'网络已恢复')}
    if(target.closest('#p0RetryNetwork')){offline=false;q('#networkBanner').classList.remove('show');renderMine();toast('网络已恢复，可继续保存')}
    if(target.closest('#p0ShowLoading'))showLoadingState();
    if(target.closest('#p0RetryLoad')){closeSheet(true);toast('数据已重新加载')}
  });

  const style=document.createElement('style');style.textContent='.sheet{position:relative}.sheet-confirm{position:absolute;z-index:3;inset:0;display:grid;align-items:end;padding:18px;background:#f8faf7f4;backdrop-filter:blur(12px);border-radius:25px 25px 0 0}.sheet-confirm>div{padding:18px;border:1px solid #fff;border-radius:18px;background:#fff;box-shadow:0 12px 32px #2946371c}.sheet-confirm h3{margin:0}.sheet-confirm p{margin:8px 0;color:var(--muted);font-size:11px;line-height:1.6}';document.head.appendChild(style);
  renderSetup1();renderSetup2();renderSetup3();renderMine();renderToday();renderPlan();
})();
