(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const {dt,duration,positionError,termsAtEstimate}=Field;
  const {min,max,round,abs}=Math;
  const clamp=(x,a,b)=>max(a,min(b,x));
  const fmt=x=>(abs(x)<.005?0:x).toFixed(2).replace('-','−');
  const teal='#05736b',ink='#536879',paper='#f7f4ea',drift='#80649f';
  const sim=Field.createSession(),{history:hist,mode:run}=sim,{limit}=Field;
  // This counterfactual always receives uninterrupted self-motion. Keep
  // the same reference curve and scale when changing the live inputs.
  const reference=Field.create(), motionTrace=[reference.get().estimate];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play=$('#play'),clock=$('#clock'),details=$('#details'),surface=$('#surface');
  const chapters=all('[data-jump]'), axes=all('[data-axis]');
  let axis=axes.find(b=>b.getAttribute('aria-pressed')==='true').dataset.axis;
  let flat=false,playing=!reduced,resume=false;
  let scene,plot,speeds,view,cursor=null,held=null,stopAt=null;
  let raf=0,last=0,lag=0,visible=true;
  function restart(){
    stopAt=held=cursor=null;
    sim.restart();
  }
  function fit(c){
    const w=c.clientWidth,h=c.clientHeight,d=min(window.devicePixelRatio||1,2);
    c.width=round(w*d);c.height=round(h*d);
    const g=c.getContext('2d');
    g.setTransform(c.width/w,0,0,c.height/h,0,0);
    g.font=(w<410?10.5:12)+'px "Segoe UI",Arial,sans-serif';
    g.textBaseline='middle';g.lineCap='round';g.lineJoin='round';
    return {g,w,h};
  }
  function line(g,pts,color,width=1,dash=[]){
    g.beginPath();for(const p of pts)g.lineTo(...p);
    g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);
  }
  function point(g,x,y,r,color){
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);
    g.fillStyle=color;g.fill();g.strokeStyle=paper;g.lineWidth=1.15;g.stroke();
  }
  function text(g,label,x,y,align='center',color='#536c68'){
    g.textAlign=align;g.fillStyle=color;g.fillText(label,x,y);
  }
  function timeAxis({g,w,h},tNow){
    const {left,right}=margins(w);
    const X=t=>left+(w-left-right)*t/duration;
    const current=clamp(X(tNow),20,w-20);
    g.clearRect(0,0,w,h);
    for(let t=0;t<=duration;t+=5){
      line(g,[[X(t),6],[X(t),h-22]],'#25423924');
      if(abs(X(t)-current)>32 && (w>=245||t%10===0))
        text(g,t+' s',X(t),h-7);
    }
    line(g,[[X(tNow),6],[X(tNow),h-22]],'#183e3977');
    text(g,tNow.toFixed(1)+' s',current,h-7,'center',teal);
    return X;
  }
  function margins(w){
    return {left:w<390?24:33,right:w<390?13:15};
  }
  function fillGap(g,a,b,color){
    g.beginPath();
    for(const p of a)g.lineTo(...p);
    for(let i=b.length-1;i>=0;i--)g.lineTo(...b[i]);
    g.closePath();g.fillStyle=color;g.fill();
  }
  function speedPlot(s){
    const {g,w,h}=speeds,X=timeAxis(speeds,s.t);
    const Y=v=>6+(h-28)*(1-v);
    for(const v of [0,.5,1]){
      line(g,[[X(0),Y(v)],[X(duration),Y(v)]],v===0?'#325c503b':'#2542391b');
      if(v!==.5||h>=60)text(g,String(v),X(0)-6,Y(v),'right');
    }
    const actual=hist.map((p,i)=>[X(i*dt),Y(p.trueSpeed)]);
    // Break the line and the shading at each missing interval.
    let sensed=[];
    for(let i=0;i<=hist.length;i++){
      if(hist[i]?.motionSpeed!=null)sensed.push([actual[i][0],Y(hist[i].motionSpeed)]);
      else if(sensed.length){
        fillGap(g,sensed,actual.slice(i-sensed.length,i),drift+'35');
        line(g,sensed,drift,2);
        sensed=[];
      }
    }
    if(run.motion)point(g,X(s.t),Y(s.motionSpeed),3.7,drift);
    line(g,actual,ink,1.6,[4,3]);
    point(g,...actual.at(-1),3.1,ink);
    $('#true-speed').textContent=fmt(s.trueSpeed);
    $('#motion-speed').textContent=run.motion?fmt(s.motionSpeed):'Off';
  }
  function tracking(s){
    const {g,w,h}=plot,X=timeAxis(plot,s.t);
    const {frame}=sim;
    while(motionTrace.length<=frame)motionTrace.push(reference.advance({input:false}).estimate);
    const motion=[],estimate=[];
    let largest=0;
    for(let i=0;i<=frame;i++){
      const p=hist[i];
      const a=positionError(motionTrace[i],p.truth,axis);
      const b=positionError(p.estimate,p.truth,axis);
      motion.push(a);estimate.push(b);largest=max(largest,a,b);
    }
    // Keep a fixed scale for the normal run. Expand in coarse steps if a
    // user stimulus or extended loss of input sends the estimate farther.
    const nominal=axis==='y'?1.2:2.1;
    const hi=largest<=nominal?nominal:Math.ceil(largest*1.1);
    const Y=d=>6+(h-28)*(1-d/hi);
    const tick=[.2,.25,.5,1,2,2.5,5].find(v=>v*(h-28)/hi>=19)||5;
    for(let n=0;n*tick<=hi+1e-6;n++){
      const v=round(n*tick*100)/100;
      text(g,String(v),X(0)-6,Y(v),'right');
      line(g,[[X(0),Y(v)],[X(duration),Y(v)]],n===0?'#325c503b':'#2542391b');
    }
    const path=values=>values.map((value,i)=>[X(i*dt),Y(value)]);
    const baseline=path(motion),decoded=path(estimate);
    fillGap(g,decoded,[[X(0),Y(0)],[X(s.t),Y(0)]],teal+'1e');
    line(g,baseline,drift,1.8,[7,4]);
    line(g,decoded,teal,2.3);
    point(g,...baseline.at(-1),4,drift);
    point(g,...decoded.at(-1),4.2,teal);
    $('#pred').textContent=fmt(motion.at(-1));
    $('#est').textContent=fmt(estimate.at(-1));
  }
  function render(){
    const s=sim.state,manual=held||sim.stimulus();
    for(const key of ['motion','input']){
      const button=$('#'+key);
      if(button.getAttribute('aria-checked')!==String(run[key])){
        button.setAttribute('aria-checked',String(run[key]));
      }
    }
    if(!run.input)cursor=held=stopAt=null;
    surface.setAttribute('aria-disabled',String(!run.input));
    surface.style.cursor=run.input?'crosshair':'default';
    const terms=termsAtEstimate(s);
    for(const [key,value] of Object.entries(terms))$('#'+key).textContent=fmt(value);
    Surface.draw(scene,view,s,hist,cursor,-terms.leak);
    speedPlot(s);tracking(s);
    clock.value=s.t;
    clock.style.setProperty('--at',100*s.t/duration+'%');
    const phase=min(3,Math.floor(s.t/5));
    chapters.forEach((b,i)=>i===phase?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    clock.setAttribute('aria-valuetext',s.t.toFixed(1)+' seconds');
    $('#hint').textContent=!run.input?'External input off'
      :manual?'Manual input · '+fmt(manual.x)+', '+fmt(manual.y)
      :s.t<5?'Drag for input before 5 s':'Drag to move the input';
  }
  function resize(){
    scene=fit(surface);plot=fit($('#history'));speeds=fit($('#speed'));
    const rect=surface.getBoundingClientRect();
    const overlap=$('.lead').getBoundingClientRect().bottom-rect.top;
    const header=overlap>1?{
      height:overlap,
      left:$('#title').getBoundingClientRect().right-rect.left+12,
      right:$('.switches').getBoundingClientRect().left-rect.left-12
    }:null;
    view=Surface.project(scene.w,scene.h,flat,header);
    render();
  }
  function next(now){
    raf=0;
    if(!playing||!visible||document.hidden)return;
    if(last)lag+=min(.12,(now-last)/1000);
    last=now;
    let changed=false;
    while(lag>=dt) {
      if(sim.frame===limit){
        if(lag<.95)break;
        restart();lag=0;changed=true;break;
      }
      sim.advance(held);lag-=dt;changed=true;
      if(stopAt!=null && sim.frame>=stopAt && !held) {stopAt=null;playing=false;sync();break}
    }
    if(changed)render();
    if(playing)raf=requestAnimationFrame(next);
  }
  function sync(){
    cancelAnimationFrame(raf);last=0;lag=0;
    play.classList.toggle('paused',!playing);
    play.setAttribute('aria-label',playing?'Pause':'Play');
    if(playing&&visible&&!document.hidden)raf=requestAnimationFrame(next);
  }
  function pauseAt(t){
    stopAt=cursor=held=null;playing=false;sync();sim.seek(t/dt);render();
  }
  for(const button of axes)button.onclick=()=>{
    axis=button.dataset.axis;
    axes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axis===axis)));
    tracking(sim.state);
  };
  chapters.forEach(b=>b.onclick=()=>pauseAt(Number(b.dataset.jump)));
  for(const key of ['motion','input']){
    $('#'+key).onclick=()=>{
      sim.toggle(key);
      render();
    };
  }
  $('#view').onclick=()=>{
    flat=!flat;$('#view').setAttribute('aria-pressed',String(flat));
    $('#view span').textContent=flat?'Surface view':'Top view';cursor=null;resize();
  };
  play.onclick=()=>{
    stopAt=null;if(!playing&&sim.frame===limit){restart();render()}
    playing=!playing;sync();
  };
  $('#restart').onclick=()=>{restart();render();playing=true;sync()};
  clock.oninput=()=>pauseAt(clock.valueAsNumber);
  clock.onpointerdown=()=>{playing=false;sync()};
  for(const canvas of all('#history,#speed')){
    function scrub(e){
      const bounds=canvas.getBoundingClientRect();
      const {left,right}=margins(canvas.clientWidth);
      const dx=e.clientX-bounds.left-left;
      pauseAt(duration*clamp(dx/(bounds.width-left-right),0,1));
    }
    canvas.onpointerdown=e=>{if(e.button===0){canvas.setPointerCapture(e.pointerId);scrub(e)}};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))scrub(e)};
  }
  function locationOnPlane(e,bound){
    const b=surface.getBoundingClientRect(),[x,y]=view.invert(e.clientX-b.left,e.clientY-b.top);
    if(!bound&&(abs(x)>5||abs(y)>3.125))return null;
    return {x:clamp(x,-4.6,4.6),y:clamp(y,-2.82,2.82)};
  }
  function pulse(p){
    if(sim.frame===limit)restart();
    const end=sim.pulse(p,round(1.85/dt));
    if(!playing||stopAt!=null)stopAt=end;
    playing=true;sync();render();
  }
  surface.onpointerdown=e=>{
    if(!run.input||e.button!==0)return;
    const p=locationOnPlane(e,false);if(!p)return;
    surface.setPointerCapture(e.pointerId);pulse(p);cursor=held=p;
  };
  surface.onpointermove=e=>{
    if(!run.input)return;
    cursor=locationOnPlane(e,!!held);
    if(held)held=cursor;
    if(!playing)render();
  };
  surface.onlostpointercapture=()=>{
    if(!held)return;
    const p=held;cursor=held=null;
    if(sim.frame!==limit)pulse(p);
  };
  surface.onpointerleave=()=>{if(!held){cursor=null;if(!playing)render()}};
  surface.onkeydown=e=>{
    if(!run.input)return;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    const {x,y}=cursor||sim.state.estimate;
    if(d){cursor={x:clamp(x+.25*d[0],-4.6,4.6),y:clamp(y+.25*d[1],-2.82,2.82)};render()}
    else if(e.key==='Enter'||e.key===' ')pulse({x,y});
    else return;
    e.preventDefault();
  };
  $('#about').onclick=()=>{resume=playing;playing=false;sync();details.showModal();details.scrollTop=0};
  $('#close').onclick=()=>details.close();
  details.onclose=()=>{playing=resume;sync()};
  details.onclick=e=>{if(e.target===details&&!details.matches(':hover'))details.close()};
  document.addEventListener('visibilitychange',sync);
  resize();
  if(reduced)pauseAt(12.5);
  const ro=new ResizeObserver(resize);
  for(const el of all('.stage,.canvas-wrap'))ro.observe(el);
  new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync()}).observe($('.experiment'));
  sync();
})();
