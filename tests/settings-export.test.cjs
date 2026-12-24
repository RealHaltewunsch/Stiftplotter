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

function importFixture(existingDesign=null){
  const field=(v,kind='num',min=-1000,max=1000)=>({kind,get:()=>v,set:n=>{v=n},el:{min:String(min),max:String(max),options:[{},{},{},{},{}]}});
  const fields={rasterthreshold:field(240,'num',1,255),rastermethod:field(4,'sel'),home:field(true,'chk'),ymin:field(40,'num',0,999),zdown:field(10,'num',-10,300),profile:field(0,'sel')};
  const U={width:field(100),rot:field(0),offU:field(0),offV:field(0),mirror:field(false,'chk')};
  const code=html.slice(html.indexOf('function validateSettingsSnapshot('),html.indexOf('function checkZ(m)'));
  const placement=html.slice(html.indexOf('function finishDesignPlacement('),html.indexOf('function rotate(delta)'));
  const api=new Function('fields','U','design',`
    var mode='draw',updating=false,keepImportedPlacement=false;
    var events=[];
    function applyMode(m,defer){mode=m;events.push(['mode',m,defer]);fields.zdown.set(15);}
    function refreshModeUi(){events.push('refresh');}
    function simPause(){events.push('pause');}
    function paramChanged(immediate){events.push(['compute',immediate]);}
    function saveSettings(){events.push('save');}
    function setStatus(s){events.push(s);}
    function fitDesign(){events.push('fit');}
    function info(t,s){events.push(['error',t,s]);}
    `+code+placement+`
    return {restoreSettings,loadSettingsFile,finishDesignPlacement,events,state:()=>({mode,keepImportedPlacement,updating})};
  `)(fields,U,existingDesign);
  return {api,fields,U};
}
test('legacy JSON restores the saved mode, all known controls and placement over an existing design',()=>{
  const {api:exporter}=fixture({raster:true,w:879,h:1200});
  const data=exporter.settingsSnapshot();
  data.settings.zdown=9.75;
  data.settings.unknownFutureSetting=123;
  data.machine.yMin=999; // derived machine data must not override the live control
  const {api,fields,U}=importFixture({raster:true});
  api.restoreSettings(data);
  assert.equal(api.state().mode,'position');
  assert.equal(fields.zdown.get(),9.75);assert.equal(fields.rasterthreshold.get(),200);
  assert.equal(fields.ymin.get(),40);
  assert.equal(U.width.get(),87.5);assert.equal(U.rot.get(),90);assert.equal(U.offU.get(),-4);
  assert.equal(U.mirror.get(),true);assert.equal(api.state().keepImportedPlacement,false);
  assert.deepEqual(api.events.slice(0,5),[['mode','position',true],'refresh','pause',['compute',true],'save']);
});
test('importing before loading the design retains placement for the first subsequent image only',()=>{
  const {api:exporter}=fixture({raster:true,w:879,h:1200});
  const {api,U}=importFixture();
  api.restoreSettings(exporter.settingsSnapshot());
  assert.equal(api.state().keepImportedPlacement,true);
  api.finishDesignPlacement();
  assert.equal(U.width.get(),87.5);assert.equal(api.state().keepImportedPlacement,false);
  assert.deepEqual(api.events.at(-1),['compute',true]);
  api.finishDesignPlacement();
  assert.equal(api.events.at(-1),'fit');
});
test('invalid format, invalid fields or malformed JSON leave all controls untouched',async()=>{
  const {api,fields}=importFixture();
  const data={format:'stiftplotter-settings',schemaVersion:1,mode:'cut',settings:{home:false,ymin:40,rasterthreshold:999}};
  assert.throws(()=>api.restoreSettings(data),/rasterthreshold/);
  assert.equal(api.state().mode,'draw');assert.equal(fields.home.get(),true);assert.equal(fields.rasterthreshold.get(),240);
  assert.throws(()=>api.restoreSettings({...data,schemaVersion:9}),/Schema/);
  await api.loadSettingsFile({text:async()=>'{broken'});
  assert.equal(api.events.at(-1)[0],'error');
  await api.loadSettingsFile({text:async()=>JSON.stringify({...data,settings:{home:false,ymin:42}})});
  assert.equal(api.state().mode,'cut');assert.equal(fields.home.get(),false);assert.equal(fields.ymin.get(),42);
  assert.match(html,/btn\("Einstellungen laden …"/);
});
