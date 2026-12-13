// The two tiles share one orthographic projection and one ground plan.
const Space = (() => {
  'use strict';
  const {sin,cos,PI,sqrt,round,min,max,hypot}=Math, tau=2*PI;
  const W=5.66,H=4.44;
  function view(width,height){
    // Open up the clearing on landscape displays. Both layers use the
    // same camera and ground coordinates, including inverse pointer picks.
    const aspect=width/height,wide=min(1,max(0,(aspect-1.48)/1.15));
    const angle=.335-.265*wide,c=cos(angle),s=sin(angle);
    const rise=.619-.128*wide,up=sqrt(1-rise*rise);
    const depth=9.54-1.86*wide;
    const stretch=max(1,min(2.24,(aspect*depth-2*H*s-.72)/(2*W*c)));
    const scale=min(width/(2*(W*c*stretch+H*s)+.72),height/depth);
    const ox=width*.5,oy=height*.5+scale*(.24+.38*wide);
    function project(x,y,z=0){
      x*=stretch;
      const hz=x*s-y*c;
      return [ox+scale*(x*c+y*s),oy+scale*(rise*hz-up*z),up*hz+rise*z];
    }
    function ground(ctx){
      ctx.transform(scale*c*stretch,scale*s*rise*stretch,scale*s,-scale*c*rise,ox,oy);
    }
    function unproject(x,y){
      const dx=(x-ox)/scale,dy=(y-oy)/(scale*rise);
      return [(c*dx+s*dy)/stretch,s*dx-c*dy];
    }
    return {project,ground,unproject,scale,width,height,stretch,rise,up,c,s};
  }
  function random(seed){
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  }
  function poly(g,pts,fill,stroke,width=.6){
    g.beginPath();for(const p of pts)g.lineTo(p[0],p[1]);g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function line(g,pts,color,width,dash=[]){
    g.beginPath();for(const p of pts)g.lineTo(p[0],p[1]);
    g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.setLineDash([]);
  }
  function dot(g,p,r,color){
    g.fillStyle=color;g.beginPath();g.arc(p[0],p[1],r,0,tau);g.fill();
  }
  function oval(g,x,y,w,h,color,angle=0){
    g.beginPath();g.ellipse(x,y,w,h,angle,0,tau);g.fillStyle=color;g.fill();
  }
  function mix(color,light){
    return 'rgb('+color.map(v=>min(255,max(0,round(v*light)))).join(',')+')';
  }
  // Chamfered little plinths with thin material layers and a soft contact shadow.
  function outline(inset){
    const w=W-inset,h=H-inset,r=.42;
    return [[-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],[w-r,h],[-w+r,h],[-w,h-r],[-w,-h+r]];
  }
  function base(g,v,forest){
    const P=v.project,k=v.scale;
    const layers=forest?[
      [-.53,.13,[181,154,117]],[-.405,.01,[211,184,142]],[-.21,.01,[232,208,168]],
      [-.17,0,[154,176,110]],[-.046,0,[185,203,134]],[0,.055,[208,218,160]]
    ]:[[-.29,.105,[150,174,163]],[-.21,.01,[187,204,193]],
       [-.085,.01,[216,224,210]],[-.048,0,[228,235,223]],[0,.04,[239,241,228]]];
    const chain=([z,inset])=>outline(inset).map(([x,y])=>P(x,y,z));
    g.save();
    g.shadowColor='rgba(56,66,43,.18)';g.shadowBlur=k*.35*g.getTransform().a;
    g.shadowOffsetY=k*.13*g.getTransform().a;g.shadowOffsetX=k*.08*g.getTransform().a;
    poly(g,chain(layers[0]),'#8e9575');g.restore();
    for(let n=1;n<layers.length;n++){
      const b=chain(layers[n-1]),t=chain(layers[n]);
      const fill=mix(layers[n][2],1);
      poly(g,t,fill,fill);
      for(const [i,l] of [[0,.955],[1,.89],[2,.82],[7,1.018]]){
        const j=(i+1)%8,col=mix(layers[n][2],l);
        poly(g,[b[i],b[j],t[j],t[i]],col,col);
      }
    }
  }
  const route=Array.from({length:Navigation.lap*10},(_,i)=>Navigation.path(i/10));
  function ribbon(amount,stretch){
    return route.map(([x,y],i)=>{
      const [ax,ay]=route[(i+route.length-1)%route.length],[bx,by]=route[(i+1)%route.length];
      const dx=(bx-ax)*stretch,len=hypot(dx,by-ay);
      const r=amount*(1+.08*sin(i*.39)+.11*sin(i*.143)+.045*cos(i*1.93));
      return [x+(by-ay)/len*r/stretch,y-dx/len*r];
    });
  }
  function trail(g,forest,stretch){
    const band=(width,col)=>{
      const outer=ribbon(width,stretch),inner=ribbon(-width,stretch);
      poly(g,outer.concat([outer[0],inner[0]],inner.reverse()),col);
    };
    if(forest){
      for(const [w,col] of [[.68,'#bfca87'],[.595,'#ded599'],[.51,'#f2deb0']]){
        band(w,col);
      }
      const rnd=random(1276);
      for(let i=0;i<1050;i++){
        const [x,y]=route[floorRandom(rnd,route.length)],r=.013+.036*rnd();
        oval(g,x+(rnd()-.5)/stretch,y+rnd()-.5,r*1.6/stretch,r,rnd()<.6?'#91723934':'#fff9e789',rnd()*PI);
      }
    }else{
      const l=route.concat([route[0]]);
      band(.395,'#c9d9c9');
      band(.34,'#e5ead6');
      line(g,l,'#fcfcf3',.075,[.135,.12]);
    }
  }
  function floorRandom(rng,n){return Math.floor(rng()*n)}
  function pondShape(r){
    const pts=[];
    for(let j=0;j<34;j++){
      const t=j/34*tau,f=1+.084*sin(3*t)+.06*cos(5*t+.4)+.075*sin(2*t);
      pts.push([-.74+1.2*r*f*cos(t),-.25+.77*r*f*sin(t)]);
    }
    return pts;
  }
  function pond(g,forest){
    if(!forest){poly(g,pondShape(1),'#c6e2d9','#9bbeb4',.03);return}
    for(const [f,col] of [[1.23,'#b6c387'],[1.095,'#e8daa7'],[1.023,'#f7eccb'],
      [.992,'#7caa97'],[.944,'#9cd5c2'],[.82,'#77bcb3'],[.62,'#67afa9']])poly(g,pondShape(f),col);
    const rnd=random(222);
    for(let i=0;i<22;i++){
      const x=-.74+2*(rnd()-.5),y=-.25+(rnd()-.5)*.98;
      line(g,[[x,y],[x+.055+rnd()*.19,y+.038]],'#e2fcdf99',.021);
    }
    for(const [x,y,r] of [[-1,-.69,.14],[-1.17,-.52,.11],[-1.33,-.71,.083],[.19,.14,.124],[.25,-.08,.086]]){
      dot(g,[x+.018,y-.017],r,'#579381');dot(g,[x,y],r,'#b8cf83');
      line(g,[[x,y],[x+r*.7,y+r*.72]],'#589383',.022);
    }
  }
  function ring(g,v,x,y,r,col,width,dash=[]){
    const p=v.project(x,y,0);
    g.setLineDash(dash);g.strokeStyle=col;g.lineWidth=width;g.beginPath();
    g.ellipse(p[0],p[1],v.scale*r,v.scale*r*v.rise,0,0,tau);g.stroke();g.setLineDash([]);
  }
  // The same heading glyph is drawn ahead of the fox and its decoded peak.
  function heading(g,v,at,velocity,enabled){
    const [dx,dy]=velocity,l=hypot(dx*v.stretch,dy),k=v.scale;
    if(!enabled||l<.002)return;
    const f=d=>v.project(at.x+dx/l*d,at.y+dy/l*d,.06);
    const offset=.82+.13*(v.stretch-1);
    const tip=f(offset+.65),end=f(offset),theta=Math.atan2(tip[1]-end[1],tip[0]-end[0]);
    const side=d=>[tip[0]-.17*k*cos(theta+d),tip[1]-.17*k*sin(theta+d)];
    for(const [width,color] of [[4,'#fffcef'],[2,'#183b39']]){
      line(g,[end,tip],color,width);line(g,[side(.59),tip,side(-.59)],color,width);
    }
  }
  // Both footprints stay at the observed place. Only opacity follows the cue.
  function cueFootprint(g,v,x,y,amp){
    const [px,py]=v.project(x,y),r=.50*v.scale;
    g.save();g.globalAlpha*=amp;
    oval(g,px,py,r,r*v.rise,'#ffb33861');
    ring(g,v,x,y,.50,'#fff9e4',3.5);
    ring(g,v,x,y,.50,'#bf510e',1.6);
    g.restore();
  }
  return {view,random,poly,line,dot,oval,mix,base,outline,trail,pond,ring,heading,cueFootprint,route,W,H};
})();
