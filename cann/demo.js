(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {duration,lap,rate,create,stages,markers,names,phases}=Navigation,sim=create();
  const clock=$('clock'),map=$('map'),chapters=[...document.querySelectorAll('.chapters button')];
  const woodLabel=$('wood').getAttribute('aria-label');
  const motionNote=$('motion-note'),motionDescription=motionNote.textContent;
  clock.max=duration;clock.step=1/rate;
  $('lap').textContent=lap+' s';
  document.querySelector('.chapters').style.gridTemplateColumns=stages.map((s,i)=>((stages[i+1]??duration)-s)+'fr').join(' ');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let playing=!reduced.matches,motion=true,landmarks=true,misread=false,dragging=false;
  let previous=0,carry=0,cursor=null,history=[],lastStage=-1,pausedVisit=null;
  let inView=true;
  const canvases=[$('wood'),map].map(canvas=>({
    canvas,g:canvas.getContext('2d'),tile:document.createElement('canvas')
  }));
  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2.5);
    for(const layer of canvases){
      const {canvas,tile,g}=layer;
      const {width:w,height:h}=canvas.getBoundingClientRect();
      if(!w||!h)continue;
      canvas.width=tile.width=Math.round(w*dpr);canvas.height=tile.height=Math.round(h*dpr);
      const bg=tile.getContext('2d');
      for(const c of [bg,g]){
        c.setTransform(tile.width/w,0,0,tile.height/h,0,0);
        c.lineJoin='round';c.lineCap='round';
      }
      const v=Space.view(w,h);
      layer.v=v;
      if(canvas===map)NeuralMap.prepare(bg,v);
      else Woodland.prepare(bg,v,landmarks);
    }
    paint();
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  // Highlight the observed and remembered signs together as the fox looks.
  // They can differ in the B-as-C trial. Neither sign leaves its own layer.
  function drawLandmarks(g,v,sight,physical){
    const r=Math.max(8,Math.min(13,v.scale*.297));
    const active=physical?sight?.id:sight?.anchor;
    const dark=physical?'#92502a':'#926740';
    g.textAlign='center';g.textBaseline='middle';
    g.font='600 '+Math.max(10,Math.round(1.19*r))+'px "Segoe UI",Arial,sans-serif';
    markers.forEach(([x,y],id)=>{
      const p=v.project(x,y,physical?1.06:0);
      const focus=id===active?sight.facing:0;
      if(focus)Space.dot(g,p,r+6,'rgba(215,104,20,'+.20*focus+')');
      Space.dot(g,[p[0],p[1]+1],r+1.2,'#463a2140');
      Space.dot(g,p,r+1.6,'#fff9e9');
      Space.dot(g,p,r,dark);
      Space.dot(g,p,r-1.25,physical?'#ffe5ab':'#fbf7e9');
      g.fillStyle=dark;
      g.fillText(names[id],p[0],p[1]+.35);
      if(focus){
        g.globalAlpha=focus;
        Space.dot(g,p,r,'#b7480c');
        g.fillStyle='#fff9e9';
        g.fillText(names[id],p[0],p[1]+.35);
        g.globalAlpha=1;
      }
    });
  }
  function updateTimeline(state){
    const k=state.p.k;
    if(lastStage!==k){
      chapters.forEach((b,i)=>i===k?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
      lastStage=k;
    }
    clock.value=state.t;
    const time=state.t.toFixed(1);
    if(!landmarks)$('elapsed').textContent=time+' s';
    clock.setAttribute('aria-valuetext',time+' seconds, '+chapters[k].textContent);
    clock.style.setProperty('--progress',(100*state.t/clock.max)+'%');
  }
  // Keep a short history of the whole field so both curves always belong
  // to one fixed neuron, even if the probe moves or a different bump wins.
  const windowTicks=4*rate;
  const activityScale=1.8;
  const samples=Array.from({length:windowTicks+1},()=>({
    u:new Float32Array(sim.get().u.length),drive:new Float32Array(sim.get().drive.length)
  }));
  let head=0,count=0;
  function record(state,replace=false){
    if(!replace){
      head=(head+1)%samples.length;count=Math.min(count+1,samples.length);
    }
    samples[head].u.set(state.u);samples[head].drive.set(state.drive);
  }
  function trace(id){
    for(const [name,key] of [['activity','u'],['cue','drive']]){
      let path='',y;
      for(let ago=count-1;ago>=0;ago--){
        const value=samples[(head-ago+samples.length)%samples.length][key][id];
        y=(82-76*value/activityScale).toFixed(2);
        path+=(path?'L':'M')+(297-294*ago/windowTicks).toFixed(2)+' '+y;
      }
      $(name+'-line').setAttribute('d',path);
      $(name+'-end').setAttribute('cx',297);
      $(name+'-end').setAttribute('cy',y);
    }
  }
  function probe(state){
    const focus=state.cue||state.peak;
    const [x,y]=cursor||[focus.x,focus.y];
    const i=Math.round(x/Navigation.step)+(Navigation.nx-1)/2;
    const j=Math.round(y/Navigation.step)+(Navigation.ny-1)/2;
    const id=Navigation.ix(i,j),value=state.u[id];
    $('cell').textContent='Neuron ('+(i+1)+', '+(j+1)+')';
    $('tracking').textContent=cursor?'Selected':state.cue?'At cue':'At peak';
    $('activity').textContent=value.toFixed(2);
    $('cue-level').textContent=state.drive[id].toFixed(2);
    for(const [name,term] of Object.entries(Navigation.reaction(state,id))){
      const output=$(name);
      output.textContent=(Math.abs(term)<.005?'':term<0?'−':'+')+Math.abs(term).toFixed(2);
      output.previousElementSibling.style.setProperty('--amount',clamp(Math.abs(term)/activityScale));
    }
    trace(id);
    return cursor?{x,y,value}:null;
  }
  function paint(){
    const state=sim.get(),selected=probe(state);
    const error=(Math.hypot(state.p.x-state.peak.x,state.p.y-state.peak.y)/Navigation.step).toFixed(1);
    $('error').textContent=error+(error==='1.0'?' cell':' cells');
    for(const {g,v,tile,canvas} of canvases){
      if(!v)continue;
      g.clearRect(0,0,v.width,v.height);
      g.drawImage(tile,0,0,v.width,v.height);
      g.save();
      if(canvas===map)NeuralMap.draw(g,v,state,history,selected,motion);
      else Woodland.draw(g,v,state,history,motion,selected);
      if(landmarks)drawLandmarks(g,v,state.sight,canvas!==map);
      g.restore();
    }
    updateTimeline(state);
  }
  function step(){
    sim.advance(motion,landmarks,misread);
    const state=sim.get(),point=state.peak,prev=history.at(-1);
    record(state);
    if(prev&&Math.hypot(point.x-prev.x,point.y-prev.y)>.68)history=[];
    history.push(point);if(history.length>rate*3)history.shift();
  }
  function reset(){
    sim.reset(landmarks);carry=0;previous=0;history=[sim.get().peak];
    count=0;record(sim.get());
  }
  function seek(time){
    reset();
    const target=Math.round(Math.min(time,clock.max)*rate);
    for(let i=0;i<target;i++)step();
    paint();
  }
  function play(on){
    playing=on;previous=0;pausedVisit=null;
    $('play').classList.toggle('paused',!on);
    $('play').setAttribute('aria-label',on?'Pause':'Play');
    $('play').title=on?'Pause':'Play';
  }
  $('play').addEventListener('click',()=>play(!playing));
  $('restart').addEventListener('click',()=>{seek(0);play(true)});
  clock.addEventListener('pointerdown',()=>{dragging=true});
  function release(){dragging=false;previous=0}
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,release);
  clock.addEventListener('input',()=>{pausedVisit=null;seek(+clock.value)});
  function visit(k){
    // In pause mode show the input. In play mode include the entire sighting.
    seek(k?stages[k]+(playing?0:phases.fade):2.5);
  }
  chapters.forEach((btn,k)=>btn.addEventListener('click',()=>visit(k)));
  $('motion').addEventListener('click',()=>{
    motion=!motion;
    $('motion').setAttribute('aria-checked',String(motion));
    motionNote.textContent=motion?motionDescription:
      'With self-motion off, this simulation multiplies position inputs by '+Navigation.noMotionWeight+'.';
    document.querySelector('.vector').classList.toggle('off',!motion);
    // While paused, compare the same instant with a different input history.
    if(!playing)seek(sim.get().t);else paint();
  });
  $('landmarks').addEventListener('click',()=>{
    if(!playing&&landmarks)pausedVisit=sim.get().t;
    landmarks=!landmarks;
    sim.setLandmarks(landmarks);
    clock.max=landmarks?duration:lap;
    document.querySelector('.chapters').hidden=!landmarks;
    document.querySelector('.walk-time').hidden=landmarks;
    $('wood').setAttribute('aria-label',landmarks?woodLabel:'The fox walks continuously. The teal ring shows the position estimate.');
    $('landmarks').setAttribute('aria-checked',String(landmarks));
    $('misread').disabled=!landmarks;
    $('misread').setAttribute('aria-checked',String(landmarks&&misread));
    if(!playing)seek(landmarks&&pausedVisit!==null?pausedVisit:sim.get().t);
    else record(sim.get(),true);
    resize();
  });
  $('misread').addEventListener('click',()=>{
    misread=!misread;
    $('misread').setAttribute('aria-checked',String(misread));
    visit(2);
  });
  function pick(event){
    const box=map.getBoundingClientRect();
    return NeuralMap.pick(canvases[1].v,sim.get(),event.clientX-box.left,event.clientY-box.top);
  }
  function stimulate(at){
    if(!at)return;
    sim.stimulate(...at,motion);
    record(sim.get(),true);
    history[history.length-1]=sim.get().peak;
    cursor=null;paint();
  }
  map.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    cursor=pick(e);map.style.cursor=cursor?'crosshair':'default';
    if(!playing)paint();
  });
  function clear(){cursor=null;if(!playing)paint()}
  map.addEventListener('pointerleave',clear);map.addEventListener('blur',clear);
  map.addEventListener('click',e=>stimulate(e.detail?pick(e):cursor||[0,0]));
  map.addEventListener('keydown',e=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();stimulate(cursor||[0,0]);return}
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!d)return;
    e.preventDefault();const [x,y]=cursor||[0,0],{step,nx,ny}=Navigation;
    const clamp=(a,b)=>Math.max(-b,Math.min(b,a));
    cursor=[clamp(x+step*d[0],(nx-1)*step/2),clamp(y+step*d[1],(ny-1)*step/2)];paint();
  });
  function frame(now){
    if(!document.hidden&&inView&&playing&&!dragging){
      if(previous)carry+=Math.min(.12,(now-previous)/1000)*rate;
      previous=now;
      if(carry>=1){
        while(carry>=1){step();carry--}
        paint();
      }
    }else previous=0;
    requestAnimationFrame(frame);
  }
  const observer=new ResizeObserver(resize);
  for(const layer of canvases)observer.observe(layer.canvas);
  new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;previous=0}).observe(document.querySelector('.experiment'));
  reduced.addEventListener('change',()=>play(!reduced.matches));
  play(playing);reset();resize();
  requestAnimationFrame(frame);
})();
