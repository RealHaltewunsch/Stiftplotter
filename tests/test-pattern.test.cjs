const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const src = html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
const E = new Function(src + '\nreturn Engine;')();
const p = {bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:10,
  testMin:0.3,testMax:1.5,testVariant:0,zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,
  home:true,pause:false,cut:false};
const pattern = {testPattern:true};
const near = (a,b,eps=1e-6) => Math.abs(a-b)<eps;
test('100 combinations, 200 paired fields, 10 actual spacings and 0–45° in 5° steps', () => {
  const r = E.build(pattern,p);
  assert.deepEqual(E.testSpacings(p),[0.3,0.43,0.57,0.7,0.83,0.97,1.1,1.23,1.37,1.5]);
  assert.equal(r.testCells.length,200);
  assert.deepEqual([...new Set(r.testCells.map(c=>c.angle))],[0,5,10,15,20,25,30,35,40,45]);
  for (const angle of new Set(r.testCells.map(c=>c.angle))) {
    for (const spacing of E.testSpacings(p)) {
      assert.deepEqual(r.testCells.filter(c=>c.angle===angle&&c.spacing===spacing).map(c=>c.cross),[false,true]);
    }
  }
  assert.equal(r.hatchLines,r.testCells.reduce((n,c)=>n+c.hatchLines,0));
  assert.ok(r.outlinePaths>200,'plotted vector labels accompany samples');
  for(const cell of r.testCells) {
    const hatch = r.paths.filter(path=>path.length===2 && path.every(pt=>pt.x>=cell.x0-1e-6&&pt.x<=cell.x1+1e-6&&pt.y>=cell.y0-1e-6&&pt.y<=cell.y1+1e-6));
    assert.equal(hatch.length,cell.hatchLines);
    const angles=cell.cross?[cell.angle,cell.angle+90]:[cell.angle];
    for(const angle of angles) {
      const rad=angle*Math.PI/180, ca=Math.cos(rad), sa=Math.sin(rad);
      const offsets=hatch.filter(([a,b])=>near((b.x-a.x)*sa-(b.y-a.y)*ca,0))
        .map(([a])=>-a.x*sa+a.y*ca).sort((a,b)=>a-b);
      assert.ok(offsets.length>=2);
      for(let i=1;i<offsets.length;i++) assert.ok(near(offsets[i]-offsets[i-1],cell.spacing));
    }
  }
});
test('matrix fills reachable A5 landscape 190 × 128 and adapts to other paper; labels and paths remain safe', () => {
  for(const params of [p,{...p,paperW:148,paperH:210},{...p,paperX:10,paperY:70,paperW:210,paperH:148,yMin:42,yOffset:38.5}]) {
    const r=E.build(pattern,params);
    const range=E.reachableY(params);
    const expectedW=Math.min(params.bedX,params.paperX+params.paperW-params.margin)-Math.max(0,params.paperX+params.margin);
    const expectedH=Math.min(range.max,params.paperY+params.paperH-params.margin)-Math.max(range.min,params.paperY+params.margin);
    assert.ok(near(r.testBounds.width,expectedW)); assert.ok(near(r.testBounds.height,expectedH));
    assert.equal(r.outsideYLimit,false);
    for(const pt of r.paths.flat()){
      assert.ok(pt.x>=Math.max(0,params.paperX+params.margin)-1e-6);
      assert.ok(pt.x<=Math.min(params.bedX,params.paperX+params.paperW-params.margin)+1e-6);
      assert.ok(pt.y>=Math.max(range.min,params.paperY+params.margin)-1e-6);
      assert.ok(pt.y<=Math.min(range.max,params.paperY+params.paperH-params.margin)+1e-6);
    }
    const code=E.gcodeWrite(r.paths,params,'Test','test');
    const ys=[...code.matchAll(/^G1 .*?\bY([\d.]+)/gm)].map(m=>Number(m[1]));
    assert.ok(ys.length>r.paths.length);
    assert.ok(ys.every(y=>y>=params.yMin&&y<=params.bedY));
    assert.ok(r.seconds>0);
  }
  assert.deepEqual([E.testPatternBounds(p).width,E.testPatternBounds(p).height],[190,128]);
});
test('custom range, optional single or cross matrices, invalid parameters', () => {
  assert.equal(E.testSpacings({...p,testMin:0.25,testMax:1.25}).length,10);
  for (const variant of [1,2]) {
    const r=E.build(pattern,{...p,testVariant:variant});
    assert.equal(r.testCells.length,100);
    assert.ok(r.testCells.every(c=>c.cross===(variant===2)));
  }
  assert.throws(()=>E.build(pattern,{...p,testMin:1,testMax:0.3}),/Linienabstand/);
  assert.throws(()=>E.build(pattern,{...p,paperW:60}),/Papierfläche/);
  assert.throws(()=>E.build(pattern,{...p,cut:true}),/Stiftmodus/);
});

test('changing the comparison selector immediately rebuilds the selected pattern, without reloading the paper preset', () => {
  const handler = html.match(/U\.testVariant\.onchange = [^\n]+;/)[0];
  const paramChanged = html.match(/function paramChanged\(immediate\) \{[\s\S]*?\n\}/)[0];
  const ui = new Function('E','p','pattern', `
    var U = {testVariant:{get:()=>variant},maxRetrace:{el:{}},optimizePaths:{get:()=>true}}, variant = 0, updating = false, design = pattern;
    var computeTimer = 42, cleared = [], saved = 0, builds = 0, result;
    function saveSoon() { saved++; }
    function syncPreview() {} function updateHeightLabel() {} function updateShift() {} function updateInfo() {} function updateRasterControls() {}
    function clearTimeout(id) { cleared.push(id); }
    function setTimeout() { throw new Error('Expected immediate recomputation'); }
    function startCompute() { builds++; result = E.build(design,{...p,testVariant:U.testVariant.get()}); }
    ${paramChanged}
    ${handler}
    return {change(v) { variant=v; U.testVariant.onchange(); return {result, builds, saved, computeTimer, cleared:[...cleared]}; }};
  `)(E,p,pattern);
  for (const [i,variant] of [1,2,0].entries()) {
    const state=ui.change(variant);
    assert.equal(state.builds,i+1);
    assert.equal(state.saved,i+1);
    assert.equal(state.computeTimer,null);
    assert.equal(state.result.testCells.length,variant===0?200:100);
    if (variant!==0) assert.ok(state.result.testCells.every(c=>c.cross===(variant===2)));
    assert.deepEqual([state.result.testBounds.width,state.result.testBounds.height],[190,128]);
    assert.equal(state.cleared[0],42);
  }
});

test('closed outer frame is the first plotted path in every comparison mode, including G-code', () => {
  for(const testVariant of [0,1,2]) {
    const params={...p,testVariant}, r=E.build(pattern,params), b=r.testBounds;
    const corners=[{x:b.x,y:b.y+b.height},{x:b.x+b.width,y:b.y+b.height},
      {x:b.x+b.width,y:b.y},{x:b.x,y:b.y}];
    assert.deepEqual(r.paths[0],[...corners,corners[0]]);
    assert.deepEqual(r.frame,corners);
    const code=E.gcodeWrite(r.paths,params,'Test','test');
    const lines=code.split('\n').filter(l=>!l.startsWith('M73 ')), firstLower=lines.findIndex(l=>l.includes('; langsam absetzen'));
    const move=(pt,feed)=>`G1 X${pt.x.toFixed(3)} Y${(pt.y+params.yOffset).toFixed(3)} F${feed}`;
    assert.ok(firstLower>0);
    assert.equal(lines.slice(0,firstLower).filter(l=>l.startsWith('G1 X')).at(-1).split(' ;')[0],move(corners[0],params.fTravel));
    assert.match(lines[firstLower+1],/^M400 ; erste Z-Annaeherung abschliessen/);
    assert.deepEqual(lines.slice(firstLower+2,firstLower+6),[...corners.slice(1),corners[0]].map(pt=>move(pt,params.fDraw)));
    assert.match(lines[firstLower+6],/^G1 Z/,'frame is closed before the next pen path');
  }
});
