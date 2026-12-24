const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const src = html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
const E = new Function(src + '\nreturn Engine;')();
const machine = {bedX:256, bedY:256, yMin:40, yOffset:40, zUp:15, zDown:10, fDraw:1200,
  fTravel:6000, fZ:1200, fLand:600, accel:800, home:true, pause:true};
const pt = (x,y) => ({x,y});
const ys = gcode => [...gcode.matchAll(/^G1 .*?\bY([\d.]+)/gm)].map(m=>Number(m[1]));
test('paper coordinates are converted to absolute machine commands exactly once', () => {
  const g = E.gcodeWrite([[pt(0,0),pt(256,216)], [pt(200,60),pt(0,100)]], machine, 'test', 'test');
  assert.match(g,/G1 X0\.000 Y40\.000 /);
  assert.match(g,/G1 X256\.000 Y256\.000 /);
  assert.match(g,/G1 X200\.000 Y100\.000 /);
  assert.match(g,/G1 X0\.000 Y140\.000 /);
  assert.ok(ys(g).every(y => y >= 40 && y <= 256));
  assert.doesNotMatch(g,/^G28|^G92/m);
  assert.deepEqual(E.reachableY(machine),{min:0,max:216});
});
test('both forbidden ends of drawing paths and travel targets block export', () => {
  for (const y of [-0.1,216.1]) {
    for (const path of [[pt(20,y),pt(20,50)],[pt(20,50),pt(20,y)]]) {
      assert.throws(()=>E.gcodeWrite([path],machine,'test','test'), /Papier-Y-Grenzen/);
    }
  }
});
test('offset and collision limit are independent, including zero and negative offset', () => {
  for (const [yOffset,yMin,lo,hi] of [[38.5,40,1.5,217.5],[40,42,2,216],[0,40,40,256],[-10,40,50,256],[45,40,0,211]]) {
    const m = {...machine,yOffset,yMin};
    assert.deepEqual(E.reachableY(m),{min:lo,max:hi});
    const g = E.gcodeWrite([[pt(10,lo),pt(20,hi)]],m,'test','test');
    assert.match(g,new RegExp('G1 X10\\.000 Y'+(lo+yOffset).toFixed(3).replace('.','\\.')+' '));
    assert.match(g,new RegExp('G1 X20\\.000 Y'+(hi+yOffset).toFixed(3).replace('.','\\.')+' '));
    assert.ok(ys(g).every(y=>y>=yMin && y<=256));
    assert.throws(()=>E.gcodeWrite([[pt(1,lo-0.01),pt(2,hi)]],m,'test','test'), /Papier-Y-Grenzen/);
    assert.throws(()=>E.gcodeWrite([[pt(1,lo),pt(2,hi+0.01)]],m,'test','test'), /Papier-Y-Grenzen/);
  }
  for(const yOffset of [256,-216,NaN]) {
    assert.equal(E.validYLimit({...machine,yOffset}),false);
    assert.throws(()=>E.gcodeWrite([],{...machine,yOffset},'test','test'), /Papier-Y-Grenzen/);
  }
});
test('homing still uses physical origin and parks before mounting', () => {
  const g = E.gcodeHoming(machine,'test','test');
  assert.match(g,/^G28/m);
  assert.match(g,/G1 X128\.000 Y148\.000/);
  assert.doesNotMatch(g,/^G92/m);
  assert.deepEqual(E.mountingTipPosition(machine),{x:128,y:108});
});
test('configurable limit protects parking and refuses invalid settings', () => {
  const m = {...machine, yMin:250};
  assert.ok(ys(E.gcodeWrite([[pt(0,210),pt(256,216)]],m,'test','test')).every(y=>y>=250));
  for (const yMin of [-1,256,300,NaN]) {
    assert.throws(()=>E.gcodeWrite([], {...machine,yMin},'test','test'), /Y-Untergrenze/);
    assert.throws(()=>E.gcodeHoming({...machine,yMin},'test','test'), /Y-Untergrenze/);
  }
});
const design = {minX:0,maxX:20,minY:0,maxY:20,shapes:[{fill:0,stroke:true,
  contours:[{closed:true,pts:[pt(0,0),pt(20,0),pt(20,20),pt(0,20)]}]}]};
const params = {...machine,paperX:0,paperY:0,paperW:20,paperH:20,margin:0,
  width:20,rot:0,offU:0,offV:0,mirror:false,clip:false,outlineFills:true,drawStrokes:true,
  hatch:false,contour:false,thick:0,simplify:0,minLen:0.5,knife:0.5,cornerAng:25,overcut:1};
test('build detects forbidden region after placement and after knife compensation', () => {
  assert.equal(E.build(design,params).outsideYLimit,false);
  assert.equal(E.build(design,{...params,offV:-1}).outsideYLimit,true);
  assert.equal(E.build(design,{...params,paperY:196}).outsideYLimit,false);
  assert.equal(E.build(design,{...params,paperY:196,offV:1}).outsideYLimit,true);
  const cut = E.build(design,{...params,cut:true});
  assert.equal(cut.outsideYLimit,true);
  assert.throws(()=>E.gcodeWrite(cut.paths,{...machine,cut:true},'test','test'), /Y-Untergrenze/);
});

test('single-file job homes, lowers at least 50 mm, pauses and resumes before plotting', () => {
  const paths = [[pt(20,0),pt(20,10)]];
  const g = E.gcodeWrite(paths,{...machine,pause:false},'test','test');
  const lines = g.split('\n');
  const home = lines.findIndex(l=>l.startsWith('G28 '));
  const lower = lines.findIndex(l=>l.startsWith('G1 Z65.000 '));
  const pause = lines.findIndex(l=>l.startsWith('M400 U1 '));
  const resumePos = lines.findIndex((l,i)=>i>pause && l.startsWith('G1 X128.000 Y148.000 '));
  const lift = lines.findIndex((l,i)=>i>pause && l.startsWith('G1 Z15.000 '));
  const firstPoint = lines.findIndex(l=>l.startsWith('G1 X20.000 Y40.000 '));
  assert.ok(home >= 0 && home < lower && lower < pause && pause < resumePos && resumePos < firstPoint && firstPoint < lift);
  const afterPause=lines.slice(pause+1,firstPoint+1).filter(l=>/^G1 Z/.test(l));
  assert.equal(afterPause.length,1);
  assert.match(afterPause[0],/^G1 Z65\.000 /);
  assert.ok(lines.slice(pause,firstPoint).some(l=>l==="M400 ; Z-Bewegung abschliessen"));
  assert.ok(lines.slice(firstPoint,lift).some(l=>/^M400 ; erster XY-Punkt erreicht/.test(l)));
  const land=lines.findIndex((l,i)=>i>lift && /^G1 Z10\.000 /.test(l));
  const draw=lines.findIndex((l,i)=>i>land && /^G1 X20\.000 Y50\.000 /.test(l));
  assert.ok(lift<land&&land<draw);
  assert.ok(lines.slice(land,draw).some(l=>/^M400 ; erste Z-Annaeherung abschliessen/.test(l)));
  assert.equal(lines.filter(l=>l.startsWith('G28 ')).length,1);
  assert.equal(lines.filter(l=>l.startsWith('M400 U1 ')).length,1);
  assert.ok(ys(g).every(y=>y>=40 && y<=256));
  assert.doesNotMatch(g,/^G92/m);
});
test('single-file pause enforces maximum montage Z and only runs with homing', () => {
  const paths = [[pt(20,0),pt(20,10)]];
  assert.throws(()=>E.gcodeWrite(paths,{...machine,pause:false,zUp:206.1},'test','test'), /Montagehöhe/);
  const g = E.gcodeWrite(paths,{...machine,pause:false,zUp:206},'test','test');
  assert.match(g,/^G1 Z256.000 /m);
  assert.doesNotMatch(E.gcodeWrite(paths,{...machine,home:false,pause:false},'test','test'), /^G28|^M400 U1/m);
  assert.doesNotMatch(E.gcodeWrite(paths,machine,'test','test'), /^G28|^M400 U1/m);
  assert.doesNotMatch(E.gcodeHoming(machine,'test','test'), /^M400 U1/m);
});
test('single-file montage pause is the new default for drawing, old preference key does not force two files', () => {
  const keys = html.match(/var MODEKEYS = \{[^\n]+\};/)[0];
  const defaults = html.match(/var MODE_DEFAULTS = \{[\s\S]*?\n\};/)[0];
  const settingKey = html.match(/function settingKey\(k, selectedMode\) \{[\s\S]*?\n\}/)[0];
  const prefs = new Function(keys + '\n' + defaults + '\n' + settingKey + '\nreturn { MODE_DEFAULTS, settingKey };')();
  assert.equal(prefs.MODE_DEFAULTS.draw.home,true);
  assert.equal(prefs.MODE_DEFAULTS.draw.pause,false);
  assert.equal(prefs.settingKey('pause','draw'),'draw.splitFiles');
  assert.equal(prefs.MODE_DEFAULTS.cut.pause,true);
  assert.equal(prefs.settingKey('pause','cut'),'cut.pause');
  const g=E.gcodeWrite([[pt(0,0),pt(1,1)]],{...machine, ...prefs.MODE_DEFAULTS.draw},'test','test');
  assert.match(g,/^M400 U1 ; Montagepause/m);
  assert.doesNotMatch(g,/EXPERIMENTELL/);
});

test('separate homing files use the same change height; drawing part reaches XY before Z approach', () => {
  const paths=[[pt(20,0),pt(20,10)]];
  const home=E.gcodeHoming(machine,'test','test').split('\n');
  const g=E.gcodeWrite(paths,machine,'test','test').split('\n');
  const first=g.findIndex(l=>/^G1 X20\.000 Y40\.000 /.test(l));
  const z=g.findIndex(l=>/^G1 Z15\.000 /.test(l));
  assert.ok(first>0&&z>first);
  assert.deepEqual(g.slice(0,first).filter(l=>/^G1 Z/.test(l)).map(l=>l.match(/Z(\d+\.\d+)/)[1]),['65.000']);
  assert.ok(g.slice(first,z).some(l=>/^M400 /.test(l)));
  assert.match(home.join('\n'),/^G1 Z65\.000 /m);
  assert.throws(()=>E.gcodeHoming({...machine,zUp:207},'test','test'),/Montagehöhe/);
  assert.throws(()=>E.gcodeWrite(paths,{...machine,zUp:207},'test','test'),/Montagehöhe/);
});
test('without homing, first establish travel height, finish XY then lower before drawing',()=>{
  const g=E.gcodeWrite([[pt(20,0),pt(20,10)]],{...machine,home:false,pause:false},'test','test').split('\n');
  const moves=g.filter(l=>/^G1 |^M400 /.test(l));
  assert.match(moves[0],/^G1 Z15\.000 /);
  assert.match(moves[1],/^M400 /);
  assert.match(moves[2],/^G1 X20\.000 Y40\.000 /);
  assert.match(moves[3],/^M400 /);
  assert.match(moves[4],/^G1 Z11\.000 /);
  assert.match(moves[5],/^G1 Z10\.000 /);
  assert.match(moves[6],/^M400 /);
  assert.match(moves[7],/^G1 X20\.000 Y50\.000 /);
});
