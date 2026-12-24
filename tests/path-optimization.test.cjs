const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const E=new Function(html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1]+'\nreturn Engine;')();
const p={bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:10,
  width:80,rot:0,offU:0,offV:0,mirror:false,clip:true,cut:false,optimizePaths:true,maxRetrace:5,minLen:.05,
  zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,home:true,pause:false,
  rasterMethod:4,rasterMin:.3,rasterMax:1.4,rasterThreshold:240,rasterContrast:45,rasterLevels:8,rasterAngle:0,rasterCross:false,rasterPenWidth:.3};
const l=(...a)=>a.map(([x,y])=>({x,y})),start={x:0,y:0};
const opt=(paths,params=p,pen)=>E.optimizeConnected(paths,params,start,pen).paths;
const total=paths=>paths.reduce((sum,path)=>sum+E.length(path),0);
function distanceToPaths(q,paths){let best=Infinity;for(const path of paths)for(let k=1;k<path.length;k++){const a=path[k-1],b=path[k],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;const t=den?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/den)):0;best=Math.min(best,Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy));}return best;}
function verifyCovered(a,b,tol=1e-6){for(const path of a)for(let k=1;k<path.length;k++)for(let t=0;t<=1;t+=.1){const q={x:path[k-1].x+t*(path[k].x-path[k-1].x),y:path[k-1].y+t*(path[k].y-path[k-1].y)};assert.ok(distanceToPaths(q,b)<=tol,JSON.stringify(q));}}
test('chains with unordered or reversed endpoints become one path without any retrace',()=>{
  const lines=[l([10,0],[20,0]),l([30,0],[20,0]),l([0,0],[10,0])];const r=opt(lines,{...p,maxRetrace:0});
  assert.equal(r.length,1);assert.equal(total(r),30);verifyCovered(lines,r);verifyCovered(r,lines);
});
test('T junctions and internal X intersections are split, with only short existing edges retraced',()=>{
  for(const lines of [[l([0,0],[6,0]),l([3,0],[3,3])],[l([0,2],[4,2]),l([2,0],[2,4])]]){
    const r=opt(lines),noRepeat=opt(lines,{...p,maxRetrace:0});assert.equal(r.length,1);assert.equal(noRepeat.length,2);
    assert.ok(total(r)>total(lines));assert.ok(total(r)-total(lines)<=5+1e-8);assert.ok(Math.abs(total(noRepeat)-total(lines))<1e-8);
    verifyCovered(lines,r);verifyCovered(r,lines);verifyCovered(noRepeat,lines);
  }
});
test('a stroke enters a closed loop at its interior, and collinear duplicate coverage is not drawn twice',()=>{
  const loop=[l([0,0],[4,0],[4,4],[0,4],[0,0]),l([4,2],[6,2])];const r=opt(loop,{...p,maxRetrace:0});
  assert.equal(r.length,1);assert.equal(total(r),18);verifyCovered(loop,r);verifyCovered(r,loop);
  const overlap=[l([0,0],[10,0]),l([4,0],[12,0])];const o=opt(overlap,{...p,maxRetrace:0});assert.equal(o.length,1);assert.equal(total(o),12);verifyCovered(overlap,o);
});
test('touching hatch rows become one serpentine trail; a genuinely separate row stays separate',()=>{
  const rows=Array.from({length:100},(_,i)=>l([0,i*.3],[20,i*.3]));
  const r=opt(rows,{...p,maxRetrace:0},.3);assert.equal(r.length,1);assert.ok(Math.abs(total(r)-(2000+99*.3))<1e-6);
  const separate=opt([l([0,0],[20,0]),l([0,.31],[20,.31])],p,.3);assert.equal(separate.length,2);assert.equal(total(separate),40);
  assert.equal(opt(rows,{...p,optimizePaths:false},.3).length,100);
});
test('SVG paths are optimized before actual G-code export; its pen-down count agrees with the estimate',()=>{
  const d={minX:0,maxX:20,minY:0,maxY:20,shapes:[{fill:0,stroke:true,contours:[{closed:false,pts:l([0,10],[10,10])},{closed:false,pts:l([10,10],[20,10])},{closed:false,pts:l([10,10],[10,9])}]}]};
  const par={...p,width:20,outlineFills:true,drawStrokes:true,hatch:false,contour:false,thick:0,simplify:0};
  const r=E.build(d,par),old=E.build(d,{...par,optimizePaths:false});assert.equal(r.paths.length,1);assert.ok(r.liftCount<old.liftCount);
  const g=E.gcodeWrite(r.paths,par,'connected','3.11');assert.equal((g.match(/; langsam absetzen/g)||[]).length,r.liftCount);
  assert.ok([...g.matchAll(/^G1 .*?\bY([\d.]+)/gm)].every(x=>Number(x[1])>=40&&Number(x[1])<=256));
});
test('raster path optimization is reflected in actual G-code, with disconnected white gaps preserved',()=>{
  const w=260,h=120,a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=x>20&&x<240&&y>25&&y<90?0:255;a.set([v,v,v,255],4*(y*w+x));}
  const d=E.rasterFromRGBA(w,h,a),par={...p,rasterMethod:1,rasterLevels:1,rasterPenWidth:.3};
  const old=E.build(d,{...par,optimizePaths:false}),r=E.build(d,par);assert.ok(old.liftCount>40);assert.ok(r.liftCount<old.liftCount/5,`${r.liftCount} vs ${old.liftCount}`);
  assert.equal((E.gcodeWrite(r.paths,par,'hatch','3.11').match(/; langsam absetzen/g)||[]).length,r.liftCount);
  const card={...par,positionMode:true,cardW:148,cardH:105,cardThickness:.3,cardOffX:0,cardOffY:0};
  const work=E.build(d,card);assert.equal(work.paths[0],work.workpiece.guidePaths[0]);
  assert.equal((E.gcodeWrite(work.paths,card,'card','3.11',work.workpiece).match(/^M400 U1/gm)||[]).length,2);
});
test('default retrace distance is twice the default shortest raster line (0.30 mm)',()=>{
  assert.match(html,/U\.rasterMinLen = rowNum\([^\n]+, 0\.15\);/);
  assert.match(html,/U\.maxRetrace=rowNum\([^\n]+,0\.30\);/);
  const defaults={...p,maxRetrace:undefined};
  assert.equal(opt([l([0,0],[4,0]),l([2,0],[2,.25])],defaults).length,1);
  assert.equal(opt([l([0,0],[4,0]),l([2,0],[2,.4])],defaults).length,2);
});
