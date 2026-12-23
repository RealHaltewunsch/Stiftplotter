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
const g=E.gcodeWrite(res.paths,m,'Test','3.3');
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
  assert.deepEqual(Object.keys(z).filter(n=>n.endsWith('.gcode')),['Metadata/plate_1.gcode']);
  assert.doesNotMatch(z['3D/3dmodel.model'].toString(),/DesignerUserId/);
});
test('rejects split files, missing homing, non-X2D dimensions, cutting and unexpected commands',()=>{
  for(const x of [{pause:true},{home:false},{bedX:180},{cut:true}])assert.throws(()=>B.build(g,{...m,...x},res,png),/nur für den X2D/);
  for(const code of ['G1 X100 E1','M104 S200','M109 S140','G92 Y0','G29 A1 X0 Y0','M83'])assert.throws(()=>B.build(g+code+'\n',m,res,png),/Plotter-Befehle/);
  assert.throws(()=>B.build(g.replace('G28 ;','; G28 ;'),m,res,png),/Homing/);
});
