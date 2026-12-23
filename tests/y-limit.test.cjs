const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const src = html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
const E = new Function(src + '\nreturn Engine;')();
const machine = {bedX:256, bedY:256, yMin:40, zUp:15, zDown:10, fDraw:1200,
  fTravel:6000, fZ:1200, fLand:600, accel:800, home:true, pause:true};
const pt = (x,y) => ({x,y});
const ys = gcode => [...gcode.matchAll(/^G1 .*?\bY([\d.]+)/gm)].map(m=>Number(m[1]));
test('absolute coordinates and full X / rear Y range stay intact', () => {
  const g = E.gcodeWrite([[pt(0,40),pt(256,256)], [pt(200,45),pt(0,40)]], machine, 'test', 'test');
  assert.match(g,/G1 X0\.000 Y40\.000 /);
  assert.match(g,/G1 X256\.000 Y256\.000 /);
  assert.match(g,/G1 X200\.000 Y45\.000 /);
  assert.ok(ys(g).every(y => y >= 40 && y <= 256));
  assert.doesNotMatch(g,/^G28|^G92/m);
});
test('forbidden drawing endpoints and travel targets block export', () => {
  for (const path of [[pt(20,39.9),pt(20,50)],[pt(20,50),pt(20,39.9)]]) {
    assert.throws(()=>E.gcodeWrite([path],machine,'test','test'), /Y-Untergrenze/);
  }
});
test('homing still uses physical origin and parks before mounting', () => {
  const g = E.gcodeHoming(machine,'test','test');
  assert.match(g,/^G28/m);
  assert.match(g,/G1 X128\.000 Y148\.000/);
  assert.doesNotMatch(g,/^G92/m);
});
test('configurable limit protects parking and refuses invalid settings', () => {
  const m = {...machine, yMin:250};
  assert.ok(ys(E.gcodeWrite([[pt(0,250),pt(256,256)]],m,'test','test')).every(y=>y>=250));
  for (const yMin of [-1,256,300,NaN]) {
    assert.throws(()=>E.gcodeWrite([], {...machine,yMin},'test','test'), /Y-Untergrenze/);
    assert.throws(()=>E.gcodeHoming({...machine,yMin},'test','test'), /Y-Untergrenze/);
  }
});
const design = {minX:0,maxX:20,minY:0,maxY:20,shapes:[{fill:0,stroke:true,
  contours:[{closed:true,pts:[pt(0,0),pt(20,0),pt(20,20),pt(0,20)]}]}]};
const params = {...machine,paperX:0,paperY:40,paperW:20,paperH:20,margin:0,
  width:20,rot:0,offU:0,offV:0,mirror:false,clip:false,outlineFills:true,drawStrokes:true,
  hatch:false,contour:false,thick:0,simplify:0,minLen:0.5,knife:0.5,cornerAng:25,overcut:1};
test('build detects forbidden region after placement and after knife compensation', () => {
  assert.equal(E.build(design,params).outsideYLimit,false);
  assert.equal(E.build(design,{...params,offV:-1}).outsideYLimit,true);
  const cut = E.build(design,{...params,cut:true});
  assert.equal(cut.outsideYLimit,true);
  assert.throws(()=>E.gcodeWrite(cut.paths,{...machine,cut:true},'test','test'), /Y-Untergrenze/);
});
test('single-file homing is refused when the attachment limits Y', () => {
  const paths = [[pt(20,40),pt(20,50)]];
  assert.throws(()=>E.gcodeWrite(paths,{...machine,pause:false},'test','test'), /Homing/);
  assert.doesNotMatch(E.gcodeWrite(paths,{...machine,home:false},'test','test'), /^G28/m);
});
