// Both views use the same centerline and bogie positions from RailModel.
const RailScene = (() => {
  'use strict';
  const { cos, sin, min, max, PI, sqrt } = Math;
  const tau = 2 * PI;
  const { railway, coach } = RailModel;

  function drawRail(ctx,w,h,t,p,style) {
    if (!w || !h) return;
    ctx.save();
    const night=style.dark, c=(a,b)=>night?b:a;
    const scale=Math.min(w/625,h/488,Math.max(w/945,h/685)), W=w/scale, H=h/scale;
    const {world}=railway,offset=t*railway.speed,slope=.276,lean=.51,near=.55,drop=101;
    const viewX=(p.x-.5)*16,viewY=(p.y-.5)*10;
    const car=coach.length,count=3,length=count*car+4*(count-1),tail=-length/2,nose=length/2;
    const lead=nose-coach.pivot,focus=p.zoom,lens=1+focus*focus*5;
    const pick=n=>{const q=sin(n*45.327+456.12)*1234.567;return q-Math.floor(q)};
    // Translate the entire scene by the same camera offset, without yaw.
    const origin=world(offset-lead+100);
    function frame(s){
      const [x,y,ang]=world(offset-lead+s);
      return [x-origin[0],y-origin[1],cos(ang),sin(ang)];
    }
    const project=(x,y,z)=>[x-lean*y,slope*x+near*y-z];
    function track(s,v=0,z=0){
      const [x,y,tx,ty]=frame(s);
      return project(x-ty*v,y+tx*v,z);
    }
    // A car spans the chord between its pivot points. Its two bogies are
    // tangent to the rails independently, even during a curve transition.
    function carriage(pose){
      const {front,yaw}=pose,tx=cos(yaw),ty=sin(yaw);
      return (s,v,z)=>{
        const u=offset-lead+s-front.s;
        return project(front.x-origin[0]+tx*u-ty*v,front.y-origin[1]+ty*u+tx*v,z);
      };
    }
    const [ax,ay]=track(nose-16,11,4);
    const anchor=[(w*.5+(ax+100+viewX)*scale)*(1-focus)+w*.575*focus,
                  (h*.505+(ay+27+viewY)*scale)*(1-focus)+h*.72*focus];
    ctx.translate(...anchor);ctx.scale(scale*lens,scale*lens);ctx.translate(-ax,-ay);
    ctx.lineJoin='round';ctx.lineCap='round';
    function poly(color,a) {
      ctx.beginPath();ctx.moveTo(...a[0]);
      for (let j=1;j<a.length;j++) ctx.lineTo(...a[j]);
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
    function oval(fill,x,y,r,b=r,angle=0) {
      ctx.beginPath();ctx.ellipse(x,y,r,b,angle,0,tau);ctx.fillStyle=fill;ctx.fill();
    }
    let P=track;
    // A single continuous ribbon per surface avoids seams at sample boundaries.
    function ribbon(color,x,X,v,V,z,Z){
      const a=[],count=Math.ceil((X-x)/7-1e-8);
      for(let i=0;i<=count;i++)a.push(track(x+(X-x)*i/count,v,z));
      for(let i=count;i>=0;i--)a.push(track(x+(X-x)*i/count,V,Z));
      poly(color,a);
    }
    function top(color,x,X,v,V,z){
      if(P===track&&X-x>50)return ribbon(color,x,X,v,V,z,z);
      poly(color,[P(x,v,z),P(X,v,z),P(X,V,z),P(x,V,z)]);
    }
    function side(color,x,X,v,b,z){
      if(P===track&&X-x>50)return ribbon(color,x,X,v,v,b,z);
      poly(color,[P(x,v,b),P(X,v,b),P(X,v,z),P(x,v,z)]);
    }
    function end(color,x,v,V,b,z){
      poly(color,[P(x,v,b),P(x,V,b),P(x,V,z),P(x,v,z)]);
    }
    function block(x,X,v,V,b,z,a,d,e) {
      side(d,x,X,V,b,z);end(e,X,v,V,b,z);top(a,x,X,v,V,z);
    }
    const left=ax-anchor[0]/(scale*lens),right=left+W/lens;
    const visible=(x,pad)=>x+pad>=left&&x-pad<=right;
    // Stable IDs bind islands, piers and wavelets to fixed world stations.
    // Cull only after projecting, with room for the entire object.
    function across(spacing,pad,fn){
      const first=Math.floor((offset-W-pad)/spacing),last=Math.ceil((offset+W+pad)/spacing);
      for(let i=first;i<=last;i++)fn(i*spacing-offset,i);
    }
    const water=c('#aed6cd','#244247'),shine=c('#eaf4e4','#537174'),shoal=c('#cae3d0','#325653');
    const shade=c('#41666633','#03182089'), treeShadow=c('#254e423b','#08191d66');
    const sage=c('#abc59a','#3c6053'),sand=c('#ece4cc','#748179'),rock=c('#d2cbb3','#4e6060');
    const glade=c('#c7d49f','#507057');
    const pine=[
      [c('#639573','#406e5a'),c('#386758','#20463f'),c('#477b65','#2f574b')],
      [c('#89ac77','#5d8060'),c('#54845f','#305345'),c('#719760','#426852')],
      [c('#4d806c','#2d594f'),c('#2c554e','#142f30'),c('#346453','#23443e')]
    ];
    function fir(x,y,u,i){
      const a=pine[i];
      poly(treeShadow,[[x-3*u,y+u],[x+4*u,y-2*u],[x+20*u,y+9*u],[x+9*u,y+6*u]]);
      ctx.fillStyle=c('#725f46','#282e2b');ctx.fillRect(x-u,y-u*8,u*2,u*8);
      for(let j=0;j<3;j++){
        const r=u*(9-j*1.65),v=y-u*(6+j*6.7),tip=[x,v-r*2.32];
        poly(a[0],[tip,[x-r,v],[x-r*.18,v+r*.34]]);
        poly(a[1],[tip,[x-r*.18,v+r*.34],[x+r*.68,v+r*.09]]);
        poly(a[2],[tip,[x+r*.68,v+r*.09],[x+r,v-r*.23]]);
      }
    }
    function island(x,y,r,id,small){
      const a=Array.from({length:17},(_,i)=>{
        const f=tau*i/17, rr=r*(.88+pick(id+i*1.7)*.21);
        return [rr*cos(f),rr*(sin(f)*.41+cos(f)*.17)];
      });
      const ring=(k,z)=>a.map(([u,v])=>[x+u*k,y+v*k-z]);
      const lift=small?5:14;
      poly(shoal,ring(1.17,-3));poly(shine,ring(1.035,0));poly(sand,ring(1,0));
      let base=ring(.946,1),cap=ring(.94,lift);
      for(let i=0;i<9;i++)poly(i%3?rock:sand,[base[i],base[i+1],cap[i+1],cap[i]]);
      poly(sand,cap);poly(sage,ring(.904,lift+1));poly(glade,ring(.8,lift+1));
      const trees=[];
      for(let i=0;i<(small?4:25);i++){
        let theta=pick(77*id+i)*tau, radius=Math.sqrt(pick(i*1.1-id*16))*.73*r;
        let u=cos(theta)*radius,v=sin(theta)*.4*radius+u*.17;
        trees.push([x+u,y+v-lift,(small?.53:.78)*(.6+pick(id*12+i*2.21)*1.25),i%3]);
      }
      trees.sort((a,b)=>a[1]-b[1]).forEach(a=>fir(...a));
    }
    ctx.fillStyle=water;
    ctx.fillRect(-W,-H,W*2,H*2);
    across(100,80,(x0,k)=>{
      if(!visible(track(x0)[0],165))return;
      for(let i=0;i<24;i++){
        const n=k*24+i,[x,cy]=track(x0+pick(n*.912)*100);
        const y=cy+pick(7+n)*830-408;
        const len=4+pick(n*15.2)*22, height=1+sin(t*1.7+7*n);
        ctx.fillStyle=i%4?c('#ebf6e872','#9ec9c332'):c('#5eaaa354','#82afab1a');
        ctx.fillRect(x,y,len,.4+height*.5);
        if(i%7===0)ctx.fillRect(x+5,y+4,len*.52,.85);
      }
    });
    across(404,262,(x,k)=>{
      const a=track(x),b=track(x+20+pick(k+.9)*38);
      if(visible(a[0],300))island(a[0],a[1]-183,160+pick(k)*31,3*k,false);
      if(pick(k+8)>.28&&visible(b[0],106))island(b[0],b[1]-69,47+pick(k+.45)*12,3*k+1,true);
    });
    // Use the same world vertex grid for the deck, rails and their shadow.
    const A=Math.floor((offset-W-200)/7)*7-offset,B=Math.ceil((offset+W+200)/7)*7-offset;
    top(shade,A,B,-5,62,-drop-8);
    const concrete=c('#d0cab4','#596760'),plinth=c('#a5afa1','#334946');
    const deep=c('#788884','#25383b'),edge=c('#f0ebd7','#788481');
    across(137,66,(x,i)=>{
      const [ax,ay]=track(x,0,-drop);
      if(!visible(ax,78))return;
      oval(shade,ax+16,ay+2,38,12,.24);
      oval(shoal,ax,ay,26,13);
      block(x-11,x+11,-15,15,-drop,-drop+6,concrete,plinth,deep);
      block(x-7,x+7,-11,11,-drop+6,-32,concrete,concrete,plinth);
      side(c('#7a877c66','#1d343899'),x-7,x+7,11,-39,-31);
      const e=[[-22,-23],[22,-23],[21,-29],[11,-36],[-11,-36],[-21,-29]];
      poly(concrete,e.map(([u,z])=>P(x+u,12,z)));
      poly(plinth,[P(x+22,12,-23),P(x+22,-12,-23),P(x+21,-12,-29),P(x+11,-12,-36),P(x+11,12,-36),P(x+21,12,-29)]);
      block(x-24,x+24,-20,20,-25,-18,edge,plinth,deep);
    });
    side(plinth,A,B,19,-19,-6);side(deep,A,B,19,-11,-7);
    across(137,40,x=>side(deep,x-1,x+1,19,-19,-10));
    block(A,B,-25,25,-9,-3,edge,concrete,plinth);
    top(c('#93938c','#38444a'),A,B,-18,18,-2.8);
    across(10,30,x=>{
      if(visible(track(x)[0],40))top(c('#726f63','#2a3436'),x,x+4,-14,14,-2.5);
    });
    for (const v of [-10,10]) block(A,B,v-1,v+1,-2.3,0,c('#d6d2c4','#959c91'),c('#464d50','#161f27'),deep);
    top(c('#28413f66','#000b1477'),tail-2,nose+6,-9,25,0);
    const white=c('#fffff6','#c6d4cd'),silver=c('#e2e6df','#899c9d'),skirt=c('#647575','#475259');
    const rubber=c('#2c4247','#142026'),glass=c('#21485a','#1b323d'),blue=c('#406375','#284350');
    const stripe=c('#e55d21','#f17b3b'),light=c('#fff8c5','#ffe397');
    for(let i=0;i<count;i++){
      const x=tail+i*(car+4),X=x+car,front=i===count-1;
      const previous=P;
      const pose=railway.coachAt(offset-lead+X-coach.pivot);
      P=carriage(pose);
      if(i>0){
        poly(rubber,[previous(x-7,12,7),P(x+3,12,7),P(x+3,12,33),previous(x-7,12,33)]);
        poly(skirt,[previous(x-7,-12,33),P(x+3,-12,33),P(x+3,12,33),previous(x-7,12,33)]);
      }
      block(x+3,X-4,-10,10,3,10,skirt,rubber,rubber);
      const body=P;
      P=track;
      for(const pivot of [pose.rear,pose.front]){
        const u=pivot.s-offset+lead;
        for(const j of [-6,6]){
          const [a,b]=P(u+j,11,4);
          oval(rubber,a,b,4.3,4.1,.24);oval(skirt,a,b,2.6,2.6);
          oval(rubber,a+.9*cos(-offset*.25),b+.9*sin(-offset*.25),.85);
        }
        side(skirt,u-9,u+9,12,4.4,7.5);
      }
      P=body;
      block(x+1,X-1,-coach.half,coach.half,8,34,white,silver,white);
      side(skirt,x+1,X-1,14,8,10);
      side(stripe,x+1,X-1,14,12,16);
      side(blue,x+2,X-2,14,18,31);
      for(let j=0;j<7;j++){
        const a=x+18+14.65*j;
        side(glass,a,a+12.9,14,18.8,30.4);
        if(night && j%3!==0)side(j%2?'#ffce87':'#ffdfaa',a+.5,a+12.4,14,19.4,29.8);
        poly('#fbffff29',[P(a,14,30.4),P(a+7,14,30.4),P(a+2.8,14,18.8),P(a,14,18.8)]);
      }
      for(const a of [x+5,X-16]){
        if(front && a===X-16)continue;
        side(skirt,a,a+11,14,10,32);side(silver,a+.7,a+10.3,14,10.5,31.6);
        side(glass,a+2.3,a+8.7,14,20,29);
        side(stripe,a+.7,a+10.3,14,12,16);
        side(skirt,a+5.2,a+5.8,14,10,31);
      }
      if(front){
        poly(white,[P(X-2,14,8),P(X+4,14,11),P(X+4,14,20),P(X-2,14,34)]);
        poly(glass,[P(X-14,14,18),P(X+3.6,14,18),P(X-1,14,31),P(X-14,14,31)]);
        side(stripe,X-1,X+4,14,12,16);
        end(white,X+4,-14,14,11,20);
        end(stripe,X+4,-14,14,12,16);
        poly(glass,[P(X+4,-14,18),P(X+4,14,18),P(X-1,14,31),P(X-1,-14,31)]);
        poly(blue,[P(X+4,-12,20),P(X+4,0,20),P(X-1,8,30),P(X-1,-12,30)]);
        poly(silver,[P(X-1,-14,31),P(X-1,14,31),P(X-2,14,34),P(X-2,-14,34)]);
        for(let v of [-9,9])oval(light,...P(X+4,v,14),1.6,1.9,.4);
      }
      top(c('#f8f8ed','#b7c5c3'),x+1,X-1,-13,13,34.2);
      for(let a of [x+25,X-53]){
        block(a,a+28,-7,7,34.3,36.5,silver,plinth,skirt);
        for(let k=0;k<6;k++)top(plinth,a+4+k*3.5,a+5+k*3.5,-4,4,36.6);
      }
    }
    across(414,275,(x,k)=>{
      const a=track(x),b=track(x-32);
      if(visible(a[0],320))island(a[0],a[1]+293,163+pick(k+3)*35,3*k+2,false);
      if(k%2===0&&visible(b[0],105))island(b[0],b[1]+180,50,3*k-1,true);
    });
    ctx.restore();
    const bg=style.bg,fade=ctx.createLinearGradient(0,0,0,h);
    [[0,'ff'],[.115,'f7'],[.235,'74'],[.335,'00'],[.72,'00'],[.895,'d1'],[.98,'ff']].forEach(([k,s])=>fade.addColorStop(k,bg+s));
    ctx.save();ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);ctx.restore();
    return anchor;
  }

  function drawAssembly(g,w,h,t,state,colors,travel,points){
    const {dark,bg,ink,sense,mark}=colors;
    const pick=(a,b)=>dark?b:a;
    const small=w<=660, clearTop=h*.20+(w<=420?68:56);
    const scale=small?min(w/608,(h*.55-clearTop)/446):min(w/1215,h/812);
    const originX=w*(small?.555:.551), originY=small?(h*.55+clearTop+scale*336)*.5:h*.528;
    const camera=1-.56*(1-travel), u=scale*camera;
    g.save();g.translate(originX,originY);g.scale(u,u);
    const unit=6.8,station=railway.speed*t;
    const pose=railway.coachAt(station,105*.82/unit);
    // The camera follows the front pivot, with only partial yaw tracking.
    // Project the rigid body, both bogies and rail offsets in one world frame.
    const bearing=.045+.36*(pose.front.yaw-.045),c=cos(bearing),s=sin(bearing);
    const pitch=.125,lean=.432,near=.348;
    const xx=c+lean*s,xy=s-lean*c,yx=pitch*c-near*s,yy=pitch*s+near*c;
    const project=(x,y,z)=>[xx*x+xy*y,yx*x+yy*y-z];
    function localFrame(pivot,yaw,sx,sy,sz,z0=0){
      const [ox,oy]=project((pivot.x-pose.front.x)*unit,(pivot.y-pose.front.y)*unit,z0);
      const [dx,dy]=project(cos(yaw)*sx,sin(yaw)*sx,0);
      const [vx,vy]=project(-sin(yaw)*sy,cos(yaw)*sy,0);
      return (x,v,z)=>[ox+dx*x+vx*v,oy+dy*x+vy*v-sz*z]
    }
    let X;
    const map=a=>[originX+a[0]*u,originY+a[1]*u];
    function poly(fill,a,stroke,lw=.8){
      g.beginPath();g.moveTo(...a[0]);for(let j=1;j<a.length;j++)g.lineTo(...a[j]);g.closePath();
      g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}
    }
    function line(color,lw,...a){
      g.beginPath();g.moveTo(...a[0]);for(let j=1;j<a.length;j++)g.lineTo(...a[j]);
      g.strokeStyle=color;g.lineWidth=lw;g.stroke()
    }
    function plane(fill,x1,x2,y1,y2,z){
      poly(fill,[X(x1,y1,z),X(x2,y1,z),X(x2,y2,z),X(x1,y2,z)]);
    }
    function side(fill,x1,x2,v,z,Z){
      poly(fill,[X(x1,v,z),X(x2,v,z),X(x2,v,Z),X(x1,v,Z)]);
    }
    function end(fill,x,y1,y2,z,Z){
      poly(fill,[X(x,y1,z),X(x,y2,z),X(x,y2,Z),X(x,y1,Z)]);
    }
    function box(x1,x2,y1,y2,z,Z,light,mid,deep){
      side(mid,x1,x2,y2,z,Z);end(deep,x2,y1,y2,z,Z);plane(light,x1,x2,y1,y2,Z)
    }
    function oval(color,a,r,ry,angle=0){
      g.beginPath();g.ellipse(...a,r,ry,angle,0,tau);g.fillStyle=color;g.fill()
    }
    function disc(x,v,z,r,fill,stroke,width=1){
      const [cx,cy]=X(x,v,z);
      const [ex,ey]=X(x+1,v,z);
      g.save();g.translate(cx,cy);g.transform(ex-cx,ey-cy,0,.84,0,0);
      g.fillStyle=fill;g.beginPath();g.arc(0,0,r,0,tau);g.fill();
      if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}g.restore()
    }
    const steel=pick('#879c9c','#7a959c'),bright=pick('#c2d1cb','#acc1c0'),mid=pick('#51686c','#48616a');
    const deep=pick('#2e464b','#23383e'),black=pick('#1e343a','#101e24'),light=pick('#fdfdf4','#d2dcd6');
    const accent=pick('#f5853a','#ffb066');
    const grain=pick('#c2cfc2','#3e5858'), muted=pick('#d8e2d6','#283f40');
    const off=station*unit,sway=state.truth*.85;
    g.lineJoin='round';g.lineCap='round';
    const rim=w/u*.89+220,period=54,run=-off%period;
    function rail(distance,v,z){
      const [x,y,yaw]=railway.world(station+distance/unit);
      return project((x-pose.front.x)*unit-v*sin(yaw),(y-pose.front.y)*unit+v*cos(yaw),z)
    }
    function railStrip(color,l,r,a,b,z,Z){
      const corners=[],n=Math.ceil((r-l)/24);
      for(let i=0;i<=n;i++)corners.push(rail(l+(r-l)*i/n,a,z));
      for(let i=n;i>=0;i--)corners.push(rail(l+(r-l)*i/n,b,Z));
      poly(color,corners)
    }
    g.save();
    railStrip(muted,-rim,rim,-111,110,-18,-18);
    for(let i=run-Math.ceil(rim/period)*period;i<rim;i+=period){
      railStrip(pick('#adbcad','#324c4a'),i,i+22,91,91,-22,-14);
      poly(pick('#9eada1','#375151'),[rail(i+22,-91,-22),rail(i+22,91,-22),rail(i+22,91,-14),rail(i+22,-91,-14)]);
      railStrip(grain,i,i+22,-91,91,-14,-14);
      for(const v of [-58,58])railStrip(steel,i+2,i+20,v-12,v+12,-13,-13);
    }
    for(const v of [-58,58]){
      for(const [half,z,Z,top,face] of [[7,-13,-11,mid,deep],[2.5,-11,-4,steel,mid],[5,-4,0,bright,steel]]){
        railStrip(face,-rim,rim,v+half,v+half,z,Z);
        railStrip(top,-rim,rim,v-half,v+half,Z,Z)
      }
      railStrip(light,-rim,rim,v+1.8,v+4.6,0,0);
    }
    const fade=g.createLinearGradient(-originX/u,0,(w-originX)/u,0);
    for(const [pos,a] of [[0,'ff'],[small?.04:.18,'ff'],[small?.17:.30,'3c'],[.38,'00'],[.61,'00'],[.76,'7a'],[.98,'ff'],[1,'ff']])fade.addColorStop(pos,bg+a);
    g.fillStyle=fade;g.fillRect(-rim,-rim,2*rim,2*rim);g.restore();
    const lift=114+.88*sin(t*2.42)+.27*sway;
    function wheel(x,v,front){
      const z=33;
      disc(x,v-9,z,34,black,steel,1.4);
      disc(x,v-6,z,34,steel);
      disc(x,v,z,33,mid);
      disc(x,v+6,z,33,deep,bright,2);
      disc(x,v+7,z,29,black,front?accent:steel,front?3.2:1);
      disc(x,v+8,z,24,mid,deep,1.4);
      disc(x,v+9,z,17,deep,steel,2);
      for(let j=0;j<5;j++){
        const a=j*tau/5+off/(33*.84);
        disc(x+21*cos(a),v+9,z-21*sin(a),2.25,black);
      }
      disc(x,v+11,z,12,steel,black,2);
      if(front){
        disc(x,v+11,z,34,'transparent',accent,1.5);
        const a=X(x,v,0),b=X(x+1,v,0);
        oval(accent,a,8,2,Math.atan2(b[1]-a[1],b[0]-a[0]));
      }
    }
    function spring(x,v,base,len,r){
      const sx=X(x,v,base);
      oval(black,sx,r+2,(r+2)*.45);
      for(let j=0;j<=5;j++){
        const a=X(x,v,base+3+len*j/5);
        oval(deep,a,r,r*.45);oval(steel,[a[0],a[1]-2.9],r,r*.45);
        oval(black,[a[0],a[1]-3.1],r*.73,r*.28);
      }
    }
    function shock(a,b){
      const c=[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
      line(black,9,a,b);line(bright,5,a,b);line(mid,10,c,b);line(steel,4,[c[0]-1,c[1]-1],[b[0]-1,b[1]-1]);
      for(const k of [a,b]){oval(deep,k,5,5);oval(bright,k,2,2)}
    }
    function bogie(pivot,leading){
      X=localFrame(pivot,pivot.yaw,.82,1,.84);
      plane(pick('#29464427','#05151b69'),-158,164,-72,76,1);
      const [a0,b0]=X(0,0,0),[a1,b1]=X(0,-110,0);
      for(const x of [-105,105])oval(pick('#253b3a35','#000b1358'),X(x,4,0),Math.hypot(a1-a0,b1-b0),17,Math.atan2(b1-b0,a1-a0));
      for(const x of [-105,105]){
        wheel(x,-58+sway,leading&&x>0);
        const a=X(x,-51+sway,33),b=X(x,51+sway,33);
        line(deep,17,a,b);line(steel,12,a,b);line(bright,3,[a[0],a[1]-3],[b[0],b[1]-3]);
        for(const v of [-26,22]){disc(x,v,33,19,deep,steel,2);disc(x,v+3,33,17,mid,bright);disc(x,v+4,33,10,deep)}
      }
      box(-137,137,-79,-60,47,67,steel,mid,deep);
      for(const x of [-52,25])box(x,x+25,-69,69,42,65,steel,mid,deep);
      box(-24,24,-50,51,38,69,bright,mid,deep);
      for(const v of [-62,62]){
        box(-44,44,v-23,v+23,64,73,steel,mid,deep);
        for(let j=0;j<4;j++){
          const a=X(0,v,75+j*7);
          oval(black,a,34,14,.09);oval(j===3?steel:deep,[a[0],a[1]-3],34,14,.09);
        }
        box(-38,38,v-22,v+22,99,lift-7,bright,mid,deep);
      }
      for(const x of [-105,105]){
        wheel(x,58+sway,leading&&x>0);
        for(const s of [-1,1])spring(x+22*s,69,46,16,9);
      }
      const beam=[[-144,62],[-135,76],[-73,76],[-45,63],[45,63],[73,76],[135,76],[144,62],[134,58],[75,58],[52,42],[-52,42],[-75,58],[-134,58]];
      for(let j=0;j<7;j++){
        const [a,b]=beam[j],[c,d]=beam[j+1];
        poly(steel,[X(a,60,b),X(c,60,d),X(c,80,d),X(a,80,b)]);
      }
      poly(mid,beam.map(([x,z])=>X(x,80,z)),deep,1.2);
      line(bright,1.8,...beam.slice(0,8).map(([x,z])=>X(x,80,z)));
      for(const x of [-105,105]){
        const sign=Math.sign(x);
        const v=80+sway,z=33;
        box(x-15,x+15,v-12,v+3,z-12,z+12,steel,deep,black);
        disc(x,v+4,z,12,mid,bright,1.4);disc(x,v+5,z,7,deep,steel,1.6);
        for(let j=0;j<4;j++)disc(x+9*cos(j*PI/2+.7),v+6,z+9*sin(j*PI/2+.7),1.35,bright);
        shock(X(x-sign*15,v+1,z),X(sign*56,86,51));
        shock(X(sign*49,84,59),X(sign*35,84,99));
        for(const xx of [x-20,x+20])disc(xx,81,66,2.2,deep,bright,.6);
      }
    }
    bogie(pose.rear,false);
    bogie(pose.front,true);
    points.bogie=map(X(0,81,54));
    points.rear=map(X(-105,85+sway,33));
    points.front=map(X(105,85+sway,33));
    points.target=map(X(132,58+sway,18));

    // Model the same coach in both views. Keep the bogie pivot at the origin.
    // A crop at the rear lets the front suspension stay legible.
    const {length:car,half:width,pivot:nose}=coach;
    const back=nose-car,base=(lift-7)*.84;
    X=localFrame(pose.front,pose.yaw,unit,unit,unit,base-8*unit);
    const shell=pick('#e3eae5','#adbdbe'),shade=pick('#aebfbc','#7d9396');
    const glass=pick('#274956','#203741'),cabin=pick('#395d6d','#354e58');
    const stripe=pick('#e55d21','#f17b3b');
    // Floor, the equipment bay between bogies, and a continuous side sill.
    box(back+4,nose-2,-12.5,12.5,8,9.65,steel,deep,black);
    for(const j of [-78,-64,-50,-36]){
      box(j,j+13,-9,11.8,2.85,8.1,mid,deep,black);
      side(steel,j+.35,j+12.65,11.83,3.4,7.65);
      for(let k=0;k<7;k++)side(mid,j+1.2+1.5*k,j+1.86+1.5*k,11.85,4,6.95)
    }
    side(mid,back+1,nose-2,width,8,10.3);
    side(shell,back+1,nose-2,width,10.3,34.05);
    side(shade,back+1,nose-2,width,10.3,10.85);
    side(stripe,back+1,nose-2,width,12,16);
    side(cabin,back+2,nose-2,width,18,31);
    for(let j=0;j<7;j++){
      const l=back+18+14.65*j;
      side(black,l,l+12.9,width,18.72,30.45);
      side(dark?(j%3?'#ffdb92':'#e8aa60'):glass,l+.37,l+12.53,width,19.12,30.05);
      if(!dark)side(cabin,l+.37,l+12.53,width,24.5,30.05);
      else side(deep,l+.37,l+12.53,width,19.12,20.2);
      poly('#ffffff22',[X(l+.45,width,30),X(l+6.25,width,30),X(l+11.95,width,19.2),X(l+6.1,width,19.2)]);
      side('#f4ffff4a',l+.37,l+12.53,width,29.83,30.05);
    }
    // Rear doors are out of frame at full magnification.
    side(mid,back+5,back+16,width,10,32);
    side(shell,back+5.7,back+15.3,width,10.5,31.65);
    side(glass,back+7.3,back+13.7,width,20,29);
    side(stripe,back+5.7,back+15.3,width,12,16);
    side(mid,back+10.3,back+10.8,width,10.4,31.7);
    const v=width;
    poly(shell,[X(19.95,v,8),X(26,v,11),X(26,v,20),X(21,v,31),X(20,v,34),X(19.95,v,33.7)]);
    poly(glass,[X(8,v,18),X(26,v,18),X(26,v,20),X(21,v,31),X(8,v,31)]);
    poly(cabin,[X(9,v,19.35),X(24.4,v,19.35),X(19.7,v,29.7),X(9,v,29.7)]);
    poly('#ffffff19',[X(10,v,29.7),X(15,v,29.7),X(20.7,v,19.35),X(15.7,v,19.35)]);
    side(stripe,19.9,26,width,12,16);
    end(light,26,-v,v,11,20);end(stripe,26,-v,v,12,16);
    function windshield(a,b,from,to,lo,hi,color){
      poly(color,[X(a,from,lo),X(a,to,lo),X(b,to,hi),X(b,from,hi)]);
    }
    windshield(26,21,-v,v,20,31,glass);
    windshield(25.62,21.38,-12.7,12.7,20.85,30.15,cabin);
    windshield(25.62,21.38,-8,-4,20.85,30.15,'#ffffff20');
    windshield(25.62,21.38,2,3.8,20.85,30.15,'#ffffff19');
    windshield(21,20,-v,v,31,34,light);
    for(const j of [-9,9]){
      oval(deep,X(26,j,14),5,6,-.38);oval('#fff7cf',X(26,j,14),3.4,4.3,-.38)
    }
    plane(light,back+1,20,-v,v,34);
    for(const j of [back+25,nose-53]){
      box(j,j+28,-7,7,34,36.5,light,bright,steel);
      for(let k=0;k<6;k++)plane(shade,j+4+k*3.5,j+5+k*3.5,-4,4,36.55);
    }
    line(bright,1.4,X(back+1,v,34),X(20,v,34));
    points.car=map(X(-19,v,11.12));
    const veil=g.createLinearGradient(-originX/u,0,(w-originX)/u,0);
    veil.addColorStop(0,bg);veil.addColorStop(small?.008:max(.232,174/w),bg);
    veil.addColorStop(small?.192:.388,bg+'00');veil.addColorStop(1,bg+'00');
    g.fillStyle=veil;g.fillRect(-originX/u-2,-originY/u-2,w/u+4,h/u+4);
    g.restore();
  }
  return { drawRail, drawAssembly };
})();
