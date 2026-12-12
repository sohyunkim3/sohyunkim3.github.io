// Painted paper and graphite miniature, projected in the same space as the hill.
const ModelDrone = (() => {
  'use strict';
  const corners = [[-35,-14], [20,-32], [-20,32], [30,14]];
  const cap = [[-15,-6],[-13,-8],[10,-8],[15,-5],[15,5],[10,8],[-13,8],[-15,6]];
  const tau = Math.PI * 2;

  const nosePoint=[14,0,-9];
  function geometry(heading,tilt){
    const c=Math.cos(heading), s=Math.sin(heading);
    const rise=Math.sqrt(Math.max(0,1-tilt*tilt));
    const p=(u,v,z)=>[c*u-s*v,tilt*(s*u+c*v)-rise*z];
    return {p,rise};
  }
  function lens(x,y,width,{heading,tilt,bank}){
    const [a,b]=geometry(heading,tilt).p(...nosePoint);
    const c=Math.cos(bank),s=Math.sin(bank);
    return [x+(c*a-s*b)*width/105,y+(s*a+c*b)*width/105];
  }
  function draw(ctx,x,y,width,{heading,tilt,bank},time) {
    const {p,rise}=geometry(heading,tilt);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(bank);
    ctx.scale(width/105,width/105);
    ctx.lineJoin=ctx.lineCap='round';

    function poly(points,color) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
      ctx.closePath();
      ctx.fillStyle=color;
      ctx.fill();
    }
    function oval(x,y,rx,ry,color) {
      ctx.beginPath();
      ctx.ellipse(x,y,rx,ry,0,0,tau);
      ctx.fillStyle=color;
      ctx.fill();
    }
    function rod(a,b,size,color) {
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
      ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke();
    }
    function arm(u,v) {
      const root=p(u*.32,v*.19,-1.6);
      const end=p(u,v,-.5);
      rod(root,end,3.4,'#544e47');
      rod([root[0],root[1]-.9],[end[0],end[1]-.9],2.1,'#847b6e');
      rod([root[0],root[1]-1.55],[end[0],end[1]-1.55],.6,'#c2b5a4');
      const [a,b]=end;
      const metal=ctx.createLinearGradient(a-3,b,a+3,b);
      metal.addColorStop(0,'#4b433d');
      metal.addColorStop(.55,'#7c7162');
      metal.addColorStop(1,'#b4a591');
      oval(a,b,3.2,tilt*3.2,metal);
      ctx.fillStyle=metal;
      ctx.fillRect(a-3.2,b-4*rise,6.4,4*rise);
      oval(a,b-4*rise,3.2,tilt*3.2,'#cfc1ac');
      rod(p(u,v,3.5),p(u,v,6),3,'#70665a');
    }
    function rotor(u,v) {
      const [a,b]=p(u,v,6.5);
      ctx.save();
      ctx.translate(a,b);
      ctx.scale(1,tilt);
      oval(0,0,16.5,16.5,'rgba(86,77,65,.067)');
      ctx.strokeStyle='#8d817222';ctx.lineWidth=.55;ctx.stroke();
      // Whole turns over the sixteen-second vignette.
      const phase=Math.sign(u*v)*tau*19*(time%16)/16 + u*.14 + v*.04;
      ctx.rotate(phase);
      for(let i=0;i<2;i++){
        ctx.rotate(Math.PI);
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,16,-.85,.06);ctx.closePath();
        ctx.fillStyle='#6859460d';ctx.fill();
        oval(8,-.4,8,1.65,'#5147391f');
      }
      ctx.restore();
      oval(a,b,2.45,1.25,'#423d38');
      oval(a+.3,b-.45,1.85,.55,'#807567');
    }
    function ring(size,z) { return cap.map(([u,v])=>p(u*size,v*size,z)); }
    function shell(base,top,side,front) {
      poly(base,side);
      for (let i=0;i<base.length;i++) {
        const j=(i+1)%base.length;
        if(base[i][0]>base[j][0]) poly([base[i],base[j],top[j],top[i]],i===3||i===4?front:side);
      }
    }

    for(const [u,v] of corners)if(v<0)arm(u,v);
    const lower=ring(.72,-6), middle=ring(1,1), rim=ring(.98,4.4), lid=ring(.9,5.5);
    shell(lower,middle,'#514b44','#3e3934');
    shell(middle,rim,'#726c62','#625a52');
    shell(rim,lid,'#bdb1a1','#dacbb7');
    poly(lid,'#f6ecdc');
    rod(lid[5],lid[6],.7,'#fffcf4');
    for(const [u,v] of corners)if(v>0)arm(u,v);

    const back=p(7,0,-8.2), nose=p(...nosePoint);
    rod(p(9,0,-4),back,4,'#37332e');
    rod(back,nose,7.2,'#49433b');
    oval(...nose,2.95,3.6,'#655d52');
    oval(nose[0]+.35,nose[1],2,2.55,'#332f2b');
    for(const [u,v] of corners)rotor(u,v);
    ctx.restore();
  }
  return {draw,lens};
})();
