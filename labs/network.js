(() => {
  "use strict";
  const root=document.getElementById("names-two-detect");
  const pick=selector=>root.querySelector(selector);
  const buttons=Array.from(root.querySelectorAll("[data-pair]"));
  const svg=pick(".nt-diagram"),gate=pick("input"),control=pick("[data-control]");
  const progress=pick("[data-progress]"),live=pick("[data-live]");
  const palette=["var(--viz-series-1)","var(--viz-series-2)"];
  const paper="var(--background)",ink="var(--foreground)",edge="var(--edge)",thin="var(--thin)";
  const mix=(tint,n)=>"color-mix(in srgb,"+tint+" "+n+"%,"+paper+")";
  const showNumber=n=>n<0?"−"+Math.abs(n):String(n);
  const motion=()=>!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let pair="am",relu=true,net,view,width=0,elapsed=1,request=null,paused=false,then=0,duration=6700;
  function calculate(pair,on) {
    const input=[Number(pair[0]==="e"),Number(pair[1]==="m")];
    const raw=[input[0]-input[1],input[1]-input[0]];
    const hidden=raw.map(x=>on?Math.max(0,x):x);
    const output=hidden[0]+hidden[1];
    const target=Number((pair[0]!=="e")!==(pair[1]!=="m"));
    return {input,raw,hidden,output,target};
  }
  function element(tag,attributes,content="") {
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    Object.entries(attributes).forEach(([key,value])=>el.setAttribute(key,String(value)));
    if(content!=="") el.textContent=content;
    svg.append(el);
    return el;
  }
  const label=(x,y,text,kind="")=>element("text",{x,y,class:kind},text);
  const drawPath=(d,color,weight=1.5)=>element("path",{d,fill:"none",stroke:color,"stroke-width":weight});
  function wire(x,y,u,v,tint,neg,fraction) {
    const dx=u-x,dy=v-y;
    const shaft=drawPath("M"+x+" "+y+" L"+u+" "+v,tint,1.8);
    if(neg) shaft.setAttribute("stroke-dasharray","5 5");
    const head=drawPath("M-6 -3.6 L0 0 L-6 3.6",tint,1.8);
    head.setAttribute("transform","translate("+u+" "+v+") rotate("+(Math.atan2(dy,dx)*180/Math.PI)+")");
    const tx=x+dx*fraction,ty=y+dy*fraction;
    element("rect",{x:tx-12,y:ty-9,width:24,height:18,rx:4,fill:paper});
    label(tx,ty,neg?"−1":"+1","nt-weight");
    return {x,y,dx,dy,tint,shaft,head};
  }
  function layout() {
    width=Math.max(280,Math.round(svg.getBoundingClientRect().width));
    svg.setAttribute("viewBox","0 0 "+width+" 294");
    svg.replaceChildren();
    const slim=width<410;
    const L=Math.max(33,Math.min(76,width*.115));
    const M=Math.round(width*.528),R=width-Math.max(30,Math.min(72,width*.102));
    const half=Math.min(69,Math.max(41,width*.14)),r=slim?17:21;
    const ys=[88,232],center=160;
    const wires=[],inputs=[],units=[];
    label(L,14,"输入层","nt-layer");
    label(M,14,"隐藏层","nt-layer");
    label(R,14,"输出层","nt-layer");
    for(let i=0;i<2;i++){
      const y=ys[i],side=i===0?1:-1;
      wires.push(wire(L+r+6,y,M-half-6,y,palette[i],false,.43));
      wires.push(wire(L+r*.65+6,y+side*(r*.73+5),M-half-6,ys[1-i]-side*13,palette[i],true,.27));
    }
    for(let i=0;i<2;i++) {
      wires.push(wire(M+half+6,ys[i],R-r-7,center+(i?8:-8),edge,false,.29));
    }
    for(let i=0;i<2;i++) {
      const y=ys[i];
      label(L,i===0?y-39:y+37,i===0?"首位是 e":"次位是 m","nt-detail");
      const circle=element("circle",{cx:L,cy:y,r,fill:paper,stroke:palette[i],"stroke-width":1.7});
      inputs.push({circle,num:label(L,y,"","nt-value")});
      label(M,y-44,"神经元 "+(i===0?"A":"B"));
      element("rect",{x:M-half,y:y-29,width:2*half,height:58,rx:12,fill:paper,stroke:thin,"stroke-width":1.3});
      const patch=element("rect",{x:M+2,y:y-26,width:half-5,height:52,rx:9,fill:paper});
      const shift=half*.51;
      label(M-shift,y-13,"求和","nt-detail");
      const gateLabel=label(M+shift,y-13,"ReLU","nt-detail");
      drawPath("M"+(M-5)+" "+(y+10)+" h10 m-4 -4 l4 4 -4 4",edge,1.2);
      units.push({sum:label(M-shift,y+10,"","nt-value"),value:label(M+shift,y+10,"","nt-value"),gateLabel,patch});
    }
    label(R,center-r-17,"相加","nt-detail");
    const result=element("circle",{cx:R,cy:center,r:r+1,stroke:edge,"stroke-width":1.6,fill:paper});
    const out=label(R,center,"","nt-value"),goal=label(R,center+r+19,"","nt-detail");
    for(const w of wires) {
      w.dot=element("circle",{cx:w.x,cy:w.y,r:5.2,fill:w.tint,stroke:paper,"stroke-width":1.6,visibility:"hidden"});
    }
    view={wires,inputs,units,result,out,goal};
    render();
  }
  function outputDescription() {
    const list=data=>data.map(showNumber).join("、");
    return pair+"，输入 "+list(net.input)+"，加权和 "+list(net.raw)+"，"+(relu?"经过 ReLU":"直接传递")+" 得到 "+list(net.hidden)+"，输出 "+net.output+"，目标 "+net.target;
  }
  function render() {
    const t=elapsed;
    const {wires,inputs,units,result,out,goal}=view;
    const a=t>=.38, b=t>=.59, c=t>=.93;
    inputs.forEach(({circle,num},i)=>{
      circle.setAttribute("fill",net.input[i]?mix(palette[i],18):paper);
      num.textContent=showNumber(net.input[i]);
      units[i].sum.textContent=a?showNumber(net.raw[i]):"·";
      units[i].value.textContent=b?showNumber(net.hidden[i]):"·";
      units[i].gateLabel.textContent=relu?"ReLU":"直通";
      units[i].patch.setAttribute("fill",b&&net.hidden[i]!==0?mix(palette[i],16):mix(ink,4));
    });
    goal.textContent="目标 "+net.target;
    out.textContent=c?String(net.output):"·";
    result.setAttribute("fill",c?mix(net.output===net.target?"var(--green)":"var(--orange)",16):paper);
    for(let j=0;j<wires.length;j++) {
      const w=wires[j],first=j<4,source=first?net.input[Math.floor(j/2)]:net.hidden[j-4];
      const s=first?(t-.10)/.28:(t-.69)/.24;
      const active=source!==0&&(first||b);
      w.shaft.setAttribute("stroke",active?w.tint:thin);
      w.head.setAttribute("stroke",active?w.tint:thin);
      if(s>=0&&s<=1&&motion()){
        w.dot.setAttribute("visibility","visible");
        w.dot.setAttribute("fill",active?w.tint:paper);
        w.dot.setAttribute("stroke",active?paper:edge);
        w.dot.setAttribute("cx",w.x+s*w.dx);
        w.dot.setAttribute("cy",w.y+s*w.dy);
      } else w.dot.setAttribute("visibility","hidden");
    }
    const step=!a?"输入乘以权重":!b?"两路分别求和":t<.69?(relu?"ReLU 将负数变成 0":"保留原来的数值"):!c?"相加得到输出":net.output===net.target?"输出与目标一致":"输出与目标不同";
    if(progress.textContent!==step) progress.textContent=step;
    if(t===1){
      svg.setAttribute("aria-label",outputDescription());
      if(live.textContent!==outputDescription()) live.textContent=outputDescription();
    }
  }
  function stop() {
    if(request!==null) cancelAnimationFrame(request);
    request=null;paused=false;
    control.textContent="慢放一遍";
  }
  function frame(now) {
    if(then) elapsed=Math.min(1,elapsed+Math.max(0,now-then)/duration);
    then=now;
    render();
    if(elapsed>=1) stop();
    else request=requestAnimationFrame(frame);
  }
  function play(ms,continueFrom=0) {
    stop();
    duration=ms;elapsed=continueFrom;then=0;
    control.textContent="暂停";
    render();
    request=requestAnimationFrame(frame);
  }
  function refresh(animate=false) {
    stop();
    net=calculate(pair,relu);
    gate.checked=relu;
    buttons.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.pair===pair)));
    if(!view) layout();
    if(animate&&motion()) play(1850);
    else {elapsed=1;render();}
  }
  function save() {
    Lab.save('network',{pair,relu});
  }
  function restore(data) {
    const s=data;
    const word=buttons.some(b=>b.dataset.pair===s?.pair)?s.pair:"am";
    const on=typeof s?.relu==="boolean"?s.relu:true;
    if(view&&pair===word&&relu===on)return;
    pair=word;relu=on;refresh();
  }
  buttons.forEach(btn=>btn.addEventListener("click",()=>{
    pair=btn.dataset.pair;refresh(true);save();
  }));
  gate.addEventListener("change",()=>{relu=gate.checked;refresh(true);save();});
  control.addEventListener("click",()=>{
    if(request!==null) {
      stop();paused=true;control.textContent="继续";
    } else if(paused) play(duration,elapsed);
    else play(6700);
  });
  restore(Lab.read('network'));

  function resize() {
    if(Math.max(280,Math.round(svg.getBoundingClientRect().width))!==width)layout();
  }
  if(typeof ResizeObserver==="function")new ResizeObserver(resize).observe(svg);
  else window.addEventListener("resize",resize);
})();
