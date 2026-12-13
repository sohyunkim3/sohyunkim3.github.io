// Plan view of a 4.64 m × 1.96 m test vehicle, drawn about its reference point.
const TestCar = (() => {
  let paths;
  function outline() {
  const body = new Path2D('M -2.32 -.68 Q -2.32 -.91 -2.02 -.94 Q -.7 -1 1.58 -.95 Q 2.13 -.92 2.24 -.7 Q 2.39 0 2.24 .7 Q 2.13 .92 1.58 .95 Q -.7 1 -2.02 .94 Q -2.32 .91 -2.32 .68 Z');
  const cabin = new Path2D('M -1.64 -.59 Q -1.2 -.84 .37 -.78 L 1.04 -.67 Q 1.31 0 1.04 .67 L .37 .78 Q -1.2 .84 -1.64 .59 Q -1.84 0 -1.64 -.59 Z');
  const roof = new Path2D('M -1.01 -.53 Q -.57 -.64 .47 -.56 Q .64 0 .47 .56 Q -.57 .64 -1.01 .53 Q -1.13 0 -1.01 -.53 Z');
    return {body,cabin,roof};
  }
  function draw(g,cx,cy,heading,k) {
    const {body,cabin,roof}=paths ||= outline();
    g.save();
    g.translate(cx,cy);g.rotate(-heading);g.scale(k,k);
    g.lineJoin='round';g.lineCap='round';
    const ink='#31494b', paint='#fffef8';
    g.fillStyle=paint;g.fill(body);
    g.strokeStyle=ink;g.lineWidth=1.35/k;g.stroke(body);
    g.fillStyle='#73898b';g.fill(cabin);
    g.fillStyle=paint;g.fill(roof);
    for(const sign of [-1,1]){
      g.save();g.scale(1,sign);
      g.strokeStyle=paint;g.lineWidth=.062;
      for(const [a,b] of [[-1,-1.57],[-.38,-.38],[.45,1.04]]){
        g.beginPath();g.moveTo(a,.51);g.lineTo(b,.795);g.stroke();
      }
      g.strokeStyle='#92a4a1';g.lineWidth=.94/k;
      g.beginPath();g.moveTo(1.13,.61);g.lineTo(1.9,.59);g.lineTo(2.12,.41);g.stroke();
      g.strokeStyle=ink;g.lineWidth=.105;
      g.beginPath();g.moveTo(.77,.92);g.lineTo(.65,1.1);g.stroke();
      g.restore();
    }
    g.restore();
  }
  return {draw};
})();
