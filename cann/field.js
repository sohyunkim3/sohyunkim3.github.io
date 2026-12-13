// An illustrative neural field, in arbitrary spatial and activity units.
// The parameters below are for this interactive example, not a fit to the paper.
const Navigation = (() => {
  'use strict';
  const {sin,cos,exp,hypot,floor,PI,min,max}=Math;
  const lap=22,rate=30,dt=1/rate,step=.30;
  const nx=37, ny=29, pad=6, cols=nx+2*pad, rows=ny+2*pad, n=cols*rows;
  const cx=(cols-1)/2,cy=(rows-1)/2;
  const ix=(i,j)=>(j+pad)*cols+i+pad;
  const X=i=>(i-cx)*step, Y=j=>(j-cy)*step;
  const clamp=t=>max(0,min(1,t));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
  const route=[[-2.6,-1.45],[-1,-2.28],[1,-2.05],[2.8,-1.7],[3.63,-.15],
    [3.04,1.48],[1.56,2.2],[-.32,1.86],[-1.84,1],[-3.23,1.45],[-3.75,.15]];
  const markers=[[4.77,-2.55],[.08,3.60],[-4.79,-.37]];
  const names=['A','B','C'];
  const ramp=.6,stop=2.4,duration=lap+stop*markers.length;
  // The fox settles and turns its head before the local input builds.
  const phases={arrival:.88,fade:stop+.51,end:stop+.96};
  // Closed Catmull–Rom trail. The animal, footprints and ground use the same path.
  function path(t){
    const l=route.length,f=((t/2)%l+l)%l,i=floor(f),u=f-i;
    const p=route[(i+l-1)%l],q=route[i],r=route[(i+1)%l],s=route[(i+2)%l];
    const at=k=>q[k]+.5*u*(r[k]-p[k]+u*(2*p[k]-5*q[k]+4*r[k]-s[k]+u*(3*(q[k]-r[k])+s[k]-p[k])));
    return [1.05*at(0),1.105*at(1)];
  }
  function headingAt(s){
    const [a,b]=path(s-.025),[c,d]=path(s+.025);
    return Math.atan2(d-b,c-a);
  }
  // With landmarks, first sightings determine the three observation stops.
  const encounters=markers.map(([mx,my],id)=>{
    for(let i=0;i<lap*rate;i++){
      const s=i*dt,[x,y]=path(s),dx=mx-x,dy=my-y,d=hypot(dx,dy),dir=headingAt(s);
      if(d<2.65 && dx*cos(dir)+dy*sin(dir)>d*.58)return {id,s};
    }
    throw new Error('Unreachable marker '+names[id]);
  }).sort((a,b)=>a.s-b.s).map((e,i)=>({...e,time:e.s+i*stop}));
  const stages=[0,...encounters.map(e=>e.time)];
  function pose(t){
    let s=t,k=0,visit=null;
    for(const e of encounters){
      const local=t-e.time;
      if(local<0)break;
      k++;
      if(local<phases.end)visit={id:e.id,local};
      if(local<ramp)s=e.s+local*local/(2*ramp);
      else if(local<stop)s=e.s+ramp/2;
      else if(local<stop+ramp)s=e.s+ramp/2+(local-stop)**2/(2*ramp);
      else s-=stop;
    }
    const [x,y]=path(s);
    return {x,y,k,s,heading:headingAt(s),visit};
  }
  // Without landmarks, sample equal distances along the closed trail.
  // Reusing the stopped clock here would leave invisible observation pauses.
  function walkingFrames(){
    const intervals=lap*rate,samples=rate*4,lengths=[0];
    let [x0,y0]=path(0);
    for(let j=1;j<=lap*samples;j++){
      const [x,y]=path(j/samples);
      lengths.push(lengths[j-1]+hypot(x-x0,y-y0));
      x0=x;y0=y;
    }
    let j=1;
    return Array.from({length:intervals+1},(_,i)=>{
      const d=lengths.at(-1)*(i/intervals);
      while(lengths[j]<d)j++;
      const s=(j-1+(d-lengths[j-1])/(lengths[j]-lengths[j-1]))/samples;
      const [x,y]=path(s);
      return {x,y,k:0,s,heading:headingAt(s),visit:null};
    });
  }
  const stops=Array.from({length:Math.round(duration*rate)+1},(_,i)=>pose(i/rate));
  const walking=walkingFrames();
  function observe(p,misread){
    if(!p.visit)return null;
    const {id,local}=p.visit,anchor=misread&&id===1?2:id;
    const marker=markers[id],known=markers[anchor];
    const dx=marker[0]-p.x,dy=marker[1]-p.y;
    const facing=smooth(local/.52)*smooth((phases.end-local)/.65);
    // The displacement is measured relative to the marker in sight. The
    // optional conflict changes only the remembered identity of marker B.
    const range=hypot(dx,dy)*(1+.013*sin(2.9*local));
    const bearing=Math.atan2(dy,dx)+.015*cos(2*local);
    const x=known[0]-range*cos(bearing),y=known[1]-range*sin(bearing);
    const amp=smooth((local-phases.arrival)/.31)*smooth((phases.end-local)/(phases.end-phases.fade));
    return {id,anchor,marker,known,local,x,y,facing,amp,conflict:id!==anchor};
  }
  // A path-dependent heading bias accumulates on the bend. The same
  // odometry is used for correct, absent and misidentified landmarks.
  function odometry(p,q){
    const dx=p.x-q.x,dy=p.y-q.y,g=.94+.04*cos(1.19*p.s);
    const theta=.175+.17*cos(2*PI*(p.s-8)/lap);
    return [g*(cos(theta)*dx-sin(theta)*dy),g*(sin(theta)*dx+cos(theta)*dy)];
  }
  // Separable local excitation kernel, padded beyond the visible field. No
  // wraparound: an input near an edge cannot excite its opposite edge.
  const width=.76,radius=5;
  const weights=Array.from({length:radius*2+1},(_,k)=>exp(-(((k-radius)*step/width)**2)));
  const norm=weights.reduce((a,b)=>a+b);
  const kernel=weights.map(v=>v/norm),energy=PI*(width/step)**2;
  // Without advection, the previous bump can persist far from a new cue.
  // This demo gives all position inputs the same extra weight in that mode.
  const tau=.50,alpha=1-exp(-dt/tau),cueGain=.38,tapGain=.30;
  const noMotionWeight=1.6;
  const feedbackGain=total=>2.26/(.13+total/energy);
  // Evaluate the instantaneous reaction at the displayed state. This also
  // works before the first time step and immediately after a paused tap.
  function reaction({u,drive},id){
    let total=0,local=0;
    for(const value of u)total+=value*value;
    for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
      local+=kernel[j+radius]*kernel[i+radius]*u[id+j*cols+i]**2;
    }
    const leak=-u[id],recurrent=feedbackGain(total)*local,input=drive[id];
    return {leak,recurrent,input};
  }
  function addBump(u,x,y,w,a){
    const i0=max(0,floor(cx+(x-4*w)/step)),i1=min(cols-1,Math.ceil(cx+(x+4*w)/step));
    const j0=max(0,floor(cy+(y-4*w)/step)),j1=min(rows-1,Math.ceil(cy+(y+4*w)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      u[j*cols+i]+=a*exp(-.5*((X(i)-x)**2+(Y(j)-y)**2)/(w*w));
    }
  }
  function readPeak(u){
    // The padding only supplies support for the convolution at the edges.
    let k=ix(0,0);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const id=ix(i,j);
      if(u[id]>u[k])k=id;
    }
    // Subcell interpolation around the strongest group, not a centroid of
    // two distant hypotheses. This readout never uses the fox's position.
    const offset=d=>{
      const a=u[k-d]||0,b=u[k],c=u[k+d]||0;
      return .5*(a-c)/(a+c-2*b||-1);
    };
    const bounded=(x,limit)=>max(-limit,min(limit,x));
    return {x:bounded(X(k%cols+offset(1)),step*(nx-1)/2),
      y:bounded(Y(floor(k/cols)+offset(cols)),step*(ny-1)/2),value:u[k]};
  }
  function create(){
    const u=new Float32Array(n),moved=new Float32Array(n),square=new Float32Array(n);
    const horizontal=new Float32Array(n),drive=new Float32Array(n);
    const beforeTap=new Float32Array(n);
    let tick=0,frames,p,peak,cue,sight,manual=null,velocity;
    function reset(landmarks=true){
      frames=landmarks?stops:walking;
      tick=0;p=frames[0];manual=cue=sight=null;velocity=[0,0];
      u.fill(0);drive.fill(0);addBump(u,p.x,p.y,width,1);peak=readPeak(u);
    }
    function setLandmarks(enabled){
      const next=enabled?stops:walking;
      if(next===frames)return;
      // Match trail position, not elapsed seconds. Preserve the population
      // and any user stimulus when switching clocks in the middle of a lap.
      const old=tick;
      tick=next.reduce((best,item,i)=>Math.abs(item.s-p.s)<Math.abs(next[best].s-p.s)?i:best,0);
      frames=next;p=frames[tick];sight=null;
      if(manual)manual.start+=(tick-old)*dt;
      else {cue=null;drive.fill(0)}
    }
    function applyCue(motion){
      drive.fill(0);
      if(!cue)return;
      cue.strength=cue.amp*(cue.manual?tapGain:cueGain)*(motion?1:noMotionWeight);
      addBump(drive,cue.x,cue.y,.62,cue.strength);
    }
    function advance(motion,landmarks,misread=false){
      setLandmarks(landmarks);
      // Only the route clock loops. A new lap inherits the neural activity.
      if(tick===frames.length-1){
        if(manual)manual.start-=tick*dt;
        tick=0;
      }
      const t=++tick*dt,previous=p;p=frames[tick];
      velocity=odometry(p,previous);
      // A strong manual stimulus can move the bump to the boundary of the
      // clearing. Taper outward motion there, leaving inward motion intact.
      const shift=(d,pos,count)=>motion?d/step*smooth(((count-1)*step/2-Math.sign(d)*pos)/(2*step)):0;
      const vx=shift(velocity[0],peak.x,nx),vy=shift(velocity[1],peak.y,ny);
      const ax=floor(-vx),ay=floor(-vy),rx=-vx-ax,ry=-vy-ay;
      // Advection. Each fixed neuron samples the previous population using
      // the measured displacement, not the true position along the trail.
      let total=0;
      for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
        const k=j*cols+i,h=k+ay*cols+ax;
        const v=((1-rx)*u[h]+rx*u[h+1])*(1-ry)+((1-rx)*u[h+cols]+rx*u[h+cols+1])*ry;
        moved[k]=v;square[k]=v*v;total+=v*v;
      }
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const k=j*cols+i;
        let sum=0;
        for(let d=max(-radius,-i);d<=min(radius,cols-1-i);d++)sum+=kernel[radius+d]*square[k+d];
        horizontal[k]=sum;
      }
      sight=landmarks?observe(p,misread):null;
      cue=sight?.amp>0?sight:null;
      if(manual){
        const age=t-manual.start;
        if(age>=1.55)manual=null;
        else cue={...manual,amp:smooth((1.55-age)/.48)};
      }
      applyCue(motion);
      // Reaction. Local quadratic excitation, divisive global inhibition,
      // leak and the external stimulus act on the advected population.
      const gain=feedbackGain(total);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const k=j*cols+i;
        let sum=0;
        for(let d=max(-radius,-j);d<=min(radius,rows-1-j);d++)sum+=kernel[radius+d]*horizontal[k+d*cols];
        u[k]=moved[k]+alpha*(gain*sum+drive[k]-moved[k]);
      }
      peak=readPeak(u);
    }
    function stimulate(x,y,motion=true){
      // Multiple clicks at one paused instant replace the same pulse.
      if(manual?.start===tick*dt)u.set(beforeTap);
      else beforeTap.set(u);
      manual={x,y,start:tick*dt,manual:true};
      cue={...manual,amp:1};applyCue(motion);
      for(let k=0;k<n;k++)u[k]+=drive[k]*max(0,1-u[k]/1.45);
      peak=readPeak(u);
    }
    function get(){return {t:tick*dt,p,peak,u,drive,cue,sight:cue?.manual?null:sight,velocity}}
    reset();
    return {reset,advance,stimulate,get,setLandmarks};
  }
  return {duration,lap,rate,step,nx,ny,ix,markers,names,phases,path,pose,stages,create,reaction,cueGain,noMotionWeight,tau};
})();
