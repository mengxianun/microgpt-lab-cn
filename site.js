"use strict";
// Only experiment settings live in the browser. Storage can be disabled.
const Lab = {
  read(id) {
    try { return JSON.parse(localStorage.getItem("microgpt-cn:v1:"+id)); }
    catch { return null; }
  },
  save(id,state) {
    try { localStorage.setItem("microgpt-cn:v1:"+id,JSON.stringify(state)); }
    catch { /* An offline file or private window may not allow persistence. */ }
  },
  svg(host,tag,attrs,text="") {
    const node = document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [key,val] of Object.entries(attrs)) node.setAttribute(key,String(val));
    if(text) node.textContent = text;
    return host.appendChild(node);
  }
};
(() => {
  const chapters=[...document.querySelectorAll("article")];
  const menu=[...document.querySelectorAll("nav a")];
  const back=document.getElementById("prev"), next=document.getElementById("next");
  function navigate(focus=false) {
    if(location.hash==="#reading" && focus) return;
    const i=Math.max(0,chapters.findIndex(a=>"#"+a.id===location.hash));
    chapters.forEach((a,k)=>{
      a.hidden=k!==i;
      if(k===i) menu[k].setAttribute("aria-current","page");
      else menu[k].removeAttribute("aria-current");
    });
    back.hidden=i===0;
    if(i>0) {
      back.href=menu[i-1].hash;
      back.textContent="← "+menu[i-1].textContent.slice(2);
    }
    next.href=menu[i+1]?.hash || "#lesson-1";
    next.textContent=i+1===chapters.length?"回到第一课 ↑":menu[i+1].textContent.slice(2)+" →";
    document.title=chapters[i].querySelector("h1").textContent+" · 微型 GPT 实验室";
    if(focus) document.getElementById("reading").focus({preventScroll:true});
    window.scrollTo(0,0);
    requestAnimationFrame(()=>window.dispatchEvent(new Event("resize")));
  }
  navigate();
  window.addEventListener("hashchange",()=>navigate(true));
  window.addEventListener("load",()=>{ if(location.hash!=="#reading") window.scrollTo(0,0); });

  const host=document.getElementById("connections");
  const tabs=Array.from(document.querySelectorAll("[data-count]"));
  let selection=0;
  function drawConnections() {
    const w=host.clientWidth;
    if(!w)return;
    host.setAttribute("viewBox","0 0 "+w+" 216");
    host.replaceChildren();
    const make=(type,attrs,text)=>Lab.svg(host,type,attrs,text);
    const layers=[3,5,2].map((n,i)=>Array.from({length:n},(_,j)=>({
      x:35+i*(w/2-35), y:96+(j-(n-1)/2)*36
    })));
    const colors=["var(--viz-series-1)","var(--viz-series-2)"];
    for(let k=0;k<2;k++){
      const active=selection===2||selection===k;
      for(const a of layers[k]) for(const b of layers[k+1]){
        make("line",{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:active?colors[k]:"var(--border)","stroke-width":active?1.65:1,"stroke-opacity":active ? 0.87 : 0.65});
      }
    }
    layers.forEach((group,i)=>{
      for(const a of group) make("circle",{cx:a.x,cy:a.y,r:9,stroke:"var(--foreground)","stroke-width":1.6,fill:"var(--background)"});
      make("text",{x:group[0].x,y:204,"text-anchor":"middle","font-size":13,fill:"var(--foreground)"},["输入 3","隐藏 5","输出 2"][i]);
    });
    tabs.forEach((t,k)=>t.setAttribute("aria-pressed",String(k===selection)));
    document.getElementById("edge-count").textContent=[
      "第一段有 3 × 5 = 15 个权重。","第二段有 5 × 2 = 10 个权重。","共 15 + 10 = 25 个权重，没有偏置。"
    ][selection];
  }
  tabs.forEach((t,i)=>t.addEventListener("click",()=>{selection=i;drawConnections();}));
  window.addEventListener("resize",drawConnections);
  if(typeof ResizeObserver==="function") new ResizeObserver(drawConnections).observe(host);
  drawConnections();
})();
