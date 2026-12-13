// A small faceted fox. Local +x is forward. All distances are in nose-to-rump lengths.
const drawFox = (() => {
  const {sin,cos,PI,max,round,hypot} = Math;
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  function palette(low,high) {
    return Array.from({length:17},(_,i) => 'rgb('+mix(low,high,i/16).map(round).join(',')+')');
  }
  const russet = palette([146,48,20],[242,119,40]);
  const ginger = palette([162,52,19],[253,147,54]);
  const copper = palette([110,51,28],[211,81,21]);
  const cream = palette([190,151,112],[255,249,224]);
  const dark = palette([39,33,33],[75,57,49]);
  const black = palette([26,27,27],[46,43,40]);
  const coat = [russet, russet, copper, copper, copper, russet, russet, ginger];
  const bib = [russet, russet, cream, cream, cream, russet, russet, ginger];
  const muzzle = [ginger, cream, cream, cream, cream, cream, ginger, russet];
  const white = Array(8).fill(cream), nose = Array(8).fill(black);
  const section = [[.48,1],[1,.45],[1,-.28],[.52,-.94],[-.52,-.94],[-1,-.28],[-1,.45],[-.48,1]];
  const square = [[1,-1],[1,1],[-1,1],[-1,-1]];

  // look is the signed angle to the marker relative to the body, in radians.
  return function drawFox(ctx,project,x,y,heading,stride,size=1,time=0,look=0) {
    const c=cos(heading), s=sin(heading);
    const faces=[];
    const rise=.018*cos(2*stride+.7);
    const alert=Math.min(1,Math.abs(look));
    const sway=(.095*sin(stride-.22)+.1*sin(time*1.6))*(1-.88*alert);
    const yaw=look+sway;
    const cy=cos(yaw),sy=sin(yaw);
    const light=[-.47*c+.26*s, .47*s+.26*c, .84];
    const point=(a,b,h) => project(x+size*(a*c-b*s),y+size*(a*s+b*c),size*h);
    function path(points,color,join=false) {
      ctx.beginPath();
      ctx.moveTo(points[0][0],points[0][1]);
      for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
      ctx.closePath();
      ctx.fillStyle=color;
      if(join){ctx.strokeStyle=color;ctx.stroke()}
      ctx.fill();
    }
    function shadow(a,b,rx,ry,opacity) {
      const outline=[];
      for(let j=0;j<16;j++){
        const u=PI*j/8;
        outline.push(point(a+rx*cos(u),b+ry*sin(u),.002));
      }
      path(outline,'rgba(53,54,36,'+opacity+')');
    }
    // Project each vertex once. Keep its model coordinates for directional light.
    const vertex=(a,b,h) => [...point(a,b,h),a,b,h];
    function face(vertices,color,detail) {
      const [a,b]=vertices, d=vertices[vertices.length-1];
      if((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])>=0) return;
      const ux=b[3]-a[3],uy=b[4]-a[4],uz=b[5]-a[5];
      const vx=d[3]-a[3],vy=d[4]-a[4],vz=d[5]-a[5];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const sun=(nx*light[0]+ny*light[1]+nz*light[2])/hypot(nx,ny,nz);
      const shade=color[round(8+8*sun)];
      const depth=vertices.reduce((v,p)=>v+p[2],0)/vertices.length;
      faces.push({vertices,depth,shade,detail});
    }
    function ring(a,b,h,w,r,transform=vertex) {
      return section.map(([u,v])=>transform(a,b+w*u,h+r*v));
    }
    function bridge(a,b,colors,details) {
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        face([a[i],b[i],b[j],a[j]],colors[i],details?.[i]);
      }
    }
    function sweep(rings,colors,details={}) {
      face(rings[0],colors[0][1]);
      for(let i=1;i<rings.length;i++) bridge(rings[i-1],rings[i],colors[i-1],details[i-1]);
      face(rings[rings.length-1].slice().reverse(),colors[colors.length-1][1]);
    }
    ctx.save();
    ctx.lineWidth=.52;
    ctx.lineJoin='round';
    shadow(-.095,0,.655,.204,.13);
    shadow(-.035,0,.437,.149,.14);
    shadow(-.725,.064,.32,.105,.075);

    // Opposite fore and hind paws lift together. The grounded paws move back
    // at constant speed in the body frame, then swing forward on a low arc.
    for(const fore of [false,true]) for(const side of [-1,1]){
      const phase=stride+((side>0)===fore?0:PI);
      const u=(phase/(2*PI)%1+1)%1;
      const swing=max(0,-sin(phase));
      const joint=fore?.156:-.257, lateral=side*.099;
      const step=.178*(u<.5?1-4*u:-cos(2*PI*(u-.5)));
      const lift=.098*swing;
      const paw=joint+step;
      function ankle(a,h,rx,ry){
        return square.map(([i,j])=>vertex(a+rx*i,lateral+ry*j,h));
      }
      const hip=ankle(joint,.391+rise,fore?.068:.094,.048);
      const knee=ankle(joint+(fore?-.037:.058)+step*.31,.226+lift*.44+rise*.3,fore?.047:.059,.042);
      const hock=ankle(joint+(fore?.006:-.056)+step*.69,.135+lift*.86,.033,.037);
      const heel=ankle(paw,.062+lift,.026,.031);
      const sole=ankle(paw+.023,.009+lift,.052,.036);
      bridge(hip,knee,[russet,copper,copper,russet]);
      bridge(knee,hock,fore?[copper,dark,dark,dark]:[copper,copper,copper,copper]);
      bridge(hock,heel,[dark,dark,dark,dark]);
      bridge(heel,sole,nose);
      shadow(paw+.012,lateral,.077,.045,.26-.18*swing);
    }

    // The tail bends a little more towards its tip, with a delayed counter-swing.
    function brush(t,h,w,r){
      const sway=t*(.092+.21*sin(stride-1.3*t)+.10*sin(time*1.3));
      return ring(-.321-.84*t,sway,h+rise+.034*t*sin(2*stride-2*t),w,r);
    }
    sweep([brush(1,.335,.01,.012),brush(.83,.295,.098,.104),
      brush(.68,.287,.134,.135),brush(.44,.325,.153,.156),
      brush(.21,.397,.105,.118),brush(0,.4,.083,.082)],
      [white,white,coat,coat,coat]);

    const torso=(a,h,w,r)=>ring(a,.016*sin(stride)*a,h+rise,w,r);
    sweep([torso(-.386,.358,.061,.083),torso(-.298,.355,.148,.172),
      torso(-.138,.359,.142,.154),torso(.073,.385,.151,.175),
      torso(.185,.429,.145,.181),torso(.274,.444,.078,.117)],
      [coat,coat,coat,bib,[russet,cream,cream,cream,cream,cream,russet,ginger]]);

    // The neck root stays over the shoulders while the muzzle lifts and
    // the ears turn with the skull. Keep the ordinary gait when looking ahead.
    function head(a,b,h) {
      const neck=Math.min(1,max(0,(a-.042)/.214));
      const angle=sway+look*neck;
      const u=neck===1?cy:cos(angle),v=neck===1?sy:sin(angle);
      const lift=alert*neck*(.033+.18*(a-.223));
      return vertex(.223+(a-.223)*u-b*v,(a-.223)*v+b*u,
        h+rise+lift+(.014*sin(2*stride-.8)+.045*(a-.22)*sin(2*stride))*(1-.8*alert));
    }
    // Eyes and cheek markings are inlaid in the face facets.
    function cheek([a,b,c,d]) {
      const high=a[5]>d[5];
      const p=(u,v)=>mix(mix(a,b,u),mix(d,c,u),high?v:1-v);
      path([p(0,0),p(.65,.52),p(1,.41),p(1,1),p(0,1)],cream[15]);
      path([p(.40,.12),p(.60,.01),p(.79,.15),p(.76,.48),p(.59,.61),p(.43,.48)],black[0]);
    }
    const mask=(a,h,w,r)=>ring(a,0,h,w,r,head);
    sweep([mask(.042,.471,.086,.065),mask(.205,.533,.156,.154),
      mask(.298,.549,.181,.157),mask(.446,.525,.09,.097),
      mask(.556,.491,.06,.046),mask(.577,.493,.043,.04),mask(.616,.496,.034,.025)],
      [coat,bib,bib,muzzle,muzzle,nose],{2:{1:cheek,5:cheek}});
    for(const side of [-1,1]){
      const inner=head(.323,side*.026,.699),outer=head(.30,side*.169,.626);
      const root=head(.155,side*.104,.595);
      const tip=head(.242+.035*alert+.012*sin(time*2+side),side*(.167-.022*alert),.854+.023*alert);
      function ear(a,b,color,detail){
        face(side>0?[a,b,tip]:[b,a,tip],color,detail);
      }
      ear(inner,outer,dark,([a,b,t])=>{
        const mid=mix(a,b,.5);
        path([mix(mix(a,b,.14),t,.06),mix(mix(a,b,.86),t,.06),mix(mid,t,.71)],'#dc8953');
      });
      ear(outer,root,dark);
      ear(root,inner,copper);
    }
    faces.sort((a,b)=>a.depth-b.depth);
    for(const f of faces){
      path(f.vertices,f.shade,true);
      if(f.detail)f.detail(f.vertices);
    }
    ctx.restore();
  };
})();
