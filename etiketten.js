/* Gift-tag editor. EPS files are parsed as data, never executed or uploaded. */
(function(root){
'use strict';
const NS='http://www.w3.org/2000/svg';
const groups=[['Tannenbaum',[3]],['Stern',[15,16]],['Geschenk',[10]],['Schneeflocke',[2]],['Weihnachtsmann',[21,22,23,24]],['Schneemann',[25,26,27,28,29,30,31]],['Rentier',[6,7,8,9]],['Glocke',[17,18]],['Engel',[13]],['Christbaumkugel',[4,5]],['Schleife',[48]],['Zuckerstange',[19]],['Stiefel',[11,12]],['Stechpalme',[14]],['Lebkuchenmann',[1]],['Kerze',[42]]];
const fallback=[
 {name:'Tannenbaum',box:[0,0,24,24],stroke:true,paths:['M12 1 L6 9 H9 L3 16 H8 L1 21 H23 L16 16 H21 L15 9 H18 Z M12 21 V24']},
 {name:'Stern',box:[0,0,24,24],stroke:true,paths:['M12 1 L15.5 8.5 23 9.5 17.5 15 19 23 12 19 5 23 6.5 15 1 9.5 8.5 8.5 Z']},
 {name:'Geschenk',box:[0,0,24,24],stroke:true,paths:['M2 9 H22 V13 H2 Z M4 13 V23 H20 V13 M12 9 V23 M12 9 C0 9 3 -2 9 3 L12 9 C24 9 21 -2 15 3 Z']},
 {name:'Schneeflocke',box:[0,0,24,24],stroke:true,paths:['M12 0 V24 M1.6 6 L22.4 18 M1.6 18 L22.4 6 M8 3 L12 7 16 3 M8 21 L12 17 16 21 M1 11 L6 9 6 4 M18 20 L18 15 23 13 M1 13 L6 15 6 20 M18 4 L18 9 23 11']}
];
function parseEPS(buffer){
 let bytes=new Uint8Array(buffer); if(bytes.length>10e6)throw Error('EPS-Datei zu groß.');
 if(bytes[0]===0xc5&&bytes[1]===0xd0&&bytes[2]===0xd3&&bytes[3]===0xc6){const dv=new DataView(buffer),o=dv.getUint32(4,true),n=dv.getUint32(8,true);if(o+n>bytes.length)throw Error('Ungültiger EPS-Header.');bytes=bytes.subarray(o,o+n);}
 const s=new TextDecoder('windows-1252').decode(bytes);const a=s.indexOf('%%EndPageSetup'),b=s.indexOf('%ADOBeginClientInjection: EndPageContent',a);
 if(a<0||b<0||!s.includes('%%BoundingBox: 0 0 800 800')||!s.includes('1 -1 scale 0 -800 translate'))throw Error('Diese EPS-Vorlage wird nicht unterstützt. Bitte OGFBV61.eps aus dem Weihnachtsmotiv-Ordner auswählen.');
 const shapes=[];let d=[],xs=[],ys=[];
 for(const line of s.slice(a,b).split(/\r?\n|\r/)){
  const t=line.trim().split(/\s+/),op=t.pop();
  if(['mo','li','cv'].includes(op)&&t.length===(op==='cv'?6:2)){
   const n=t.map(Number);if(!n.every(Number.isFinite))throw Error('Ungültiger EPS-Pfad.');
   for(let i=0;i<n.length;i+=2){xs.push(n[i]);ys.push(n[i+1]);}d.push({mo:'M',li:'L',cv:'C'}[op]+n.join(' '));
  }else if(op==='cp'&&!t.length)d.push('Z');
  else if(op==='clp'&&!t.length){d=[];xs=[];ys=[];}
  else if(op==='f'&&!t.length&&xs.length){shapes.push({d:d.join(' '),bounds:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]});d=[];xs=[];ys=[];}
 }
 if(shapes.length!==100||shapes[0].bounds.join(',')!=='0,0,800,800')throw Error('Die EPS hat nicht die erwartete Motivstruktur.');
 return groups.map(([name,ids])=>{const sel=ids.map(i=>shapes[i]);const box=[Math.min(...sel.map(p=>p.bounds[0])),Math.min(...sel.map(p=>p.bounds[1])),Math.max(...sel.map(p=>p.bounds[2])),Math.max(...sel.map(p=>p.bounds[3]))];return {name,box:[box[0],box[1],box[2]-box[0],box[3]-box[1]],paths:sel.map(p=>p.d),stroke:false};});
}
function geometry(w,h,left){return {w,h,left,usable:w-left,cx:(w+left)/2,cy:h/2};}
function defaultPositions(g){const s=Math.min(8,g.usable/5,g.h/4),p=2+s/2;return [[g.left+p,p],[g.w-p,p],[g.left+p,g.h-p],[g.w-p,g.h-p]].map(([x,y],i)=>({x,y,size:s,icon:i}));}
function iconTransform(icon,o){const [x,y,w,h]=icon.box,s=o.size/Math.max(w,h);return `translate(${o.x} ${o.y}) scale(${s}) translate(${-x-w/2} ${-y-h/2})`;}
const api={parseEPS,geometry,defaultPositions,iconTransform,groups}; if(typeof module!=='undefined')module.exports=api;if(!root.document)return;
const $=id=>document.getElementById(id), el=(tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
let library=fallback,source='Beispielsymbole',fontMap={},sel=0,objects=defaultPositions(geometry(80,40,20)),activeName=0,drag=null,valid=false,lastContent=null,hydrating=false;
const fonts=[['HersheyScript1','Schreibschrift'],['HersheySans1','Schlichte Handschrift'],['HersheySerifMed','Klassisch mit Serifen']];
const ids=['w','h','left','greeting','names','font','gsize','nsize','tx','ty','gap'];
function read(){const w=Math.round(Number($('w').value)*10)/10,h=Math.round(Number($('h').value)*10)/10,left=Math.round(Number($('left').value)*10)/10;if(![w,h,left].every(Number.isFinite)||w<10||h<10||w>256||h>256||left<0||left>=w-8)throw Error('Bitte gültige Etikettenmaße und einen freien Bereich einstellen.');return geometry(w,h,left);}
function names(){return $('names').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);}
function icon(icon,o){const g=el('g',{transform:iconTransform(icon,o)});for(const d of icon.paths)g.append(el('path',{d,fill:icon.stroke?'none':'#171717',stroke:icon.stroke?'#171717':'none',...(icon.stroke?{'stroke-width':0.65,'stroke-linecap':'round','stroke-linejoin':'round'}:{'fill-rule':'nonzero'})}));return g;}
async function loadFont(id){if(fontMap[id])return fontMap[id];const r=await fetch('label-fonts/'+id+'.svg');if(!r.ok)throw Error('Schrift konnte nicht geladen werden.');const doc=new DOMParser().parseFromString(await r.text(),'image/svg+xml');const face=doc.querySelector('font-face'),f=doc.querySelector('font');const map={};for(const g of doc.querySelectorAll('glyph'))map[g.getAttribute('unicode')]={d:g.getAttribute('d'),advance:Number(g.getAttribute('horiz-adv-x')||f.getAttribute('horiz-adv-x'))};return fontMap[id]={map,cap:Number(face.getAttribute('cap-height'))||500};}
function makeLine(content,text,font,size,cx,cy,maxWidth){
 const outer=el('g'),line=el('g',{fill:'none',stroke:'#171717','stroke-linecap':'round','stroke-linejoin':'round'});outer.append(line);content.append(outer);
 let x=0;for(const c of text.normalize('NFC')){const glyph=font.map[c];if(!glyph)throw Error('Das Zeichen „'+c+'“ ist in dieser Schrift nicht vorhanden.');if(glyph.d)line.append(el('path',{d:glyph.d,transform:`translate(${x} 0)`}));x+=glyph.advance;}
 if(!line.childNodes.length){outer.remove();return null;}
 const b=line.getBBox(),s=Math.min(size/font.cap,maxWidth/Math.max(b.width,1));line.setAttribute('stroke-width',String(.28/s));outer.setAttribute('transform',`translate(${cx} ${cy}) scale(${s} ${-s}) translate(${-b.x-b.width/2} ${-b.y-b.height/2})`);
 return {x:cx-b.width*s/2,y:cy-b.height*s/2,w:b.width*s,h:b.height*s};
}
function save(){try{const fields=Object.fromEntries(ids.map(i=>[i,$(i).value]));localStorage.setItem('x2d-label-editor-v1',JSON.stringify({fields,objects,library,source,activeName}));}catch(e){/* storage may be disabled */}}
function restore(){try{const data=JSON.parse(localStorage.getItem('x2d-label-editor-v1'));if(!data)return;for(const id of ids)if(data.fields?.[id]!=null)$(id).value=data.fields[id];if(data.objects?.length===4)objects=data.objects;if(data.library?.length)library=data.library;if(data.source)source=data.source;activeName=data.activeName||0;}catch(e){}}
function setStatus(message,error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
function refreshPalette(){ $('source').textContent=source;const p=$('palette');p.replaceChildren();library.forEach((g,i)=>{const b=document.createElement('button');b.type='button';b.title=g.name;b.className='symbol';const svg=el('svg',{viewBox:'-14 -14 28 28','aria-hidden':'true'});svg.append(icon(g,{x:0,y:0,size:23}));const n=document.createElement('span');n.textContent=g.name;b.append(svg,n);b.onclick=()=>{objects[sel].icon=i;update();};p.append(b);}); }
function selectedUi(){ $('selection').value=String(sel);const o=objects[sel];$('ix').value=o.x.toFixed(2);$('iy').value=o.y.toFixed(2);$('isize').value=o.size.toFixed(2);for(let i=0;i<4;i++)$('corner'+i).classList.toggle('selected',sel===i);}
function render(){
 valid=false;lastContent=null;$('export').disabled=$('send').disabled=$('sendBatch').disabled=true;
 try{
 const g=read(),svg=$('preview');svg.setAttribute('viewBox',`-3 -3 ${g.w+6} ${g.h+6}`);svg.replaceChildren();svg.append(el('rect',{x:0,y:0,width:g.w,height:g.h,rx:0.6,fill:'#fffdf8',stroke:'#b9b4a9','stroke-width':.18}),el('rect',{x:0,y:0,width:g.left,height:g.h,fill:'#e8e5de'}),el('line',{x1:g.left,y1:0,x2:g.left,y2:g.h,stroke:'#ad9981','stroke-width':.2,'stroke-dasharray':'1 1'}));
 if(g.left>0){const t=el('text',{x:g.left/2,y:g.h/2,'text-anchor':'middle','dominant-baseline':'middle',fill:'#766c60','font-size':Math.min(2.4,g.left/5)});t.textContent='frei';svg.append(t);}
 const content=el('g');svg.append(content);const boxes=[];
 objects.forEach((o,i)=>{const ic=library[o.icon];if(!ic)return;const gr=icon(ic,o);gr.setAttribute('data-object',String(i));content.append(gr);const f=o.size/Math.max(ic.box[2],ic.box[3]);boxes.push({x:o.x-ic.box[2]*f/2,y:o.y-ic.box[3]*f/2,w:ic.box[2]*f,h:ic.box[3]*f});});
 const list=names();activeName=clamp(activeName,0,Math.max(0,list.length-1));$('nameIndex').textContent=list.length?(activeName+1)+' / '+list.length:'0 / 0';$('prev').disabled=activeName===0;$('next').disabled=!list.length||activeName>=list.length-1;
 const font=fontMap[$('font').value];if(!font){setStatus('Schrift wird geladen …');return;}
 const cx=Number($('tx').value),cy=Number($('ty').value),gap=Number($('gap').value),gs=Number($('gsize').value),ns=Number($('nsize').value);
 if(![cx,cy,gap,gs,ns].every(Number.isFinite)||gs<=0||ns<=0||gap<0)throw Error('Ungültige Textgröße oder -position.');
 const maxWidth=Math.min(g.usable-4,2*(cx-g.left-1),2*(g.w-cx-1));if(maxWidth<=0)throw Error('Textmittelpunkt muss im nutzbaren Bereich liegen.');
 const greeting=$('greeting').value.trim(),nm=list[activeName]||'', hasTwo=greeting&&nm;
 const textGroup=el('g',{'data-object':'text'});content.append(textGroup);
 const a=makeLine(textGroup,greeting,font,gs,cx,cy-(hasTwo?gap/2:0),maxWidth),b=makeLine(textGroup,nm,font,ns,cx,cy+(hasTwo?gap/2:0),maxWidth);if(a)boxes.push(a);if(b)boxes.push(b);
 // The overlay stays outside the export group. Drag targets are transparent but large.
 objects.forEach((o,i)=>{if(!library[o.icon])return;svg.append(el('rect',{x:o.x-o.size/2-.5,y:o.y-o.size/2-.5,width:o.size+1,height:o.size+1,rx:.5,fill:'transparent',stroke:i===sel?'#24745b':'transparent','stroke-width':.22,'stroke-dasharray':'1 .6','data-object':String(i),class:'drag-target'}));});
 if(a||b){const tb=[a,b].filter(Boolean);const x=Math.min(...tb.map(t=>t.x)),y=Math.min(...tb.map(t=>t.y)),r=Math.max(...tb.map(t=>t.x+t.w)),bt=Math.max(...tb.map(t=>t.y+t.h));svg.append(el('rect',{x:x-.5,y:y-.5,width:r-x+1,height:bt-y+1,fill:'transparent',stroke:'transparent','data-object':'text',class:'drag-target'}));}
 if(!boxes.length)throw Error('Bitte mindestens ein Motiv oder Text hinzufügen.');
 if(boxes.some(b=>b.x<g.left+.18||b.y<.18||b.x+b.w>g.w-.18||b.y+b.h>g.h-.18))throw Error('Ein Element ragt aus dem nutzbaren Bereich. Bitte Position oder Größe ändern.');
 if(a&&b&&a.y+a.h>b.y)throw Error('Die beiden Textzeilen überlappen sich. Zeilenabstand vergrößern.');
 // Strip editor-only attributes before export.
 lastContent=content.cloneNode(true);lastContent.querySelectorAll('[data-object]').forEach(n=>n.removeAttribute('data-object'));valid=true;$('export').disabled=$('send').disabled=false;$('sendBatch').disabled=names().length<2||names().length>50;setStatus(`${g.w} × ${g.h} mm · ${g.usable} × ${g.h} mm nutzbar`);
 }catch(e){setStatus(e.message,true);} }
function update(){selectedUi();render();if(!hydrating)save();}
function svgText(){if(!valid)throw Error('Layout ist ungültig.');const g=read(),svg=el('svg',{width:g.w+'mm',height:g.h+'mm',viewBox:`0 0 ${g.w} ${g.h}`,'data-plotter-layout':'label','data-plotter-left':g.left});svg.append(lastContent.cloneNode(true));return new XMLSerializer().serializeToString(svg);}
function filename(){return 'Etikett_'+(names()[activeName]||'Weihnachten').replace(/[^\p{L}\p{N}_-]+/gu,'_')+'.svg';}
function resetPositions(){const g=read(),old=objects;objects=defaultPositions(g).map((o,i)=>({...o,icon:old[i]?.icon??o.icon}));$('tx').value=g.cx;$('ty').value=g.cy;update();}
async function init(){
 hydrating=true;restore();
 if(source==='Beispielsymbole'){try{const r=await fetch('weihnachtsmotive.json');if(!r.ok)throw Error();const data=await r.json();if(data.icons?.length===16){library=data.icons;source=data.source;}}catch(e){/* fallback line icons remain available */}}
 refreshPalette();
 for(const id of ['w','h','left'])$(id).addEventListener('change',()=>{try{resetPositions();}catch(e){setStatus(e.message,true);}});
 for(const id of ids.filter(i=>!['w','h','left','font'].includes(i)))$(id).addEventListener('input',()=>{if(id==='names')activeName=0;update();});
 $('font').addEventListener('change',async()=>{try{render();await loadFont($('font').value);update();}catch(e){setStatus(e.message,true);}});
 $('eps').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;library=parseEPS(await file.arrayBuffer());source=file.name+' · '+library.length+' Motive';objects.forEach((o,i)=>o.icon=i%library.length);refreshPalette();update();}catch(err){setStatus(err.message,true);}finally{e.target.value='';}};
 for(let i=0;i<4;i++)$('corner'+i).onclick=()=>{sel=i;update();};$('selection').onchange=e=>{sel=+e.target.value;update();};$('remove').onclick=()=>{objects[sel].icon=-1;update();};
 for(const [id,key] of [['ix','x'],['iy','y'],['isize','size']])$(id).addEventListener('change',()=>{const v=Number($(id).value);if(Number.isFinite(v)&&(key!=='size'||v>0))objects[sel][key]=v;update();});
 $('reset').onclick=()=>{try{resetPositions();}catch(e){setStatus(e.message,true);}};
 $('prev').onclick=()=>{activeName--;update();};$('next').onclick=()=>{activeName++;update();};
 $('export').onclick=()=>{const url=URL.createObjectURL(new Blob([svgText()],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download=filename();a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
 $('sendBatch').onclick=()=>{const prior=activeName;try{const list=names();if(list.length<2||list.length>50)throw Error('Bitte 2–50 Namen eingeben.');const items=[];for(let i=0;i<list.length;i++){activeName=i;render();items.push({text:svgText(),name:filename()});}activeName=prior;update();sessionStorage.setItem('x2d-label-transfer',JSON.stringify({items}));location.href='index.html';}catch(e){activeName=prior;update();setStatus('Batch konnte nicht übergeben werden: '+e.message,true);}};
 $('send').onclick=()=>{try{sessionStorage.setItem('x2d-label-transfer',JSON.stringify({text:svgText(),name:filename()}));location.href='index.html';}catch(e){setStatus('Direkte Übergabe nicht möglich. Bitte SVG speichern und im Plotter laden.',true);}};
 const svg=$('preview');function coords(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());}
 svg.addEventListener('pointerdown',e=>{const item=e.target.closest('[data-object]');if(!item)return;const id=item.getAttribute('data-object'),p=coords(e);if(id==='text')drag={id,p,x:+$('tx').value,y:+$('ty').value};else{sel=+id;drag={id,p,x:objects[sel].x,y:objects[sel].y};}svg.setPointerCapture(e.pointerId);e.preventDefault();update();});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const p=coords(e),x=Math.round((drag.x+p.x-drag.p.x)*100)/100,y=Math.round((drag.y+p.y-drag.p.y)*100)/100;if(drag.id==='text'){$('tx').value=x;$('ty').value=y;}else{objects[+drag.id].x=x;objects[+drag.id].y=y;}update();});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(ev,()=>{drag=null;save();});
 try{await Promise.all(fonts.map(([id])=>loadFont(id)));}catch(e){setStatus(e.message,true);}hydrating=false;update();
}
root.LabelEditor={...api,svgText,render};init();
})(typeof window==='undefined'?globalThis:window);
