const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const E=new Function(html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1]+'\nreturn Engine;')();
const B=new Function(html.match(/<script id="bambu-export-src">([\s\S]*?)<\/script>/)[1]+'\nreturn BambuExport;')();
const p={bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:10,
  width:80,rot:0,offU:0,offV:0,mirror:false,clip:true,cut:false,optimizePaths:false,minLen:.5,rasterMin:.3,rasterMax:1.4,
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

test('one grey level at 255 is valid: pure white stays blank, explicit hatch uses minimum spacing',()=>{
  const d=img(60,40,()=>254),par={...p,rasterThreshold:255,rasterLevels:1,rasterMethod:1};
  const result=E.build(d,par),ys=result.paths.map(l=>l[0].y).sort((a,b)=>a-b);
  assert.ok(result.paths.length>10);for(let i=1;i<ys.length;i++)near(ys[i]-ys[i-1],.3);
  assert.equal(E.build(img(60,40,255),par).paths.length,0);
  assert.equal(E.build(img(60,40,()=>[0,0,0,0]),par).paths.length,0);
  assert.ok(E.rasterUsesCenterline({...par,rasterMethod:0}));
});
test('thick and hairline strokes trace as continuous paths instead of hundreds of crosswise hatches',()=>{
  const d=img(400,200,(x,y)=>x>=30&&x<370&&Math.abs(y-80)<=2 || x===200&&y>=81&&y<170?0:255);
  const par={...p,rasterLevels:1,rasterThreshold:255,rasterMethod:0,rasterAngle:45};
  const r=E.build(d,par),h=E.build(d,{...par,rasterMethod:1});
  assert.ok(r.paths.length<=5);assert.ok(r.paths.some(l=>E.length(l)>30));
  assert.ok(h.paths.length>r.paths.length*10);assert.ok(r.outlinePaths>0);assert.equal(r.hatchLines,0);
  assert.ok(r.paths.flat().every(q=>q.x>=90&&q.x<=160));
  const g=E.gcodeWrite(r.paths,par,'line art','3.7');assert.match(g,/^M400 U1/m);assert.match(g,/^M73 P100 R0/m);
});
test('closed rings stay closed, disjoint strokes remain disjoint, tiny filled dots survive',()=>{
  const d=img(400,200,(x,y)=>{const a=Math.hypot(x-100,y-100);return Math.abs(a-45)<2 || (x>=280&&x<282&&y>=100&&y<102)?0:255;});
  const r=E.build(d,{...p,rasterMethod:2,rasterThreshold:255});
  assert.ok(r.paths.some(l=>l.length>8&&E.dist(l[0],l.at(-1))<1e-8));
  assert.ok(r.paths.some(l=>l.every(q=>q.x>140)&&E.length(l)<.3));
  assert.ok(r.paths.every(l=>l.every(q=>q.x<126)||l.every(q=>q.x>140)));
});
test('centerline uses normal paper transforms and limits, including workpiece mode',()=>{
  const d=img(400,200,(x,y)=>x===70&&y>20&&y<180?0:255),par={...p,rasterMethod:2,rasterThreshold:255};
  const a=E.build(d,par),b=E.build(d,{...par,mirror:true});
  assert.equal(a.paths.length,1);assert.equal(b.paths.length,1);
  near(a.paths[0][0].x+b.paths[0][0].x,250);
  const outside=E.build(d,{...par,clip:false,offV:-90});assert.ok(outside.outsideYLimit);
  assert.throws(()=>E.gcodeWrite(outside.paths,par,'bad','3.7'),/Y-Grenzen/);
  const card={...par,positionMode:true,cardW:148,cardH:105,cardThickness:.3,cardOffX:0,cardOffY:0};
  const r=E.build(d,card);assert.ok(r.workpiece.motifPaths.length>0);
});

test('combined raster mode follows a fine stroke and hatches a thick stroke and a black block',()=>{
  const d=img(400,200,(x,y)=>x>=20&&x<160&&(y===30||Math.abs(y-70)<=2)||x>=250&&x<320&&y>=120&&y<170?0:255);
  const par={...p,rasterMethod:3,rasterLevels:1,rasterThreshold:255,rasterPenWidth:.4};
  const r=E.build(d,par),lines=r.paths.slice(0,r.outlinePaths),fills=r.paths.slice(r.outlinePaths);
  assert.ok(lines.some(l=>E.length(l)>25&&l.every(q=>q.y>87&&q.y<89)));
  assert.ok(fills.length>10);assert.equal(r.hatchLines,fills.length);
  // No crosswise hatches on the hairline, and both wider components are covered.
  assert.ok(fills.every(l=>l.every(q=>q.y<85)));
  assert.ok(fills.some(l=>l.every(q=>q.x<120&&q.y>79&&q.y<81)));
  assert.ok(fills.some(l=>l.every(q=>q.x>134&&q.y<72)));
  assert.ok(r.seconds>0);
  const g=E.gcodeWrite(r.paths,par,'Combined','3.8');assert.match(g,/^M73 P100 R0/m);
  assert.ok([...g.matchAll(/^G1 .*?\bY([\d.]+)/gm)].every(x=>Number(x[1])>=40&&Number(x[1])<=256));
});
test('combined thickness classification depends on physical placement and pen width, not pixel width alone',()=>{
  const d=img(200,100,(x,y)=>x>=20&&x<=180&&Math.abs(y-50)<=1?0:255);
  const par={...p,rasterMethod:3,rasterLevels:1,rasterThreshold:255,rasterPenWidth:.4,rasterMin:.1};
  const small=E.build(d,{...par,width:20}),large=E.build(d,{...par,width:60});
  assert.equal(small.hatchLines,0);assert.ok(small.outlinePaths>0);
  assert.ok(large.hatchLines>0);
  const wider=E.build(d,{...par,width:60,rasterPenWidth:1.2});assert.equal(wider.hatchLines,0);assert.ok(wider.outlinePaths>0);
});
test('combined handles an entirely black image without thinning the full filled area and preserves white holes',()=>{
  const par={...p,rasterMethod:3,rasterLevels:1,rasterThreshold:255};
  const solid=E.build(img(400,200,0),par);assert.ok(solid.hatchLines>100);assert.ok(solid.drawLen>7000);
  const d=img(400,200,(x,y)=>x>50&&x<350&&y>35&&y<165&&!(x>170&&x<230&&y>75&&y<125)?0:255);
  const r=E.build(d,par);
  // The white interior should not acquire hatch segments or middle lines.
  for(const path of r.paths)for(let i=1;i<path.length;i++)for(let t=0;t<=1;t+=.1){
    const x=path[i-1].x+(path[i].x-path[i-1].x)*t,y=path[i-1].y+(path[i].y-path[i-1].y)*t;
    assert.ok(!(x>120&&x<130&&y>70&&y<78));
  }
  assert.equal(E.build(img(400,200,255),par).paths.length,0);
});
test('combined mode retains paper clipping and card mode and only hatches broad areas in both directions',()=>{
  const d=img(400,200,(x,y)=>x>=20&&x<150&&y===30||x>=250&&x<350&&y>=90&&y<150?0:255);
  const par={...p,rasterMethod:3,rasterLevels:1,rasterThreshold:255,rasterAngle:45,rasterCross:true};
  const r=E.build(d,par);assert.ok(r.outlinePaths>0);assert.ok(r.hatchLines>0);
  const fill=r.paths.slice(r.outlinePaths);
  assert.ok(fill.some(l=>(l[1].x-l[0].x)*(l[1].y-l[0].y)<0));assert.ok(fill.every(l=>l.every(q=>q.x>134)));
  const clipped=E.build(d,{...par,width:260});assert.ok(clipped.paths.flat().every(q=>q.x>=30-1e-8&&q.x<=220+1e-8&&q.y>=10-1e-8&&q.y<=138+1e-8));
  const card={...par,positionMode:true,cardW:148,cardH:105,cardThickness:.3,cardOffX:0,cardOffY:0};
  const work=E.build(d,card);assert.ok(work.workpiece.motifPaths.length>0);
  assert.equal((E.gcodeWrite(work.paths,card,'combined card','3.8',work.workpiece).match(/^M400 U1/gm)||[]).length,2);
});

test('nearby hairline stays separate from a broad component across a white gap',()=>{
  const d=img(400,200,(x,y)=>x>20&&x<360&&(y===23||y>=25&&y<=36)?0:255);
  const par={...p,rasterMethod:3,rasterLevels:1,rasterThreshold:255,rasterPenWidth:.4};
  const r=E.build(d,par),lines=r.paths.slice(0,r.outlinePaths),fills=r.paths.slice(r.outlinePaths);
  assert.ok(lines.some(l=>E.length(l)>60&&l.every(q=>q.y>89.2)));
  assert.ok(fills.length>0&&fills.every(l=>l.every(q=>q.y<89.1)));
});

test('ink drawing follows curved and branching strokes; wide ink has continuous offset contours instead of scanline dashes',()=>{
  const d=img(420,240,(x,y)=>{
    const stem=Math.abs(x-(180+45*Math.sin(y/38)));
    const branches=y>30&&y<180&&Math.abs(y-(60+Math.abs(x-170)*.65))<2;
    const broad=x>300&&x<365&&y>65&&y<165;
    return (y>12&&y<222&&stem<2)||branches||broad?12:245;
  });
  const par={...p,rasterMethod:4,rasterContrast:45,rasterThreshold:240,rasterPenWidth:.3,rasterMin:.3};
  const r=E.build(d,par),fill=r.paths.slice(r.outlinePaths);
  assert.ok(r.outlinePaths>0);assert.ok(fill.length>0);
  assert.ok(r.paths.slice(0,r.outlinePaths).some(l=>l.length>8&&E.length(l)>8));
  assert.ok(fill.some(l=>l.length>=5&&E.dist(l[0],l.at(-1))<1e-8));
  assert.ok(fill.every(l=>l.length>=3));
  const h=E.build(d,{...par,rasterMethod:1});
  assert.ok(r.liftCount<h.liftCount,`${r.liftCount} vs ${h.liftCount}`);
  assert.ok(E.gcodeWrite(r.paths,par,'Ink','3.9').includes('M73 P100 R0'));
});
test('ink background filter removes paper texture and retains connected pale ink, can be disabled',()=>{
  const grain=(x,y)=>205+(x*13+y*7+(x*y)%19)%40;
  const blank=img(360,220,grain),par={...p,rasterMethod:4,rasterContrast:45,rasterThreshold:240};
  assert.equal(E.build(blank,par).paths.length,0);
  assert.ok(E.build(blank,{...par,rasterContrast:0}).paths.length>0);
  const ink=img(360,220,(x,y)=>x>80&&x<280&&Math.abs(y-80)<2?20:x>=280&&x<315&&y===80?185:grain(x,y));
  const r=E.build(ink,par);
  assert.ok(r.outlinePaths>0);
  assert.ok(r.paths.flat().every(q=>q.y>79&&q.y<85));
  assert.ok(r.paths.flat().some(q=>q.x>154),'pale connected ending remains');
});
test('crop preserves the original pixels and fits only the ink rather than the blank image border',()=>{
  const d=img(879,1200,(x,y)=>x>=320&&x<570&&y>=400&&y<830&&((x===320||x===569)||y===400||y===829)?15:240);
  const par={...p,rasterMethod:4,rasterContrast:45,rasterThreshold:250};
  const cropped=E.rasterCrop(d,par);
  assert.equal(d.w,879);assert.equal(d.h,1200);
  assert.equal(cropped.w,254);assert.equal(cropped.h,434);
  assert.equal(cropped.pixels[2*cropped.w+2],15);
  const r=E.build(cropped,{...par,width:60});
  assert.ok(r.paths.length>0);
  const xs=r.paths.flat().map(q=>q.x);
  assert.ok(Math.max(...xs)-Math.min(...xs)>58);
  assert.equal(E.rasterCrop(img(50,60,255),par),null);
});
test('new ink mode preserves holes, placement, clipping and G-code limits',()=>{
  const d=img(400,200,(x,y)=>Math.abs(Math.hypot(x-200,y-100)-60)<15?0:255);
  const par={...p,rasterMethod:4,rasterThreshold:255,rasterPenWidth:.3,rasterContrast:45,rasterMin:.3};
  const r=E.build(d,par);
  assert.ok(r.hatchLines>0);
  for(const path of r.paths)for(let i=1;i<path.length;i++)for(let t=0;t<=1;t+=.1){
    const x=path[i-1].x+(path[i].x-path[i-1].x)*t,y=path[i-1].y+(path[i].y-path[i-1].y)*t;
    assert.ok(Math.hypot(x-125,y-74)>8);
  }
  const clipped=E.build(d,{...par,width:260,rot:45});
  assert.ok(clipped.paths.flat().every(q=>q.x>=30-1e-8&&q.x<=220+1e-8&&q.y>=10-1e-8&&q.y<=138+1e-8));
  const illegal=E.build(d,{...par,clip:false,offV:-90});assert.ok(illegal.outsideYLimit);
  assert.throws(()=>E.gcodeWrite(illegal.paths,par,'bad','3.9'),/Y-Grenzen/);
});
