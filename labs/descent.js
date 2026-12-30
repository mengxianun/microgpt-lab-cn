// For y = a - b and L = (y - 100)^2 / 2, the two derivatives are opposites.
(() => {
  "use strict";
  const get=id=>document.getElementById(id);
  const plot=get("history"),rate=get("rate"),auto=get("auto-step");
  const fmt=x=>Number(x.toFixed(4)).toLocaleString("zh-CN",{maximumFractionDigits:4});
  const target=100;
  let a=40,b=20,series=[20],count=0,timer=null;
  function graph(){
    const w=plot.clientWidth;
    if(!w)return;
    const values=series.slice(-17);
    const pad=54,end=w-16,low=Math.min(0,...values),high=Math.max(120,...values);
    const y=v=>148-126*(v-low)/(high-low);
    const x=i=>pad+(end-pad)*i/Math.max(8,values.length-1);
    plot.setAttribute("viewBox","0 0 "+w+" 186");
    plot.replaceChildren();
    const add=(type,attr,text)=>Lab.svg(plot,type,attr,text);
    const label=(cx,cy,text,align="start")=>add("text",{x:cx,y:cy,"text-anchor":align,"font-size":12,fill:"var(--muted-foreground)"},text);
    [low,target,high].forEach(tick=>{
      if(tick!==target && Math.abs(y(tick)-y(target))<16) return;
      const goal=tick===target;
      add("line",{x1:pad,y1:y(tick),x2:end,y2:y(tick),stroke:goal?"var(--viz-series-2)":"var(--border)","stroke-dasharray":goal?"5 4":"none","stroke-width":1.5});
      label(pad-6,y(tick)+4,goal?"目标 100":fmt(Math.round(tick)),"end");
    });
    const coords=values.map((n,i)=>x(i)+","+y(n));
    add("polyline",{points:coords.join(" "),fill:"none",stroke:"var(--viz-series-1)","stroke-linejoin":"round","stroke-width":2.7});
    values.forEach((n,i)=>add("circle",{cx:x(i),cy:y(n),r:i===values.length-1?5:3.2,fill:"var(--viz-series-1)"}));
    label(pad,177,"第 "+(count-values.length+1)+" 步");
    label(end,177,"当前第 "+count+" 步","end");
    plot.setAttribute("aria-label","预测值最近的变化为 "+values.map(fmt).join("、")+"。目标为 100。");
  }
  function display(note) {
    get("a-val").textContent=fmt(a);
    get("b-val").textContent=fmt(b);
    get("y-val").textContent=fmt(a-b);
    get("loss-val").textContent=fmt((a-b-target)**2/2);
    get("slope-caption").textContent=note;
    graph();
  }
  function halt(){
    clearTimeout(timer);
    timer=null;
    auto.textContent="连走 8 步";
  }
  function advance(kind){
    const before=a-b,d=before-target,step=Number(rate.value);
    let da=0,db=0;
    if(kind==="gradient"){da=-step*d;db=step*d;}
    else {da=kind==="b"?0:1;db=kind==="a"?0:1;}
    if(Math.max(Math.abs(a+da),Math.abs(b+db),Math.abs(before+da-db))>9999){
      halt();display("超出演示范围。请重新开始，试试较小的学习率。");return false;
    }
    a+=da;b+=db;count++;
    series.push(a-b);
    if(series.length>17)series.shift();
    const now=Math.abs(a-b-target),prev=Math.abs(d);
    const status=now===0?"到达目标。":now<prev?"损失减小。":now>prev?"损失增大。":"损失不变。";
    display("预测从 "+fmt(before)+" 变为 "+fmt(a-b)+"。"+status+
      (kind==="both"?" 两项的影响互相抵消。":kind==="gradient"?" 本步使用的梯度为 ("+fmt(d)+", "+fmt(-d)+")。":""));
    return now>0;
  }
  document.querySelectorAll("[data-shift]").forEach(btn=>btn.addEventListener("click",()=>{halt();advance(btn.dataset.shift);}));
  get("one-step").addEventListener("click",()=>{halt();advance("gradient");});
  get("restart").addEventListener("click",()=>{
    halt();a=40;b=20;series=[20];count=0;display("起点为 20，目标为 100。学习率保留当前选择。");
  });
  rate.addEventListener("change",halt);
  auto.addEventListener("click",()=>{
    if(timer!==null){halt();return;}
    let remaining=8;
    function run(){
      if(!advance("gradient")||--remaining===0){halt();return;}
      timer=setTimeout(run,510);
      auto.textContent="暂停";
    }
    run();
  });
  window.addEventListener("hashchange",halt);
  window.addEventListener("resize",graph);
  if(typeof ResizeObserver==="function")new ResizeObserver(graph).observe(plot);
  display("起点为 20，目标为 100。先给两个参数一起加 1。");
})();
