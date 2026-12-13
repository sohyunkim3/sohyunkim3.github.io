(() => {
  'use strict';
  const $ = s=>document.querySelector(s);
  const samples = ProvingGround.simulate(Compensation);
  const {duration,brake,launch,bend} = ProvingGround;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock=$('#clock'), play=$('#play'), details=$('#details');
  const chapters=[...document.querySelectorAll('[data-sample]')];
  const starts=[0,brake,launch,bend,duration];
  $('.chapters').style.gridTemplateColumns=chapters.map((_,i)=>(starts[i+1]-starts[i])+'fr').join(' ');
  const expanded=$('#channels').cloneNode(true);
  expanded.removeAttribute('id');
  $('.channel-slot').replaceWith(expanded);
  // Pair x and y by source. Positions on the same axis share a scale.
  const signals = [...document.querySelectorAll('.channels [data-col]')].map(cell=>{
    cell.innerHTML='<svg aria-hidden="true"><line/><path/><circle/></svg>';
    const svg=cell.firstElementChild;
    return {cell, svg, inDialog:details.contains(cell), col:Number(cell.dataset.col), baseline:svg.querySelector('line'),
      trace:svg.querySelector('path'), dot:svg.querySelector('circle')};
  });
  const fields=[...document.querySelectorAll('.sample td')];
  const motionCols=[3,5];
  function historyPlots(rows) {
    const columns=rows[0].map((_,col)=>rows.map(row=>row[col]));
    const extent=(values,minSpan)=>{
      const lo=Math.min(...values), hi=Math.max(...values);
      return {mid:(lo+hi)/2,span:Math.max(minSpan,hi-lo)};
    };
    const x=extent([...columns[0],...columns[2]],10);
    const y=extent([...columns[1],...columns[4]],10);
    const scales=[x,y,x,extent(columns[3],5),y,extent(columns[5],5)];
    for (const {col,w,h,trace,dot,inDialog} of signals) {
      if((inDialog && !details.open) || !(w>5 && h>7))continue;
      const {mid,span}=scales[col];
      const points=columns[col].map((n,i)=>[
        1+(w-5)*i/(rows.length-1), h/2-(n-mid)*(h-7)/span
      ]);
      trace.setAttribute('d','M'+points.join(' L'));
      dot.setAttribute('cx',points.at(-1)[0]);
      dot.setAttribute('cy',points.at(-1)[1]);
    }
  }
  let time=reduced?4.5:0,rate=.5,playing=!reduced,on=true,observed=true;
  let lastIndex=-1, frame=0, last=0, inView=true, resume=false, finishedAt=0;
  const value=(v,places=2)=> (Math.abs(v)<.5*10**(-places)?0:v).toFixed(places).replace('-','−');
  const delta=v=>(v>=.005?'+':'')+value(v);
  function fit(canvas) {
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    const g=canvas.getContext('2d');
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    return {g,w,h};
  }
  let track,plot;
  // Each arrowhead keeps the same physical size at every diagram width.
  const tip=$('#tip');
  for (const id of ['sensor','kf','lstm','total']) {
    const group=$('.from-'+id), marker=tip.cloneNode(true);
    marker.id='tip-'+id;
    marker.setAttribute('fill',getComputedStyle(group).color);
    tip.parentNode.append(marker);
    group.querySelectorAll('path').forEach(p=>p.setAttribute('marker-end','url(#'+marker.id+')'));
  }
  function wires() {
    const root=$('.routing').getBoundingClientRect();
    const box=selector=>{
      const b=$(selector).getBoundingClientRect();
      return {top:b.top-root.top, bottom:b.bottom-root.top,
        x:b.left-root.left+b.width/2, y:b.top-root.top+b.height/2,
        left:b.left-root.left,right:b.right-root.left};
    };
    const sensor=box('.sensor'),kf=box('.filter'),input=box('.sequence');
    const net=box('.correction'),pos=box('.position'),result=box('.result');
    const path=(id,d)=>$('#'+id).setAttribute('d',d);
    const junction=kf.bottom+(input.top-kf.bottom)*.42;
    const turn=input.bottom+(pos.top-input.bottom)*.38, rail=root.width-4;
    const cx=result.x, cy=pos.bottom+(result.top-pos.bottom)*.38;
    path('measure-filter',`M${sensor.right} ${sensor.y} H${kf.left-3}`);
    path('measure-input',`M${sensor.x} ${sensor.bottom} V${input.top-3}`);
    path('filter-input',`M${kf.x} ${junction} V${input.top-3}`);
    $('#junction').setAttribute('cx',kf.x);
    $('#junction').setAttribute('cy',junction);
    path('direct',`M${kf.x} ${kf.bottom} V${junction} H${rail} V${turn} H${pos.x} V${pos.top-3}`);
    path('input-lstm',`M${net.x} ${input.bottom} V${net.top-3}`);
    path('correction-sum',`M${net.x} ${net.bottom} V${cy} H${cx-15}`);
    path('position-sum',`M${pos.x} ${pos.bottom} V${cy} `+(on?`H${cx+15}`:`H${cx} V${result.top-3}`));
    $('.addition').setAttribute('transform',`translate(${cx},${cy})`);
    path('sum-output',`M${cx} ${cy+12} V${result.top-3}`);
  }
  const chartInsets={left:29,right:13};
  function chart(index) {
    const {g,w,h}=plot, {left,right}=chartInsets;
    const x=t=>left+(w-left-right)*t/duration, y=e=>h-22-(h-31)*e/10;
    const t=samples[index].r.t, cx=x(t), label=Math.max(left,Math.min(w-23,cx));
    g.clearRect(0,0,w,h);
    g.save();
    g.font='12px "Segoe UI",Arial,sans-serif';
    g.fillStyle='#516865';g.textAlign='right';g.textBaseline='middle';
    g.beginPath();
    for(const e of (h<140?[0,5,10]:[0,2,4,6,8,10])){
      g.fillText(String(e),left-7,y(e));
      g.moveTo(left,y(e));g.lineTo(w-right,y(e));
    }
    g.textBaseline='bottom';g.textAlign='center';
    for(let s=0;s<=16;s+=w<640?4:2) {
      g.moveTo(x(s),y(0));g.lineTo(x(s),y(10));
      if(Math.abs(label-x(s))>36)g.fillText(s+' s',x(s),h);
    }
    g.strokeStyle='#183e391c';g.lineWidth=1;g.stroke();
    g.strokeStyle='#19393878';g.beginPath();g.moveTo(cx,y(10));g.lineTo(cx,y(0));g.stroke();
    g.font='600 12px "Segoe UI",Arial,sans-serif';g.fillStyle='#06736c';
    g.fillText(t.toFixed(1)+' s',label,h);
    g.lineJoin='round';g.lineCap='round';
    function trace(key,color,dash) {
      g.beginPath();g.setLineDash(dash);g.lineWidth=2.25;g.strokeStyle=color;
      for(let i=0;i<=index;i++)g.lineTo(x(samples[i].r.t), y(samples[i][key]));
      g.stroke();g.setLineDash([]);g.fillStyle=color;
      g.beginPath();g.arc(cx,y(samples[index][key]),4.7,0,2*Math.PI);
      g.strokeStyle='#f7f4ea';g.lineWidth=2.6;g.stroke();g.fill();
    }
    trace('raw','#bb490f',[6,4]);
    if(on)trace('net','#06736c',[]);
    g.restore();
  }
  function updateNumbers(index) {
    const p=samples[index],r=p.r;
    $('#phase').textContent=r.phase;
    $('#speed').textContent=Math.round(3.6*r.v)+' km/h';
    $('#accel').textContent=r.phase==='Left turn' ? 'R = '+ProvingGround.radius+' m' : value(r.a,1)+' m/s²';
    $('#base-error').textContent=value(p.raw)+' m';
    $('#net-error').textContent=on?value(p.net)+' m':'—';
    $('#kx').textContent=value(p.x)+' m'; $('#ky').textContent=value(p.y)+' m';
    $('#dx').textContent=on?delta(p.dx)+' m':'—'; $('#dy').textContent=on?delta(p.dy)+' m':'—';
    const px=on?p.fx:p.x, py=on?p.fy:p.y;
    $('#base-x').textContent=value(p.x); $('#base-y').textContent=value(p.y);
    $('#offset-x').textContent=on?delta(p.dx):'—'; $('#offset-y').textContent=on?delta(p.dy):'—';
    $('#out-x').textContent=value(px); $('#out-y').textContent=value(py);
    $('#final').textContent='('+value(px)+', '+value(py)+') m';
    const chapter = r.t<brake ? 0 : r.t<launch ? 1 : r.t<bend ? 2 : 3;
    chapters.forEach((b,i)=>i===chapter?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    historyPlots(p.history);
  }
  function draw(force=false) {
    const u=time*10, i=Math.min(samples.length-1,Math.floor(u+1e-7));
    if(force || lastIndex!==i) {
      clock.value=samples[i].r.t.toFixed(1);
      clock.style.setProperty('--at',(samples[i].r.t/duration*100)+'%');
      updateNumbers(i);lastIndex=i;
      clock.setAttribute('aria-valuetext',samples[i].r.t.toFixed(1)+' seconds, '+samples[i].r.phase);
    }
    TestTrack.draw(track.g,track.w,track.h,samples,i,Math.max(0,u-i),observed,on,track.space);
    chart(i);
  }
  function layoutDiagram() {
    for(const signal of signals) {
      if(signal.inDialog && !details.open)continue;
      const {width:w,height:h}=signal.cell.getBoundingClientRect();
      signal.w=w;signal.h=h;
      signal.svg.setAttribute('width',w);
      signal.svg.setAttribute('height',h);
      signal.dot.setAttribute('r',w<60?1.8:2.6);
      signal.baseline.setAttribute('x2',w);
      signal.baseline.setAttribute('y1',h/2);
      signal.baseline.setAttribute('y2',h/2);
    }
    if(details.open)wires();
    if(lastIndex>=0) historyPlots(samples[lastIndex].history);
  }
  function tick(now){
    frame=0;
    if(!playing || !inView || document.hidden)return;
    if(last) time=Math.min(duration,time+Math.min((now-last)/1000,.1)*rate);
    last=now;
    if(time===duration) {
      finishedAt ||= now;
      if(now-finishedAt>900) time=0;
    } else finishedAt=0;
    draw();
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    const label=playing?'Pause':'Play';
    play.classList.toggle('paused',!playing);
    play.setAttribute('aria-label',label);play.title=label;
    cancelAnimationFrame(frame);last=0;
    if(playing && inView && !document.hidden)frame=requestAnimationFrame(tick);
  }
  function inspect(t){
    playing=false;time=t;sync();draw(true);
  }
  function toggle(id,fn){
    const button=$(id);
    button.addEventListener('click',()=>{
      const state=button.getAttribute('aria-checked')==='false';
      button.setAttribute('aria-checked',String(state));fn(state);draw(true);
    });
  }
  toggle('#correct',state=>{
    on=state; document.body.classList.toggle('bypass',!on);
    $('#network-state').textContent=on?'LSTM correction':'LSTM off';
  });
  toggle('#observations',state=>{observed=state;$('.test').classList.toggle('no-obs',!state);});
  play.onclick=()=>{if(!playing && time>=duration)time=0;playing=!playing;sync();};
  $('#restart').onclick=()=>{time=0;playing=true;sync();draw(true);};
  $('#rate').onclick=()=>{
    rate = rate===.5 ? 1 : rate===1 ? .25 : .5;
    $('#rate').textContent=rate+'×';
  };
  chapters.forEach(b=>b.addEventListener('click',()=>inspect(Number(b.dataset.sample))));
  clock.addEventListener('input',()=>inspect(clock.valueAsNumber));
  clock.addEventListener('pointerdown',()=>{playing=false;sync();});
  const graph=$('#errors');
  function scrub(e) {
    const {left,right}=chartInsets;
    const dx=e.clientX-graph.getBoundingClientRect().left-left;
    const fraction=Math.min(1,Math.max(0,dx/(plot.w-left-right)));
    inspect(Math.round(duration*fraction*10)/10);
  }
  graph.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    graph.setPointerCapture(e.pointerId);scrub(e);
  });
  graph.addEventListener('pointermove',e=>{
    if(graph.hasPointerCapture(e.pointerId))scrub(e);
  });
  $('#about-model').onclick=()=>{
    resume=playing;playing=false;sync();
    const p=samples[lastIndex], latest=p.history.at(-1);
    $('#sample-time').textContent=p.r.t.toFixed(1)+' s';
    fields.forEach(cell=>{
      const i=Number(cell.dataset.value);
      cell.textContent=value(latest[i])+(motionCols.includes(i)?' m/s':' m');
    });
    details.showModal();
    details.scrollTop=0;
    layoutDiagram();
  };
  $('#close-model').onclick=()=>details.close();
  details.addEventListener('close',()=>{playing=resume;sync();});
  details.addEventListener('click',event=>{if(event.target===details && !details.matches(':hover')) details.close();});
  document.addEventListener('visibilitychange',sync);
  function resizeScene() {
    track=fit($('#track'));plot=fit($('#errors'));
    const top=$('.track-bar').offsetHeight, bottom=$('.insets').offsetTop;
    track.space={top,bottom,gutter:$('.insets').offsetLeft+$('.inset').offsetLeft};
    draw(true);
  }
  layoutDiagram();
  resizeScene();
  const diagramResize=new ResizeObserver(layoutDiagram);
  for(const node of document.querySelectorAll('.routing,.sequence,.split,.channels [data-col]'))diagramResize.observe(node);
  const sceneResize=new ResizeObserver(resizeScene);
  for(const node of document.querySelectorAll('.scene,.plot,.insets,.track-bar'))sceneResize.observe(node);
  new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();}).observe($('.test'));
  sync();
})();
