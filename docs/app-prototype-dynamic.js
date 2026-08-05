document.addEventListener('DOMContentLoaded', () => {
  const today = document.getElementById('today');
  const add = document.getElementById('add');
  const adjust = document.createElement('button');
  adjust.className = 'secondary';
  adjust.id = 'adjustToday';
  adjust.textContent = '调整今天计划';
  add.insertAdjacentElement('afterend', adjust);
  document.querySelectorAll('[data-go="week"]').forEach(x => { x.innerHTML = x.innerHTML.replace('本周', '计划'); });
  document.querySelector('.map button[data-go="week"]').textContent = '02 教练计划';
  document.getElementById('week').innerHTML = `<div class="top"><h2>本周计划</h2><span class="muted">基准版本</span></div><div class="tabs"><button class="on">教练计划</button><button>动态计划</button><button id="planParams">参数</button></div><div class="week" id="weekgrid"></div><div class="labelrow"><span>周二 · 高碳训练日</span><span class="muted">计划食物</span></div><div class="card"><div class="entry">早餐 · 燕麦 / 牛奶 / 鸡蛋<small>50g / 250ml / 100g · 自动计算 350 kcal</small></div><div class="entry">午餐 · 杂粮米饭 / 去皮鸡腿<small>200g / 150g · 碳水 103g · 蛋白质 39g</small></div><div class="entry">晚餐 · 杂粮米饭 / 三文鱼<small>180g / 150g · 脂肪 17g</small></div></div><div class="summary">计划总计自动汇总：碳水 204g · 蛋白质 74g · 脂肪 26g。实际记录仍按时间展示。</div>`;
  renderWeeks();
  adjust.onclick = () => open(`<h3>调整今天计划</h3><p class="muted">选择今天变更后的碳日；原因可不填。</p><div class="choices"><button class="mode" data-newtype="hi"><b>变更为高碳日</b><small>提高碳水、降低脂肪</small></button><button class="mode" data-newtype="mid"><b>变更为中碳日</b><small>均衡碳水、脂肪</small></button><button class="mode" data-newtype="low"><b>变更为低碳日</b><small>降低碳水、提高脂肪</small></button></div><div class="field"><label>变更原因（非必填）</label><input id="planReason" placeholder="例如：加班、无法训练、聚餐"></div><button class="secondary" style="width:100%" onclick="close()">取消</button>`);
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-newtype]');
    if (!t) return;
    window.pendingDay = t.dataset.newtype; const name = {hi:'高碳日',mid:'中碳日',low:'低碳日'}[t.dataset.newtype];
    const reason = document.getElementById('planReason').value || '未填写';
    open(`<h3>本周调整预览</h3><p class="muted">今天改为${name}。原因：${reason}</p><div class="card"><div class="entry">今天<small>原：高碳 235g 碳水 → 调整后：${name}</small></div><div class="entry">周四<small>原：高碳 235g 碳水 → 自动调整剩余预算</small></div><div class="entry">周六<small>原：中碳 170g 碳水 → 自动调整剩余预算</small></div></div><button class="primary" id="applyDynamic">重新分配剩余周预算</button><button class="secondary" style="width:100%" onclick="close()">只改今天，不补偿</button>`);
  });
  document.addEventListener('click', e => { if (e.target.id === 'applyDynamic') { setType(window.pendingDay || 'low'); close(); toast('动态计划已生效'); } });
});
