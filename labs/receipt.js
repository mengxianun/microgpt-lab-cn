// Use the same computation graph as the main lesson, with quantities 2 and 3.
(() => {
  "use strict";
  const engine = lessonEngine([2, 3]);
  const names = ["A", "B"];
  const prices = [5, 10];
  const target = 60;
  const root = document.getElementById("receipt-map");
  const out = root.querySelector(".rm-equations");
  const controls = [...root.querySelectorAll("button")];
  const options = {page:[0,1,2,3], param:[0,1], h:[.01,1,.1,.001], rate:[.01,.05,.1,.5]};
  const saved = Lab.read("receipt");
  const state = {};
  for (const [key, values] of Object.entries(options)) {
    state[key] = values.includes(saved?.[key]) ? saved[key] : values[0];
  }

  const fmt=x=>String(Number(x.toFixed(7))).replace("-","−");
  function block(tag,cls,content) {
    const e=document.createElement(tag);
    e.className=cls;
    if(content!==undefined)e.textContent=content;
    return e;
  }
  function row(title,...parts){
    const figure=block("div","rm-line");
    const math=block("div","rm-math");
    const summary=[];
    for(const p of parts){
      if(typeof p==="string"){
        math.append(block("span","rm-op",p));
        summary.push(p);
      }else{
        const [v,name,tone=0]=p;
        const group=block("span","rm-part");
        group.dataset.tone=tone;
        group.append(block("span","rm-num",v),block("span","rm-tag",name));
        math.append(group);
        summary.push(name+" "+v);
      }
    }
    math.setAttribute("role","img");
    math.setAttribute("aria-label",summary.join(" "));
    figure.append(block("div","rm-title",title),math);
    out.append(figure);
  }

  function render() {
    const {page, param, h, rate} = state;
    root.querySelector(".rm-probe").hidden = page !== 1;
    root.querySelector(".rm-rate").hidden = page !== 3;
    controls.forEach(button => {
      const [key, value] = Object.entries(button.dataset)[0];
      button.setAttribute("aria-pressed", String(Number(value) === state[key]));
    });
    const {before, after} = engine.oneStep(target, prices, rate);
    const [a, b] = before.params;
    const [cups, sandwiches] = engine.coefficients;
    const y = before.prediction, loss = before.loss.data;
    out.replaceChildren();
    let message;
    if (page === 0) {
      row("① 前向传播 · 估算总额", [cups,"杯数",3],"×",[fmt(a.data),"单价 A"],"+",
        [sandwiches,"个数",3],"×",[fmt(b.data),"单价 B"],"=",[fmt(y.data),"预测",2]);
      row("② 预测与实际相差多少", [fmt(y.data),"预测",2],"−",[target,"目标",3],"=",
        [fmt(before.error.data),"误差",1]);
      row("③ 半平方损失", ["½","系数",3],"×",["("+fmt(before.error.data)+")²","误差平方",1],
        "=",[fmt(loss),"损失",2]);
      message = "少估了 20 元，损失是 200。点「变化率」，试着把咖啡的单价提高一分钱。";
    } else if (page === 1) {
      const key = names[param];
      const trial = prices.map((x, i) => engine.value(i === param ? x + h : x));
      const test = engine.forward(trial, target);
      const change = test.loss.data - loss;
      const slope = change / h;
      row("① "+key+" 单价微调 · 另一项固定", [fmt(prices[param]),"原价"],"→",
        [fmt(trial[param].data),"试探价"],"→",[fmt(test.prediction.data),"预测总额",2]);
      row("② 损失的平均变化率", [fmt(change),"损失变化",1],"÷",[fmt(h),"单价变化"],
        "=",[fmt(slope),"平均变化率",2]);
      row("③ 试探幅度趋近 0 时", [fmt(slope),"平均变化率",2],"→",
        [fmt(before.params[param].grad),"对 "+key+" 的偏导",1]);
      message = key+" 增加 "+fmt(h)+" 元，总额增加 "+fmt(test.prediction.data-y.data)+
        " 元。损失从 "+fmt(loss)+" 降到 "+fmt(test.loss.data)+"。试探只用来核对偏导，单价还没有更新。";
    } else if (page === 2) {
      before.params.forEach((p,i) => {
        row((i===0?"①":"②")+" 沿 "+names[i]+" 的路线反传", [fmt(y.grad),"损失对预测的导数",1],
          "×",[engine.coefficients[i],i===0?"杯数":"个数",3],"=",[fmt(p.grad),names[i]+" 的偏导",2]);
      });
      row("③ 按 A、B 的顺序排在一起", ["∇L","损失梯度",3],"=",
        ["("+fmt(a.grad)+", "+fmt(b.grad)+")","两个偏导组成的向量",2]);
      message = "两条路线共用同一个 −20。三明治有 3 个，单价微调相同的金额时，它对总额的影响更大。";
    } else {
      before.params.forEach((p,i) => {
        row(i===0?"① 调整咖啡单价":"② 同步调整三明治单价", [fmt(p.data),"原 "+names[i]],"−",
          [fmt(rate),"学习率",3],"×",["("+fmt(p.grad)+")",names[i]+" 的偏导",1],
          "=",[fmt(after.params[i].data),"新 "+names[i],2]);
      });
      row("③ 用新参数再算一遍", [fmt(after.prediction.data),"新预测",2],"→",
        [fmt(after.error.data),"新误差",1],"→",[fmt(after.loss.data),"新损失",2]);
      message = "从原价同时更新一步，损失从 "+fmt(loss)+(after.loss.data>loss?" 升到 ":" 降到 ")+
        fmt(after.loss.data)+"。"+(after.loss.data>loss?"步子太大，预测比原来离 60 更远了。":
        after.error.data>0?"预测越过了 60，但比原来更接近目标。":"预测正在接近 60 元。");
    }
    out.append(block("p","rm-caption",message));
  }

  controls.forEach(button => button.addEventListener("click", () => {
    const [key, value] = Object.entries(button.dataset)[0];
    state[key] = Number(value);
    render();
    Lab.save("receipt", state);
  }));
  render();

  const estimate = document.getElementById("estimate");
  function compare() {
    const price = estimate.valueAsNumber;
    const error = price - 100;
    document.getElementById("estimate-value").textContent = price;
    document.getElementById("signed-error").textContent = (error > 0 ? "+" : "") + fmt(error);
    document.getElementById("absolute-error").textContent = fmt(Math.abs(error));
    document.getElementById("squared-error").textContent = fmt(error ** 2);
    document.getElementById("half-error").textContent = fmt(error ** 2 / 2);
  }
  estimate.addEventListener("input", compare);
  compare();
})();
