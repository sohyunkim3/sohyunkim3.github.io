// Illustrative 2D advection–reaction field. The spatial units and parameters
// belong to this demonstration, not to an experimental fit.
const Field = (() => {
  'use strict';
  const {PI,sin,cos,exp,floor,min,max}=Math;
  const nx=65, ny=41, step=5/32, dt=1/30, duration=20, tau=.5;
  const width=.72, radius=10, pad=13;
  // Normalized demonstration units. Keep the sensory and recurrent gains
  // fixed across phases, including the interval of biased self-motion.
  const synapticGain=1.90, inputAmplitude=1.15;
  const cols=nx+2*pad, rows=ny+2*pad, n=cols*rows;
  const cx=(cols-1)/2, cy=(rows-1)/2;
  const alpha=1-exp(-dt/tau), energy=PI*(width/step)**2;
  // K(x,y) = k(x)k(y). Store the centre and one half of the symmetric kernel.
  const k=Array.from({length:radius+1},(_,d)=>exp(-((d*step/width)**2)));
  const norm=2*k.reduce((a,b)=>a+b)-k[0];
  for(let i=0;i<k.length;i++) k[i]/=norm;

  const speed=.265, lateral=.85, omega=PI/7, offsetAngle=.18;
  function truthAt(t) {
    return {x:-3.2+speed*t, y:-lateral*cos(omega*t+offsetAngle)};
  }
  // Two bouts of drift in the velocity signal, independent of whether any
  // measurements are received. The integral of each bias has a smooth onset.
  function velocityAt(t,motion) {
    const phase=t%10;
    const bias=phase<5 ? (t<10 ? 1 : 1.35)*sin(PI*phase/5) : 0;
    const lateralSpeed=lateral*omega*sin(omega*t+offsetAngle);
    const trueSpeed=Math.hypot(speed,lateralSpeed);
    const gain=motion?1+bias:0;
    return {
      vx:speed*gain,vy:lateralSpeed*gain,
      trueSpeed,motionSpeed:motion?trueSpeed*gain:null
    };
  }
  function observe(t,truth) {
    if(t<5) return null;
    // Same bounded measurement noise before, during and after slip.
    const x=truth.x+.065*sin(2.2*t), y=truth.y+.045*cos(2.7*t);
    return {x,y,value:inputAmplitude};
  }
  // Bound the full replay from the signals alone. Include observations even
  // when hidden so toggling them never changes the scale of the comparison.
  function positionBounds(motion) {
    const path=truthAt(0),lo={...path},hi={...path};
    // Losing observations after a successful correction can produce more
    // lateral drift than having no observations from the start.
    const corrected=truthAt(10);
    for(let i=1;i<=Math.round(duration/dt);i++){
      const t=i*dt,v=velocityAt(t-dt/2,motion);
      path.x+=dt*v.vx;path.y+=dt*v.vy;
      const truth=truthAt(t),cue=observe(t,truth)||truth;
      for(const key of ['x','y']){
        if(t>10)corrected[key]+=dt*(key==='x'?v.vx:v.vy);
        lo[key]=min(lo[key],path[key],truth[key],cue[key],corrected[key]);
        hi[key]=max(hi[key],path[key],truth[key],cue[key],corrected[key]);
      }
    }
    function padded(key){
      const margin=max(.25,.05*(hi[key]-lo[key]));
      return [floor(10*(lo[key]-margin))/10,Math.ceil(10*(hi[key]+margin))/10];
    }
    return {x:padded('x'),y:padded('y')};
  }
  const bound=(x,r)=>min(r,max(-r,x));
  function positionError(p,truth,axis){
    const dx=p.x-truth.x,dy=p.y-truth.y;
    return axis==='x'?Math.abs(dx):axis==='y'?Math.abs(dy):Math.hypot(dx,dy);
  }
  // The centroid usually lies between grid cells. Interpolate the individual
  // right-hand-side terms there, including central differences for advection.
  function termsAtEstimate(s){
    const {u,estimate,vx,vy}=s;
    const x=min(nx-1,max(0,estimate.x/step+(nx-1)/2));
    const y=min(ny-1,max(0,estimate.y/step+(ny-1)/2));
    const i=min(nx-2,floor(x)),j=min(ny-2,floor(y));
    let flow=0,leak=0,feedback=0,cue=0;
    for(let a=i;a<=i+1;a++)for(let b=j;b<=j+1;b++){
      const w=(1-Math.abs(x-a))*(1-Math.abs(y-b)),k=b*nx+a;
      const l=a===0?k:k-1,r=a===nx-1?k:k+1;
      const lo=b===0?k:k-nx,hi=b===ny-1?k:k+nx;
      const dx=(u[r]-u[l])/((r-l)*step),dy=(u[hi]-u[lo])/((hi-lo)/nx*step);
      flow-=w*tau*(vx*dx+vy*dy);
      leak-=w*u[k];
      feedback+=w*s.recurrent[k];
      cue+=w*s.drive[k];
    }
    return {change:flow+leak+feedback+cue,flow,leak,feedback,cue};
  }
  function create() {
    // Keep the numerical boundary outside the displayed grid. Public arrays
    // use the simpler, unpadded address j * nx + i.
    const array=()=>new Float32Array(n);
    const u=array(), drive=array(), feedback=array(), shifted=array();
    const squares=array(), horizontal=array(), profile=new Float32Array(cols);
    const visible=()=>new Float32Array(nx*ny);
    const state={u:visible(),drive:visible(),recurrent:visible()};
    let tick;

    function gaussian(dst,x,y,sigma,amplitude) {
      const scale=-.5*(step/sigma)**2;
      for(let i=0;i<cols;i++) profile[i]=exp(scale*(i-cx-x/step)**2);
      for(let j=0;j<rows;j++) {
        const h=amplitude*exp(scale*(j-cy-y/step)**2);
        for(let i=0;i<cols;i++) dst[j*cols+i]=h*profile[i];
      }
    }

    // Local excitation of squared activity, with divisive inhibition from
    // the entire field. Zero extension avoids interaction across edges.
    function recur(field) {
      let mass=0;
      for(let a=0;a<n;a++) mass+=(squares[a]=field[a]*field[a]);
      const gain=synapticGain/(.13+mass/energy);
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
        const a=j*cols+i;
        let b=k[0]*squares[a];
        for(let d=1;d<=radius;d++) {
          b+=k[d]*((i>=d?squares[a-d]:0)+(i+d<cols?squares[a+d]:0));
        }
        horizontal[a]=b;
      }
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
        const a=j*cols+i;
        let b=k[0]*horizontal[a];
        for(let d=1;d<=radius;d++) {
          b+=k[d]*((j>=d?horizontal[a-d*cols]:0)+(j+d<rows?horizontal[a+d*cols]:0));
        }
        feedback[a]=gain*b;
      }
    }

    function publish() {
      recur(u);
      let best=pad*cols+pad, total=0, momentX=0, momentY=0;
      for(let j=0;j<ny;j++) {
        const row=(j+pad)*cols+pad;
        for(let i=0;i<nx;i++) {
          const a=row+i, b=j*nx+i;
          state.u[b]=u[a];
          state.recurrent[b]=feedback[a];
          const rate=squares[a];
          total+=rate;
          momentX+=(i-(nx-1)/2)*rate;
          momentY+=(j-(ny-1)/2)*rate;
          if(u[a]>u[best]) best=a;
        }
      }
      // Population readout on the displayed grid. Padding only provides
      // numerical boundary conditions, it does not add neurons to the decoder.
      state.estimate={x:step*momentX/total,y:step*momentY/total};
      // The summit is useful for labelling the surface, not for decoding μ.
      const offset=d=>{
        const l=u[best-d],m=u[best],r=u[best+d];
        return bound(.5*(l-r)/(l+r-2*m||-1),.5);
      };
      state.peak={
        x:bound((best%cols-cx+offset(1))*step,(nx-1)*step/2),
        y:bound((floor(best/cols)-cy+offset(cols))*step,(ny-1)*step/2),
        value:u[best]
      };
      return state;
    }
    function reset({motion=true}={}) {
      tick=0;
      const truth=truthAt(0);
      Object.assign(state,{t:0,truth,cue:null},velocityAt(0,motion));
      gaussian(u,truth.x,truth.y,width,1);
      state.drive.fill(0);
      return publish();
    }
    // Refresh the displayed forcing terms even when paused. This never
    // advances the clock or changes U, recurrent activity or its readout.
    function setInputs({motion=true,input=true,manual=null}={}) {
      const {t,truth}=state;
      const cue=!input ? null : manual ? {x:manual.x,y:manual.y,value:inputAmplitude} : observe(t,truth);
      if(cue) gaussian(drive,cue.x,cue.y,width,cue.value);
      else drive.fill(0);
      for(let j=0;j<ny;j++){
        const row=(j+pad)*cols+pad;
        state.drive.set(drive.subarray(row,row+nx),j*nx);
      }
      // A user-placed peak can start right at an edge. Taper outward
      // advection over the last two cells; leave inward motion unchanged.
      // Compare both speeds at the integration midpoint. The boundary taper
      // is only a numerical constraint, independent of the measured speed.
      const v=velocityAt(max(0,t-.5*dt),motion);
      const taper=(value,pos,size)=>
        value*min(1,max(0,((size-1)*step/2-Math.sign(value)*pos)/(2*step)));
      const vx=taper(v.vx,state.estimate.x,nx), vy=taper(v.vy,state.estimate.y,ny);
      Object.assign(state,{cue,vx,vy,trueSpeed:v.trueSpeed,motionSpeed:v.motionSpeed});
    }
    function advance(inputs) {
      if(tick>=duration/dt) return state;
      state.t=++tick*dt;
      state.truth=truthAt(state.t);
      setInputs(inputs);
      const {vx,vy}=state;
      // Advect the previous field first. This keeps the current position
      // observation at z(t) rather than translating it by the biased velocity.
      const dx=-vx*dt/step, dy=-vy*dt/step;
      const ix=floor(dx), iy=floor(dy), x=dx-ix, y=dy-iy;
      for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++) {
        const a=j*cols+i, b=a+iy*cols+ix;
        const p=u[b]*(1-x)+u[b+1]*x;
        const q=u[b+cols]*(1-x)+u[b+cols+1]*x;
        shifted[a]=p*(1-y)+q*y;
      }
      // React to the current input with exact exponential leak over this step.
      recur(shifted);
      for(let a=0;a<n;a++) u[a]=shifted[a]+alpha*(feedback[a]+drive[a]-shifted[a]);
      return publish();
    }
    reset();
    return {get:()=>state,reset,advance,setInputs};
  }

  // An event at k controls the transition k -> k+1. Keep separate tracks
  // so editing one switch after a seek preserves the other switch's events.
  const limit=Math.round(duration/dt);
  function createSession(){
    const model=create(), state=model.get(), history=[], manual=[];
    const mode={motion:true,input:true};
    const events={motion:[true],input:[true]};
    let frame=0;
    function save(){
      const {estimate,cue,truth,trueSpeed,motionSpeed}=state;
      history[frame]={estimate,cue,truth,trueSpeed,motionSpeed};
    }
    function stimulus(){
      return mode.input && events.input[frame]===undefined ? manual[frame] : null;
    }
    function preview(){
      model.setInputs({...mode,manual:stimulus()});
      if(frame===0)save();
    }
    function toggle(key){
      const track=events[key];
      track.length=frame+1;
      track[frame]=mode[key]=!mode[key];
      if(key==='input'&&!mode.input)manual.length=min(manual.length,frame+1);
      preview();
    }
    function pulse(p,count){
      if(!mode.input)return frame;
      const nextOff=events.input.indexOf(false,frame+1);
      const end=min(nextOff<0?limit:nextOff,frame+count);
      manual.length=end+1;
      manual.fill(p,frame+1);
      return end;
    }
    function advance(held){
      if(frame===limit)return;
      frame++;
      if(held&&mode.input)manual[frame]=held;
      model.advance({...mode,manual:manual[frame]});
      save();
      if(events.motion[frame]!==undefined||events.input[frame]!==undefined){
        mode.motion=events.motion[frame]??mode.motion;
        mode.input=events.input[frame]??mode.input;
        preview();
      }
    }
    function rewind(){
      frame=0;
      history.length=0;
      mode.motion=events.motion[0];
      mode.input=events.input[0];
      model.reset(mode);
      save();
    }
    function seek(k){
      k=max(0,min(limit,Math.round(k)));
      if(k<frame)rewind();
      while(frame<k)advance();
    }
    function restart(){
      for(const key of ['motion','input']){
        events[key].length=1;
        events[key][0]=mode[key];
      }
      manual.length=0;
      rewind();
    }
    save();
    return {state,mode,history,get frame(){return frame},stimulus,toggle,pulse,advance,seek,restart};
  }
  return {nx,ny,step,dt,duration,limit,tau,create,createSession,positionBounds,positionError,termsAtEstimate};
})();
if(typeof module!=='undefined') module.exports=Field;
