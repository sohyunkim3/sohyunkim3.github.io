(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const {nx,ny,step,dt,tau,duration}=Field;
  const {min,max,round,abs}=Math;
  const clamp=(x,a,b)=>max(a,min(b,x));
  const fmt=x=>(abs(x)<.005?0:x).toFixed(2).replace('-','−');
  const teal='#05736b',orange='#bd541b',ink='#536879',paper='#f7f4ea',drift='#80649f';
  const modes={
    change:['Change','#65539b'],
    flow:['Advection','#3567a0'],
    leak:['Leak','#9c4945'],
    feedback:['Recurrent','#58772d'],
    cue:['Input',orange]
  };
  const sim=Field.create(), limit=round(duration/dt);
  // Cache a separate motion-only replay. It starts from the same field and
  // never receives a position cue or a manual stimulus.
  const reference=Field.create(), motionTrace=[reference.get().estimate];
  const run={motion:true,input:true},hist=[],manual=[];
  const bounds={true:Field.positionBounds(true),false:Field.positionBounds(false)};
  const expanded=new Set();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play=$('#play'),clock=$('#clock'),details=$('#details'),surface=$('#surface');
  const chapters=all('[data-jump]'), terms=all('[data-term]'), axes=all('[data-axis]');
  let axis=axes.find(b=>b.getAttribute('aria-pressed')==='true').dataset.axis;
  let frame=0,term='change',flat=false,playing=!reduced,resume=false;
  let scene,cut,plot,speeds,view,cursor=null,held=null,stopAt=null;
  let raf=0,last=0,lag=0,visible=true;
  function save(s){
    if(run.motion&&run.input&&motionTrace.length<=frame){
      motionTrace.push(reference.advance({input:false}).estimate);
    }
    // A drag can take either coordinate beyond the scripted paths. Expand
    // that coordinate once, then keep it stable through seeks and replays.
    for(const key of ['x','y']){
      const [lo,hi]=bounds[run.motion][key];
      const outside=p=>p[key]<lo||p[key]>hi;
      if(outside(s.estimate)||(s.cue&&outside(s.cue)))expanded.add(key);
    }
    hist.push({estimate:s.estimate,cue:s.cue,truth:s.truth,trueSpeed:s.trueSpeed,motionSpeed:s.motionSpeed});
  }
  function stepOnce(){
    frame++;
    save(sim.advance({...run,manual:manual[frame]}));
  }
  // The simulator reuses its field arrays. Only the small position readouts
  // are stored. Seeking backwards replays the recorded input sequence.
  function rewind(){
    if(!manual.length)expanded.clear();
    frame=0;hist.length=0;save(sim.reset(run));
  }
  function seek(k,reset=false){
    k=clamp(round(k),0,limit);
    if(reset||k<frame)rewind();
    while(frame<k)stepOnce();
    render();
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
  function sliceRow(s) {
    const center=term==='cue' && s.cue?s.cue:s.estimate;
    return round(center.y/step+(ny-1)/2);
  }
  function profile(s){
    const {g,w,h}=cut;
    const j=sliceRow(s),u=s.u;
    const values=[],selected=[],signal=modes[term][1];
    for(let i=0;i<nx;i++) {
      const a=j*nx+i,l=i===0?a:a-1,r=i===nx-1?a:a+1;
      const lo=j===0?a:a-nx,hi=j===ny-1?a:a+nx;
      const dx=(u[r]-u[l])/((r-l)*step),dy=(u[hi]-u[lo])/((hi-lo)/nx*step);
      const flow=-tau*(s.vx*dx+s.vy*dy),leak=-u[a],feedback=s.recurrent[a],cue=s.drive[a];
      const change=flow+leak+feedback+cue;
      selected.push(({flow,leak,feedback,cue,change})[term]);values.push(u[a]);
    }
    $('#slice').textContent=fmt((j-(ny-1)/2)*step);
    const peak=$('#term-peak');
    peak.hidden=term!=='cue'&&term!=='feedback';
    if(!peak.hidden)peak.textContent=fmt(max(...(term==='cue'?s.drive:s.recurrent)));
    // The two traces share a scale even during a new input or a manual jump.
    const floor=term==='leak'?-2.2:term==='feedback'||term==='cue'?-.12:-.8;
    const lower=min(floor,min(...selected)*1.1);
    const upper=max(2.2,max(...values,...selected)*1.1);
    const X=i=>25+(w-39)*i/(nx-1),Y=v=>6+(h-27)*(upper-v)/(upper-lower);
    g.clearRect(0,0,w,h);
    const ticks=(h-27)/(upper-lower)<13?[-2,0,2]:[-2,-1,0,1,2];
    for(const a of ticks){
      if(a<lower||a>upper-.02)continue;
      line(g,[[X(0),Y(a)],[X(nx-1),Y(a)]],a===0?'#93a49b':'#25423921');
      text(g,String(a).replace('-','−').replace(/^0\./,'.'),20,Y(a),'right');
    }
    for(let i=0;i<nx;i+=16){
      line(g,[[X(i),6],[X(i),h-21]],'#25423917');
      text(g,String((i-(nx-1)/2)*step).replace('-','−'),X(i),h-7);
    }
    const uCurve=values.map((v,i)=>[X(i),Y(v)]),contribution=selected.map((v,i)=>[X(i),Y(v)]);
    g.beginPath();g.moveTo(X(0),Y(0));for(const p of contribution)g.lineTo(...p);
    g.lineTo(X(nx-1),Y(0));g.closePath();g.fillStyle=signal+'20';g.fill();
    line(g,uCurve,teal,2.1);
    line(g,contribution,signal,1.9,[5,3]);
    const i=clamp(s.estimate.x/step+(nx-1)/2,0,nx-1);
    const left=Math.floor(i),right=min(nx-1,left+1);
    point(g,X(i),Y(values[left]+(i-left)*(values[right]-values[left])),3.7,teal);
  }
  const xStart=33,xEnd=15;
  function timeAxis({g,w,h},tNow){
    const X=t=>xStart+(w-xStart-xEnd)*t/duration;
    const current=clamp(X(tNow),26,w-24);
    g.clearRect(0,0,w,h);
    for(let t=0;t<=duration;t+=5){
      line(g,[[X(t),5],[X(t),h-23]],'#25423924');
      if(abs(X(t)-current)>31)text(g,t+' s',X(t),h-7);
    }
    line(g,[[X(tNow),5],[X(tNow),h-23]],'#183e3977');
    text(g,tNow.toFixed(1)+' s',current,h-7,'center',teal);
    return X;
  }
  function fillGap(g,a,b,color){
    g.beginPath();
    for(const p of a)g.lineTo(...p);
    for(let i=b.length-1;i>=0;i--)g.lineTo(...b[i]);
    g.closePath();g.fillStyle=color;g.fill();
  }
  function speedPlot(s){
    const {g,w,h}=speeds,X=timeAxis(speeds,s.t);
    const Y=v=>5+(h-28)*(1-v);
    for(const v of [0,.5,1]){
      line(g,[[xStart,Y(v)],[w-xEnd,Y(v)]],v===0?'#325c503b':'#2542391b');
      if(v!==.5||h>=60)text(g,String(v),xStart-7,Y(v),'right');
    }
    const actual=hist.map((p,i)=>[X(i*dt),Y(p.trueSpeed)]);
    if(run.motion){
      const sensed=hist.map((p,i)=>[X(i*dt),Y(p.motionSpeed)]);
      fillGap(g,sensed,actual,drift+'35');
      line(g,sensed,drift,2);
      point(g,...sensed.at(-1),3.7,drift);
    }
    line(g,actual,ink,1.6,[4,3]);
    point(g,...actual.at(-1),3.1,ink);
    $('#true-speed').textContent=fmt(s.trueSpeed);
    $('#motion-speed').textContent=run.motion?fmt(s.motionSpeed):'Off';
  }
  function tracking(s){
    const {g,w,h}=plot,X=timeAxis(plot,s.t);
    const radius=((axis==='x'?nx:ny)-1)*step/2;
    const [lo,hi]=expanded.has(axis)?[-radius,radius]:bounds[run.motion][axis];
    const scale=(h-28)/(hi-lo);
    const Y=z=>5+(hi-z)*scale;
    const tick=[.5,1,2,2.5,5].find(v=>v*scale>=15)||5;
    for(let a=Math.ceil(lo/tick)*tick;a<=hi;a+=tick){
      text(g,String(a).replace('-','−'),xStart-7,Y(a),'right');
      line(g,[[xStart,Y(a)],[w-xEnd,Y(a)]],a===0?'#325c503b':'#2542391b');
    }
    const compare=run.motion&&run.input;
    $('#motion-key').hidden=!compare;
    if(compare)$('#pred').textContent=fmt(motionTrace[frame][axis]);
    const path=read=>hist.map((p,i)=>[X(i*dt),Y(read(p,i)[axis])]);
    const actual=path(p=>p.truth),estimated=path(p=>p.estimate);
    fillGap(g,actual,estimated,teal+'28');
    function trace(points,color,width,dash){
      line(g,points,color,width,dash);
      point(g,...points.at(-1),4,color);
    }
    if(compare)trace(path((p,i)=>motionTrace[i]),drift,1.65,[8,4]);
    trace(actual,ink,1.7,[4,4]);
    trace(estimated,teal,2.25,[]);
    const stride=w<550?15:9;
    for(let i=0;i<frame;i+=stride)if(hist[i].cue)point(g,X(i*dt),Y(hist[i].cue[axis]),2.1,orange);
    if(s.cue)point(g,X(s.t),Y(s.cue[axis]),3.8,orange);
    $('#true').textContent=fmt(s.truth[axis]);$('#est').textContent=fmt(s.estimate[axis]);
    $('#measured').textContent=s.cue?fmt(s.cue[axis]):'—';
  }
  function render(){
    const s=sim.get();
    Surface.draw(scene,view,s,hist,cursor,sliceRow(s),term);
    profile(s);speedPlot(s);tracking(s);
    clock.value=s.t;
    clock.style.setProperty('--at',100*s.t/duration+'%');
    const phase=min(3,Math.floor(s.t/5));
    chapters.forEach((b,i)=>i===phase?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    clock.setAttribute('aria-valuetext',s.t.toFixed(1)+' seconds');
    $('#hint').textContent=manual[frame]||held?'Manual input · '+fmt((held||manual[frame]).x)+', '+fmt((held||manual[frame]).y)
      :run.input?'Drag on the plane to move the input':'External input off';
  }
  function resize(){
    scene=fit(surface);cut=fit($('#section'));plot=fit($('#history'));speeds=fit($('#speed'));
    view=Surface.project(scene.w,scene.h,flat);
    render();
  }
  function next(now){
    raf=0;
    if(!playing||!visible||document.hidden)return;
    if(last)lag+=min(.12,(now-last)/1000);
    last=now;
    let changed=false;
    while(lag>=dt) {
      if(frame===limit){
        if(lag<.95)break;
        manual.length=0;rewind();lag=0;changed=true;break;
      }
      if(held)manual[frame+1]=held;
      stepOnce();lag-=dt;changed=true;
      if(stopAt!=null && frame>=stopAt && !held) {stopAt=null;playing=false;sync();break}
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
    stopAt=null;playing=false;sync();seek(t/dt);
  }
  function choose(key){
    term=key;const [name,color]=modes[term];
    $('.experiment').style.setProperty('--term',color);
    $('#term-name').textContent=name;
    terms.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.term===key)));
  }
  for(const button of terms)button.onclick=()=>{choose(button.dataset.term);render()};
  for(const button of axes)button.onclick=()=>{
    axis=button.dataset.axis;
    axes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axis===axis)));
    tracking(sim.get());
  };
  chapters.forEach((b,i)=>b.onclick=()=>pauseAt(run.input?Number(b.dataset.jump):5*i));
  for(const key of ['motion','input']){
    const b=$('#'+key);
    b.onclick=()=>{
      run[key]=!run[key];b.setAttribute('aria-checked',String(run[key]));
      if(!run.input){manual.length=0;cursor=held=null;}
      surface.setAttribute('aria-disabled',String(!run.input));
      surface.style.cursor=run.input?'crosshair':'default';
      chapters.forEach((c,i)=>c.textContent=run.input?['Prediction','Correction','Conflict','Recovery'][i]:i*5+' s');
      seek(frame,true);
    };
  }
  $('#view').onclick=()=>{
    flat=!flat;$('#view').setAttribute('aria-pressed',String(flat));
    $('#view span').textContent=flat?'Surface view':'Top view';cursor=null;resize();
  };
  play.onclick=()=>{
    stopAt=null;if(!playing&&frame===limit){manual.length=0;seek(0)}
    playing=!playing;sync();
  };
  $('#restart').onclick=()=>{stopAt=null;manual.length=0;seek(0,true);playing=true;sync()};
  clock.oninput=()=>pauseAt(clock.valueAsNumber);
  clock.onpointerdown=()=>{playing=false;sync()};
  for(const canvas of all('#history,#speed')){
    function scrub(e){
      const bounds=canvas.getBoundingClientRect();
      const dx=e.clientX-bounds.left-xStart;
      pauseAt(duration*clamp(dx/(bounds.width-xStart-xEnd),0,1));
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
    if(frame===limit){manual.length=0;rewind()}
    manual.length=frame+1;
    const end=min(limit,frame+round(1.85/dt));
    for(let i=frame+1;i<=end;i++)manual[i]=p;
    if(!playing||stopAt!=null)stopAt=end;
    playing=true;sync();render();
  }
  surface.onpointerdown=e=>{
    if(!run.input||e.button!==0)return;
    const p=locationOnPlane(e,false);if(!p)return;
    surface.setPointerCapture(e.pointerId);cursor=held=p;pulse(p);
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
    if(frame!==limit)pulse(p);
  };
  surface.onpointerleave=()=>{if(!held){cursor=null;if(!playing)render()}};
  surface.onkeydown=e=>{
    if(!run.input)return;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    const {x,y}=cursor||sim.get().estimate;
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
  rewind();choose('change');resize();
  if(reduced)pauseAt(12.5);
  const ro=new ResizeObserver(resize);
  for(const el of all('.stage,.canvas-wrap'))ro.observe(el);
  new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync()}).observe($('.experiment'));
  sync();
})();
