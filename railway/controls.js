(() => {
  'use strict';
  const { makeRailEstimator } = RailModel;
  const { drawRail, drawAssembly } = RailScene;
  const root=document.getElementById('skrail');
  const {max,min,abs,exp,PI}=Math, tau=2*PI;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const home=root.querySelector('.sk-home'),get=s=>home.querySelector(s);
  const scene=get('.sk-picture'), canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d');
  const inspect=get('.sk-inspect'),trace=get('.sk-trace canvas'),pen=trace.getContext('2d');
  const variance=get('.sk-p'),ratio=get('.sk-ratio'),count=get('.sk-count');
  const lab=get('.sk-lab'),out=get('.sk-output'),inset=out.querySelector('canvas'),gauge=inset.getContext('2d');
  const power=get('.sk-on'),backLink=get('.demo-return'),pause=get('.sk-motion');
  const returns=document.querySelectorAll('.demo-return'),study=get('.study-jump');
  const paper=document.getElementById('paper'),skip=document.querySelector('.skip-link');
  const homeTitle=document.title;
  const detailURL=()=>location.hash==='#wheelset'||location.hash==='#paper';
  const footer=document.querySelector('body > footer');
  const homeTab=document.querySelector('nav a[href="index.html"]');
  const papersTab=document.querySelector('nav a[href="publications.html"]');
  const inputs=[...home.querySelectorAll('.sk-inputs button')];
  const notices=get('.sk-notice'),value=get('.sk-number span'),band=get('.sk-output small span');

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  const enabled=[true,true,true], filter=makeRailEstimator();
  let w=0,h=0,iw=0,ih=0,tw=0,th=0;
  let detail=detailURL(),view=Number(detail);
  let dirty=true,visible=true,clock=5.5;
  filter.step(clock,enabled);
  let badge=[0,0],domain=5;
  let colors,hoverX=.5,hoverY=.5,px=.5,py=.5,dimensions,points={},lastNumber=-100,lastTick=0;
  const format=x=>(x<-.005?'−':x>.005?'+':'')+abs(x).toFixed(2);
  function getPalette(){
    // Use the same CSS tokens as the site. The canvas gradients append hex alpha.
    const styles=getComputedStyle(home);
    const read=name=>styles.getPropertyValue(name).trim();
    colors={dark:false, bg:read('--rail-paper'),
      ink:read('--ink'),sense:read('--accent'),mark:read('--amber')};
    dirty=true;
  }
  function measure(){
    const r=home.getBoundingClientRect(),dpr=clamp(window.devicePixelRatio||1,1,2);
    w=r.width;h=r.height;if(!w||!h)return;
    function size(c,x,y){c.width=Math.round(x*dpr);c.height=Math.round(y*dpr)}
    size(canvas,w,h);
    if(!detail){
      const a=inspect.getBoundingClientRect();
      badge=[a.left+.5*a.width-r.left,a.top-r.top]
    }
    const tr=trace.getBoundingClientRect();
    if(tr.width&&tr.height){tw=tr.width;th=tr.height;size(trace,tw,th)}
    const q=inset.getBoundingClientRect();
    if(q.width>0&&q.height>0){
      iw=q.width;ih=q.height;size(inset,iw,ih);
      dimensions=inputs.map(btn=>{
        const b=btn.getBoundingClientRect();
        return w<=660?[(b.left+b.right)/2-r.left,b.bottom-r.top+4]:[b.right-r.left+10,(b.top+b.bottom)/2-r.top];
      });
      dimensions.push(w<=660?[q.left-r.left+iw*.5,q.top-r.top-6]:[q.left-r.left+iw*.5,q.bottom-r.top+27]);
    }
    getPalette();
  }
  function measurementLines(p,s){
    if(!dimensions)return;
    const {ink,bg,sense,mark}=colors,small=w<=660;
    const radius=clamp(w/155,4.2,7.8);
    function path(nodes,color,strength,sw=1.2){
      ctx.beginPath();ctx.moveTo(...nodes[0]);nodes.slice(1).forEach(a=>ctx.lineTo(...a));
      ctx.strokeStyle=color;ctx.lineWidth=sw;ctx.globalAlpha=strength;ctx.stroke()
    }
    function dot(a,r,c,alpha=1){
      ctx.fillStyle=c;ctx.globalAlpha=alpha;
      ctx.beginPath();ctx.arc(...a,r,0,tau);ctx.fill();
    }
    function lane(nodes,c,on,index){
      path(nodes,bg,.76,3);path(nodes,c,on?.8:.26);
      if(!on||reduced.matches)return;
      const phase=(clock*.63+.19*index)%1;
      const lengths=nodes.slice(1).map(([x,y],i)=>Math.hypot(x-nodes[i][0],y-nodes[i][1]));
      let rem=phase*lengths.reduce((a,b)=>a+b,0);
      for(let j=0;j<lengths.length;j++){
        if(rem<=lengths[j]){
          const a=nodes[j],b=nodes[j+1],u=rem/max(.001,lengths[j]);
          const point=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
          dot(point,3.7,bg);dot(point,2.6,c);break;
        }rem-=lengths[j]
      }
    }
    ctx.save();ctx.lineJoin=ctx.lineCap='round';
    for(let i=0;i<3;i++){
      const a=dimensions[i],b=[p.car,p.bogie,p.rear][i];
      let elbow=small?[a[0],a[1]+8]:[max(a[0]+8,w*[.215,.235,.231][i]),a[1]];
      const route=[a,elbow,b];
      if(small && i===2){
        route.splice(2,0,[w*.949,h*.37],[w*.949,p.front[1]],p.front);
      }else if(i===2)route.push(p.front);
      lane(route,sense,enabled[i],i)
    }
    const last=dimensions[3];
    const branch=small?[p.target,[p.target[0]+w*.058,p.target[1]+h*.025],last]:
      [p.target,[p.target[0]+w*.043,p.target[1]+.014*h],[last[0],last[1]+.044*h],last];
    lane(branch,mark,enabled.some(Boolean),0);
    for(const [q,index,signal] of [[p.car,0,s.car],[p.bogie,1,s.bogie],[p.front,2,s.front],[p.rear,2,s.rear]]){
      const on=enabled[index];
      if(on){
        const amp=min(1,abs(signal)*[15,5,2][index]);
        dot(q,radius*(1.9+amp*.48),sense,.22);
      }
      dot(q,radius+1.9,bg);dot(q,radius,on?sense:ink);
      if(!on)dot(q,radius*.72,bg);
      else{ctx.fillStyle=bg;ctx.globalAlpha=1;ctx.fillRect(q[0]-1.65,q[1]-1.65,3.3,3.3)}
    }
    dot(p.target,radius+1.7,bg);dot(p.target,radius,mark);
    ctx.restore();
  }
  function frontView(s){
    if(!iw||!ih)return;
    const {ink,mark,bg}=colors,g=gauge;
    const x=iw*.5,y=ih*.32,dx=iw/24,delta=s.mean*dx,uncertainty=2*s.sigma*dx;
    const base=y+ih*.177;
    g.setTransform(inset.width/iw,0,0,inset.height/ih,0,0);g.clearRect(0,0,iw,ih);
    function rect(c,l,t,a,b,al=1){
      g.globalAlpha=al;g.fillStyle=c;g.fillRect(l,t,a,b)
    }
    // The rails are fixed. Offset is magnified only in this end view.
    for(const sign of [-1,1]){
      const xx=x+sign*iw*.253;
      rect(ink,xx-2,base,4,ih*.17,.78);
      rect(ink,xx-iw*.047,base,iw*.094,ih*.054,.88);
      rect(ink,xx-iw*.05,base+ih*.15,iw*.10,1.8,.75)
    }
    const axle=x+delta*.28;
    rect(mark,axle-.31*iw,y-2,.62*iw,4);
    for(const sign of [-1,1]){
      const k=axle+sign*iw*.253;
      rect(mark,k-iw*.071,y-.17*ih,iw*.142,.34*ih);
      rect(mark,k-sign*.071*iw-1.2,y-.22*ih,2.4,.44*ih);
      rect(bg,k-2,y-.17*ih,3,.34*ih,.35)
    }
    for(let i=0;i<ih;i+=5)rect(ink,x-.6,i,1.2,3,.58);
    const cy=ih*.84;
    rect(ink,iw*.04,cy-.65,iw*.92,1.3,.3);
    for(let j=-10;j<=10;j+=2)rect(ink,x+dx*j-.5,cy-2,1,j%4?4:6,.46);
    rect(mark,x+delta-uncertainty,cy-5.5,uncertainty*2,11,.32);
    rect(mark,x+delta-uncertainty,cy-5.5,1.25,11,.8);rect(mark,x+delta+uncertainty-1,cy-5.5,1.25,11,.8);
    g.globalAlpha=1;g.fillStyle=mark;g.beginPath();g.arc(x+delta,cy,3.3,0,tau);g.fill();
    if(lastNumber!==s.time){
      lastNumber=s.time;
      value.textContent=format(s.mean);band.textContent=(2*s.sigma).toFixed(2);
      variance.textContent=s.variance.toFixed(3)+' mm²';
      const relative=s.variance/s.allVariance;
      ratio.textContent=relative.toFixed(2)+'×';
      ratio.classList.toggle('higher',relative>=1.005);
    }
  }
  function hotspot([ax,ay]){
    const [x,y]=badge,{bg,ink,mark}=colors;
    const phase=reduced.matches?0:(clock*.73)%1;
    ctx.save();ctx.lineCap=ctx.lineJoin='round';
    function link(c,n){
      ctx.strokeStyle=c;ctx.lineWidth=n;ctx.beginPath();ctx.moveTo(ax,ay);
      ctx.lineTo(ax,ay+12);ctx.lineTo(x,y-17);ctx.lineTo(x,y+1);ctx.stroke()
    }
    link(bg,4);link(ink,1.6);
    function ring(r,c,alpha){
      ctx.globalAlpha=alpha;ctx.fillStyle=c;
      ctx.beginPath();ctx.arc(ax,ay,r,0,tau);ctx.fill()
    }
    ring(10+phase*15,mark,.52*(1-phase));ring(9,bg,1);ring(6.6,mark,1);ring(2.4,bg,1);
    ctx.restore()
  }
  function trajectory(s){
    if(!tw||!th)return;
    const {ink,mark,bg,sense}=colors,g=pen;
    const data=filter.history();
    if(clock>s.time)data.push({...s,time:clock});
    const span=12,left=26,right=tw-9,top=24,bottom=th-21;
    const x=a=>right+(a.time-clock)*(right-left)/span;
    const dir=n=>n>.01?1:n<-.01?-1:0;
    const kind=n=>n>0?'Right curve':n<0?'Left curve':'Straight';
    const range=data.reduce((m,a)=>max(m,a.extent,abs(a.mean)+2*a.sigma),0);
    domain=range>domain?Math.ceil(range+.35):range<4.3?5:domain;
    const y=v=>(top+bottom)*.5-v*(bottom-top)*.5/domain;
    g.setTransform(trace.width/tw,0,0,trace.height/th,0,0);
    g.clearRect(0,0,tw,th);
    g.font='400 '+clamp(w*.013,11,14)+'px "Segoe UI", Arial, sans-serif';
    g.textBaseline='middle';
    function label(text,l,t,align='center'){
      g.fillStyle=ink;g.textAlign=align;g.globalAlpha=.83;g.fillText(text,l,t);g.globalAlpha=1
    }
    // The curve history and lateral offset share the same clock.
    function segment(a,b,d){
      if(b<=a)return;
      g.fillStyle=d?sense:ink;g.globalAlpha=d?.14:.052;
      g.fillRect(a,0,b-a,17);
      let name=kind(d);
      if(g.measureText(name).width+15>b-a)name=d?d>0?'R':'L':'S';
      if(b-a>=25)label(name,(a+b)/2,8.5);
      g.globalAlpha=1;
    }
    let a=left,d=dir(data[0].curve);
    for(const item of data){
      const k=dir(item.curve);
      if(d!==k){const b=max(left,x(item));segment(a,b,d);d=k;a=b}
    }
    segment(a,right,d);
    for(const val of [domain,0,-domain]){
      const row=y(val);
      g.fillStyle=ink;g.globalAlpha=val?.12:.27;g.fillRect(left,row,right-left,1);
      label(val>0?'+'+val:val<0?'−'+abs(val):'0',left-6,row,'right')
    }
    const ticks=tw<390?3:6;
    for(let i=0;i<=ticks;i++){
      const col=left+(right-left)*i/ticks;
      g.fillStyle=ink;g.globalAlpha=.1;g.fillRect(col,top,1,bottom-top);
      label(i===ticks?'Now':'−'+(span-i*span/ticks)+' s',col,th-7,i===ticks?'right':'center')
    }
    g.save();g.beginPath();g.rect(left,top-3,right-left,bottom-top+6);g.clip();
    g.beginPath();
    for(const a of data)g.lineTo(x(a),y(a.mean+2*a.sigma));
    for(let i=data.length-1;i>=0;i--){const a=data[i];g.lineTo(x(a),y(a.mean-2*a.sigma))}
    g.fillStyle=mark;g.globalAlpha=.26;g.fill();g.globalAlpha=1;
    g.beginPath();
    for(const a of data)g.lineTo(x(a),y(a.truth));
    g.strokeStyle=sense;g.setLineDash([5,4]);g.lineWidth=1.55;g.stroke();g.setLineDash([]);
    g.beginPath();
    for(const a of data)g.lineTo(x(a),y(a.mean));
    g.strokeStyle=mark;g.lineWidth=1.85;g.lineJoin='round';g.stroke();g.restore();
    g.beginPath();g.arc(right,y(s.mean),3.5,0,tau);g.fillStyle=mark;g.fill();
    g.strokeStyle=bg;g.lineWidth=1.3;g.stroke()
  }
  function paint(){
    if(!w||!h)return;
    const s=filter.read(),k=smooth(view);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.globalAlpha=1;ctx.fillStyle=colors.bg;ctx.fillRect(0,0,w,h);
    if(k<1){
      const anchor=drawRail(ctx,w,h,clock,{zoom:k,x:px,y:py},colors);
      if(!detail&&k<.12)hotspot(anchor);
      ctx.fillStyle=colors.bg;ctx.globalAlpha=smooth(k*1.44);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
    }
    if(k>0){
      ctx.save();ctx.globalAlpha=smooth((k-.23)/.77);
      drawAssembly(ctx,w,h,clock,s,colors,k,points);
      ctx.restore();
      const mask=ctx.createLinearGradient(0,h*(w<=660?.546:.577),0,h*(w<=660?.576:.651));
      mask.addColorStop(0,colors.bg+'00');mask.addColorStop(1,colors.bg);
      ctx.fillStyle=mask;ctx.fillRect(0,0,w,h);
      if(k>.68){
        ctx.save();ctx.globalAlpha=smooth((k-.68)/.32);
        measurementLines(points,s);ctx.restore();
      }
      frontView(s);trajectory(s);
    }
    inspect.style.opacity=String(1-smooth(k/.12));
    inspect.inert=detail||k>=.12;
    lab.inert=k<=.68;
    lab.style.opacity=String(smooth((k-.68)/.32));
    lab.style.visibility=k>.68?'visible':'hidden';
    dirty=false;
  }
  function setPair(btn,on){
    btn.children[0].hidden=!on;btn.children[1].hidden=on;
  }
  const paperEntry=()=>detail && new URLSearchParams(location.search).get('from')==='publications';
  function navigation(){
    const fromPaper=paperEntry();
    footer.hidden=detail;
    paper.hidden=study.hidden=!detail;
    skip.href=detail?'#wheelset':'#main';
    document.title=detail?'Wheelset estimation | Sohyun Kim':homeTitle;
    for(const link of returns){
      link.hidden=!detail;
      link.href=fromPaper?'publications.html#wheelset':'index.html';
      link.lastElementChild.textContent=fromPaper?'Back to publications':'Back to home';
    }
    (fromPaper?homeTab:papersTab).removeAttribute('aria-current');
    (fromPaper?papersTab:homeTab).setAttribute('aria-current',fromPaper?'location':'page');
    home.classList.toggle('sk-far',!detail);
    canvas.setAttribute('aria-label',detail?'Teal markers indicate sensors on the carriage, bogie and wheelsets. The orange front wheelset is the estimation target.':'A miniature train on a curved bridge. The orange marker follows the leading wheelset.');
    scene.setAttribute('aria-label',detail?'Show the full train':'Zoom in on the leading wheelset');
  }
  function controls(){
    inputs.forEach((b,i)=>b.setAttribute('aria-checked',String(enabled[i])));
    const any=enabled.some(Boolean);
    power.lastElementChild.textContent=any?'Turn sensors off':'Turn sensors on';
    count.textContent=paused?'Compare sensors':enabled.filter(Boolean).length+' of 3 active';
    count.classList.toggle('comparing',paused);
    pause.title=paused?'Play motion':detail?'Pause to compare sensor combinations':'Pause motion';
    power.setAttribute('aria-label',any?'Turn off all sensors':'Turn on all sensors');
    get('.sk-output>span').textContent=any?'Estimated lateral offset':'Prediction only';
    setPair(pause,!paused);pause.setAttribute('aria-label',paused?'Play motion':'Pause motion');
    dirty=true;
  }
  function syncView(){
    const next=detailURL();
    if(next===detail)return;
    detail=next;
    if (window.scrollY > 0 && location.hash!=='#paper') window.scrollTo({top:0,behavior:'instant'});
    if(reduced.matches||paused)view=+detail;
    navigation();controls();measure();paint();
    if(location.hash==='#paper')paper.focus();
    else (detail?backLink:scene).focus({preventScroll:true});
    notices.textContent=detail?'Leading wheelset, simulated state estimate':'Full train view';
  }
  function toggleView(){
    // Only unwind a history entry created by zooming in on this page.
    if(detail && history.state?.wheelsetFromHome){
      history.back();
      return;
    }
    if(detail){
      const url=new URL(location.href);
      url.hash='';
      url.searchParams.delete('from');
      history.replaceState(null,'',url);
    }else{
      history.pushState({wheelsetFromHome:true},'','#wheelset');
    }
    syncView();
  }
  function sensorsChanged(){
    if(paused){
      filter.compare(enabled);
      lastNumber=-1;
    }
    controls();
  }
  function toggle(i){
    enabled[i]=!enabled[i];sensorsChanged();
    notices.textContent=inputs[i].getAttribute('aria-label')+(enabled[i]?' on':' off');
  }
  scene.addEventListener('pointermove',e=>{
    const r=canvas.getBoundingClientRect();hoverX=clamp((e.clientX-r.left)/w);hoverY=clamp((e.clientY-r.top)/h);
  });
  scene.addEventListener('pointerleave',()=>{hoverX=hoverY=.5});
  scene.addEventListener('click',e=>{
    if(detail&&view===1&&e.detail){
      const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      for(const [i,q] of [[0,points.car],[1,points.bogie],[2,points.front],[2,points.rear]]){
        if(q&&Math.hypot(q[0]-x,q[1]-y)<20){toggle(i);return}
      }
      if(w>660 && (x<max(.233*w,175)||x>.764*w))return;
      if ((w<=660 && y<h*.28) || y>h*.637) return;
    }
    toggleView()
  });
  inputs.forEach((b,i)=>b.addEventListener('click',()=>toggle(i)));
  power.addEventListener('click',()=>{
    const next=!enabled.some(Boolean);enabled.fill(next);sensorsChanged();
    notices.textContent=next?'All sensor groups on':'Prediction only. All sensor groups off.'
  });
  pause.addEventListener('click',()=>{paused=!paused;controls()});
  inspect.addEventListener('click',toggleView);
  for(const link of returns)link.addEventListener('click',event=>{
    if(paperEntry() || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    toggleView();
  });
  reduced.addEventListener('change',()=>{paused=reduced.matches;view=+detail;controls()});
  window.addEventListener('hashchange',syncView);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&detail&&!document.querySelector('dialog[open]'))backLink.click();
  });
  // Keep the desktop and small-screen target points aligned with the HTML controls.
  root.hidden=false;
  navigation();controls();measure();paint();
  new ResizeObserver(()=>{measure();paint()}).observe(home);
  new IntersectionObserver(list=>{visible=list[0].isIntersecting;lastTick=0}).observe(home);

  function tick(now){
    if(!root.isConnected)return;
    if(!document.hidden&&visible&&now-lastTick>=1000/45){
      const dt=lastTick?min(.07,(now-lastTick)*.001):0;lastTick=now;
      const moving=!paused;
      if(moving){
        clock+=dt;filter.step(dt,enabled);
        px+=(hoverX-px)*(1-exp(-4*dt));py+=(hoverY-py)*(1-exp(-4*dt))
      }
      if(view!==+detail){
        view=clamp(view+(detail?1:-1)*dt*1.32);dirty=true;
      }
      if(moving||dirty)paint()
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})();
