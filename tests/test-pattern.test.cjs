const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const src = html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
const E = new Function(src + '\nreturn Engine;')();
const p = {bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:148,paperH:210,margin:8,
  testMin:0.3,testMax:1.5,zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,
  home:true,pause:true,cut:false};
const pattern = {testPattern:true};
const near = (a,b,eps=1e-6) => Math.abs(a-b)<eps;
test('25 squares with actual five spacings and five angle combinations', () => {
  const r = E.build(pattern,p);
  assert.deepEqual(E.testSpacings(p),[0.3,0.6,0.9,1.2,1.5]);
  assert.equal(r.testCells.length,25);
  assert.deepEqual(r.testCells.filter((_,i)=>i%5===0).map(c=>[c.angle,c.cross]),[[0,false],[45,false],[90,false],[0,true],[45,true]]);
  assert.equal(r.hatchLines,r.testCells.reduce((n,c)=>n+c.hatchLines,0));
  assert.ok(r.outlinePaths>25,'plotted vector labels accompany squares');
  for(const cell of r.testCells) {
    // Hatch path endpoints are inside the cell; box outline is a closed path with five points.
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
test('all paths including labels fit usable paper and convert to reachable machine Y', () => {
  for(const params of [p,{...p,paperW:105,paperH:148},{...p,paperX:10,paperY:70,paperW:210,paperH:148,yMin:42,yOffset:38.5}]) {
    const r=E.build(pattern,params);
    const range=E.reachableY(params);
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
});
test('custom range, invalid range, insufficient paper and cut mode', () => {
  assert.deepEqual(E.testSpacings({...p,testMin:0.25,testMax:1.25}),[0.25,0.5,0.75,1,1.25]);
  assert.throws(()=>E.build(pattern,{...p,testMin:1,testMax:0.3}),/Linienabstand/);
  assert.throws(()=>E.build(pattern,{...p,paperW:60}),/Papierfläche/);
  assert.throws(()=>E.build(pattern,{...p,cut:true}),/Stiftmodus/);
});
