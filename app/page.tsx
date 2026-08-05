"use client";

import { useMemo, useState } from "react";

type CarbType = "high" | "medium" | "low";
type Strategy = "redistribute" | "swap" | "gentle";

const plan: { day: string; type: CarbType; workout: string }[] = [
  { day: "一", type: "medium", workout: "上肢力量" },
  { day: "二", type: "high", workout: "下肢力量" },
  { day: "三", type: "low", workout: "休息" },
  { day: "四", type: "high", workout: "全身力量" },
  { day: "五", type: "low", workout: "休息" },
  { day: "六", type: "medium", workout: "有氧" },
  { day: "日", type: "medium", workout: "恢复" },
];

const macros = {
  high: { label: "高碳", carb: 206, fat: 25, color: "coral" },
  medium: { label: "中碳", carb: 96, fat: 39, color: "amber" },
  low: { label: "低碳", carb: 62, fat: 83, color: "mint" },
};

export default function Home() {
  const [screen, setScreen] = useState<"today" | "plan" | "history" | "profile">("today");
  const [modal, setModal] = useState<"adjust" | "preview" | "record" | "params" | null>(null);
  const [reason, setReason] = useState("今天无法训练");
  const [changedType, setChangedType] = useState<CarbType>("low");
  const [strategy, setStrategy] = useState<Strategy>("redistribute");
  const [version, setVersion] = useState<"coach" | "dynamic">("coach");
  const [applied, setApplied] = useState(false);
  const [toast, setToast] = useState("");

  const todayType = applied ? changedType : "high";
  const today = macros[todayType];
  const showToast = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2200);
  };
  const apply = () => {
    setApplied(true);
    setVersion("dynamic");
    setModal(null);
    setScreen("plan");
    showToast("动态计划 V2 已生效");
  };
  const activePlan = useMemo(
    () => plan.map((item, index) => index === 1 && applied ? { ...item, type: changedType, workout: "休息" } : item),
    [applied, changedType],
  );

  return (
    <main className="prototype-shell">
      <aside className="rail">
        <div className="rail-brand"><span className="brand-mark" /> <b>碳寻</b><small>CARBYDAY</small></div>
        <p>动态周计划原型<br />让计划、实际执行与调整版本保持清晰。</p>
        {(["today", "plan", "history", "profile"] as const).map((item) => (
          <button key={item} className={screen === item ? "rail-link active" : "rail-link"} onClick={() => setScreen(item)}>
            {{ today: "今日执行", plan: "本周计划", history: "调整历史", profile: "我的参数" }[item]}
          </button>
        ))}
        <div className="rail-note">原始计划永远保留。每次确认调整，都会生成一个可回溯的新版本。</div>
      </aside>

      <section className="phone" aria-label="CarbyDay 动态周计划原型">
        <div className="phone-status"><span>9:41</span><i /><span>● ● ●</span></div>
        <header className="app-brand"><span className="brand-mark" /> 碳寻 <small>｜CarbyDay</small></header>

        {screen === "today" && <>
          <div className="title-row"><div><h1>今天</h1><p>周二 · {today.label}日 · {applied ? "已动态调整" : "下肢力量训练"}</p></div><span className="date-chip">8 月 5 日</span></div>
          <section className={`hero ${today.color}`}><span className="eyebrow">今日建议</span><h2>{applied ? "恢复日，按低强度节奏吃" : "下肢力量训练，优先补足碳水"}</h2><p>碳水 <b>{today.carb}g</b><em />蛋白质 <b>71g</b><em />脂肪 <b>{today.fat}g</b></p><div className="meal-plan"><span>燕麦 50g</span><span>杂粮饭 380g</span><span>鸡胸肉 150g</span></div></section>
          <div className="section-title"><b>实际执行</b><span>按时间记录</span></div>
          <section className="card entries"><div><b>08:15 · 燕麦 50g</b><small>碳水 38.7g · 蛋白质 5g · 195 kcal</small></div><div><b>12:40 · 杂粮米饭 200g</b><small>碳水 88g · 蛋白质 7.2g · 424 kcal</small></div></section>
          <section className="budget"><div><span>已完成碳水</span><b>126.7 / {today.carb}g</b><i><i style={{ width: `${Math.min(100, 126.7 / today.carb * 100)}%` }} /></i></div><small>{today.carb - 126.7 > 0 ? `还可安排 ${Math.round(today.carb - 126.7)}g 碳水` : "已超出今日碳水目标"}</small></section>
          <button className="primary" onClick={() => setModal("record")}>＋ 添加饮食记录</button>
          <button className="secondary" onClick={() => setModal("adjust")}>调整今天计划</button>
        </>}

        {screen === "plan" && <>
          <div className="title-row"><div><h1>本周计划</h1><p>{version === "coach" ? "教练基准版本" : "动态计划 V2"}</p></div><button className="text-button" onClick={() => setModal("params")}>参数</button></div>
          <div className="segmented"><button className={version === "coach" ? "active" : ""} onClick={() => setVersion("coach")}>教练计划</button><button className={version === "dynamic" ? "active" : ""} onClick={() => setVersion("dynamic")}>动态计划 {applied && "· V2"}</button></div>
          <div className="week-grid">{activePlan.map((item, index) => <button className={index === 1 ? "week-day today" : "week-day"} key={item.day}><span>周{item.day}</span><b className={macros[item.type].color}>{macros[item.type].label}</b><small>{item.workout}</small></button>)}</div>
          {version === "dynamic" && applied && <div className="version-callout"><b>动态计划 V2</b><span>因“{reason}”更新</span><small>{strategy === "redistribute" ? "已将剩余周预算重新分配至周四与周六。" : strategy === "swap" ? "已与周四交换碳日。" : "仅调整今天，不做强制补偿。"}</small></div>}
          <div className="section-title"><b>周二 · 计划食物</b><span>自动汇总</span></div>
          <section className="card plan-items"><div><span>早餐</span><b>燕麦 / 牛奶 / 鸡蛋</b><small>50g / 250ml / 100g · 350 kcal</small></div><div><span>午餐</span><b>杂粮米饭 / 去皮鸡腿</b><small>200g / 150g · 碳水 103g · 蛋白质 39g</small></div><div><span>晚餐</span><b>杂粮米饭 / 三文鱼</b><small>180g / 150g · 脂肪 17g</small></div></section>
        </>}

        {screen === "history" && <>
          <div className="title-row"><div><h1>调整历史</h1><p>基准计划与动态版本</p></div></div>
          <section className="card history-list"><div><span className="tag amber">基准</span><b>本周教练基准计划</b><small>8 月 4 日创建 · 任何调整不会覆盖它</small></div>{applied ? <div><span className="tag coral">V2</span><b>今天无法训练 · 动态计划</b><small>今日由高碳训练日调整为{today.label}休息日</small></div> : <div className="empty"><b>尚无动态调整</b><small>确认今日调整后，原因与版本会出现在这里。</small></div>}</section>
          <div className="history-explainer"><b>每次调整都先预览差异</b><p>实际饮食保留原样；只有你确认后，未来计划才会产生新的版本。</p></div>
        </>}

        {screen === "profile" && <>
          <div className="title-row"><div><h1>我的参数</h1><p>个人调整不会覆盖教练默认</p></div></div>
          <section className="card settings"><div><span>体重</span><b>59 kg</b></div><div><span>蛋白质</span><b>1.2 g/kg</b><small>固定目标 71g / 天</small></div><div><span>周碳水预算</span><b>2.0 g/kg</b><small>高 / 中 / 低按 50% / 35% / 15% 分配</small></div><div><span>周脂肪预算</span><b>0.8 g/kg</b></div></section>
          <button className="primary" onClick={() => setModal("params")}>调整默认宏量参数</button>
        </>}

        <nav className="bottom-nav">{(["today", "plan", "history", "profile"] as const).map((item) => <button key={item} className={screen === item ? "active" : ""} onClick={() => setScreen(item)}><span>{{ today: "⌂", plan: "▦", history: "◷", profile: "◎" }[item]}</span>{{ today: "今日", plan: "计划", history: "历史", profile: "我的" }[item]}</button>)}</nav>
        {toast && <div className="toast">{toast}</div>}
        {modal && <div className="modal"><div className="sheet">
          {modal === "adjust" && <><div className="sheet-handle" /><h2>调整今天计划</h2><p>告诉我们今天发生了什么，先看影响再确认。</p><div className="choice-list">{[["今天无法训练", "加班、低能量或生理期"], ["聚餐，无法精确控制", "允许以估算方式记录"], ["临时增加训练", "提高今天碳水需求"]].map(([title, subtitle]) => <button className={reason === title ? "selected" : ""} key={title} onClick={() => setReason(title)}><b>{title}</b><small>{subtitle}</small></button>)}</div><label className="field-label">今天改为</label><div className="type-options">{(["high", "medium", "low"] as CarbType[]).map((type) => <button className={changedType === type ? `selected ${macros[type].color}` : ""} key={type} onClick={() => setChangedType(type)}>{macros[type].label}</button>)}</div><button className="primary" onClick={() => setModal("preview")}>查看本周调整预览</button><button className="sheet-cancel" onClick={() => setModal(null)}>取消</button></>}
          {modal === "preview" && <><div className="sheet-handle" /><h2>本周调整预览</h2><p>今天改为{macros[changedType].label}日后，选择怎么处理剩余周预算。</p><div className="diff-table"><div><b>日期</b><b>原计划</b><b>调整后</b></div><div><span>今天</span><span>高碳 206g</span><b>{macros[changedType].label} {macros[changedType].carb}g</b></div><div><span>周四</span><span>高碳 206g</span><b>{strategy === "gentle" ? "不变" : "高碳 279g"}</b></div><div><span>周六</span><span>中碳 96g</span><b>{strategy === "redistribute" ? "中碳 108g" : "不变"}</b></div></div><div className="choice-list compact">{([{ key: "redistribute", title: "重新分配剩余周预算", detail: "推荐 · 维持本周整体碳水、脂肪预算" }, { key: "swap", title: "交换碳日", detail: "与周四高碳日互换" }, { key: "gentle", title: "只改今天，不补偿", detail: "温和模式，不强制追回差额" }] as const).map((option) => <button key={option.key} className={strategy === option.key ? "selected" : ""} onClick={() => setStrategy(option.key)}><b>{option.title}</b><small>{option.detail}</small></button>)}</div><button className="primary" onClick={apply}>确认并生成动态计划</button><button className="sheet-cancel" onClick={() => setModal("adjust")}>返回</button></>}
          {modal === "record" && <><div className="sheet-handle" /><h2>添加饮食记录</h2><p>无需选择餐次，记录会按当前时间保存。</p><div className="choice-list"><button onClick={() => { setModal(null); showToast("手动营养素记录已保存"); }}><b>手动营养素</b><small>直接记录碳水、蛋白质与脂肪</small></button><button onClick={() => { setModal(null); showToast("食材记录已保存"); }}><b>按食材</b><small>从食物库选择并输入克数</small></button></div><button className="sheet-cancel" onClick={() => setModal(null)}>取消</button></>}
          {modal === "params" && <><div className="sheet-handle" /><h2>个人调整默认参数</h2><p>改变后的目标会实时应用到未来计划，教练版本仍可恢复。</p><div className="choice-list"><button className="selected"><b>碳水 2.0 g/kg</b><small>教练默认</small></button><button><b>蛋白质 1.2 g/kg</b><small>每日固定 71g</small></button><button><b>脂肪 0.8 g/kg</b><small>按周预算分配</small></button></div><button className="secondary" onClick={() => { setModal(null); showToast("已保存个人参数"); }}>保存</button></>}
        </div></div>}
      </section>
    </main>
  );
}
