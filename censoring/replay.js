(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const world=WoodlandFlight.create(get('race'),get('feed'));
  const {duration,exit,returned,sample,width}=WalkSequence;
  const range=get('time'),toggle=get('toggle'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const buttons=Array.from(document.querySelectorAll('.chapters button'));
  range.max=duration;
  buttons[0].style.width=100*exit/duration+'%';
  buttons[1].style.setProperty('--span',100*(returned-exit)/duration+'%');
  const frameLabels=['In view','Out of view','Back in view'];
  let time=motion.matches?Number(buttons[2].dataset.seek):0, running=false, prev=null, task, stage=-1;

  const teal='#06736c',orange='#b74a10',slate='#51676c';
  const traces=Array.from({length:duration*25+1},(_,i)=>sample(i/25));
  const firstBack=sample(returned);
  const values=['frame-x','old-x','new-x','old-p','new-p'].map(get);

  function plot(id,probability){
    const canvas=get(id),c=canvas.getContext('2d');
    let w=0,h=0;
    function resize(){
      const r=canvas.getBoundingClientRect();
      w=r.width;h=r.height;
      if(!w||!h)return;
      const dpr=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    }
    function draw(now){
      if(!w||!h)return;
      c.clearRect(0,0,w,h);
      const small=w<480,compact=w<195;
      const start=probability?(compact?24:32):(small?29:39);
      const end=w-(probability?5:12),top=probability?7:10,bottom=h-(probability?6:22);
      const X=t=>start+(end-start)*t/duration;
      const Y=v=>bottom-(bottom-top)*v/(probability?100:width*1.5);
      const x=X(now.t),back=now.phase===2;
      const size=probability?(compact?9:10.5):(small?10.5:12);
      const text=(s,px,py,align='right',color=slate,bold=false)=>{
        c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
        c.font=(bold?'600 ':'')+size+'px "Segoe UI", Arial, sans-serif';
        c.fillText(s,px,py);
      };
      const line=(x0,y0,x1,y1,ink,dash=[])=>{
        c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);
        c.lineWidth=1;c.strokeStyle=ink;c.setLineDash(dash);c.stroke();c.setLineDash([]);
      };
      if(!probability){
        c.fillStyle='#eae7dbad';c.fillRect(start,top,end-start,Y(width)-top);
        c.fillStyle='#dfece3';c.fillRect(start,Y(width),end-start,bottom-Y(width));
        for(const t of [0,4,8,12,16]){
          line(X(t),top,X(t),bottom,'#46665c18');
          if(Math.abs(X(t)-x)>(small?46:55))text(t+' s',X(t),h-8,'center');
        }
        text(now.t.toFixed(2)+' s',Math.min(end-13,Math.max(start+13,x)),h-8,'center',teal,true);
      }
      for(const v of probability?[0,50,100]:[0,320,640,960]){
        const edge=!probability&&v===width;
        text(String(v),start-(compact?4:7),Y(v),'right',edge?teal:slate,edge);
        line(start,Y(v),end,Y(v),edge?'#48796eaf':'#46665c24',edge?[4,4]:[]);
      }
      if(!probability){
        text(back?'Still censored':'Outside',end-7,Y(width)-size*.9,'right',back?orange:slate,back);
        text(back?'Reacquired':'In frame',end-7,bottom-size*.95,'right',back?teal:slate,back);
      }
      line(x,top,x,bottom,'#19393869');
      const dot=(at,value,r,color,border=false)=>{
        c.beginPath();c.arc(X(at),Y(value),r,0,2*Math.PI);
        c.fillStyle=color;c.fill();
        if(border){c.strokeStyle='#fffef9';c.lineWidth=1.2;c.stroke();}
      };
      // Draw up to the current frame only. The return has two ordinates at one time.
      const trace=(field,dashed)=>{
        c.beginPath();
        for(const point of traces){
          if(point.t>now.t)break;
          if(field==='proposed'&&point.t>=returned)break;
          c.lineTo(X(point.t),Y(point[field]));
        }
        if(field==='proposed'&&back){
          c.lineTo(X(returned),Y(firstBack.conventional));
          c.lineTo(X(returned),Y(firstBack.proposed));
          for(const point of traces){
            if(point.t>now.t)break;
            if(point.t>returned)c.lineTo(X(point.t),Y(point.proposed));
          }
        }
        c.lineTo(x,Y(now[field]));
        c.lineJoin='round';c.lineCap='round';
        c.lineWidth=(dashed?2.1:2.7)*(probability?.74:1);
        c.setLineDash(dashed?(probability?[4,3]:[6,5]):[]);
        c.strokeStyle=dashed?orange:teal;c.stroke();c.setLineDash([]);
      };
      const oldKey=probability?'pOld':'conventional',newKey=probability?'pNew':'proposed';
      trace(newKey,false);trace(oldKey,true);
      if(!probability){
        // A dot is a position shown in the miniature inset, never an off-screen value.
        for(let i=0;i<traces.length && traces[i].t<=now.t;i+=small?6:4){
          const p=traces[i];
          if(p.x!==null)dot(p.t,p.x,small?1.6:2.05,'#405860');
        }
      }
      const r=probability?3.2:4.6;
      const together=Math.abs(Y(now[newKey])-Y(now[oldKey]))<r*1.6;
      dot(now.t,now[newKey],together?r+1:r,teal,true);
      dot(now.t,now[oldKey],together?r*.52:r*.9,orange,!together);
    }
    return {resize,draw};
  }

  const positions=plot('chart',false),probability=plot('probability',true);
  function paint(){
    const now=sample(time);
    world.draw(time);positions.draw(now);probability.draw(now);
    const px=x=>x===null?'—':Math.round(x)+' px';
    const labels=[px(now.x),px(now.conventional),px(now.proposed),Math.round(now.pOld)+'%',Math.round(now.pNew)+'%'];
    values.forEach((el,i)=>{if(el.textContent!==labels[i])el.textContent=labels[i];});
    range.value=time.toFixed(2);
    range.style.setProperty('--at',time*100/duration+'%');
    const next=now.phase;
    range.setAttribute('aria-valuetext',frameLabels[next]+', '+time.toFixed(1)+' seconds');
    if(stage===next)return;
    stage=next;
    buttons.forEach((button,i)=>i===stage ? button.setAttribute('aria-current','step') : button.removeAttribute('aria-current'));
    get('in-frame').textContent=frameLabels[stage];
    get('in-frame').classList.toggle('away',stage===1);
  }
  function resize(){
    positions.resize();probability.resize();world.resize();paint();
  }
  let inView=true;
  new IntersectionObserver(entries=>{
    inView=entries[0].isIntersecting;
    prev=null;
  }).observe(get('replay-stage'));
  function tick(now){
    task=requestAnimationFrame(tick);
    if (document.hidden||!inView) { prev=null;return; }
    if(prev!==null && now-prev<1000/42)return;
    time+=prev===null?0:Math.min((now-prev)/1000,.085);
    prev=now;
    if(time>=duration) time=0;
    paint();
  }
  function play(on){
    cancelAnimationFrame(task);
    running=on;prev=null;
    toggle.classList.toggle('is-paused',!on);
    toggle.setAttribute('aria-label',on?'Pause replay':'Play replay');
    toggle.title=toggle.getAttribute('aria-label');
    if(on)task=requestAnimationFrame(tick);
  }
  function seek(value) {
    play(false);time=value;paint();
  }
  toggle.addEventListener('click',()=>play(!running));
  get('restart').addEventListener('click',()=>{seek(0);play(true);});
  for(const button of buttons) button.addEventListener('click',()=>seek(Number(button.dataset.seek)));
  range.addEventListener('pointerdown',()=>play(false));
  range.addEventListener('input',()=>seek(range.valueAsNumber));
  motion.addEventListener('change',()=>{if(motion.matches)play(false);});
  const observer=new ResizeObserver(resize);
  for (const canvas of document.querySelectorAll('canvas')) observer.observe(canvas);
  resize();
  play(!motion.matches);
})();
