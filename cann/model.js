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
    for(let i=1;i<=Math.round(duration/dt);i++){
      const t=i*dt,v=velocityAt(t-dt/2,motion);
      path.x+=dt*v.vx;path.y+=dt*v.vy;
      const truth=truthAt(t),cue=observe(t,truth)||truth;
      for(const key of ['x','y']){
        lo[key]=min(lo[key],path[key],truth[key],cue[key]);
        hi[key]=max(hi[key],path[key],truth[key],cue[key]);
      }
    }
    function padded(key){
      const margin=max(.25,.05*(hi[key]-lo[key]));
      return [floor(10*(lo[key]-margin))/10,Math.ceil(10*(hi[key]+margin))/10];
    }
    return {x:padded('x'),y:padded('y')};
  }
  const bound=(x,r)=>min(r,max(-r,x));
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
          state.drive[b]=drive[a];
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
      drive.fill(0);
      return publish();
    }
    function advance({motion=true,input=true,manual=null}={}) {
      if(tick>=duration/dt) return state;
      const t=++tick*dt, truth=truthAt(t);
      const cue=!input ? null : manual ? {x:manual.x,y:manual.y,value:inputAmplitude} : observe(t,truth);
      if(cue) gaussian(drive,cue.x,cue.y,width,cue.value);
      else drive.fill(0);
      // A user-placed peak can start right at an edge. Taper outward
      // advection over the last two cells; leave inward motion unchanged.
      // Compare both speeds at the integration midpoint. The boundary taper
      // is only a numerical constraint, independent of the measured speed.
      const v=velocityAt(t-.5*dt,motion);
      const taper=(value,pos,size)=>
        value*min(1,max(0,((size-1)*step/2-Math.sign(value)*pos)/(2*step)));
      const vx=taper(v.vx,state.estimate.x,nx), vy=taper(v.vy,state.estimate.y,ny);
      Object.assign(state,{t,truth,cue,vx,vy,trueSpeed:v.trueSpeed,motionSpeed:v.motionSpeed});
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
    return {get:()=>state,reset,advance};
  }
  return {nx,ny,step,dt,duration,tau,create,positionBounds};
})();
if(typeof module!=='undefined') module.exports=Field;
