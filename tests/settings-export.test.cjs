const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function settingsSnapshot()'),html.indexOf('function checkZ(m)'));
function fixture(design){
  const field=(v,kind='num')=>({kind,get:()=>v});
  const fields={rasterthreshold:field(200),rastermethod:{kind:'sel',get:()=>4,el:{options:[{},{},{},{},{textContent:'Strichzeichnung'}]}},home:field(true,'chk'),ymin:field(40)};
  const U={width:field(87.5),rot:field(90),offU:field(-4),offV:field(2),mirror:field(true,'chk')};
  const downloads=[];
  const make=new Function('fields','U','design','designName','mode','VERSION','readParams','readMachine','download','setStatus',source+'\nreturn {settingsSnapshot,downloadSettings};');
  const api=make(fields,U,design,'Testmotiv','position','3.10',()=>({rasterThreshold:200,width:87.5}),()=>({home:true,yMin:40,pause:false}),(name,text,mime)=>downloads.push({name,text,mime}),()=>{});
  return {api,fields,downloads};
}
test('current settings JSON includes live controls, placement, mode, readable selections and effective machine values',()=>{
  const {api,fields,downloads}=fixture({raster:true,w:879,h:1200,pixels:new Uint8Array(8)});
  fields.rasterthreshold.get=()=>199; // latest value, even before browser storage has been updated
  api.downloadSettings();
  assert.equal(downloads[0].name,'Stiftplotter_Einstellungen_Testmotiv.json');
  assert.match(downloads[0].mime,/application\/json/);
  const data=JSON.parse(downloads[0].text);
  assert.equal(data.format,'stiftplotter-settings');assert.equal(data.schemaVersion,1);assert.equal(data.mode,'position');
  assert.equal(data.settings.rasterthreshold,199);assert.equal(data.settings.width,87.5);assert.equal(data.settings.rot,90);
  assert.equal(data.settings.offU,-4);assert.equal(data.settings.offV,2);assert.equal(data.settings.mirror,true);
  assert.equal(data.selections.rastermethod,'Strichzeichnung');assert.equal(data.machine.yMin,40);
  assert.deepEqual(data.design,{name:'Testmotiv',type:'raster',width:879,height:1200});
  assert.equal(data.design.pixels,undefined);
});
test('download works even without a loaded design or generated G-code',()=>{
  const {api,downloads}=fixture(null);api.downloadSettings();
  assert.equal(downloads[0].name,'Stiftplotter_Einstellungen.json');assert.equal(JSON.parse(downloads[0].text).design,null);
  assert.match(html,/btn\("Aktuelle Einstellungen herunterladen", downloadSettings, "wide"\)/);
});
