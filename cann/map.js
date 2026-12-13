const NeuralMap = (() => {
  'use strict';
  const {nx,ny,step,ix,cueGain}=Navigation;
  const {min,max,exp,cos,sin,round,PI}=Math;
  const {poly,line,dot,oval,ring}=Space;
  const nodes=[];
  for(let j=ny-1;j>=0;j--)for(let i=0;i<nx;i++){
    const x=(i-(nx-1)/2)*step,y=(j-(ny-1)/2)*step;
    nodes.push({x,y,id:ix(i,j),left:i?ix(i-1,j):null,above:j<ny-1?ix(i,j+1):null});
  }
  function prepare(g,v){
    const {project:P,scale:k}=v;
    Space.base(g,v,false);
    g.save();v.ground(g);
    Space.trail(g,false,v.stretch);Space.pond(g,false);
    for(let i=-6;i<=6;i++)line(g,[[.9*i,-4.23],[.9*i,4.23]],'#becfc15c',.018);
    for(let j=-4;j<=4;j++)line(g,[[-5.44,.9*j],[5.44,.9*j]],'#becfc15c',.018);
    g.restore();
    for(const a of nodes){
      const p=P(a.x,a.y);
      a.p=p;
      oval(g,p[0],p[1],max(.78,k*.033),max(.6,k*.022),'#829f94');
    }
  }
  function stimulus(g,v,state){
    const {cue}=state;
    if(!cue||cue.amp<.02)return;
    const {project:P}=v;
    const {x,y,amp}=cue;
    g.save();g.globalAlpha=amp;
    // Thin amber cross sections describe the *input* profile, independent
    // of the network response. Both share the same preferred positions.
    const height=1.65*cue.strength/cueGain;
    for(let j=0;j<3;j++){
      const a=PI*j/3,pts=[];
      for(let i=-24;i<=24;i++){
        const u=i*.067;
        pts.push(P(x+u*cos(a),y+u*sin(a),height*exp(-.5*(u/.62)**2)+.025));
      }
      line(g,pts,'#fffae7bc',2.7);line(g,pts,'#cb6217',1.3,[4,3]);
    }
    g.restore();
  }
  const paint=Array.from({length:64},(_,i)=>{
    const t=i/63;
    const col=(a,b)=>'rgb('+a.map((v,j)=>round(v+(b[j]-v)*t)).join(',')+')';
    return {top:col([126,179,159],[8,102,99]),side:col([80,147,130],[1,66,66])};
  });
  const lift=value=>2.26*value;
  // Prefer a visible bead under the pointer to the patch of ground behind
  // it. In empty space, select the nearest preferred location on the grid.
  function pick(v,{u},px,py){
    let hit=null,best=Math.max(4,v.scale*.095)**2;
    for(const a of nodes){
      const value=u[a.id];
      if(value<.029)continue;
      const [x,y]=v.project(a.x,a.y,lift(value));
      const d=(x-px)**2+(y-py)**2;
      if(d<best){best=d;hit=a}
    }
    if(hit)return [hit.x,hit.y];
    const [x,y]=v.unproject(px,py);
    if(Math.abs(x)>=nx*step/2||Math.abs(y)>=ny*step/2)return null;
    return [round(x/step)*step,round(y/step)*step];
  }
  function draw(g,v,state,history,cursor,motion){
    const {project:P,scale:k}=v;
    const {u,drive,peak,cue}=state;
    if(history.length>1){
      line(g,history.map(b=>P(b.x,b.y)),'#08726cbe',2,[k*.086,k*.092]);
    }
    ring(g,v,peak.x,peak.y,.33,'#006760',1.8);
    if(cue){
      Space.cueFootprint(g,v,cue.x,cue.y,cue.amp);
      for(const a of nodes)if(drive[a.id]>.022){
        const v=min(1,drive[a.id]/cueGain);
        dot(g,a.p,k*(.026+.04*v),'rgba(209,100,18,'+(.3+.7*v)+')');
      }
    }
    // Each head is anchored to a fixed neuron. Only activity changes its height.
    const active=[];
    for(const a of nodes){
      const value=u[a.id];
      if(value<.029)continue;
      const top=P(a.x,a.y,lift(value)),base=a.p;
      const shade=min(1,value);
      const radius=k*(.025+.04*Math.sqrt(shade));
      line(g,[base,top],'rgba(18,114,99,'+(.23+.48*shade)+')',max(.65,k*(.013+.021*shade)));
      if(value>.072){
        if(a.left&&u[a.left]>.07)line(g,[top,P(a.x-step,a.y,lift(u[a.left]))],'#227d6e80',.85);
        if(a.above&&u[a.above]>.07)line(g,[top,P(a.x,a.y+step,lift(u[a.above]))],'#227d6e80',.85);
      }
      active.push([base[2],top,radius,paint[round(63*shade)]]);
    }
    active.sort((a,b)=>a[0]-b[0]);
    for(const [,p,r,color] of active){
      const [x,y]=p;
      dot(g,p,r,color.side);
      dot(g,[x-r*.095,y-r*.158],r*.89,color.top);
      dot(g,[x-r*.27,y-r*.43],r*.31,'#e1feef63');
    }
    Space.heading(g,v,peak,state.velocity,motion);
    stimulus(g,v,state);
    if(cursor){
      const {x,y,value}=cursor,head=P(x,y,lift(value));
      ring(g,v,x,y,.29,'#a23b0a',1.6,[4,3]);
      line(g,[P(x,y),head],'#a23b0a',1.9);
      dot(g,head,max(3.6,k*.087),'#fff9e8');
      dot(g,head,max(2.3,k*.059),'#ae420b');
    }
  }
  return {prepare,draw,pick};
})();
