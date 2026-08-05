document.addEventListener('DOMContentLoaded', () => {
  const adjust = document.getElementById('adjust');
  const add = document.createElement('button');
  add.id = 'addRecord';
  add.className = 'primary';
  add.textContent = '＋ 添加饮食记录';
  adjust.parentNode.insertBefore(add, adjust);
  adjust.className = 'secondary';
  adjust.textContent = '调整今天计划';
  add.onclick = () => open(`<h3>添加饮食记录</h3><div class="choices"><button class="choice" onclick="close();toast()"><b>手动营养素</b><small>记录碳水、蛋白质、脂肪</small></button><button class="choice" onclick="close();toast()"><b>按食材记录</b><small>选择食物、输入克数后自动计算</small></button></div><button class="secondary" onclick="close()">取消</button>`);
  adjust.onclick = () => open(`<h3>调整今天计划</h3><p class="muted">变更今天的碳日，原因可不填。</p><div class="choices"><button class="choice" data-carbon="高碳日"><b>变更为高碳日</b><small>提高碳水、降低脂肪目标</small></button><button class="choice" data-carbon="中碳日"><b>变更为中碳日</b><small>平衡碳水与脂肪目标</small></button><button class="choice" data-carbon="低碳日"><b>变更为低碳日</b><small>降低碳水、提高脂肪目标</small></button></div><p class="muted" style="margin:14px 0 6px">变更原因（非必填）</p><input id="optionalReason" placeholder="例如：加班、无法训练、聚餐" style="width:100%;padding:11px;border:1px solid #d8e8ec;border-radius:11px;font:13px inherit"><button class="secondary" onclick="close()">取消</button>`);
  document.addEventListener('click', e => {
    const carbon = e.target.dataset.carbon;
    if (!carbon) return;
    const reason = document.getElementById('optionalReason').value || '未填写';
    open(`<h3>本周调整预览</h3><p class="muted">今天改为${carbon}。原因：${reason}</p><div class="compare"><div><b>日期</b><b>原计划</b><b>调整后</b></div><div><span>今天</span><span>高碳 206g</span><span>${carbon}</span></div><div><span>周四</span><span>高碳 206g</span><span>自动调整</span></div><div><span>周六</span><span>中碳 96g</span><span>自动调整</span></div></div><button class="choice" id="applyNew"><b>重新分配剩余周预算（推荐）</b><small>确认后创建新的动态计划版本</small></button><button class="secondary" onclick="close()">返回</button>`);
  });
  document.addEventListener('click', e => { if (e.target.id === 'applyNew') { close(); toast(); } });
});
