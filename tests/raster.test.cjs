const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const E=new Function(html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1]+'\nreturn Engine;')();
const B=new Function(html.match(/<script id="bambu-export-src">([\s\S]*?)<\/script>/)[1]+'\nreturn BambuExport;')();
const p={bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:10,
  width:80,rot:0,offU:0,offV:0,mirror:false,clip:true,cut:false,minLen:.5,rasterMin:.3,rasterMax:1.4,
  rasterThreshold:240,rasterLevels:8,rasterAngle:0,rasterCross:false,rasterPenWidth:.4,
  zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,home:true,pause:false};
function img(w,h,pixel){const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=typeof pixel==="function"?pixel(x,y):pixel;data.set(Array.isArray(v)?v:[v,v,v,255],4*(y*w+x));}return E.rasterFromRGBA(w,h,data);}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,`${x} != ${y}`);
test('PNG luminance and alpha are handled directly, not SVG; background threshold changes generated paths',()=>{
  const d=img(4,1,(x)=>[[0,0,0,0],[0,0,0,128],[255,255,255,255],[240,240,240,255]][x]);
  assert.deepEqual([...d.pixels],[255,127,255,240]);assert.ok(d.raster);assert.equal(d.shapes,undefined);
  assert.equal(E.build(img(20,20,255),p).paths.length,0);
  assert.equal(E.build(img(20,20,240),p).paths.length,0);
  assert.ok(E.build(img(20,20,240),{...p,rasterThreshold:250}).paths.length>0);
  assert.equal(E.build(img(20,20,()=>[0,0,0,0]),p).paths.length,0);
});
test('uniform darkest, intermediate and light tones use the respective physical spacings',()=>{
  for(const [lum,expected] of [[0,.3],[120,1.4-(1.4-.3)*4/7],[239,1.4]]){
    const r=E.build(img(80,40,()=>lum),p), ys=r.paths.map(path=>path[0].y).sort((a,b)=>a-b);
    assert.ok(ys.length>5);
    for(let i=1;i<ys.length;i++)near(ys[i]-ys[i-1],expected);
    r.paths.forEach(l=>near(E.length(l),80));
    assert.ok(r.seconds>0);
  }
});
test('mirroring and rotation move the actual pixel mask; only dark half is drawn',()=>{
  const d=img(80,40,(x)=>x<40?0:255);
  const a=E.build(d,p),b=E.build(d,{...p,mirror:true}),c=E.build(d,{...p,rot:90});
  assert.ok(a.paths.flat().every(q=>q.x<=125+.16));
  assert.ok(b.paths.flat().every(q=>q.x>=125-.16));
  assert.ok(c.paths.flat().every(q=>q.y>=74-.16));
  assert.equal(a.outlinePaths,0);
});
test('optional crosshatch draws a second perpendicular set only for dark tones; default angle is 45 degrees',()=>{
  const d=img(80,40,()=>0),a=E.build(d,{...p,rasterAngle:45}),b=E.build(d,{...p,rasterAngle:45,rasterCross:true});
  assert.ok(b.paths.length>a.paths.length);
  const dir=l=>Math.abs((l[1].y-l[0].y)/(l[1].x-l[0].x));
  assert.ok(a.paths.every(l=>Math.abs(dir(l)-1)<1e-7));
  assert.ok(b.paths.some(l=>(l[1].x-l[0].x)*(l[1].y-l[0].y)<0));
  const light=img(80,40,()=>239);
  assert.equal(E.build(light,p).paths.length,E.build(light,{...p,rasterCross:true}).paths.length);
});
test('PNG uses paper clipping, the Y limit, workpiece workflow and same G-code/3MF export',()=>{
  const d=img(80,40,()=>0), clipped=E.build(d,{...p,width:260,rasterAngle:45});
  assert.ok(clipped.paths.flat().every(q=>q.x>=30-1e-8&&q.x<=220+1e-8&&q.y>=10-1e-8&&q.y<=138+1e-8));
  const illegal=E.build(d,{...p,clip:false,offV:-90});assert.ok(illegal.outsideYLimit);
  assert.throws(()=>E.gcodeWrite(illegal.paths,p,'PNG','3.5'),/Y-Grenzen/);
  const r=E.build(d,p),g=E.gcodeWrite(r.paths,p,'PNG','3.5');
  assert.match(g,/^M73 P0 R\d+/m);assert.match(g,/^M400 U1/m);
  assert.ok([...g.matchAll(/^G1 .*?\bY([\d.]+)/gm)].every(x=>Number(x[1])>=40&&Number(x[1])<=256));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8sAAAAASUVORK5CYII=','base64');
  assert.ok(B.build(g,p,r,png).length>g.length);
  const card={...p,positionMode:true,cardW:148,cardH:105,cardThickness:.3,cardOffX:0,cardOffY:0};
  const work=E.build(d,card);assert.ok(work.workpiece.motifPaths.length>0);
  const job=E.gcodeWrite(work.paths,card,'PNG postcard','3.5',work.workpiece);
  assert.equal((job.match(/^M400 U1/gm)||[]).length,2);
  assert.throws(()=>E.build(d,{...p,cut:true}),/nur mit dem Stift/);
  assert.throws(()=>E.build(d,{...p,rasterMin:2}),/Rasterbild/);
});
test('PNG controls and file types are wired up with requested defaults',()=>{
  assert.match(html,/accept="\.svg,image\/svg\+xml,\.png,image\/png,\.webp,image\/webp,\.jpg,\.jpeg,image\/jpeg"/);
  assert.match(html,/"rastermin", "rastermax", null, 0\.1, 10, 2, 0\.1, 0\.3, 1\.4/);
  assert.match(html,/"rasterangle", null, -180, 180, 0, 5, 45/);
  assert.match(html,/Engine\.rasterFromRGBA\(cv\.width,cv\.height,ctx\.getImageData/);
});

test('monochrome mode renders even light coloured foreground at the minimum distance',()=>{
  const d=img(80,40,()=>[15,175,205,255]);
  const normal=E.build(d,p),mono=E.build(d,{...p,rasterMono:true});
  assert.ok(mono.paths.length>normal.paths.length);
  const ys=mono.paths.map(path=>path[0].y).sort((a,b)=>a-b);
  for(let i=1;i<ys.length;i++)near(ys[i]-ys[i-1],.3);
});
test('short line setting preserves fine artwork formerly discarded by the half-millimetre cutoff',()=>{
  const d=img(400,200,(x)=>x===200?0:255);
  const fine=E.build(d,{...p,rasterMinLen:.1,rasterAngle:0}), coarse=E.build(d,{...p,rasterMinLen:.5,rasterAngle:0});
  assert.ok(fine.paths.length>0);assert.equal(coarse.paths.length,0);
});
