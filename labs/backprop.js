// The math is also used by the command-line checks in tests/backprop.test.js.
function lessonEngine(coefficients = [1, 2, 5]) {
  // Scalar reverse-mode automatic differentiation. Edges store local derivatives.
  function value(data, inputs = []) {
    return { data, inputs, grad: 0 };
  }

  function add(...xs) {
    return value(xs.reduce((sum, x) => sum + x.data, 0), xs.map(x => [x, 1]));
  }

  function multiply(a, b) {
    return value(a.data * b.data, [[a, b.data], [b, a.data]]);
  }

  function backward(output) {
    const seen = new Set();
    const order = [];
    function visit(x) {
      if (seen.has(x)) return;
      seen.add(x);
      x.grad = 0;
      for (const [input] of x.inputs) visit(input);
      order.push(x);
    }
    visit(output);
    output.grad = 1;
    // Each node runs once. All edges contribute, even two pointing to the same node.
    for (const x of order.reverse()) {
      for (const [input, derivative] of x.inputs) {
        input.grad += derivative * x.grad;
      }
    }
  }

  const rate = 0.01;

  function forward(params, target) {
    const parts = params.map((x, i) => multiply(x, value(coefficients[i])));
    const prediction = add(...parts);
    const error = add(prediction, value(-target));
    const loss = multiply(value(0.5), multiply(error, error));
    return {params, parts, prediction, error, loss};
  }

  function oneStep(target, initial = coefficients.map(() => 10), learningRate = rate) {
    const before = forward(initial.map(x => value(x)), target);
    backward(before.loss);
    const changes = before.params.map(p => -learningRate * p.grad);
    const after = forward(before.params.map((p, i) => value(p.data + changes[i])), target);
    return {before, changes, after};
  }

  function twoPaths(a, b) {
    const x = value(a), y = value(b);
    const product = multiply(x, y);
    const total = add(product, x);
    backward(total);
    return {total: total.data, viaProduct: product.grad * y.data, direct: total.grad,
      gradA: x.grad, gradB: y.grad};
  }
  return {oneStep, twoPaths, forward, backward, value, coefficients, rate};
}

if (typeof module === "object" && module.exports) module.exports = { ...lessonEngine(), lessonEngine };
if (typeof document !== "undefined") (() => {
"use strict";
const {oneStep, twoPaths, coefficients} = lessonEngine();
const fmt = n => String(Number(n.toFixed(6))).replace("-", "−");
const signed = n => (n > 0 ? "+" : "") + fmt(n);

// Three views of the same update. Replaying never advances the parameters twice.
function mountFlow(root, initial, save, describe) {
  const svg = root.querySelector(".bp-graph");
  const play = root.querySelector("[data-run]");
  const stage = root.querySelector("[data-stage]");
  const live = root.querySelector("[data-bp-announce]");
  const phaseButtons = Array.from(root.querySelectorAll("[data-phase]"));
  const goals = Array.from(root.querySelectorAll("[data-goal]"));
  const colors = ["var(--viz-series-1)", "var(--viz-series-2)", "var(--viz-series-1)"];
  const muted = "color-mix(in srgb, var(--foreground) 38%, var(--background))";
  const fill = (color, amount) => "color-mix(in srgb," + color + " " + amount + "%,var(--background))";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let target = 100, phase = 0, data, ui, width;
  let elapsed = 1, frame = null, last = null, duration = 0, paused = false, sequence = false;

  function shape(tag, attrs, s = "") {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, v] of Object.entries(attrs)) n.setAttribute(key, String(v));
    if (s) n.textContent = s;
    svg.append(n);
    return n;
  }
  const text = (x, y, s, css = "") => shape("text",{x, y, class: css},s);
  const box = (x, y, w, h) => shape("rect",{
    x: x-w/2, y, width:w, height:h, rx:12, fill:"var(--background)", stroke:muted
  });
  function arrow(d) {
    const line = shape("path",{d, "stroke-width":1.8});
    const head = shape("path",{d:"M-6 -4 L0 0 L-6 4","stroke-width":1.8});
    const dot = shape("circle",{r:5.5,stroke:"var(--background)","stroke-width":1.5});
    const length = line.getTotalLength();
    function place(reverse, color) {
      const end = line.getPointAtLength(reverse ? 0 : length);
      const near = line.getPointAtLength(reverse ? 1 : length-1);
      const angle = Math.atan2(end.y-near.y,end.x-near.x)*180/Math.PI;
      head.setAttribute("transform","translate("+end.x+" "+end.y+") rotate("+angle+")");
      head.setAttribute("stroke",color);
      line.setAttribute("stroke",color);
      line.setAttribute("stroke-dasharray",reverse ? "5 4" : "none");
      dot.setAttribute("fill",color);
    }
    function move(t) {
      const visible = !reduced.matches && t>=0 && t<1;
      dot.setAttribute("visibility",visible ? "visible" : "hidden");
      if (!visible) return;
      const p = line.getPointAtLength((phase === 1 ? 1-t : t)*length);
      dot.setAttribute("cx",p.x);
      dot.setAttribute("cy",p.y);
    }
    return {place, move};
  }
  function layout() {
    const w = Math.max(256, Math.round(svg.getBoundingClientRect().width));
    if (w === width) return;
    width = w;
    svg.setAttribute("viewBox","0 0 "+w+" 312");
    svg.replaceChildren();
    const m=w/2, gap=w/3, bw=Math.min(150,gap-8), mid=Math.min(79,gap*.66);
    const params = ["A","B","C"].map((key,i) => {
      const side = i-1, x=m+side*gap;
      const rect = box(x,4,bw,81);
      text(x,19,key,"bp-heavy");
      const num = text(x,42,"","bp-number");
      const detail = text(x,67,"",w<415?"bp-small":"");
      const wire = arrow(side === 0 ? "M"+x+" 95 V146" :
        "M"+x+" 95 V165 Q"+x+" 183 "+(x-16*side)+" 183 H"+(m+side*(mid+8)));
      text(x+(i===2?-20:20),117,"×"+coefficients[i]);
      return {rect, num, detail, wire};
    });
    const prediction = box(m,155,mid*2,55);
    const predictionValue = text(m,172,"","bp-heavy");
    const predictionInfo = text(m,194,"","bp-small");
    const lossWire = arrow("M"+m+" 220 V249");
    const direction = text(m+44,235,"","bp-small");
    const loss = box(m,258,mid*2,50);
    const lossValue = text(m,274,"","bp-heavy");
    const lossInfo = text(m,295,"","bp-small");
    ui = {params,prediction,predictionValue,predictionInfo,lossWire,direction,loss,lossValue,lossInfo};
    render();
  }
  function render() {
    const back = phase===1, updated = phase===2, c=colors[phase];
    const {before,changes,after} = data, shown = updated ? after : before;
    const first = elapsed>=.38, second = elapsed>=.8;
    const seenPred = back || first, seenLoss = back || second;
    const dim = fill("var(--foreground)",3);
    const tone = fill(c,12);
    const t1=(elapsed-.04)/.34, t2=(elapsed-.51)/.29;
    ui.params.forEach(({rect,num,detail,wire},i) => {
      num.textContent = fmt(shown.params[i].data);
      const message = back ? "梯度 "+signed(before.params[i].grad) : updated ?
        "变化 "+signed(changes[i]) : "贡献 "+fmt(before.parts[i].data);
      detail.textContent = back && !second ? "…" : message;
      rect.setAttribute("fill", (back ? second : updated || !first) ? tone : dim);
      wire.place(back,back && !first ? muted : c);
      wire.move(back ? t2 : t1);
    });
    ui.prediction.setAttribute("fill",first ? tone : dim);
    ui.predictionValue.textContent="预测 "+(seenPred ? fmt(shown.prediction.data) : "…");
    ui.predictionInfo.textContent=back ? (first ? "梯度 "+signed(before.prediction.grad) : "求梯度") :
      updated ? "原预测 "+fmt(before.prediction.data) : "目标 "+target;
    ui.lossWire.place(back,back || first ? c : muted);
    ui.lossWire.move(back ? t1 : t2);
    ui.direction.textContent=back ? "反传梯度" : "比较目标";
    ui.loss.setAttribute("fill",seenLoss ? tone : dim);
    ui.lossValue.textContent="损失 "+(seenLoss ? fmt(shown.loss.data) : "…");
    ui.lossInfo.textContent=back ? "起点梯度 1" : updated ? "原损失 "+fmt(before.loss.data) :
      (seenLoss ? "误差 "+signed(before.error.data) : "…");
    const step = ["1 / 3　计算预测和损失","2 / 3　求梯度，参数不变","3 / 3　更新并重新预测"][phase];
    if (stage.textContent!==step) stage.textContent=step;
    if (elapsed===1) {
      const detail = back ? "预测的梯度 "+fmt(before.prediction.grad)+"，A、B、C 的梯度分别是 "+
        before.params.map(x=>fmt(x.grad)).join("、") : "参数 "+shown.params.map(x=>fmt(x.data)).join("、");
      const description=step+"。"+detail+"。预测 "+fmt(shown.prediction.data)+"，损失 "+fmt(shown.loss.data);
      live.textContent=description;
      svg.setAttribute("aria-label",description);
    }
  }
  function select(index) {
    phase=index;
    describe({target,phase},data);
    phaseButtons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===phase)));
    goals.forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.goal===target)));
  }
  function stop() {
    if (frame!==null) cancelAnimationFrame(frame);
    frame=null; last=null; paused=false;
    play.textContent="播放全过程";
  }
  function tick(now) {
    if(last!==null) elapsed=Math.min(1,elapsed+Math.min(100,now-last)/duration);
    last=now;
    render();
    if(elapsed===1) {
      if(!sequence || phase===2) {
        stop();
        save({target,phase});
        return;
      }
      select(phase+1);
      elapsed=0;
      render();
    }
    frame=requestAnimationFrame(tick);
  }
  function animate(index,all=false) {
    stop();
    select(index);
    sequence=all;
    if(reduced.matches && !all) {
      elapsed=1;
      render();
      save({target,phase});
      return;
    }
    duration=all ? 3300 : 1650;
    elapsed=0;
    play.textContent="暂停";
    render();
    frame=requestAnimationFrame(tick);
  }
  function restore(state) {
    target=[60,80,100].includes(state?.target) ? state.target : 100;
    const index=[0,1,2].includes(state?.phase) ? state.phase : 0;
    stop();
    data=oneStep(target);
    select(index);
    elapsed=1;
    if(!ui) layout();
    else render();
  }
  goals.forEach(button=>button.addEventListener("click",()=>{
    target=Number(button.dataset.goal);
    data=oneStep(target);
    animate(phase);
  }));
  phaseButtons.forEach((button,i)=>button.addEventListener("click",()=>animate(i)));
  play.addEventListener("click",()=>{
    if(frame!==null) {
      stop();
      paused=true;
      play.textContent="继续";
    } else if(paused) {
      paused=false;
      play.textContent="暂停";
      frame=requestAnimationFrame(tick);
    } else animate(0,true);
  });
  restore(initial);
  if(typeof ResizeObserver==="function")new ResizeObserver(layout).observe(svg);
  window.addEventListener("resize",layout);
  window.addEventListener("hashchange",()=>{
    if(root.closest("[hidden]") || root.getBoundingClientRect().width===0) {
      stop();
      elapsed=1;
      render();
    }
  });
  return restore;
}

function mountBranches(root) {
  const buttons = Array.from(root.querySelectorAll("[data-b]"));
  const pulse = root.querySelector("[data-nudge]");
  const report = root.querySelector("[data-paths]");
  const svg = root.querySelector(".bp-split");
  const make = (tag, attrs, content) => Lab.svg(svg, tag, attrs, content);
  let b=3, perturbed=false;
  const ink="var(--foreground)", paper="var(--background)";
  function render(animate=false) {
    const width=svg.clientWidth;
    if(!width) return;
    const m=width/2, narrow=width<405, r=narrow?24:31;
    const left=r+6, right=width-left, midHalf=narrow?35:54;
    const a=perturbed?2.01:2;
    const base=twoPaths(2,b), result=twoPaths(a,b);
    svg.replaceChildren();
    svg.setAttribute("viewBox","0 0 "+width+" 207");
    const label=(x,y,s,strong=false)=>make("text",
      {x,y,"font-size":strong?(narrow?15:17):13,"font-weight":strong?600:400},s);
    const paths=[result.viaProduct,result.direct];
    const colors=["var(--viz-series-1)","var(--viz-series-2)"];
    for(let i=0;i<2;i++) {
      const cy=i===0?48:158;
      const x0=left+r*.52, x1=right-r*.52;
      const d="M"+x0+" "+(103+(i?1:-1)*r)+" Q"+x0+" "+cy+" "+(x0+22)+" "+cy+
        " H"+(x1-22)+" Q"+x1+" "+cy+" "+x1+" "+(103+(i?1:-1)*r);
      const path=make("path",{d,fill:"none",stroke:colors[i],"stroke-width":2.2});
      const tip=103+(i?1:-1)*(r+4);
      make("path",{d:"M"+(x1-4)+" "+(tip+(i?6:-6))+" L"+x1+" "+tip+" l4 "+(i?6:-6),
        fill:"none",stroke:colors[i],"stroke-width":2});
      if(animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && path.animate) {
        const size=path.getTotalLength();
        path.animate([{strokeDasharray:size,strokeDashoffset:-size},{strokeDasharray:size,strokeDashoffset:0}],{duration:520,easing:"ease-out"});
      }
      make("rect",{x:m-midHalf,y:cy-23,width:2*midHalf,height:46,rx:9,fill:paper,stroke:colors[i],"stroke-width":1.5});
      label(m,cy-9,i===0?"乘以 b":"直接送入");
      label(m,cy+10,fmt(i===0?a*b:a),true);
      label(m,cy+(i===0?-33:34),"梯度贡献 "+signed(paths[i]));
    }
    [left,right].forEach((cx,i)=>{
      make("circle",{cx,cy:103,r,fill:paper,stroke:ink,"stroke-width":1.3});
      label(cx,94,i===0?"a":"合计");
      label(cx,113,fmt(i===0?a:result.total),true);
    });
    const diff=Number((result.total-base.total).toFixed(6));
    const summary="a 的梯度为 "+fmt(result.gradA)+"。"+
      (perturbed?"a 增加 0.01，结果从 "+fmt(base.total)+" 变为 "+fmt(result.total)+"，变化量为 "+signed(diff)+"。":
        "两条路径的贡献分别是 "+signed(result.viaProduct)+" 和 "+signed(result.direct)+"。");
    report.textContent=summary;
    svg.setAttribute("aria-label","a 为 "+fmt(a)+"，b 为 "+fmt(b)+"，合计 "+fmt(result.total)+"。"+summary);
    buttons.forEach(btn=>btn.setAttribute("aria-pressed",String(Number(btn.dataset.b)===b)));
    pulse.setAttribute("aria-pressed",String(perturbed));
    pulse.textContent=perturbed?"把 a 调回 2":"给 a 加 0.01";
  }
  for(const button of buttons) button.addEventListener("click",()=>{
    b=Number(button.dataset.b);
    perturbed=false;
    render(true);
  });
  pulse.addEventListener("click",()=>{perturbed=!perturbed;render(true);});
  window.addEventListener("resize",()=>render());
  if(typeof ResizeObserver==="function") new ResizeObserver(()=>render()).observe(svg);
  render();
}

const root = document.getElementById("bp-flow");
const explanation = document.querySelector("#lesson-5 .bp-explanation");
function describe(selection, {before,after}) {
  const grads = before.params.map(x => signed(x.grad)).join("、");
  const phases = [
    "A、B、C 各贡献 10、20、50。预测 80，目标 "+selection.target+"，损失 "+fmt(before.loss.data)+"。",
    "预测的梯度是 "+signed(before.prediction.grad)+"。分别乘 1、2、5，得到 "+grads+"。参数仍然都是 10。",
    "参数减去各自的梯度乘以 0.01。预测从 80 变为 "+fmt(after.prediction.data)+"，损失从 "+
      fmt(before.loss.data)+" 变为 "+fmt(after.loss.data)+"。"
  ];
  explanation.textContent=phases[selection.phase];
}
mountFlow(root, Lab.read("backprop"), state=>Lab.save("backprop",state), describe);
mountBranches(document.getElementById("bp-branches"));
const quiz=document.querySelector("#lesson-5 .quick-check");
for (const button of quiz.querySelectorAll("button")) {
  button.addEventListener("click",()=>{
    for (const b of quiz.querySelectorAll("button")) b.setAttribute("aria-pressed",String(b===button));
    quiz.querySelector("output").textContent=button.dataset.feedback;
  });
}
})();
