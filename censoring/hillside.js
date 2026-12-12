// The two views of the walk share a repeating set of wooden miniatures.
const Hillside = (() => {
  'use strict';
  const {PI,sin,cos,hypot,abs,min,max,atan2,ceil}=Math;
  const speed=1.35, length=16*speed, beat=2*PI/length;
  const trail=z=>.57*sin(beat*z-.5)+.22*sin(beat*2*z+.8);
  const ground=(x,z)=>.035*z-.021*x+.16*sin(beat*z+.27*x)+.07*cos(2*beat*z-.34*x)
    +min(1,max(0,(-x-2)/12))*(.55+.38*sin(beat*z+.25*x));

  // x is lateral, z points uphill. Each trunk has its own crown arrangement.
  const grove=[
    [-1.74,1.3,1.16,2],[-3.9,14.66,.91,0],[-3.84,18.77,.85,1],
    [-8.5,3.9,.91,1],[-8.6,10.1,.88,2],
    [3.45,13.65,1.28,0],[2.21,17.76,1,3]
  ];
  const timber=['#bc9d80','#e6c6a3','#fff0d9'];
  const sage=['#969366','#b8b68a','#deddbb'];
  const light=['#a59e74','#cdc79b','#e8e2c4'];
  const moss=['#85825b','#aba979','#d4d4ac'];
  const stone=['#ab9e84','#ccbea0','#efe7cd'];
  const verges=[[-1.26,1.35,.91],[1.48,6.4,.77],[-1.67,10.2,1.12],[1.39,16.74,.85]];
  // offset, height above trunk, width, height, depth, material
  const crowns=[
    [[.03,.74,.86,1.11,.84,moss],[-.6,.4,.62,.65,.62,light],[.54,.51,.49,.58,.54,sage]],
    [[-.17,.54,.9,.94,.83,sage],[.47,.48,.55,.65,.55,light],[-.21,1.17,.54,.57,.52,moss]],
    [[.16,.65,.68,1.19,.75,moss],[-.32,.43,.74,.74,.74,light],[.61,.37,.52,.46,.53,sage]]
  ];

  function face(c,points,ink,edge) {
    c.beginPath();
    for(const p of points)c.lineTo(p[0],p[1]);
    c.closePath();c.fillStyle=ink;c.fill();
    if(edge){c.lineWidth=.45;c.strokeStyle=edge;c.stroke();}
  }
  function shadow(c,x,y,rx,ry,angle,alpha){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry);
    const soft=c.createRadialGradient(0,0,0,0,0,1);
    soft.addColorStop(0,'rgba(91,69,44,'+alpha+')');
    soft.addColorStop(.55,'rgba(101,80,56,'+(alpha*.51)+')');
    soft.addColorStop(1,'rgba(115,92,64,0)');
    c.fillStyle=soft;c.fillRect(-1,-1,2,2);c.restore();
  }

  // Draw the visible planes of a solid, each with a subtly different finish.
  function block(c,local,w,h,d,palette) {
    const ring=y=>[local(-w/2,y,-d/2),local(w/2,y,-d/2),local(w/2,y,d/2),local(-w/2,y,d/2)];
    const low=ring(0), high=ring(h);
    const facing=pts=>{
      const [a,b,d]=pts;
      return (b[0]-a[0])*(d[1]-a[1])>(b[1]-a[1])*(d[0]-a[0]);
    };
    const [dark,mid,top]=palette;
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const pts=[low[i],high[i],high[j],low[j]];
      if(!facing(pts))continue;
      const g=c.createLinearGradient(pts[1][0],pts[1][1],pts[3][0],pts[3][1]);
      g.addColorStop(0,i%2?top:mid);g.addColorStop(1,i%2?mid:dark);
      face(c,pts,g,'#fcf6e659');
    }
    if(!facing(high))face(c,high,top,'#fffcef82');
    if(facing(low))face(c,low,dark);
  }
  function model(c,P,prop) {
    const {x,z,y,size:s,kind}=prop;
    const angle=kind===3?-.36:.32*sin(z*beat*2+x);
    const sn=sin(angle),cs=cos(angle);
    function local(dx,dy,dz){
      return P(x+s*(dx*cs+dz*sn),y+s*dy,z+s*(dz*cs-dx*sn));
    }
    if(kind===3){
      block(c,local,.21,.20,1.46,timber);
      return;
    }
    const height=x>0?2.42:1.66;
    block(c,local,.145,height+.18,.145,timber);
    const boxes=crowns[kind].map(([offset,dy,w,h,d,color])=>{
      const cx=.18*cos(offset*5+kind),cz=offset,cy=height+dy-.5*h;
      const at=(u,v,l)=>local(u+cx,v+cy,l+cz);
      return {at,w,h,d,color,depth:at(0,h*.5,0)[2]};
    });
    boxes.sort((a,b)=>b.depth-a.depth);
    for(const box of boxes)block(c,box.at,box.w,box.h,box.d,box.color);
  }

  // The pale trail is a single surface that follows the walking animation.
  // Subtle variations in the two verges repeat with the hills, not the viewport.
  function terrain(c,P,w,h,start,end,close){
    const wash=(top,mid,base)=>{
      const g=c.createLinearGradient(0,0,close?0:.09*h,h);
      g.addColorStop(0,top);g.addColorStop(.58,mid);g.addColorStop(1,base);
      return g;
    };
    const strip=(edge,fill)=>{
      c.beginPath();
      for(let z=start;z<=end+.1;z+=.25){
        const x=edge(z);
        const [u,v]=P(x,ground(x,z),z);
        c.lineTo(u,v);
      }
      c.lineTo(w*3,h*3);c.lineTo(-w*2,h*3);c.closePath();
      c.fillStyle=fill;c.fill();
    };
    const grass=wash('#efefda','#dfe3c5','#d1d7ae');
    if(close){
      c.fillStyle=grass;c.fillRect(0,0,w,h);
    }else{
      c.fillStyle=wash('#f7f4ea','#fdf8ee','#f7f4ea');c.fillRect(0,0,w,h);
      strip(z=>-21+2.7*sin(beat*z-.7),'#f0efdf');
      strip(z=>-12.6+1.7*cos(beat*z+.55),wash('#f2efdf','#e5e7cf','#dedec5'));
      strip(z=>-5.9+1.06*sin(beat*z+.4),grass);
    }

    // Broad pools of shade and warm light, anchored in the same meadow in both views.
    for(const [x,station,color,span] of [
      [-4.1,3.8,'#8f9f6d3b',5.3],[-2.7,11.2,'#fff6ce9c',5.6],
      [-4.6,17.4,'#96a57646',5.7],[3.6,2.6,'#fff3c88f',4.6],
      [3,13.2,'#87976248',4.8],[2.4,18.7,'#f9efbf7c',3.6]
    ]){
      for(let z=station+ceil((start-station)/length)*length;z<end;z+=length){
        const [u,v,depth]=P(x,ground(x,z),z);
        const unit=abs(v-P(x,ground(x,z)+1,z)[1]);
        if(depth<1||u < -span*unit||u>w+span*unit)continue;
        c.save();c.translate(u,v);c.rotate(close?0:-.102);
        if(close)c.globalAlpha=min(1,(depth-1)/3,(end-z)/7,(z-start)/3);
        c.scale(unit*(close?span*.65:span),unit*span*(close?.41:.23));
        const tint=c.createRadialGradient(0,0,0,0,0,1);
        tint.addColorStop(0,color);tint.addColorStop(1,color.slice(0,7)+'00');
        c.fillStyle=tint;c.fillRect(-1,-1,2,2);c.restore();
      }
    }
    const left=[],right=[];
    for(let z=start;z<=end+.1;z+=.14){
      const a=beat*z,m=trail(z);
      const l=m-.93-.12*sin(2*a+.5)-.053*cos(5*a);
      const r=m+.98+.14*cos(2*a-.75)+.044*sin(4*a);
      left.push(P(l,ground(l,z),z));right.push(P(r,ground(r,z),z));
    }
    face(c,left.concat(right.reverse()),wash('#f8f0db','#f4e7cb','#eedbbb'));

    // Small stones break up the edges without outlining the trail.
    for(const [offset,station,size] of verges){
      for(let z=station+ceil((start-station)/length)*length;z<end;z+=length){
        const x=trail(z)+offset,y=ground(x,z);
        const [u,v,depth]=P(x,y,z);
        const s=abs(v-P(x,y+size,z)[1]);
        if(depth<1||u< -s||u>w+s||v>h+s||v< -s)continue;
        c.globalAlpha=close?min(.8,(end-z)/8,(depth-1)/3):.8;
        shadow(c,u-.07*s,v,s*.44,s*.068,-.08,.26);
        const sign=offset<0?1:-1;
        for(const [a,b,r] of [[-.06,-.12,.19],[0,.07,.095],[.05,.34,.067]]){
          const ox=x+size*a,oz=z+sign*size*b,oy=ground(ox,oz);
          const at=(dx,dy,dz)=>P(ox+dx,oy+dy,oz+dz);
          block(c,at,size*r*.83,size*r*.58,size*r,stone);
        }
      }
    }
    c.globalAlpha=1;
  }

  // The walker's place across the painted light on the stage is keyed
  // to the small camera view. Both are parts of the same illustration.
  function frameLight(c,P,shot,w){
    const {walker,drone,droneWidth,u}=shot;
    const [dx,dy]=P(drone.x,drone.y,drone.z);
    const lens=ModelDrone.lens(dx,dy,droneWidth,drone);
    const scale=min(1,w/(shot.unit*15));
    function corner(edge,side){
      const across=(edge-u)*(3.68+.38*side)*scale;
      const x=walker.x+.88*across-.54*side*scale;
      const z=walker.z+.48*across+1.04*side*scale;
      return P(x,ground(x,z)+.015,z);
    }
    const bl=corner(0,-1),tl=corner(0,1),tr=corner(1,1),br=corner(1,-1);
    c.save();
    c.lineCap='round';c.lineJoin='round';
    const light=c.createLinearGradient(lens[0],lens[1],br[0],br[1]);
    light.addColorStop(0,'#a0ddd415');light.addColorStop(1,'#52b2a124');
    face(c,[lens,tl,tr,br,bl],light);
    face(c,[lens,tl,tr],'#fffee52b');
    const ray=(p,ink)=>{
      c.beginPath();c.moveTo(...lens);c.lineTo(p[0],p[1]);
      c.strokeStyle=ink;c.lineWidth=1;c.stroke();
    };
    ray(tl,'#317b7494');ray(bl,'#317b7494');
    ray(tr,'#317b744f');ray(br,'#317b744f');
    const base=[tl,tr,br,bl];
    face(c,base,'#68b9aa38');
    c.lineWidth=2.8;c.strokeStyle='#fffff2b8';c.stroke();
    c.lineWidth=1.25;c.strokeStyle='#297d73c9';c.stroke();
    c.restore();
  }

  function draw(c,w,h,shot,P,close){
    const {t,walker,drone}=shot;
    const extent=close?0:Math.ceil(w/shot.unit)+10;
    const start=close?drone.z+.35:walker.z-extent;
    const end=close?start+34:start+2*extent;
    terrain(c,P,w,h,start,end,close);
    const props=[];
    for(const [x,station,size,kind] of grove){
      for(let z=station+ceil((start-station)/length)*length;z<end;z+=length){
        const y=ground(x,z);
        const [u,v,depth]=P(x,y,z);
        const s=abs(P(x,y+size,z)[1]-v);
        if(depth<.6||u< -2*s||u>w+2*s||v< -s||v>h+3.2*s)continue;
        const [a,b]=P(x-.42*size,y,z-size*1.46);
        const alpha=close?min(1,(end-z)/7):1;
        c.globalAlpha=alpha;
        if(kind===3){
          shadow(c,u-s*.07,v+.035*s,s*1.08,s*.108,-.13,.33);
        }else{
          shadow(c,(u+a)/2,(v+b)/2,hypot(a-u,b-v)*.87,s*.13,atan2(v-b,u-a),.17);
          shadow(c,u,v,s*.29,s*.075,0,.26);
        }
        props.push({x,z,y,size,kind,depth,alpha});
      }
    }
    c.globalAlpha=1;
    const [u,v,depth]=P(walker.x,walker.y,walker.z);
    const s=abs(P(walker.x,walker.y+1,walker.z)[1]-v);
    const [a,b]=P(walker.x-.49,walker.y,walker.z-1.27);
    shadow(c,(u+a)/2,(v+b)/2,hypot(a-u,b-v)*.79,s*.123,atan2(v-b,u-a),.24);
    shadow(c,u,v,s*.46,s*.083,-.06,.22);
    props.push({person:true,depth,alpha:1});
    if(!close){
      const [sx,sy]=P(drone.x-.37,ground(drone.x,drone.z),drone.z-.41);
      const r=shot.droneWidth;
      shadow(c,sx,sy,r*.42,r*.065,.03,.21);
      for(const i of [-1,1])for(const j of [-1,1]){
        shadow(c,sx+(i*.23+j*.064)*r,sy+(j*.055-i*.014)*r,r*.2,r*.052,.03,.16);
      }
      const droneDepth=P(drone.x,drone.y,drone.z)[2];
      props.push({light:true,depth:max(depth,droneDepth)+.01,alpha:1});
      props.push({drone:true,depth:droneDepth,alpha:1});
    }
    props.sort((a,b)=>b.depth-a.depth);
    for(const item of props){
      c.globalAlpha=item.alpha;
      if(item.light){
        frameLight(c,P,shot,w);
      }else if(item.drone){
        const [x,y]=P(drone.x,drone.y,drone.z);
        ModelDrone.draw(c,x,y,shot.droneWidth,drone,t);
      }else if(item.person){
        const cs=cos(walker.angle),sn=sin(walker.angle);
        const local=(dx,dy,dz)=>{
          const x=walker.x+dx*cs+dz*sn,z=walker.z+dz*cs-dx*sn;
          const slope=(ground(x,z)-walker.y)*max(0,1-dy);
          return P(x,walker.y+dy+slope,z);
        };
        HillWalker.draw(c,local,t);
      }else model(c,P,item);
    }
    c.globalAlpha=1;
  }
  return {draw,speed,ground,trail};
})();
