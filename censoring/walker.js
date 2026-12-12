// A small articulated wooden figure. Local +z is forward, +y is up.
const HillWalker = (() => {
  'use strict';
  const {PI,sin,cos,min,max,sqrt,hypot,atan2}=Math;
  const stride=1.35*16/15;
  const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
  const orange=[207,106,37], pants=[69,64,59], shoes=[53,48,43];
  const wood=[221,173,126], hair=[66,53,44];

  // During stance, the heel and then the toe pivot in fixed ground positions.
  // The swing foot catches up one complete stride before its next heel strike.
  function step(phase) {
    const swing=(phase-.59)/.41;
    const lift=swing>0?.087*sin(PI*swing)**2:0;
    const pitch=-.17*(1-smooth(phase/.09))+.86*smooth((phase-.43)/.235)
      -1.03*smooth((phase-.665)/.298);
    const pivot=pitch<0?-.072:.188;
    const floorZ=.365+stride*(smooth(swing)-phase);
    const rotate=(y,z)=>[lift+y*cos(pitch)-(z-pivot)*sin(pitch),
      floorZ+pivot+y*sin(pitch)+(z-pivot)*cos(pitch)];
    return {pitch,rotate};
  }

  function draw(ctx,project,t) {
    const parts=[];
    const phase=t*15/16%1, a=phase*PI*2;
    const hipY=.919-.021*cos(2*a-.7), sway=.021*sin(a+.13);
    const twist=.156*cos(a-.24);
    const plane=(x,y,z,pitch=0,yaw=0)=>{
      const c=cos(pitch),s=sin(pitch),u=cos(yaw),v=sin(yaw);
      return (dx,dy,dz)=>{
        const forward=dy*s+dz*c;
        return [x+dx*u+forward*v,y+dy*c-dz*s,z+forward*u-dx*v];
      };
    };
    // Join two chamfered cross sections. Each part is convex, so only the
    // outward faces need to be drawn, in order from the far limb to the near.
    function solid(transform,material,y0,y1,w,d,w1=w,d1=d) {
      function ring(y,b,l){
        b*=.5;l*=.5;
        const bevel=.24*min(b,l);
        return [[-b+bevel,-l],[b-bevel,-l],[b,-l+bevel],[b,l-bevel],
          [b-bevel,l],[-b+bevel,l],[-b,l-bevel],[-b,-l+bevel]]
          .map(([x,z])=>transform(x,y,z));
      }
      const vertices=[...ring(y0,w,d),...ring(y1,w1,d1)];
      const points=vertices.map(p=>project(...p));
      const faces=[];
      function face(ids){
        const [i,j,k]=ids;
        const [x,y]=points[i],[u,v]=points[j],[r,q]=points[k];
        if((u-x)*(q-y)-(v-y)*(r-x)<=0)return;
        const p=vertices[i],b=vertices[j],c=vertices[k];
        const dx=b[0]-p[0],dy=b[1]-p[1],dz=b[2]-p[2];
        const ex=c[0]-p[0],ey=c[1]-p[1],ez=c[2]-p[2];
        const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
        const light=(.41*nx+.8*ny+.43*nz)/hypot(nx,ny,nz);
        const color=material.map(ch=>min(255,Math.round(ch*(.93+.31*light)+max(0,light)*13)));
        faces.push({ids,fill:'rgb('+color.join(',')+')'});
      }
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face([i,i+8,j+8,j]);
      }
      face([15,14,13,12,11,10,9,8]);
      face([0,1,2,3,4,5,6,7]);
      parts.push({points,faces,depth:project(...transform(0,(y0+y1)/2,0))[2]});
    }
    function limb(x,from,to,color,w,d,end){
      const y=to[0]-from[0],z=to[1]-from[1];
      solid(plane(x,from[0],from[1],atan2(z,y)),color,-.022,hypot(y,z)+.023,w,d,end,end*d/w);
    }
    for(const side of [-1,1]){
      const foot=step((phase+(side<0?.5:0))%1);
      const x=sway*.32+side*.101;
      const ankle=foot.rotate(.086,0);
      const heel=foot.rotate(0,.058);
      solid(plane(x,...heel,foot.pitch),shoes,.003,.108,.129,.26,.12,.217);
      const hip=[hipY,side*.025*cos(a-.18)];
      const dy=hip[0]-ankle[0],dz=hip[1]-ankle[1];
      const length=hypot(dy,dz);
      const bend=sqrt(max(.0001,.436**2-length*length/4));
      const knee=[(hip[0]+ankle[0])/2-dz*bend/length,(hip[1]+ankle[1])/2+dy*bend/length];
      limb(x,ankle,knee,pants,.113,.129,.14);
      limb(x,knee,hip,pants,.14,.157,.171);

      const swing=side*cos(a-.29);
      const shoulder=[hipY+.466,.043-side*.032*cos(a-.24)];
      const upper=-.44*swing-.092, lower=upper+.30-.14*swing;
      const elbow=[shoulder[0]-.298*cos(upper),shoulder[1]+.298*sin(upper)];
      const wrist=[elbow[0]-.259*cos(lower),elbow[1]+.259*sin(lower)];
      const armX=sway+side*.221;
      limb(armX,elbow,shoulder,orange,.109,.123,.129);
      limb(armX,wrist,elbow,orange,.09,.097,.111);
      solid(plane(armX,...wrist,-lower),wood,-.137,.006,.074,.084,.073,.078);
    }
    const body=plane(sway,hipY,0,.087,twist);
    solid(body,pants,-.075,.017,.331,.217);
    solid(body,orange,-.012,.471,.343,.236,.371,.253);
    solid(body,orange,.469,.524,.371,.253,.265,.179);
    solid(body,wood,.512,.63,.103,.109);
    const head=plane(...body(0,.585,.024),.032,twist*.25);
    solid(plane(...head(0,0,.022),.032,twist*.25),wood,0,.154,.161,.141,.18,.15);
    solid(plane(...head(0,0,.023),.032,twist*.25),hair,.15,.239,.185,.158);
    solid(plane(...head(0,0,-.079),.032,twist*.25),hair,.045,.239,.185,.063);
    parts.sort((l,r)=>r.depth-l.depth);
    ctx.save();
    ctx.lineWidth=.42;ctx.lineJoin='round';
    for(const {points,faces} of parts)for(const {ids,fill} of faces){
      ctx.beginPath();
      for(const id of ids)ctx.lineTo(points[id][0],points[id][1]);
      ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=fill;ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
  return {draw};
})();
