(() => {
  const root=document.getElementById('microgpt-l2-cell');
  const svg=root.querySelector('svg');
  const choices=Array.from(root.querySelectorAll('[data-prefix]'));
  const knobs=Array.from(root.querySelectorAll('input'));
  const labels=root.querySelectorAll('[data-weight]');
  const live=root.querySelector('[data-announcement]');
  const options=choices.map(b=>b.dataset.prefix);
  const color=['var(--viz-series-1)','var(--viz-series-2)'];
  const neutral='color-mix(in srgb,var(--foreground) 44%,var(--background))';
  const strong='color-mix(in srgb,var(--foreground) 73%,var(--background))';
  const paper='var(--background)';
  const sign=v=>v>0?'+'+v:v<0?'−'+Math.abs(v):'0';
  let prefix='em', weights=[1,2], width=0;
  const el=(tag,attrs={},s='')=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,val] of Object.entries(attrs)) n.setAttribute(key,String(val));
    if(s!=='') n.textContent=s;
    svg.append(n);
    return n;
  };
  const label=(x,y,s,cls='')=>el('text',{x,y,class:cls},s);
  const line=(d,stroke,w=1.6)=>el('path',{d,stroke,'stroke-width':w,class:'signal'});
  const arrow=(x,y,stroke)=>line('M'+(x-6)+' '+(y-4)+' L'+x+' '+y+' l-6 4',stroke);
  let nodes=[];
  function layout() {
    width=Math.max(280,Math.round(svg.getBoundingClientRect().width));
    svg.setAttribute('viewBox','0 0 '+width+' 192');
    svg.replaceChildren();
    const compact=width<410;
    const left=compact?40:58, mid=Math.round(width*.532), right=width-(compact?27:42);
    const r=compact?22:26, cy=97, x0=left+28, x1=mid-r-10;
    const turn=x0+(x1-x0)*.68;
    nodes=[0,1].map(i=>{
      const y=i?151:51, end=cy+(i?10:-10);
      const wire=line('M'+x0+' '+y+' H'+(turn-10)+' Q'+turn+' '+y+' '+turn+' '+(y+(i?-10:10))+' V'+(end+(i?10:-10))+' Q'+turn+' '+end+' '+(turn+10)+' '+end+' H'+x1,color[i]);
      const head=arrow(x1,end,color[i]);
      label(left,y-35,i?(compact?'第二位是 m':'第二个字母是 m'):'首字母是 e');
      const face=i?el('rect',{x:left-19,y:y-19,width:38,height:38,rx:7}):el('circle',{cx:left,cy:y,r:20});
      face.setAttribute('stroke-width','1.5');
      const val=label(left,y,'','cell-value');
      const contribution=label((x0+turn)/2,y+(i?18:-18),'','cell-effect');
      return {wire,head,face,val,contribution};
    });
    label(mid,cy-r-18,'加总');
    el('circle',{cx:mid,cy,r,fill:paper,stroke:strong,'stroke-width':1.5});
    const sum=label(mid,cy,'','cell-value');
    const from=mid+r+9,end=right-r-9;
    line('M'+from+' '+cy+' H'+end,strong);
    arrow(end,cy,strong);
    label((from+end)/2,cy-18,'ReLU');
    label((from+end)/2,cy+18,'负数归零');
    label(right,cy-r-18,'输出');
    const out=el('circle',{cx:right,cy,r,stroke:strong,'stroke-width':1.5});
    const outVal=label(right,cy,'','cell-value');
    nodes.push({sum,out,outVal});
    draw();
  }
  function draw() {
    const x=[Number(prefix[0]==='e'),Number(prefix[1]==='m')];
    const parts=x.map((v,i)=>v*weights[i]);
    const total=parts[0]+parts[1],answer=Math.max(0,total);
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.prefix===prefix)));
    x.forEach((value,i)=>{
      const n=nodes[i], active=parts[i]!==0;
      const hue=active?color[i]:neutral;
      labels[i].textContent=sign(weights[i]);
      if(knobs[i].valueAsNumber!==weights[i]) knobs[i].value=String(weights[i]);
      n.val.textContent=String(value);
      n.face.setAttribute('stroke',value?color[i]:neutral);
      n.face.setAttribute('fill',value?'color-mix(in srgb,'+color[i]+' 14%,'+paper+')':paper);
      n.contribution.textContent=sign(parts[i]);
      n.wire.setAttribute('stroke',hue);
      n.head.setAttribute('stroke',hue);
      n.wire.setAttribute('stroke-width',String(1.4+.66*Math.abs(parts[i])));
      n.wire.setAttribute('stroke-dasharray',active?'none':'3 5');
    });
    const {sum,out,outVal}=nodes[2];
    sum.textContent=total<0?sign(total):String(total);
    outVal.textContent=String(answer);
    out.setAttribute('fill',answer>0?'color-mix(in srgb,var(--viz-series-1) 15%,var(--background))':paper);
    const text=prefix+'，两项输入为 '+x.join(' 和 ')+'，分别贡献 '+parts.join(' 和 ')+'，加总 '+total+'，输出 '+answer;
    live.textContent=text;
    svg.setAttribute('aria-label',text);
  }
  function restore(state) {
    const previous=state;
    prefix=options.includes(previous?.prefix)?previous.prefix:'em';
    weights=[1,2].map((v,i)=>{
      const n=previous?.weights?.[i];
      return Number.isInteger(n)&&Math.abs(n)<=4?n:v;
    });
    if(nodes.length) draw();
  }
  function save() {
    Lab.save('neuron',{prefix,weights:weights.slice()});
  }
  choices.forEach(b=>b.addEventListener('click',()=>{prefix=b.dataset.prefix;draw();save();}));
  knobs.forEach((input,i)=>{
    input.addEventListener('input',()=>{weights[i]=input.valueAsNumber;draw();});
    input.addEventListener('change',save);
  });
  restore(Lab.read('neuron'));
  layout();

  if(typeof ResizeObserver==='function') {
    new ResizeObserver(()=>{if(Math.max(280,Math.round(svg.getBoundingClientRect().width))!==width)layout();}).observe(svg);
  } else window.addEventListener('resize',layout);
})();
