const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const src = html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
const E = new Function(src + '\nreturn Engine;')();
const p = {positionMode:true,bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:5,
  cardW:148,cardH:105,cardThickness:.3,cardOffX:0,cardOffY:0,zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,
  home:true,pause:false,cut:false,width:100,rot:0,offU:0,offV:0,mirror:false,clip:false,outlineFills:true,drawStrokes:true,
  hatch:false,contour:false,thick:0,simplify:0,minLen:.5};
const design={minX:0,maxX:100,minY:0,maxY:50,shapes:[{fill:0,stroke:true,contours:[{closed:true,pts:[{x:0,y:0},{x:100,y:0},{x:100,y:50},{x:0,y:50}]}]}]};
const build=(params=p)=>E.build(design,params);
test('card is centered on carrier; guide adds 0.5 mm per side; motif is clipped inside card margin',()=>{
  let r=build();
  assert.deepEqual(r.workpiece.card,{x:51,y:21.5,w:148,h:105});
  assert.deepEqual(r.workpiece.guidePaths[0],[{x:50.5,y:21},{x:199.5,y:21},{x:199.5,y:127},{x:50.5,y:127},{x:50.5,y:21}]);
  assert.equal(r.paths[0],r.workpiece.guidePaths[0]);
  assert.equal(r.outsideYLimit,false);
  r=build({...p,width:300});
  assert.ok(r.workpiece.motifPaths.length>0 || r.paths.length===1);
  r=build({...p,cardOffX:5,cardOffY:-5,width:140});
  assert.ok(r.workpiece.motifPaths.length>0);
  const c=r.workpiece.card;
  assert.equal(c.x,56);assert.equal(c.y,16.5);
  for(const pt of r.workpiece.motifPaths.flat()) {
    assert.ok(pt.x>=c.x+p.margin-1e-8&&pt.x<=c.x+c.w-p.margin+1e-8);
    assert.ok(pt.y>=c.y+p.margin-1e-8&&pt.y<=c.y+c.h-p.margin+1e-8);
  }
});
test('one file: homing, montage pause, guide on carrier, second pause, compensated motif, safe park',()=>{
  const r=build(), g=E.gcodeWrite(r.paths,p,'card','test',r.workpiece);
  const l=g.split('\n'), pauses=l.map((x,i)=>x.startsWith('M400 U1')?i:-1).filter(i=>i>=0);
  const phase1=l.findIndex(x=>x.startsWith('; PHASE 1')),phase2=l.findIndex(x=>x.startsWith('; PHASE 2'));
  assert.equal(pauses.length,2);
  const reports=l.filter(x=>x.startsWith('M73 '));
  assert.ok(reports[0].startsWith('M73 P0 R'));
  assert.equal(reports.at(-1),'M73 P100 R0');
  for(const pause of pauses) assert.match(l[pause+1],/^M73 P\d+ R\d+$/);
  assert.ok(Number(l[pauses[1]+1].match(/P(\d+)/)[1])>0);

  assert.ok(pauses[0]<phase1&&phase1<pauses[1]&&pauses[1]<phase2);
  for(const [pause,phase,high,up,down] of [[pauses[0],phase1,'65.000','15.000','10.000'],[pauses[1],phase2,'65.300','15.300','10.300']]){
    const first=l.findIndex((x,i)=>i>phase && /; erster Zeichenpunkt bei konstantem Z$/.test(x));
    const approach=l.findIndex((x,i)=>i>phase && x.startsWith('G1 Z'+up+' '));
    const land=l.findIndex((x,i)=>i>phase && x.startsWith('G1 Z'+down+' '));
    const draw=l.findIndex((x,i)=>i>land && /^G1 X/.test(x));
    assert.ok(phase<first&&first<approach&&approach<land&&land<draw);
    assert.deepEqual(l.slice(pause+1,first).filter(x=>/^G1 Z/.test(x)).map(x=>x.match(/Z(\d+\.\d+)/)[1]),[high]);
    assert.ok(l.slice(first,approach).some(x=>/^M400 ; erster XY-Punkt erreicht/.test(x)));
    assert.ok(l.slice(land,draw).some(x=>/^M400 ; erste Z-Annaeherung abschliessen/.test(x)));
  }

  assert.match(l.slice(phase1,pauses[1]).join('\n'),/^G1 X50.500 Y61.000 /m);
  assert.match(l.slice(phase1,pauses[1]).join('\n'),/^G1 Z10.000 /m);
  assert.match(l.slice(phase1,pauses[1]).join('\n'),/^G1 Z65.300 /m);
  assert.match(l.slice(phase2).join('\n'),/^G1 Z10.300 /m);
  assert.match(l.slice(phase2).join('\n'),/^G1 Z15.300 /m);
  assert.match(l.slice(phase2).join('\n'),/^G1 Z25.300 /m);
  assert.equal(l.filter(x=>x.startsWith('G28 ')).length,1);
  assert.doesNotMatch(g,/^G92/m);
  const ys=[...g.matchAll(/^G1 .*?\bY([\d.]+)/gm)].map(m=>Number(m[1]));
  assert.ok(ys.every(y=>y>=40&&y<=256));
  const noHome=E.gcodeWrite(r.paths,{...p,home:false},'card','test',r.workpiece);
  assert.equal((noHome.match(/^M400 U1/gm)||[]).length,1);
  assert.doesNotMatch(noHome,/^G28/m);
});
test('rejects invalid card position, thickness, pause height, split-file mode or altered paths',()=>{
  assert.throws(()=>build({...p,cardW:211}),/Werkstück/);
  assert.throws(()=>build({...p,cardOffY:500}),/Werkstück/);
  assert.throws(()=>build({...p,cardThickness:-1}),/Postkartendicke/);
  const r=build();
  assert.throws(()=>E.gcodeWrite(r.paths,{...p,zUp:206},'card','test',r.workpiece),/Montagehöhe/);
  assert.throws(()=>E.gcodeWrite(r.paths,{...p,pause:true},'card','test',r.workpiece),/ungeteilte/);
  assert.throws(()=>E.gcodeWrite(r.paths,{...p,cardOffX:1},'card','test',r.workpiece),/geändert/);
  assert.throws(()=>E.gcodeWrite(r.paths,p,'card','test',{...r.workpiece,motifPaths:[[{x:0,y:40},{x:1,y:40}]]}),/Werkstückbereich/);
});

test('frame allowance expands only the guide, preserving the exact motif and card center',()=>{
  const base=build(),changed=build({...p,cardFrameAllowance:1.25});
  assert.deepEqual(changed.workpiece.card,base.workpiece.card);
  assert.deepEqual(changed.workpiece.motifPaths,base.workpiece.motifPaths);
  assert.deepEqual(E.guideBounds({...p,cardFrameAllowance:1.25}),{x:49.75,y:20.25,w:150.5,h:107.5});
  const g=E.gcodeWrite(changed.paths,{...p,cardFrameAllowance:1.25},'card','test',changed.workpiece);
  assert.match(g,/^G1 X49.750 Y60.250 /m);
  assert.throws(()=>E.gcodeWrite(base.paths,{...p,cardFrameAllowance:1.25},'card','test',base.workpiece),/Rahmenzugabe/);
});
test('minimum allowance and full reachable frame are enforced',()=>{
  for(const a of [0,.49,-1,Infinity,NaN,11]) assert.throws(()=>build({...p,cardFrameAllowance:a}),/Rahmenzugabe/);
  assert.throws(()=>build({...p,cardW:210}),/Positionierrahmen/);
  assert.throws(()=>build({...p,cardH:148}),/Positionierrahmen/);
  assert.throws(()=>build({...p,cardOffX:31}),/Positionierrahmen/);
  assert.throws(()=>build({...p,paperY:100,cardH:116}),/Positionierrahmen/);
});
