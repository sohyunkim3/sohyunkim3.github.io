// Orthographic view of the computed samples. Both fields use one height scale.
const Surface=(()=>{
  'use strict';
  const {nx,ny,step}=Field, X=(nx-1)*step/2,Y=(ny-1)*step/2;
  const {min,max,abs,round,floor}=Math;
  const ink='#294947',teal='#016760',amber='#be5313',paper='#f7f4ea';
  function project(w,h,flat,header=null,maxLift=Infinity){
    const small=w<520;
    // On a wide screen the front corner falls between the two insets.
    const wide=w>840;
    const slant=flat?0:wide?1.16:.58, tilt=flat?0:wide?.41:.33;
    const x0=w/2+2;
    // A rectangular plan needs both corners clear. The oblique view can
    // raise just the far corner and the moving peaks into the center gap.
    const planHalf=(h-53)*X/(2*Y);
    const inset=flat&&header&&(x0-planHalf-22<header.left||x0+planHalf>header.right)?header.height:0;
    const sx=flat?min((w-65)/(2*X),(h-inset-53)/(2*Y)):(w-(small?47:79))/(2*(X+slant*Y));
    const back=header?max(38,.105*h):max(32,.16*h);
    const depth=h-31-back;
    const sy=flat?sx:depth/(2*(Y+tilt*X));
    const y0=flat?(h+inset)/2-3:h-31-depth/2;
    const axisBase=y0+sy*(Y-tilt*X);
    const axisLimit=header?(axisBase-header.height-24)/2:Infinity;
    // Leave room for a two-unit peak in the back half of the normal path.
    const peakLimit=(y0-.14*depth-18)/2;
    const lift=flat?0:min(sx*1.8,peakLimit,axisLimit,maxLift);
    const P=(x,y,z=0)=>[x0+sx*(x+slant*y),y0+sy*(tilt*x-y)-lift*z];
    function invert(x,y) {
      const a=(x-x0)/sx,b=(y-y0)/sy;
      return [(a+slant*b)/(1+slant*tilt),(tilt*a-b)/(1+slant*tilt)];
    }
    const axisEnd=P(-X,Y);
    const x2Label=[axisEnd[0]+(flat?-14:wide?-23:22),axisEnd[1]-(flat?8:10)];
    return {P,invert,sx,sy,lift,small,flat,w,h,x2Label,header};
  }
  function stroke(g,points,color,weight=1,dash=[]){
    if(points.length<2)return;
    g.beginPath();for(const p of points)g.lineTo(...p);
    g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=weight;g.stroke();g.setLineDash([]);
  }
  function arrow(g,a,b,color,wt=1.25){
    const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy);
    if(n<3)return;
    const vx=dx/n,vy=dy/n,L=min(n*.47,6.6);
    stroke(g,[a,b],color,wt);
    stroke(g,[-1,0,1].map(k=>k?[b[0]-L*(vx+k*vy*.48),b[1]-L*(vy-k*vx*.48)]:b),color,wt);
  }
  function dot(g,[x,y],r,color,rim='',line=1.4){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
    if(rim){g.strokeStyle=rim;g.lineWidth=line;g.stroke()}
  }
  function label(g,text,[x,y],color,font,align='center'){
    g.textAlign=align;g.textBaseline='middle';g.font=font;
    g.strokeStyle=paper;g.lineWidth=3;g.strokeText(text,x,y);
    g.fillStyle=color;g.fillText(text,x,y);
  }
  const gridX=i=>-X+i*step,gridY=j=>-Y+j*step;
  function axes(g,{P,small,flat,x2Label,lift,header}){
    const font='italic '+(small?15:19)+'px Cambria,Georgia,serif',num=(small?10:11)+'px "Segoe UI",sans-serif';
    const O=P(-X,-Y),a=P(X,-Y),b=P(-X,Y);
    const shift=(p,x,y)=>[p[0]+x,p[1]+y];
    g.beginPath();[O,a,P(X,Y),b].forEach(p=>g.lineTo(...p));g.closePath();
    g.fillStyle='#faf9f2';g.fill();
    g.lineWidth=1;g.strokeStyle='#c4cec3';g.stroke();
    const inc=small?8:4;
    for(let i=0;i<nx;i+=inc){
      const x=gridX(i);
      stroke(g,[P(x,-Y),P(x,Y)],'#365b581f',.85);
      if(i%16===0){
        const m=P(x,-Y);
        stroke(g,[m,shift(m,flat?0:-3,4)],'#62807a');
        label(g,String(x).replace('-','−'),shift(m,-2,15),'#5a736d',num);
      }
    }
    for(let j=0;j<ny;j+=4){
      const y=gridY(j);
      stroke(g,[P(-X,y),P(X,y)],'#365b581f',.85);
    }
    // Fixed neuron positions remain visible under the moving activity.
    if(!small){
      g.fillStyle='#6b897b6e';g.beginPath();
      for(let j=2;j<ny-1;j+=2)for(let i=2;i<nx-1;i+=2){
        const [x,y]=P(gridX(i),gridY(j));
        g.moveTo(x+.8,y);g.arc(x,y,.8,0,Math.PI*2);
      }
      g.fill();
    }
    arrow(g,O,shift(a,small?8:13,flat?0:1),ink);
    arrow(g,O,shift(b,flat?0:8,flat?-9:-6),ink);
    label(g,'x₁',shift(a,small?9:21,flat?0:5),ink,font,'left');
    label(g,'x₂',x2Label,ink,font);
    for(let y=-2;y<=2;y+=2){
      const p=P(X,y);
      stroke(g,[p,shift(p,4,.5)],'#62807a');
      label(g,String(y).replace('-','−'),shift(p,9,0),'#5a736d',num,'left');
    }
    if(!flat){
      const end=[O[0],max((header?.height||0)+16,22,O[1]-lift*2.25)];
      arrow(g,O,end,ink);
      label(g,'U',shift(end,-3,-12),ink,font);
      for(const z of [1,2]) {
        const p=P(-X,-Y,z);
        stroke(g,[shift(p,-3,0),shift(p,3,0)],ink);
        label(g,String(z),shift(p,-6,0),'#5a736d',num,'right');
      }
    }
  }
  // A linearly interpolated isoline, using the sampled field rather than
  // drawing ellipses around a fitted bump. Secondary peaks remain visible.
  function isoline(g,P,values,level,color,width=1){
    g.beginPath();
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const k=j*nx+i,a=values[k],b=values[k+1],c=values[k+nx+1],d=values[k+nx];
      if(level<=min(a,b,c,d)||level>max(a,b,c,d))continue;
      let active=false;
      const emit=(i,j)=>{
        const q=P(gridX(i),gridY(j));
        if(active)g.lineTo(...q);else g.moveTo(...q);active=!active;
      };
      if((a<level)!==(b<level))emit(i+(level-a)/(b-a),j);
      if((b<level)!==(c<level))emit(i+1,j+(level-b)/(c-b));
      if((c<level)!==(d<level))emit(i+(level-d)/(c-d),j+1);
      if((d<level)!==(a<level))emit(i,j+(level-a)/(d-a));
    }
    g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function mesh(g,v,values,cueAmplitude=0){
    const {P,flat,small}=v;
    const isCue=cueAmplitude>0;
    const point=(i,j)=>P(gridX(i),gridY(j),values[j*nx+i]);
    // The shaded surface is built from the actual height grid, back to front.
    // The orange wireframe stays transparent when it crosses the green field.
    const stride=small?2:1;
    if(!isCue)for(let j=ny-2;j>=0;j--){
      const row=j*nx;
      let lo=nx,hi=-1;
      for(let i=0;i<nx;i++)if(values[row+i]+values[row+nx+i]>.022){lo=min(i,lo);hi=max(i,hi)}
      if(hi<0)continue;
      const start=P(-X,gridY(j)),end=P(X,gridY(j));
      const paint=g.createLinearGradient(start[0],0,end[0],0);
      for(let i=max(0,lo-1);i<=min(nx-1,hi+1);i++) {
        const value=.5*(values[row+i]+values[row+nx+i]);
        const t=min(1,value/2)**.63;
        const alpha=min(1,value*8)*(flat ? .82 : .96);
        paint.addColorStop(i/(nx-1),'rgba('+round(208-195*t)+','+round(230-113*t)+','+round(207-99*t)+','+alpha.toFixed(3)+')');
      }
      lo=max(0,lo-1);hi=min(nx-1,hi+1);
      g.beginPath();
      for(let i=lo;i<=hi;i++)g.lineTo(...point(i,j+1));
      for(let i=hi;i>=lo;i--)g.lineTo(...point(i,j));
      g.closePath();g.fillStyle=paint;g.fill();
      g.strokeStyle=paint;g.lineWidth=1;g.stroke();
      if(!flat&&j%stride===0) {
        let pts=[];
        for(let i=lo;i<=hi;i++){
          if(values[row+i]>.045)pts.push(point(i,j));
          else if(pts.length){stroke(g,pts,'#2268594d',.72);pts=[]}
        }
        stroke(g,pts,'#2268594d',.72);
        g.beginPath();
        for(let i=lo;i<=hi;i+=1)if(i%stride===0 && values[row+i]>.05){
          g.moveTo(...point(i,j));g.lineTo(...point(i,j+1));
        }
        g.strokeStyle='#e3f7eab3';g.lineWidth=.8;g.stroke();
      }
    }
    if(flat)return;
    if(isCue)for(let dir=0;dir<=1;dir++){
      const count=dir?nx:ny,len=dir?ny:nx;
      for(let h=0;h<count;h+=2) {
        let pts=[];
        for(let a=0;a<len;a++){
          const i=dir?h:a,j=dir?a:h;
          if(values[j*nx+i]>cueAmplitude*.023)pts.push(point(i,j));
        }
        stroke(g,pts,dir?'#ca5a1685':'#d46d28b8',small?.8:1);
      }
    }
  }
  function velocityArrow(g,view,s,base,occupied){
    if(!s.motionSpeed)return;
    const {P,w,h,small}=view;
    const {estimate,vx,vy,trueSpeed,motionSpeed}=s;
    // Both speeds point along the same heading. Preserve their ratio if the
    // whole vector must be shortened to stay inside the projected grid.
    const room=(p,v,r)=>v?(r-Math.sign(v)*p)/abs(v):Infinity;
    const scale=min(small?3.2:2.9,room(estimate.x,vx,X),room(estimate.y,vy,Y));
    const end=P(estimate.x+scale*vx,estimate.y+scale*vy);
    const dx=end[0]-base[0],dy=end[1]-base[1],d=Math.hypot(dx,dy);
    if(d<10)return;
    const along=f=>[base[0]+dx*f,base[1]+dy*f];
    const start=along(5/d),split=along(trueSpeed/motionSpeed);
    const excess=round(100*(motionSpeed/trueSpeed-1));
    const normal='#374f60',purple='#775499';
    const weight=2;
    arrow(g,start,end,paper,weight+2.4);
    arrow(g,start,end,excess?purple:normal,weight);
    if(excess){
      stroke(g,[start,split],normal,weight);
      dot(g,split,small?2.5:3,normal,paper,1.1);
    }
    const font='600 '+(small?11:13)+'px "Segoe UI",Arial,sans-serif';
    const caption=excess?'Speed +'+excess+'%':'v';
    const type=excess?font:'italic '+(small?15:19)+'px Cambria,Georgia,serif';
    g.font=type;
    const half=g.measureText(caption).width/2;
    const x=min(w-half-3,end[0]+7+half);
    let y=max(11,min(h-11,end[1]+(x-half<end[0]+3?-13:2)));
    if(small)for(const tick of [-2,0,2]){
      const [tx,ty]=P(X,tick);
      if(abs(tx+14-x)<half+7&&abs(ty-y)<12)y=max(11,ty-14);
    }
    label(g,caption,[x,y],excess?purple:normal,type);
    occupied.push([x,y,half]);
  }
  function draw(canvas,view,s,hist,cursor,activityAtEstimate){
    const {g,w,h}=canvas,{peak,estimate,cue,u,drive}=s;
    // Keep manually placed peaks clear of the controls without reserving
    // the whole header row. Ground coordinates stay fixed during a drag.
    const {header}=view;
    const topAt=(x,pad=0)=>header&&(x-pad<header.left||x+pad>header.right)?header.height:0;
    if(!view.flat){
      let limit=view.lift;
      for(let k=0;k<u.length;k++)if(max(u[k],drive[k])>.1){
        const [x,y]=view.P(gridX(k%nx),gridY(floor(k/nx)));
        limit=min(limit,(y-topAt(x)-17)/max(u[k],drive[k]));
      }
      if(limit<view.lift)view=project(w,h,false,header,limit);
    }
    const {P,flat,small}=view;
    g.clearRect(0,0,w,h);
    g.save();g.lineJoin='round';g.lineCap='round';
    axes(g,view);
    if(!flat)for(const z of [.035,.12,.36,.7])isoline(g,P,u,z,'#20827269');
    mesh(g,view,u);
    if(flat)for(const z of [.04,.12,.25,.45,.7,.95,1.2,1.5,1.8])isoline(g,P,u,z,'#0d6964bc',1.1);
    if(cue) {
      for(const z of [.1,.5,.86])isoline(g,P,drive,z*cue.value,flat?'#c96018cf':'#d4773287',1.1);
      mesh(g,view,drive,cue.value);
    }
    const path=[];
    for(const p of hist.slice(-120)){
      const prev=path.at(-1),q=P(p.estimate.x,p.estimate.y);
      if(prev&&Math.hypot(prev[0]-q[0],prev[1]-q[1])>view.sx*.7)path.length=0;
      path.push(q);
    }
    stroke(g,path,'#fcfbeeaf',3);stroke(g,path,'#055951c9',1.6,[4,4]);
    const base=P(estimate.x,estimate.y);
    const top=flat?base:P(peak.x,peak.y,peak.value);
    // In a split field the U² centroid can lie between the two summits.
    // Project vertically from the surface above μ, never from the tallest peak.
    if(!flat){
      stroke(g,[P(estimate.x,estimate.y,activityAtEstimate),base],'#0d5856cc',1.3,[3,4]);
    }
    dot(g,base,4.5,paper,teal,1.8);dot(g,base,1.9,teal);
    const truth=P(s.truth.x,s.truth.y);
    for(const d of [[5,0],[0,5]]){
      const pts=[[truth[0]-d[0],truth[1]-d[1]],[truth[0]+d[0],truth[1]+d[1]]];
      stroke(g,pts,paper,3.1);stroke(g,pts,'#394f64',1.8);
    }
    const type='italic '+(small?15:19)+'px Cambria,Georgia,serif';
    const target=cue&&P(cue.x,cue.y,cue.value);
    // Keep annotations on opposite sides even when the two peaks coincide.
    const direction=target&&target[0]>top[0]+12?-1:1;
    const occupied=[[...view.x2Label,9]];
    const note=(pos,dir,name,color)=>{
      const [x,y]=pos,reach=small?22:34;
      g.font=type;
      const half=g.measureText(name).width/2;
      let dy=-18;
      placement: for(const shift of [-18,-38,-6,18,38]){
        if(y+shift<11||y+shift>h-11)continue;
        for(const side of [dir,-dir]){
          const center=x+side*(reach+4+half);
          if(center-half<3||center+half>w-3)continue;
          if(y+shift<topAt(center,half)+11)continue;
          if(occupied.some(([cx,cy,r])=>abs(cx-center)<r+half+5&&abs(cy-y-shift)<19))continue;
          occupied.push([center,y+shift,half]);
          dir=side;dy=shift;break placement;
        }
      }
      const endX=x+dir*reach;
      stroke(g,[pos,[x+dir*13,y+dy],[endX,y+dy]],color,1.1);
      dot(g,pos,small?3.1:3.8,color,paper);
      label(g,name,[endX+4*dir,y+dy],color,type,dir===1?'left':'right');
    };
    velocityArrow(g,view,s,base,occupied);
    note(top,direction,flat?'μₜ':'U',teal);
    if(!flat){
      const tip=P(estimate.x+s.vx,estimate.y+s.vy);
      const side=s.motionSpeed&&tip[1]>base[1]?(tip[0]>base[0]?-16:16):4;
      label(g,'μₜ',[base[0]+side,base[1]+17],teal,type);
    }
    if(cue){
      const origin=P(cue.x,cue.y);
      if(!flat)stroke(g,[origin,target],amber,1.35,[3,3]);
      dot(g,origin,3.4,paper,amber);
      note(target,-direction,flat?'zₜ':'Iₑₓₜ',amber);
    }
    if(cursor){
      const p=P(cursor.x,cursor.y);
      dot(g,p,7,'#dc751829',amber);dot(g,p,2,amber);
    }
    g.restore();
  }
  return {project,draw};
})();
