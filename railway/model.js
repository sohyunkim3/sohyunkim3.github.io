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
    // Reduced slow-motion illustration. A known curve profile shifts the
    // equilibrium. The two states describe vibration about that equilibrium.
    // All modal gains, sensor noises and units below are illustrative.
    const h=1/64, rate=2.45, damping=.42, decay=Math.exp(-damping*h);
    const a=decay*Math.cos(rate*h), b=decay*Math.sin(rate*h);
    const Q=2*1.52**2*(1-decay*decay);
    let seed=51793, elapsed=0, ticks=-18*64;
    let x=0,v=0,m=0,n=0,P=2.31,C=0,V=2.31,base=0;
    const values={car:0,bogie:0,front:0,rear:0,yaw:0,rev:0};
    const trail=[];
    function normal(){
      let z=-3;
      for(let j=0;j<6;j++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        z+=seed/4294967296;
      }
      return z*Math.SQRT2;
    }
    // group, two residual gains, noise SD, response to signed curvature.
    // Lateral acceleration in m/s² and bogie yaw rate in deg/s.
    const channels=[
      ['car',0,-.021,-.010,.025,.17],
      ['bogie',1,-.074,-.042,.073,.24],
      ['yaw',1,-.042,.18,.22,1.1],
      ['front',2,-.196,-.064,.14,.31],
      ['rear',2,-.156,.125,.18,.28]
    ];
    function sample(){
      const time=ticks*h;
      return {time,mean:base+m,sigma:Math.sqrt(P),curve:routeAt(time)};
    }
    function step(dt,enabled){
      elapsed+=dt;
      while(elapsed>=h){
        elapsed-=h;
        const time=++ticks*h, curve=routeAt(time);
        base+=(2.12*curve-base)*(1-Math.exp(-h/.31));
        // Use extra process variance at transitions to allow for unmodelled
        // suspension lag. The filter allows rougher track than the simulated run.
        const change=Math.abs(curve-routeAt(time-h))/h;
        const q=Q*(1+2*change);
        [x,v]=[a*x+b*v,-b*x+a*v+.32*Math.sqrt(q)*normal()];
        [m,n]=[a*m+b*n,-b*m+a*n];
        [P,C,V]=[a*a*P+2*a*b*C+b*b*V,(a*a-b*b)*C+a*b*(V-P),
          b*b*P-2*a*b*C+a*a*V+q];
        if(ticks%4)continue;
        values.rev++;
        for(const [key,group,u,w,noise,gain] of channels){
          // The simplified observation law is less precise during curve entry and exit.
          const sd=noise*(1.30+.70*change);
          const trend=gain*curve;
          const z=values[key]=trend+u*x+w*v+sd*normal();
          if(!enabled[group])continue;
          const l=P*u+C*w, r=C*u+V*w, S=u*l+w*r+sd*sd;
          const innovation=z-trend-u*m-w*n;
          m+=l*innovation/S; n+=r*innovation/S;
          P-=l*l/S; C-=l*r/S; V-=r*r/S;
        }
        trail.push(sample());
        if(trail.length>16*15+1)trail.shift();
      }
    }
    step(18,[true,true,true]);
    values.rev=0;
    return {step,read:()=>({...values,...sample(),truth:base+x}),history:()=>trail.slice()};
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
