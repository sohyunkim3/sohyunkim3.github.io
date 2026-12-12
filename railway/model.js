// Local scripts use closures so index.html also works directly from disk.
const RailModel = (() => {
  'use strict';
  const { cos, sin, abs } = Math;
  const coach={length:136,half:14,pivot:22};
  function routeAt(t){
    // Normalized curvature at the leading bogie. Positive is a right turn.
    const phase=((t+1.65)%26+26)%26, u=phase%13;
    const a=Math.min(1,Math.max(0,Math.min(u,9.75-u)/2.75));
    return (phase<13?1:-1)*(.5-.5*Math.cos(Math.PI*a));
  }
  function makeRailEstimator(){
    // Illustrative two-state lateral vibration around a known curve equilibrium.
    // The simulated vehicle and every estimator use the same process covariance.
    const h=1/64, rate=2.45, damping=.42, decay=Math.exp(-damping*h);
    const a=decay*Math.cos(rate*h), b=decay*Math.sin(rate*h);
    const Q=2*(1-decay*decay);
    let seed=51793, elapsed=0, ticks=-18*64, x=0, v=0, base=0;
    const values={car:0,bogie:0,front:0,rear:0,yaw:0,rev:0};
    function normal(){
      let z=-3;
      for(let j=0;j<6;j++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        z+=seed/4294967296;
      }
      return z*Math.SQRT2;
    }
    // Channel, group bit, two modal gains, noise SD, curvature gain.
    // Suspension attenuates the carbody response. Bogie yaw complements the
    // accelerometers. Front wheelset acceleration is most sensitive to x.
    // These are demo parameters, not measurements from the paper.
    const channels=[
      ['car',   1,-.021,-.010,.028,.17],
      ['bogie', 2,-.074,-.042,.100,.24],
      ['yaw',   2,-.042, .180,.135,1.1],
      ['front', 4,-.196,-.064,.105,.31],
      ['rear',  4,-.156, .125,.160,.28]
    ];
    const maskOf=on=>(on[0]?1:0)|(on[1]?2:0)|(on[2]?4:0);
    const state=mask=>({mask,m:0,n:0,P:1,C:0,V:1,trail:[]});
    // All fixed combinations share the exact same run, including sensor noise.
    // Keep the live filter separate so a dropout only affects future updates.
    const fixed=Array.from({length:8},(_,mask)=>state(mask));
    const live=state(7), filters=[...fixed,live];
    function predict(f,q){
      const {m,n,P,C,V}=f;
      f.m=a*m+b*n;
      f.n=-b*m+a*n;
      f.P=a*a*P+2*a*b*C+b*b*V;
      f.C=(a*a-b*b)*C+a*b*(V-P);
      f.V=b*b*P-2*a*b*C+a*a*V+q;
    }
    function correct(f,u,w,residual,R){
      const l=f.P*u+f.C*w, r=f.C*u+f.V*w, S=u*l+w*r+R;
      const innovation=residual-u*f.m-w*f.n;
      f.m+=l*innovation/S; f.n+=r*innovation/S;
      f.P-=l*l/S; f.C-=l*r/S; f.V-=r*r/S;
    }
    function step(dt,enabled){
      live.mask=maskOf(enabled);
      elapsed+=dt;
      while(elapsed>=h){
        elapsed-=h;
        const time=++ticks*h, curve=routeAt(time);
        base+=(2.12*curve-base)*(1-Math.exp(-h/.31));
        const change=abs(curve-routeAt(time-h))/h;
        const q=Q*(1+2*change);
        [x,v]=[a*x+b*v,-b*x+a*v+Math.sqrt(q)*normal()];
        for(const f of filters)predict(f,q);
        if(ticks%4)continue;
        values.rev++;
        for(const [key,bit,u,w,noise,gain] of channels){
          const sd=noise*(1.30+.70*change);
          const residual=u*x+w*v+sd*normal();
          values[key]=gain*curve+residual;
          for(const f of filters)if(f.mask&bit)correct(f,u,w,residual,sd*sd);
        }
        // Report posterior uncertainty at measurement times, never alternate
        // between a predicted and a corrected covariance on adjacent frames.
        // Share the plot scale across all eight same-run comparisons.
        const extent=fixed.reduce((limit,f)=>Math.max(limit,abs(base+f.m)+2*Math.sqrt(f.P)),abs(base+x));
        for(const f of filters){
          f.trail.push({time,curve,extent,truth:base+x,mean:base+f.m,sigma:Math.sqrt(f.P),
            variance:f.P,allVariance:fixed[7].P});
          if(f.trail.length>16*12+2)f.trail.shift();
        }
      }
    }
    function compare(enabled){
      // A paused switch selects a complete, time-aligned run. Copy the state
      // and history so subsequent live changes cannot alter the reference.
      const source=fixed[maskOf(enabled)];
      Object.assign(live,source,{trail:source.trail.slice()});
    }
    step(18,[true,true,true]);
    values.rev=0;
    return {step,compare,read:()=>({...values,...live.trail.at(-1)}),history:()=>live.trail.slice()};
  }
  const railway=(()=>{
    const speed=62,period=26*speed;
    // Build one period of track in world coordinates. The heading is the
    // integral of curvature along the route. Opposite bends give a repeatable
    // heading, so subsequent periods use the same path plus its displacement.
    let heading=0,dx=0,dy=0;
    const turns=[0];
    for(let i=0;i<period;i++){
      const da=.00181*routeAt((i+.5)/speed);
      dx+=cos(heading+da*.5);dy+=sin(heading+da*.5);
      heading+=da;turns.push(heading);
    }
    const axis=Math.atan2(dy,dx)-.045,path=[[0,0,turns[0]-axis]];
    for(let i=0;i<period;i++){
      const a=(turns[i]+turns[i+1])*.5-axis;
      path.push([path[i][0]+cos(a),path[i][1]+sin(a),turns[i+1]-axis]);
    }
    function world(station){
      const whole=Math.floor(station),cycle=Math.floor(whole/period);
      const i=whole-cycle*period,u=station-whole,a=path[i],b=path[i+1];
      return [cycle*path[period][0]+a[0]+u*(b[0]-a[0]),
              cycle*path[period][1]+a[1]+u*(b[1]-a[1]),
              a[2]+u*(b[2]-a[2])];
    }
    // Each pair of wheelsets determines its own bogie frame. The body
    // bridges the two pivots even when only one bogie is in a bend.
    function bogieAt(s,halfBase){
      const a=world(s-halfBase),b=world(s+halfBase);
      return {s,x:(a[0]+b[0])*.5,y:(a[1]+b[1])*.5,
        yaw:Math.atan2(b[1]-a[1],b[0]-a[0])}
    }
    function coachAt(s,halfBase=6){
      const front=bogieAt(s,halfBase),span=coach.length-2*coach.pivot;
      let rear=bogieAt(s-span,halfBase);
      // Keep the pivot spacing fixed in the plane, rather than in arc length.
      for(let i=0;i<3;i++){
        const error=Math.hypot(front.x-rear.x,front.y-rear.y)-span;
        if(abs(error)<1e-8)break;
        rear=bogieAt(rear.s+error,halfBase);
      }
      return {front,rear,yaw:Math.atan2(front.y-rear.y,front.x-rear.x)}
    }
    return {speed,world,coachAt}
  })();
  return { railway, coach, makeRailEstimator };
})();
