const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const html = readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const E = new Function(html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1] + '\nreturn Engine;')();
const B = new Function(html.match(/<script id="bambu-export-src">([\s\S]*?)<\/script>/)[1] + '\nreturn BambuExport;')();
const m = {bedX:256,bedY:256,yMin:40,yOffset:40,paperX:20,paperY:0,paperW:210,paperH:148,margin:10,
  testMin:.3,testMax:1.5,testVariant:0,zUp:15,zDown:10,fDraw:1200,fTravel:6000,fZ:1200,fLand:600,accel:800,
  home:true,pause:false,cut:false};
const res=E.build({testPattern:true},m);
const g=E.gcodeWrite(res.paths,m,'Test','3.4');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8sAAAAASUVORK5CYII=','base64');
function extractStoredZip(bytes){
  const b=Buffer.from(bytes), out={}; let i=0;
  while (b.readUInt32LE(i)===0x04034b50){
    const len=b.readUInt16LE(i+26), extra=b.readUInt16LE(i+28), size=b.readUInt32LE(i+18);
    assert.equal(b.readUInt16LE(i+8),0); // storage, no compression
    assert.equal(b.readUInt32LE(i+22),size);
    const name=b.toString('utf8',i+30,i+30+len), start=i+30+len+extra;
    out[name]=b.subarray(start,start+size); i=start+size;
  }
  assert.equal(b.readUInt32LE(i),0x02014b50);
  assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
  assert.equal(b.readUInt32LE(b.length-6),i);
  assert.equal(b.readUInt16LE(b.length-12),Object.keys(out).length);
  return out;
}
test('MD5 uses exact UTF-8 bytes and correct length padding',()=>{
  for(const s of ['', 'a','abc','1234567890'.repeat(7),'größer',g]){
    const data=Buffer.from(s);assert.equal(B.md5(data),createHash('md5').update(data).digest('hex').toUpperCase());
  }
});
test('Bambu X2D container keeps generated G-code byte-identical with matching MD5 and no embedded slicing scripts',()=>{
  const z=extractStoredZip(B.build(g,m,res,png));
  assert.deepEqual(z['Metadata/plate_1.gcode'],Buffer.from(g));
  assert.equal(z['Metadata/plate_1.gcode.md5'].toString(),createHash('md5').update(g).digest('hex').toUpperCase());
  assert.deepEqual(z['Metadata/plate_1.png'],png);
  assert.deepEqual(JSON.parse(z['Metadata/plate_1.json']).bbox_all,[30,50,220,178]);
  const config=JSON.parse(z['Metadata/project_settings.config']);
  assert.equal(config.printer_model,'Bambu Lab X2D');
  for(const k of ['machine_start_gcode','machine_end_gcode','layer_change_gcode','change_filament_gcode'])assert.equal(config[k],'');
  const info=z['Metadata/slice_info.config'].toString();
  assert.match(info,/printer_model_id" value="N6"/);assert.match(info,/used_g="0.00"/);assert.match(info,/pause_count" value="1"/);
  assert.ok(info.includes(`prediction" value="${Math.round(res.seconds)}"`));
  assert.deepEqual(Object.keys(z).filter(n=>n.endsWith('.gcode')),['Metadata/plate_1.gcode']);
  assert.doesNotMatch(z['3D/3dmodel.model'].toString(),/DesignerUserId/);
});
test('rejects split files, missing homing, non-X2D dimensions, cutting and unexpected commands',()=>{
  for(const x of [{pause:true},{home:false},{bedX:180},{cut:true}])assert.throws(()=>B.build(g,{...m,...x},res,png),/nur für den X2D/);
  for(const code of ['G1 X100 E1','M104 S200','M109 S140','G92 Y0','G29 A1 X0 Y0','M83','M73 P101 R0','M73 P1 R-1','M73 P50 R20 S1'])assert.throws(()=>B.build(g+code+'\n',m,res,png),/Plotter-Befehle/);
  assert.throws(()=>B.build(g.replace('G28 ;','; G28 ;'),m,res,png),/Homing/);
});

function progressRows(code){return [...code.matchAll(/^M73 P(\d+) R(\d+)$/gm)].map(x=>[Number(x[1]),Number(x[2])]);}
test('Bambu header, initial M73 and all time updates agree with the website estimate',()=>{
  const rows=progressRows(g), seconds=Math.round(res.seconds);
  const header=g.match(/^; model printing time: ([^;]+); total estimated time: (.+)$/m);
  assert.equal(header[1],header[2]);
  const units={d:86400,h:3600,m:60,s:1};
  assert.equal([...header[1].matchAll(/(\d+)([dhms])/g)].reduce((t,x)=>t+Number(x[1])*units[x[2]],0),seconds);
  assert.deepEqual(rows[0],[0,Math.max(1,Math.round(seconds/60))]);
  assert.deepEqual(rows.at(-1),[100,0]);
  assert.ok(rows.length>100);
  for(let i=1;i<rows.length;i++){
    assert.ok(rows[i][0]>=rows[i-1][0]);assert.ok(rows[i][1]<=rows[i-1][1]);
    if(i<rows.length-1){assert.ok(rows[i][0]<100);assert.ok(rows[i][1]>=1);}
  }
  assert.ok(g.indexOf('M73 P0 R')<g.indexOf('G28 ;'));
  assert.match(g,/^M400 U1[^\n]*\nM73 P0 R\d+$/m);
  assert.match(g,/M400 ; warten bis fertig\nM73 P100 R0\n$/);
});
test('short jobs still report one minute before completion and no time on the separate homing file',()=>{
  const short=E.gcodeWrite([[{x:128,y:108},{x:129,y:108}]],m,'short','3.4');
  const rows=progressRows(short);
  assert.deepEqual(rows[0],[0,1]);assert.deepEqual(rows.at(-1),[100,0]);
  assert.ok(rows.slice(0,-1).every(row=>row[1]===1));
  assert.doesNotMatch(E.gcodeHoming({...m,pause:true},'short','3.4'),/^M73 /m);
});
