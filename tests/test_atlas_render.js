// Optional local smoke test. Requires npm module @napi-rs/canvas.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas}=require('@napi-rs/canvas');
const canvas=createCanvas(1200,720);
canvas.getBoundingClientRect=()=>({width:1200,height:720,left:0,top:0});canvas.addEventListener=()=>{};canvas.style={};
global.devicePixelRatio=1;global.matchMedia=()=>({matches:true});global.ResizeObserver=class{observe(){}};
global.requestAnimationFrame=f=>{f(performance.now()+500);return 1};global.cancelAnimationFrame=()=>{};
const root=path.join(__dirname,'..');vm.runInThisContext(fs.readFileSync(path.join(root,'static/atlas3d.js'),'utf8'));
const map=new HeritageAtlas(canvas,()=>{},()=>{}),sites=JSON.parse(fs.readFileSync(path.join(root,'data.json'))).filter(t=>t.region==='Telangana');
map.setItems(sites,sites.find(t=>t.id==='ramappa'));assert.equal(new Set(map.hit.map(h=>h.t.id)).size,14);
for(const t of sites){const label=map.hit.find(h=>h.t.id===t.id&&h.rect);assert.ok(label);assert.ok(map.findHit(label.rect[0]+label.rect[2]/2,label.rect[1]+label.rect[3]/2))}
for(const [i,a] of map.labelRects.entries())for(const b of map.labelRects.slice(i+1)){
 const [x,y,w,h]=a.rect,[X,Y,W,H]=b.rect;assert.ok(x+w<=X||X+W<=x||y+h<=Y||Y+H<=y,'overlapping labels')
}
map.centerOn(sites[0]);map.rotate();map.toggle();map.overview();assert.equal(map.zoom,1);
console.log('Atlas render, temple hit targets and camera operations passed');
