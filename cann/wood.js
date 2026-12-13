const Woodland = (() => {
  'use strict';
  const {poly,line,dot,oval,mix,ring,random}=Space;
  const {min,max,PI,cos,sin,hypot}=Math;
  const forest=[
    [-4.88,3.21,2.22,0],[-3.94,3.72,1.93,2],[-3.44,2.85,1.53,0],
    [-5.02,2.08,1.24,1],[-2.5,3.51,2.32,1],[-1.63,3.69,1.4,3],
    [3.09,3.61,1.49,1],[3.98,3.25,2.33,0],[4.89,3.56,1.58,2],
    [4.48,2.32,1.31,1],[5,1.49,1.06,0],
    [1.83,-.12,1.12,2],[2.29,.46,.8,0],
    [-4.9,-2.86,1.48,0],[-4.24,-3.63,1.9,2],[-3.45,-3.83,.98,0],
    [2.72,-3.68,1.17,0],[3.45,-3.86,.8,1]
  ];
  const stones=[[-4.97,.71,.35],[-3.87,2.47,.35],[-2.31,-.32,.32],
    [-1.88,-.88,.22],[-1.75,.55,.23],[.52,-.76,.35],[.85,-.56,.26],
    [3.21,2.64,.27],[3.97,1.71,.39],[4.99,-.46,.31],[1.61,3.48,.24],
    [-3.74,-2.04,.39],[-2.68,-3.25,.26],[-.44,-3.47,.26],[3.71,-2.68,.34],[3.45,-3.07,.2]];
  const bushes=[[-3.7,3.28],[-3.16,2.64],[-1.46,2.81],[-.93,3.61],
    [3.26,2.7],[4.86,1.03],[1.28,.43],[2.48,-.22],[-2.14,.26],[-4.76,-1.82],
    [-4,-2.79],[-2.68,-3.69],[-.02,-3.74],[3.76,-3.43],[5.12,-1.72]];
  const pines=[[65,119,95],[88,139,103],[134,160,91],[191,170,82]];
  function prepare(g,v,landmarks){
    const {project:P,stretch}=v,rnd=random(617);
    // Match the paw cycle to the rendered arc length, even on the wider trail.
    const lengths=[0];
    Space.route.forEach(([x,y],i,route)=>{
      const [a,b]=route[(i+1)%route.length];
      lengths.push(lengths[i]+hypot((a-x)*stretch,b-y));
    });
    const length=lengths.at(-1);
    v.size=1.24+.22*(stretch-1);
    v.stride=s=>{
      const t=s*10,i=Math.floor(t);
      const d=lengths[i]+((lengths[i+1]??length)-lengths[i])*(t-i);
      return d/length*Math.round(length/(v.size*.712))*2*PI;
    };
    Space.base(g,v,true);
    g.save();v.ground(g);
    poly(g,Space.outline(.065),'#ceda9d');g.clip();
    for(let i=0;i<370;i++){
      const x=(rnd()-.5)*11.5,y=(rnd()-.5)*9;
      const r=.12+rnd()*.91,n=6,pts=[];
      for(let j=0;j<n;j++)pts.push([x+r*cos(j*2*PI/n)*1.28,y+r*sin(j*2*PI/n)*.71]);
      poly(g,pts,rnd()>.4?'#95ac5b1c':'#fff29a2b');
    }
    Space.trail(g,true,stretch);Space.pond(g,true);
    for(let j=0;j<690;j++){
      const x=rnd()*11-5.5,y=rnd()*8.6-4.3;
      if((x+.74)**2/2.55+(y+.25)**2/1.1<1||Space.route.some(([a,b])=>(x-a)**2+(y-b)**2<.27))continue;
      const r=.017+rnd()*.061;
      oval(g,x,y,r*1.55,.72*r,rnd()<.5?'#8ba15762':'#ebf1b590',rnd()*PI);
      if(j%3)continue;
      for(let i=-1;i<=1;i++)line(g,[[x+i*r*.46,y],[x+1.52*i*r,y+(.75+rnd())*r]],'#758e4ea8',.023);
      if(j%9===0)dot(g,[x,y+.04],r*.77,j%2?'#fff9e8':'#e0a351');
    }
    const objects=[];
    function shadow(x,y,h,r){
      g.save();g.translate(x,y);g.scale(1/stretch,1);
      oval(g,h*.31,-h*.17,r+.29*h,r*.85,'#415e4830',-.47);
      oval(g,.04,-.03,r*.7,r*.59,'#334e343b');
      g.restore();
    }
    for(const [x,y,h,type] of forest){
      const r=h*(type<2?.268:.333);
      shadow(x,y,h,r);objects.push({x,y,h,r,type,kind:'tree'});
    }
    for(const [x,y,r] of stones){
      shadow(x,y,r*.7,r);objects.push({x,y,h:r*(.64+rnd()*.75),r,kind:'stone'});
    }
    for(const [x,y] of bushes)for(let i=0;i<4;i++){
      const a=x+.28*cos(i*2.4)/stretch,b=y+.18*sin(i*2.4),r=.16+rnd()*.13;
      shadow(a,b,.15,r);
      objects.push({x:a,y:b,h:r*(.94+rnd()*.75),r,kind:'bush'});
    }
    if(landmarks)for(const [x,y] of Navigation.markers)shadow(x,y,.92,.18);
    g.restore();
    // Ring profiles form a tapered trunk, layered fir branches and cut rocks.
    function solid(x,y,z,h,r,profile,color,n=7,ratio=1,angle=rnd()){
      const phase=angle*2*PI, offsets=Array.from({length:n},()=>.92+.15*rnd());
      let prev;
      for(const [e,w] of profile){
        const top=Array.from({length:n},(_,i)=>{
          const t=phase+2*PI*i/n,l=w*r*offsets[i];
          return P(x+cos(t)*l/stretch,y+sin(t)*l*ratio,z+e*h);
        });
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n,t=phase+2*PI*(i+.5)/n;
          if(v.s*cos(t)-v.c*sin(t)<-.02)continue;
          const tone=.91-.16*cos(t)+.092*sin(t)+.11*e;
          const col=mix(color,tone);
          poly(g,[prev[i],prev[j],top[j],top[i]],col,col,.55);
        }
        prev=top;
      }
      const cap=mix(color,1.16);
      poly(g,prev,cap,cap,.4);
    }
    const trunk=[[0,1],[1,.78]],block=[[0,.86],[.23,1],[.77,.84],[1,.51]];
    const dome=[[0,.8],[.34,1],[.81,.82],[1,.48]];
    objects.sort((a,b)=>P(a.x,a.y)[2]-P(b.x,b.y)[2]);
    for(const {x,y,h,r,type,kind} of objects){
      if(kind==='tree'){
        solid(x,y,0,h*.63,.055*h,trunk,[119,91,61],5);
        if(type<2){
          for(let i=0;i<3;i++){
            const col=pines[type].map(v=>v*(.9+i*.09));
            solid(x,y,h*(.215+i*.181),h*.423,r*(1-i*.173),
              [[0,.88],[.119,1],[.94,i===2?.089:.187],[1,.065]],col,7);
          }
        }else{
          solid(x,y,h*.31,h*.69,r,block,pines[type],7);
          solid(x-.54*r/stretch,y-.37*r,h*.31,h*.46,r*.63,dome,pines[type].map(v=>v*.94),7);
          solid(x+.58*r/stretch,y+.08*r,h*.32,h*.49,r*.7,block,pines[type],6);
        }
      }else if(kind==='stone'){
        solid(x,y,0,h,r,[[0,1],[.38,.95],[1,.53]],[157,161,140],6,.79);
        solid(x+r/stretch,y-.55*r,0,h*.48,r*.39,dome,[174,172,148],5);
      }else{
        solid(x,y,0,h,r,dome,rnd()<.56?[122,157,77]:[169,184,91],6,.78);
      }
    }
    // Posts use their own last pass so toggling them cannot change tree facets.
    if(landmarks)for(const [x,y] of Navigation.markers){
      solid(x,y,0,1.08,.102,trunk,[120,84,54],5);
    }
  }
  function draw(g,v,state,history,motion,cursor){
    const {project:P,scale:k}=v,{p,peak,cue,t}=state;
    const pos=h=>P(h.x,h.y,.018),q=pos(peak);
    // A fading trail belongs to the decoded peak, not to the known route.
    if(history.length>1){
      const path=history.map(pos);
      line(g,path,'#fffbedad',3.7);
      line(g,path,'#086d67db',1.9,[k*.086,k*.092]);
    }
    if(cue?.manual){
      ring(g,v,cue.x,cue.y,.28,'#fff4d4',4);ring(g,v,cue.x,cue.y,.28,'#c55b17',2);
      dot(g,pos(cue),max(2,k*.061),'#c55b17');
    }
    if(cue?.marker&&!cue.conflict)Space.cueFootprint(g,v,p.x,p.y,cue.amp);
    const r=.298;
    ring(g,v,peak.x,peak.y,r,'#fffced',4.6);ring(g,v,peak.x,peak.y,r,'#006c67',2.45);
    dot(g,q,max(k*.079,3),'#00645f');
    Space.heading(g,v,p,state.velocity,motion);
    const heading=Math.atan2(sin(p.heading),v.stretch*cos(p.heading));
    const local=(x,y,z)=>P(p.x+(x-p.x)/v.stretch,y,z);
    let look=0;
    if(state.sight){
      const {marker,facing}=state.sight;
      const dx=(marker[0]-p.x)*v.stretch-.223*v.size*cos(heading);
      const dy=marker[1]-p.y-.223*v.size*sin(heading);
      const angle=Math.atan2(dy,dx)-heading;
      look=facing*max(-1.15,min(1.15,Math.atan2(sin(angle),cos(angle))));
    }
    drawFox(g,local,p.x,p.y,heading,v.stride(p.s),v.size,t,look);
    if(cursor){
      ring(g,v,cursor.x,cursor.y,.29,'#fff7d8',3.8);
      ring(g,v,cursor.x,cursor.y,.29,'#a23b0a',1.7,[4,3]);
      dot(g,pos(cursor),max(2.5,k*.081),'#ae420b');
    }
  }
  return {prepare,draw};
})();
