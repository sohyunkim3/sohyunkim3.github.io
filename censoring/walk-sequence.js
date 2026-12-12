// Animation cues for the miniature walk. All traces are hand-authored artwork.
// Positions refer to the 640-unit horizontal composition of the inset.
const WalkSequence = (() => {
  'use strict';
  const duration=16, width=640, exit=4.388, returned=8.314;

  // Piecewise cubic interpolation, with a pause at each change of direction.
  function curve(keys){
    const slope=i=>(keys[i+1][1]-keys[i][1])/(keys[i+1][0]-keys[i][0]);
    const tangents=keys.map((_,i)=>{
      if(!i||i===keys.length-1)return 0;
      const a=slope(i-1),b=slope(i);
      return a*b<=0?0:2*a*b/(a+b);
    });
    return t=>{
      if(t<=keys[0][0])return keys[0][1];
      let i=0;
      while(i<keys.length-1 && t>keys[i+1][0])i++;
      if(i===keys.length-1)return keys[i][1];
      const [a,l]=keys[i],[b,r]=keys[i+1],u=(t-a)/(b-a);
      return l+(r-l)*u*u*(3-2*u)+(b-a)*u*(1-u)*((1-u)*tangents[i]-u*tangents[i+1]);
    };
  }

  const blocking=curve([
    [0,276],[.54,318],[1.34,269],[2.04,326],[2.46,295],[2.92,330],[3.24,359],
    [3.62,419],[4,518],[exit,640],[4.88,775],[5.6,859],[6.2,875],[6.8,844],
    [7.5,795],[7.94,737],[returned,640],[8.77,523],[9.2,439],[9.64,382],
    [10.3,299],[10.94,366],[11.72,303],[12.28,333],[12.94,271],[13.6,288],
    [14.31,229],[14.92,292],[15.37,247],[16,276]
  ]);
  const shared=curve([
    [0,279],[.65,310],[1.39,278],[2.13,315],[2.57,304],[2.92,323],[3.24,355],
    [3.62,414],[4,509],[exit,638],[4.86,748],[5.6,815],[6.45,851],[7.54,875],
    [8.4,884],[9.7,889],[11.6,878],[13.7,855],[16,843]
  ]);
  const corrected=curve([
    [returned,639],[8.42,621],[8.8,524],[9.22,442],[9.67,382],[10.39,308],
    [11.03,355],[11.79,312],[12.34,327],[13.05,281],[13.64,286],[14.4,240],
    [15.01,280],[15.49,259],[16,278]
  ]);
  const first=curve([[0,1],[2.85,1],[3.56,3],[3.96,11],[4.16,24],[exit,49]]);
  const standard=curve([[exit,49],[4.72,85],[5.18,97],[5.97,100],[16,100]]);
  const proposed=curve([
    [exit,49],[4.72,80],[5.27,94],[6.03,96],[6.91,93],[7.53,87],
    [8.09,74],[returned,64],[8.46,26],[8.76,6],[9.29,1],[16,1]
  ]);
  // The slight bob of the shot repeats with the walker's fifteen strides.
  function pose(t){
    const x=blocking(t),a=t*2*Math.PI/duration;
    const bob=7.3*Math.sin(15*a)+3.4*Math.sin(7*a)+2.1*Math.sin(31*a);
    return (x+Math.min(1,Math.abs(x-width)/55)*bob)/width;
  }
  const sample=t=>{
    const phase=t<exit?0:t<returned?1:2;
    const old=shared(t);
    return {
      t,phase,x:phase===1?null:Math.min(width,Math.round(width*pose(t))),
      conventional:old,proposed:phase<2?old:corrected(t),
      pOld:phase===0?first(t):standard(t),pNew:phase===0?first(t):proposed(t)
    };
  };
  return {duration,width,exit,returned,pose,sample,curve};
})();
