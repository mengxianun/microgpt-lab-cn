(() => {
  "use strict";
  const root = document.getElementById("mg-first-lesson");
  const find = part => root.querySelector('[data-part="'+part+'"]');
  const buttons = Array.from(root.querySelectorAll("[data-practice]"));
  const fills = root.querySelectorAll(".mg-fill");
  const numbers = root.querySelectorAll(".mg-num");
  const names = ["emma","emily"], alphabet = "abcdefghijklmnopqrstuvwxyz";
  const N = 60, V = 27, D = 16, boundary = 26;
  const array = n => new Float64Array(n);
  function softmax(x) {
    const peak = Math.max(...x);
    const p = x.map(a => Math.exp(a-peak));
    const sum = p.reduce((s,t) => s+t,0);
    return p.map(a => a/sum);
  }
  function tinyModel(seed=23) {
    function uniform() {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      return (seed+0.5)/4294967296;
    }
    const params=array(4192), grads=array(4192), mean=array(4192), square=array(4192);
    for(let j=0;j<params.length;j++)
      params[j]=.08*Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
    let used=0;
    const matrix=(rows,cols) => {
      const start=used;
      used+=rows*cols;
      return {start,rows,cols};
    };
    const letters=matrix(V,D), positions=matrix(16,D), readout=matrix(V,D);
    const wq=matrix(D,D), wk=matrix(D,D), wv=matrix(D,D), wo=matrix(D,D);
    const up=matrix(4*D,D), down=matrix(D,4*D);
    if(used!==params.length) throw new Error("Invalid parameter layout");
    const vector = n => ({v:array(n),g:array(n)});
    let tape;
    function linear(w,x) {
      const y=vector(w.rows);
      for(let r=0,k=w.start;r<w.rows;r++) {
        let s=0;
        for(let j=0;j<w.cols;j++) s+=params[k++]*x.v[j];
        y.v[r]=s;
      }
      if(tape) tape.push(()=>{
        for(let r=0,k=w.start;r<w.rows;r++) {
          const g=y.g[r];
          for(let j=0;j<w.cols;j++,k++) {
            grads[k]+=g*x.v[j];
            x.g[j]+=g*params[k];
          }
        }
      });
      return y;
    }
    function embed(id,t) {
      const a=letters.start+id*D,b=positions.start+t*D,y=vector(D);
      for(let j=0;j<D;j++) y.v[j]=params[a+j]+params[b+j];
      if(tape) tape.push(()=>{
        for(let j=0;j<D;j++) {grads[a+j]+=y.g[j];grads[b+j]+=y.g[j];}
      });
      return y;
    }
    function norm(x) {
      const y=vector(D);
      const inv=1/Math.sqrt(1e-5+x.v.reduce((s,t)=>s+t*t,0)/D);
      for(let j=0;j<D;j++) y.v[j]=x.v[j]*inv;
      if(tape) tape.push(()=>{
        let z=0;
        for(let j=0;j<D;j++) z+=y.v[j]*y.g[j];
        for(let j=0;j<D;j++) x.g[j]+=inv*(y.g[j]-y.v[j]*z/D);
      });
      return y;
    }
    function add(a,b) {
      const y=vector(D);
      for(let j=0;j<D;j++) y.v[j]=a.v[j]+b.v[j];
      if(tape) tape.push(()=>{
        for(let j=0;j<D;j++) {a.g[j]+=y.g[j];b.g[j]+=y.g[j];}
      });
      return y;
    }
    function relu(x) {
      const y=vector(x.v.length);
      for(let j=0;j<x.v.length;j++) y.v[j]=Math.max(0,x.v[j]);
      if(tape) tape.push(()=>{
        for(let j=0;j<x.v.length;j++) if(x.v[j]>0) x.g[j]+=y.g[j];
      });
      return y;
    }
    function attend(q,keys,values) {
      const size=keys.length,y=vector(D);
      for(let h=0;h<D;h+=4) {
        const scores=array(size);
        for(let t=0;t<size;t++)
          for(let j=h;j<h+4;j++) scores[t]+=q.v[j]*keys[t].v[j]/2;
        const p=softmax(scores);
        for(let t=0;t<size;t++)
          for(let j=h;j<h+4;j++) y.v[j]+=p[t]*values[t].v[j];
        if(tape) tape.push(()=>{
          for(let t=0;t<size;t++) {
            let d=0;
            for(let j=h;j<h+4;j++) {
              values[t].g[j]+=p[t]*y.g[j];
              d+=y.g[j]*(values[t].v[j]-y.v[j]);
            }
            d*=p[t]/2;
            for(let j=h;j<h+4;j++) {
              keys[t].g[j]+=d*q.v[j];
              q.g[j]+=d*keys[t].v[j];
            }
          }
        });
      }
      return y;
    }
    function forward(word,train=false) {
      tape=train?[]:null;
      const keys=[],values=[];
      let p,loss=0;
      for(let t=0;t<=word.length;t++) {
        const id=t===0?boundary:alphabet.indexOf(word[t-1]);
        const x=norm(embed(id,t)),z=norm(x);
        const q=linear(wq,z);
        keys.push(linear(wk,z));
        values.push(linear(wv,z));
        if(!train && t<word.length) continue;
        const a=add(x,linear(wo,attend(q,keys,values)));
        const b=add(a,linear(down,relu(linear(up,norm(a)))));
        const scores=linear(readout,b);
        p=softmax(scores.v);
        if(train) {
          const target=t===word.length?boundary:alphabet.indexOf(word[t]);
          loss-=Math.log(p[target])/(word.length+1);
          for(let j=0;j<V;j++) scores.g[j]=(p[j]-Number(j===target))/(word.length+1);
        }
      }
      if(train) {
        grads.fill(0);
        for(let j=tape.length-1;j>=0;j--) tape[j]();
        tape=null;
      }
      return {p,loss};
    }
    function step(word,t) {
      const {loss}=forward(word,true);
      const lr=.01*(1-(t-1)/N),c1=1-.85**t,c2=1-.99**t;
      for(let j=0;j<params.length;j++) {
        const g=grads[j];
        mean[j]=.85*mean[j]+.15*g;
        square[j]=.99*square[j]+.01*g*g;
        params[j]-=lr*(mean[j]/c1)/(Math.sqrt(square[j]/c2)+1e-8);
      }
      return loss;
    }
    function sample() {
      let word="em";
      while(word.length<16) {
        const p=forward(word).p;
        let u=Math.random(),i=0;
        while(i<boundary && u>=p[i]) {u-=p[i];i++;}
        if(i===boundary) break;
        word+=alphabet[i];
      }
      return word;
    }
    return {step, sample, predict:()=>forward("em").p};
  }
  const target=find("target"),rest=find("rest"),counter=find("counter");
  const caption=find("caption"),status=find("status"),generate=find("generate"),samples=find("samples");
  const color=c=>c==="m"?"var(--ink1)":c==="i"?"var(--ink2)":"var(--muted-foreground)";
  const wordAt=(mode,t)=>names[mode===2?(t-1)%2:mode];
  let model,mode=-1,count=0,timer=null,output=[];
  function view() {
    const p=model.predict();
    const shares=[p[12],p[8],Math.max(0,1-p[12]-p[8])];
    shares.forEach((prob,j)=>{
      fills[j].style.width=(100*prob)+"%";
      numbers[j].textContent=(prob<.0005?"<0.1":prob>.9995?">99.9":(100*prob).toFixed(1))+"%";
    });
    buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(mode===j)));
    const word=mode<0?"em?":wordAt(mode,1);
    target.textContent=word[2];
    target.style.setProperty("--mg-color",color(word[2]));
    rest.textContent=word.slice(3);
    find("both").hidden=mode!==2;
    caption.textContent=mode<0?"练习前":"练习材料";
    counter.textContent="已练 "+count+" / "+N+" 次";
    generate.disabled=timer!==null;
    if(timer===null) status.textContent=counter.textContent+"，m 的概率 "+numbers[0].textContent+"，i 的概率 "+numbers[1].textContent;
  }
  function showNames() {
    samples.replaceChildren();
    output.forEach((word,k)=>{
      const span=document.createElement("span");
      span.className="mg-sample";
      span.style.animationDelay=(k*.10)+"s";
      span.textContent="em";
      if(word.length>2) {
        const mark=document.createElement("b");
        mark.style.setProperty("--mg-color",color(word[2]));
        mark.textContent=word[2];
        span.append(mark,word.slice(3));
      }
      samples.append(span);
    });
  }
  function save() {
    Lab.save('learn',{version:1,mode,output});
  }
  function advance() {
    count++;
    model.step(wordAt(mode,count),count);
  }
  function begin(index,animate) {
    clearTimeout(timer);
    timer=null;
    mode=index;
    model=tinyModel();
    count=0;
    output=[];
    showNames();
    if(mode<0) {view();return;}
    if(!animate) {
      while(count<N) advance();
      view();
      return;
    }
    if(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      while(count<N) advance();
      view();save();
      return;
    }
    function tick() {
      advance();
      timer=count===N?null:setTimeout(tick,count===1?680:count<12?145:count<26?80:32);
      view();
      if(count===N) save();
    }
    timer=setTimeout(tick,300);
    view();
  }
  buttons.forEach((button,j)=>button.addEventListener("click",()=>begin(j,true)));
  generate.addEventListener("click",()=>{
    if(timer!==null) return;
    output=Array.from({length:4},()=>model.sample());
    showNames();save();
  });
  find("untrain").addEventListener("click",()=>{begin(-1,false);save();});
  function restore(state) {
    const s=state;
    const ok=s?.version===1 && [-1,0,1,2].includes(s.mode);
    begin(ok?s.mode:-1,false);
    if(ok && Array.isArray(s.output) && s.output.length===4 && s.output.every(w=>typeof w==="string" && /^em[a-z]{0,14}$/.test(w))) {
      output=s.output.slice();
      showNames();
    }
  }
  restore(Lab.read('learn'));

})();
