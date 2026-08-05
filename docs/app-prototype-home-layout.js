document.addEventListener('DOMContentLoaded', () => {
  const css = document.createElement('style');
  css.textContent = `#today>.tabs{display:none}#today .hero .targets{display:block;padding-top:11px}#today .plan-head{font-size:12px;font-weight:750;letter-spacing:.04em}#today .plan-list{display:flex;gap:8px;margin-top:8px;font-size:11px;white-space:nowrap}#today .plan-list span{overflow:hidden;text-overflow:ellipsis}.macroCompact{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;padding:13px 0}.macroCompact .mname{font-size:11px;color:#526478;display:flex;gap:5px;align-items:center}.macroCompact b{display:block;font-size:14px;margin:5px 0;color:#172334}.macroCompact .bar{margin:0;height:5px}.macroCompact .dot{width:7px;height:7px}#adjustToday{display:block;width:100%;margin-top:9px;flex:auto}`;
  document.head.appendChild(css);
  const today = document.getElementById('today');
  const heroTargets = today.querySelector('#hero .targets');
  heroTargets.innerHTML = `<div class="plan-head">饮食计划 <span style="font-weight:500;opacity:.82">· 可按实际调整</span></div><div class="plan-list"><span>燕麦 50g</span><span>杂粮米饭 380g</span><span>鸡胸肉 150g</span></div>`;
  const nutritionCard = today.querySelector('.card');
  nutritionCard.innerHTML = `<div class="macroCompact"><div><span class="mname"><i class="dot" style="background:#f05a3f"></i>碳水</span><b>128 <small>/235g</small></b><div class="bar"><i style="width:54%;background:#f05a3f"></i></div></div><div><span class="mname"><i class="dot" style="background:#5168b4"></i>蛋白质</span><b>80 <small>/105g</small></b><div class="bar"><i style="width:76%;background:#5168b4"></i></div></div><div><span class="mname"><i class="dot" style="background:#28a98b"></i>脂肪</span><b>18 <small>/38g</small></b><div class="bar"><i style="width:47%;background:#28a98b"></i></div></div></div>`;
});
