// Two views of a single, choreographed walk.
const WoodlandFlight = (() => {
  'use strict';
  const {PI,sin,cos,min,max,hypot}=Math;
  const {ground,trail}=Hillside;
  const {duration,pose,curve}=WalkSequence;
  // The model banks into the turn, sweeps past the tree, then levels out.
  const bend=curve([[0,0],[2.15,0],[3.4,.23],[4.85,.88],[5.55,1],[6.7,.83],[8.35,.28],[10.65,0],[16,0]]);
  const lean=curve([[0,0],[2.16,0],[3.47,.29],[4.55,.16],[5.46,-.03],[6.76,-.22],[7.98,-.15],[9.32,.057],[10.8,0],[16,0]]);
  function scene(t,w,h){
    const a=t*2*PI/duration, z=t*Hillside.speed,turn=bend(t),bank=lean(t);
    const x=trail(z),y=ground(x,z);
    const walker={x,y,z,angle:Math.atan2(trail(z+.3)-trail(z-.3),.6)};
    const dz=z-5.52-.42*sin(a-.5)-.24*sin(a*2)-turn*.88;
    const dx=trail(dz)-1.25+.34*sin(2*a)+turn*2.6-1.25*bank;
    const portrait=max(0,min(1,2.45-w/h));
    const drone={
      x:dx,z:dz,y:ground(dx,dz)+2.2+.11*cos(3*a)+.12*sin(a)+.87*portrait+.14*turn+.42*bank,
      bank,heading:.46+.115*sin(a*2+.3)+1.3*bank-.18*turn,
      tilt:.308+.018*cos(a*3)+.064*turn
    };
    const unit=min(w*.079,h*.19);
    const droneWidth=.85*min(w*.192,h*.425)*(1+.17*turn);
    return {t,a,walker,drone,turn,unit,droneWidth,u:pose(t),sceneHeight:h};
  }

  // Lift the viewpoint slightly through the bend so the swing around the
  // trunk reads in the wide shot as well as the camera inset.
  function overview(c,w,h,shot){
    const {walker:p,drone:d,unit,a,turn,sceneHeight}=shot;
    const angle=.39+.055*sin(a-.4)+.32*turn,tilt=.199+.102*turn;
    const lift=Math.sqrt(1-tilt*tilt),cs=cos(angle),sn=sin(angle),distance=16;
    function offset(x,y,z){
      const dx=x-p.x,dz=z-p.z,dy=y-p.y;
      const across=dz*cs+dx*sn,back=dz*sn-dx*cs;
      const depth=distance+back*lift-dy*tilt;
      const s=unit*distance/max(1,depth);
      return [across*s,-(back*tilt+dy*lift)*s,depth];
    }
    const [du]=offset(d.x,d.y,d.z);
    const px=(w-du)*.50+.028*w*sin(a-.3)-.16*d.bank*min(w,unit*18);
    const py=sceneHeight*(.664+.029*min(1,max(0,w/sceneHeight-1.5))+.018*sin(2*a+.4)-.025*turn);
    function project(x,y,z){
      const [u,v,depth]=offset(x,y,z);
      return [px+u,py+v,depth];
    }
    Hillside.draw(c,w,h,shot,project,false);
    const fade=c.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#f7f4ea');fade.addColorStop(.09,'#f7f4ea00');
    fade.addColorStop(.87,'#f7f4ea00');fade.addColorStop(1,'#f7f4ea');
    c.fillStyle=fade;c.fillRect(0,0,w,h);
  }
  // Reverse angle from the model drone. The horizontal blocking of the
  // walker comes from the same animation keys as the illustrated chart.
  function inset(c,w,h,shot){
    const {walker:p,drone:d,u}=shot;
    const dx=p.x-d.x,dz=p.z-d.z,gap=hypot(dx,dz);
    const sn=dx/gap,cs=dz/gap;
    const focal=min(h*.355,w*.193)*gap;
    function project(x,y,z){
      const ax=x-d.x,az=z-d.z;
      const depth=sn*ax+cs*az;
      const k=focal/max(.5,depth);
      return [u*w+(ax*cs-az*sn)*k,h*.49+((d.y-y)*k-(d.y-p.y-.9)*focal/gap),depth];
    }
    Hillside.draw(c,w,h,shot,project,true);
    const haze=c.createLinearGradient(0,0,0,h*.26);
    haze.addColorStop(0,'#f6f0e4');haze.addColorStop(1,'#f6f0e400');
    c.fillStyle=haze;c.fillRect(0,0,w,h*.26);
  }
  function create(stage,feed) {
    function surface(canvas){
      const c=canvas.getContext('2d',{alpha:false});
      let w,h;
      return {
        resize(){
          const rect=canvas.getBoundingClientRect();
          w=rect.width;h=rect.height;
          if(!w||!h)return;
          const dpr=Math.min(2,Math.max(1.5,window.devicePixelRatio||1),Math.sqrt(2600000/(w*h)));
          canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
          c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
        },
        get width(){return w;},
        get height(){return h;},
        paint(draw,shot){
          if(w&&h)draw(c,w,h,shot);
        }
      };
    }
    const main=surface(stage),mini=surface(feed);
    return {
      resize(){main.resize();mini.resize();},
      draw(t){
        const shot=scene(t,main.width,main.height-min(mini.height,.34*main.height));
        main.paint(overview,shot);
        mini.paint(inset,shot);
      }
    };
  }
  return {create,pose,duration};
})();
