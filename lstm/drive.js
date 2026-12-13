// The reference trajectory is used for the car and the error plot only.
// The estimator sees noisy position measurements, never the driving schedule.
const ProvingGround = (() => {
  'use strict';
  const dt = .1, windowSize = 14, radius = 39;
  const speed = 22.5, cornerSpeed = 18;
  const brake = 2.4, stop = 4.2, launch = 6, cruise = 10, bend = 10.6;
  const exit = bend + Math.PI * radius / (2 * cornerSpeed), duration = 16.4;
  const stopX = speed * (brake + stop) / 2;
  const entryX = stopX + cornerSpeed * (bend - (launch+cruise)/2);

  function reference(t) {
    let x, y=0, heading=0, v=speed, a=0, phase;
    if(t < brake) {
      x = t*v;
      phase = 'Cruise';
    } else if (t < stop) {
      a = -speed/(stop-brake);
      v = speed + (t-brake)*a;
      x = stopX + .5*v*(t-stop);
      phase = 'Hard braking';
    } else if (t < launch) {
      x = stopX;
      v = 0;
      phase = 'Stopped';
    } else if (t < bend) {
      a = t < cruise ? cornerSpeed/(cruise-launch) : 0;
      v = Math.min(cornerSpeed, (t-launch)*cornerSpeed/(cruise-launch));
      x = t < cruise ? stopX + .5*(t-launch)*v : entryX + (t-bend)*v;
      phase = t < cruise ? 'Accelerating' : 'Cruise';
    } else {
      v = cornerSpeed;
      heading = Math.min(Math.PI/2, (t-bend)*v/radius);
      x = entryX + radius*Math.sin(heading);
      y = radius*(1-Math.cos(heading)) + Math.max(0,t-exit)*v;
      phase = t < exit ? 'Left turn' : 'Cruise';
    }
    return {t,x,y,v,a,heading,phase};
  }

  // Identical, independent x and y blocks of the 4-state CVKF.
  function axis() {
    const q = 10, r = 9;
    let pos, vel=0, pp=r, pv=0, vv=400;
    return z => {
      if(pos === undefined) { pos=z; return [pos,vel]; }
      const p = pp + 2*dt*pv + dt*dt*vv + q*dt**4/4;
      const c = pv + dt*vv + q*dt**3/2;
      const w = vv + dt*dt*q;
      const k = p/(p+r), l = c/(p+r);
      const pred = pos+dt*vel;
      pos = pred + k*(z-pred);
      vel += l*(z-pred);
      pp = (1-k)*p;
      pv = (1-k)*c;
      vv = w-l*c;
      return [pos,vel];
    };
  }

  function gaussian(seed) {
    const u = () => ((seed = (Math.imul(1664525,seed)+1013904223) >>> 0)+.5)/4294967296;
    return () => Math.sqrt(-2*Math.log(u())) * Math.cos(2*Math.PI*u());
  }

  function simulate(model,seed=37) {
    const noise=gaussian(seed), kx=axis(), ky=axis();
    const rows=[], samples=[];
    // Warm up from the preceding straight to fill the first history.
    for(let i=-60; i<=Math.round(duration/dt); i++) {
      const r=reference(i/10);
      const zx=r.x+3*noise(), zy=r.y+3*noise();
      const [x,vx]=kx(zx), [y,vy]=ky(zy);
      rows.push([zx,zy,x,vx,y,vy]);
      if(i<0) continue;
      const history = rows.slice(-windowSize);
      const [dx,dy] = model.predict(history);
      // No correction is written back to the next recursive filter step.
      const fx=x+dx, fy=y+dy;
      samples.push({r,zx,zy,x,y,dx,dy,fx,fy,history,
        raw:Math.hypot(x-r.x,y-r.y),net:Math.hypot(fx-r.x,fy-r.y)});
    }
    return samples;
  }
  return {simulate,reference,dt,duration,brake,stop,launch,bend,exit,entryX,stopX,radius};
})();
if(typeof module!=='undefined') module.exports=ProvingGround;
