// Fixed, equally scaled world axes. The viewport follows the car without
// rotating or zooming, so an error vector has the same scale over the full run.
const TestTrack = (() => {
  'use strict';
  const {PI,min,max,atan2,hypot}=Math;
  const {radius,entryX,stopX,dt}=ProvingGround;
  const paper='#f7f4ea', ink='#193938', amber='#b84b16', teal='#006f67';
  function draw(g,w,h,data,index,frac,obs,on,space) {
    const current=data[index],next=data[min(data.length-1,index+1)];
    const car=ProvingGround.reference(current.r.t+frac*dt);
    // Use the gap between the legend and the inset windows for the car
    // and both estimates. Preserve the same scale through the manoeuvre.
    const {top,bottom,gutter}=space, room=bottom-top;
    const k=min(w/32,(room-12)/15,22);
    const turn=car.heading/(PI/2);
    const cx=w*(.425+.145*turn), cy=top+room*(.53-.13*turn);
    const ox=cx-car.x*k,oy=cy+car.y*k;
    const P=(x,y)=>[ox+k*x,oy-k*y];
    const mix=(x,y)=>P(current[x]+(next[x]-current[x])*frac,
                       current[y]+(next[y]-current[y])*frac);
    const kf=mix('x','y'),corrected=mix('fx','fy');
    function line(pts,color,width,dash=[]) {
      g.beginPath();
      for(const p of pts)g.lineTo(...p);
      g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();
      g.setLineDash([]);
    }
    function circle(p,r,color,width=0){
      g.beginPath();g.arc(...p,r,0,2*PI);
      if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke()}
      else {g.fillStyle=color;g.fill()}
    }
    g.save();
    g.fillStyle='#f9f8f0';g.fillRect(0,0,w,h);
    g.lineCap='butt';g.lineJoin='round';
    // Light 5 m station grid and the two boundaries of the test lane.
    const step=5*k;
    g.beginPath();
    for(let u=ox%step;u<w;u+=step){g.moveTo(u,0);g.lineTo(u,h)}
    for(let v=oy%step;v<h;v+=step){g.moveTo(0,v);g.lineTo(w,v)}
    g.strokeStyle='#e5e7df';g.lineWidth=.85;g.stroke();
    function alignment(offset,width,color,dash=[]){
      const r=(radius-offset)*k;
      g.beginPath();
      g.moveTo(...P(-w/k,offset));g.lineTo(...P(entryX,offset));
      g.arc(...P(entryX,radius),r,PI/2,0,true);
      g.lineTo(...P(entryX+radius-offset,180));
      g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();
      g.setLineDash([]);
    }
    alignment(0,k*8.4,'#dce5df');
    for(const side of [-1,1]){
      alignment(4.2*side,1,'#a8b8b1');
      alignment(3.84*side,1.4,'#fdfcf8');
    }
    alignment(0,1.15,'#9baea8',[k*1.9,k*1.55]);
    const stop=stopX+2.9;
    const label=P(stop,4.2);
    line([P(stop,-4.17),label],'#839591',max(2,k*.19));
    g.font='12px "Segoe UI",Arial,sans-serif';g.textAlign='center';
    g.fillStyle='#566f6a';g.fillText('Stop line',label[0],label[1]-8);

    // Measurements are discrete. Interpolate the car and estimates between
    // samples, never drawing the future part of any estimated path.
    g.lineCap='round';
    if(obs) {
      for(let j=max(0,index-23);j<=index;j++){
        const p=P(data[j].zx,data[j].zy),r=j===index?3.8:2.55;
        g.globalAlpha=.83-(index-j)*.021;
        circle(p,r+.9,paper);circle(p,r,'#53647d');
      }
      g.globalAlpha=1;
    }
    const past=data.slice(max(0,index-45),index+1);
    line([...past.map(q=>P(q.r.x,q.r.y)),[cx,cy]],'#425d58',1.25);
    function trail(x,y,tip,color,dash){
      const pts=past.map(q=>P(q[x],q[y]));pts.push(tip);
      line(pts,'#fbfaf5c9',3.9,dash);line(pts,color,2.1,dash);
    }
    trail('x','y',kf,amber,[6,4]);
    if(on)trail('fx','fy',corrected,teal,[]);
    TestCar.draw(g,cx,cy,car.heading,k);

    const dx=corrected[0]-kf[0],dy=corrected[1]-kf[1],len=hypot(dx,dy);
    if(on && len>24){
      g.save();g.translate(...kf);g.rotate(atan2(dy,dx));
      const arrow=[[len-15,-3.7],[len-9,0],[len-15,3.7]];
      for(const [color,width] of [[paper,4],[teal,1.9]]){
        line([[0,0],[len-10,0]],color,width);line(arrow,color,width);
      }
      g.restore();
    }
    g.save();g.translate(...kf);g.rotate(PI/4);
    g.fillStyle=paper;g.fillRect(-5,-5,10,10);
    g.strokeStyle=amber;g.lineWidth=2.35;g.strokeRect(-4.35,-4.35,8.7,8.7);g.restore();
    if(on){
      circle(corrected,6,paper,4.5);circle(corrected,6,teal,2.55);
    }
    // This point is the vehicle centre, even when the estimate is very close.
    for (const [color,width] of [[paper,3.4],[ink,1.7]]) {
      line([[cx-3.8,cy],[cx+3.8,cy]],color,width);
      line([[cx,cy-3.8],[cx,cy+3.8]],color,width);
    }
    // Fade only the boundary of the drawing so the fixed readouts stay legible.
    const fade=g.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,paper);
    fade.addColorStop(top/h,'#f7f4eaec');
    fade.addColorStop((top+min(42,room*.19))/h,'#f7f4ea00');
    fade.addColorStop(bottom/h,'#f7f4ea00');
    fade.addColorStop(1,paper);
    g.fillStyle=fade;g.fillRect(0,0,w,h);
    const base=bottom-13, mark=w-gutter-step-30;
    g.lineCap='butt';
    line([[mark,base-5],[mark,base],[mark+step,base],[mark+step,base-5]],'#536c67',1.3);
    g.textAlign='left';g.fillStyle='#455e5a';g.fillText('5 m',mark+step+7,base+2.5);
    g.restore();
  }
  return {draw};
})();
