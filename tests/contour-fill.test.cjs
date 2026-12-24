const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const src=html.match(/<script type="text\/plain" id="engine-src">([\s\S]*?)<\/script>/)[1];
// Expose the private geometry helpers only in the test.
const E=new Function(src.replace('return {\n    JoinTol:', 'return {fillShape:fillShape,pieces:pieces,Boundary:Boundary, JoinTol:')+'\nreturn Engine;')();
const pts=(a)=>a.map(([x,y])=>({x,y}));
test('Collapsed or inverted offset contours outside the filled polygon are rejected',()=>{
  const black={polys:[pts([[0,0],[10,0],[10,2],[0,2]])],evenOdd:false};
  const bd=new E.Boundary(2);bd.addPolygon(black.polys[0]);
  const all=[],emit=[];
  E.pieces(pts([[-50,-50],[50,-50],[50,50],[-50,50]]),2,.8,black,[],bd,all,emit);
  assert.deepEqual(all,[]);assert.deepEqual(emit,[]);
});
test('Contour fill of thin sharp shapes terminates, preserves valid interior paths and stays inside bounding box', {timeout:3000},()=>{
  const black={polys:[pts([[0,0],[20,0],[.1,2]]),pts([[3,.15],[5,.15],[3,.25]])],evenOdd:true};
  const out=[];E.fillShape(black,[],.35,.05,out);
  assert(out.length>0);
  for(const p of out.flat()){assert(p.x>=-1e-8&&p.x<=20+1e-8);assert(p.y>=-1e-8&&p.y<=2+1e-8);}
});
