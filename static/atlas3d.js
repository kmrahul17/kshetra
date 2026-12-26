/* Original schematic orthographic atlas. No map tile or 3D model downloads.
   Geographic pins are from the dataset; the outline and precinct geometry are illustrative. */
class HeritageAtlas {
 constructor(canvas,onSelect,onMode){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onSelect=onSelect;this.onMode=onMode;
  this.items=[];this.selected=null;this.hoverId=null;this.precinct=null;this.region="telangana";this.rotation=-.20;this.tilt=.65;this.zoom=1;this.pan=[0,0];this.hit=[];this.frame=0;
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const observer=new ResizeObserver(()=>this.draw());observer.observe(canvas);if(typeof document!=='undefined'){for(const el of document.querySelectorAll('.map-tools,.map-preview,.map-guide,.ask-dock,.results'))observer.observe(el)}
  canvas.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,y:e.clientY,start:[...this.pan],moved:false};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!this.drag){const rect=canvas.getBoundingClientRect(),found=this.findHit(e.clientX-rect.left,e.clientY-rect.top);const id=found?.t.id||null;canvas.style.cursor=id?'pointer':'grab';if(id!==this.hoverId){this.hoverId=id;this.draw()}return;}const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;if(Math.hypot(dx,dy)>5)this.drag.moved=true;if(this.drag.moved){this.pan=[this.drag.start[0]+dx,this.drag.start[1]+dy];this.draw()}});
  canvas.addEventListener('pointerup',e=>{const drag=this.drag;this.drag=null;if(!drag||drag.moved)return;const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;const found=this.findHit(x,y);if(found)this.onSelect(found.t)});
  canvas.addEventListener('pointercancel',()=>this.drag=null);canvas.addEventListener('pointerleave',()=>{if(!this.drag){this.hoverId=null;this.draw()}});
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.adjustZoom(e.deltaY<0?1.1:.9)},{passive:false});
  this.draw();
 }
 findHit(x,y){return [...this.hit].reverse().find(p=>p.rect?x>=p.rect[0]&&x<=p.rect[0]+p.rect[2]&&y>=p.rect[1]&&y<=p.rect[1]+p.rect[3]:Math.hypot(x-p.x,y-p.y)<p.r)}
 setItems(items,selected){this.items=items;this.selected=selected;this.draw()}
 animate(target){cancelAnimationFrame(this.frame);const start={rotation:this.rotation,tilt:this.tilt,zoom:this.zoom,pan:[...this.pan]};const t0=performance.now();const tick=now=>{let t=this.reduced?1:Math.min(1,(now-t0)/420);let e=1-Math.pow(1-t,3);for(const key of ['rotation','tilt','zoom'])if(key in target)this[key]=start[key]+(target[key]-start[key])*e;if(target.pan)this.pan=start.pan.map((v,i)=>v+(target.pan[i]-v)*e);this.draw();if(t<1)this.frame=requestAnimationFrame(tick)};this.frame=requestAnimationFrame(tick)}
 overview(){this.precinct=null;this.onMode(this.region==='telangana'?'Telangana · curated heritage':'Regional heritage atlas');this.animate({zoom:1,pan:[0,0],rotation:-.20,tilt:.65})}
 setRegion(region){this.region=region;this.overview()}
 focus(t){this.selected=t;this.onMode(t.name+' · '+t.city);this.draw()}
 centerOn(t){this.selected=t;const [x,y]=this.coords(t.lon,t.lat),c=Math.cos(this.rotation),s=Math.sin(this.rotation);const zoom=1.45,base=this.baseScale||this.scale/this.zoom;const targetX=this.w*.40,targetY=this.h*.53;this.animate({zoom,pan:[targetX-this.w*.49-(x*c-y*s)*base*zoom,targetY-this.h*.53-(x*s+y*c)*base*zoom*this.tilt]});this.onMode(t.name+' · '+t.city)}
 rotate(){this.animate({rotation:this.rotation+Math.PI/4})}
 toggle(){const next=this.tilt<.85?1:.67;this.animate({tilt:next});return next!==1}
 adjustZoom(f){this.animate({zoom:Math.max(.6,Math.min(2.7,this.zoom*f))})}
 project(x,y,z=0){const c=Math.cos(this.rotation),s=Math.sin(this.rotation),rx=x*c-y*s,ry=x*s+y*c;return [this.w*.49+rx*this.scale+this.pan[0],this.h*.53+ry*this.scale*this.tilt-z*this.scale*(1-this.tilt)*1.7+this.pan[1]]}
 poly(points,fill,stroke){const c=this.ctx;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke()}}
 line(a,b,color,width=1){const c=this.ctx;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 coords(lon,lat){if(this.region==='telangana')return [(lon-79.05)*5.5,(17.85-lat)*5.5];return [(lon-80)*.77,(22-lat)*.77]}
 box(x,y,w,d,h,z=0,colors=['#ece1c9','#c9b99c','#b5a187']){const p=(a,b,k)=>this.project(a,b,k),a=p(x,y,z),b=p(x+w,y,z),c=p(x+w,y+d,z),d0=p(x,y+d,z),A=p(x,y,z+h),B=p(x+w,y,z+h),C=p(x+w,y+d,z+h),D=p(x,y+d,z+h);
  const sides=[[a,b,B,A],[b,c,C,B],[c,d0,D,C],[d0,a,A,D]];
  sides.sort((u,v)=>u.reduce((n,q)=>n+q[1],0)-v.reduce((n,q)=>n+q[1],0)).slice(2).forEach((pts,i)=>this.poly(pts,colors[i+1],'#a99980'));
  this.poly([A,B,C,D],colors[0],'#aa987c');
 }
 dot(t,xy,chosen){const c=this.ctx,[x,y]=xy;c.beginPath();c.ellipse(x,y+6,7,3,0,0,Math.PI*2);c.fillStyle='#5b413524';c.fill();c.beginPath();c.arc(x,y,chosen?7:5,0,Math.PI*2);c.fillStyle=t.kind==='location'?'#7b8575':chosen?'#9e4834':'#8d6740';c.fill();c.lineWidth=2;c.strokeStyle='#fff7e7';c.stroke();
  const label=(t.shortName||t.name).replace(' · ',' ').slice(0,38);this.labels.push({label,x,y,chosen,t});this.hit.push({x,y,r:12,t});}
 labelObstacles(){
  if(typeof document==='undefined')return [];
  const base=this.canvas.getBoundingClientRect();
  return ['.map-tools','.map-preview','.map-guide','.ask-dock','.results','.scene-title','.map-key'].flatMap(sel=>{
   const el=document.querySelector(sel);if(!el||el.hidden||!el.getClientRects().length)return [];
   const r=el.getBoundingClientRect();
   return [[r.left-base.left,r.top-base.top,r.width,r.height]];
  });
 }
 drawLabels(){
  const c=this.ctx,used=[],obstacles=this.labelObstacles();
  const collide=(a,b,pad=7)=>a[0]<b[0]+b[2]+pad&&a[0]+a[2]+pad>b[0]&&a[1]<b[1]+b[3]+pad&&a[1]+a[3]+pad>b[1];
  const labels=[...this.labels].sort((a,b)=>Number(b.chosen)-Number(a.chosen)||Number(b.t?.id===this.selected?.id)-Number(a.t?.id===this.selected?.id)||a.y-b.y);
  this.labelRects=[];
  for(const p of labels){
   c.font=(p.chosen?'700 ':'500 ')+'12px "DM Sans", "Noto Sans Telugu", sans-serif';
   let name=p.label;
   while(name.length>12&&c.measureText(name).width>165)name=name.slice(0,-2)+'…';
   const w=Math.ceil(c.measureText(name).width)+22,h=24;
   const offsets=[[0,-34],[0,19],[-w/2-15,-11],[w/2+15,-11]];
   for(const rad of [44,62,82,105,132])for(const angle of [-Math.PI/2,-Math.PI/4,-3*Math.PI/4,0,Math.PI,Math.PI/4,3*Math.PI/4,Math.PI/2])offsets.push([Math.cos(angle)*rad,Math.sin(angle)*rad-h/2]);
   let rect;
   for(const [dx,dy] of offsets){
    const r=[p.x-w/2+dx,p.y+dy,w,h];
    if(r[0]<8||r[0]+w>this.w-8||r[1]<8||r[1]+h>this.h-8)continue;
    if(used.some(u=>collide(r,u))||obstacles.some(u=>collide(r,u,5)))continue;
    if(labels.some(q=>q!==p&&collide(r,[q.x-5,q.y-5,10,10],3)))continue;
    rect=r;break;
   }
   if(!rect)continue;
   used.push(rect);this.labelRects.push({rect,t:p.t});
   const mid=rect[0]+w/2,cy=rect[1]+h/2;
   this.line([p.x,p.y],[Math.max(rect[0],Math.min(rect[0]+w,p.x)),Math.max(rect[1],Math.min(rect[1]+h,p.y))],'#9b8259',.8);
   c.save();c.shadowColor='#58452c25';c.shadowBlur=6;c.shadowOffsetY=2;c.fillStyle=p.chosen?'#934631':'#fbf8ef';c.beginPath();c.roundRect(...rect,12);c.fill();c.shadowColor='transparent';c.strokeStyle=p.chosen?'#934631':'#d3c8b4';c.lineWidth=.8;c.stroke();c.restore();
   if(p.t)this.hit.push({rect,t:p.t,label:true});c.fillStyle=p.chosen?'#fff7ed':'#41382d';c.textAlign='center';c.textBaseline='middle';c.fillText(name,mid,cy);c.textBaseline='alphabetic';
  }
 }

 draw(){const rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=rect.width*dpr;this.canvas.height=rect.height*dpr;this.w=rect.width;this.h=rect.height;const c=this.ctx;c.setTransform(dpr,0,0,dpr,0,0);this.baseScale=Math.min(this.w/26,this.h/21);this.scale=this.baseScale*this.zoom;this.hit=[];this.labels=[];
  const g=c.createRadialGradient(this.w*.5,this.h*.42,40,this.w*.5,this.h*.5,this.w*.8);g.addColorStop(0,'#f7f2e7');g.addColorStop(1,'#e5ddc8');c.fillStyle=g;c.fillRect(0,0,this.w,this.h);
  if(this.region==='telangana'){c.save();c.strokeStyle='#b6a78819';c.lineWidth=1;for(let i=0;i<3;i++){c.beginPath();c.ellipse(this.w*.49+this.pan[0],this.h*.57+this.pan[1],this.scale*(12+i*2),this.scale*(7+i*1.2),0,0,Math.PI*2);c.stroke()}c.restore();this.drawTelangana();this.drawCompass();return}
  // Deliberately simplified silhouette, not a political boundary or a navigation map.
  const outline=[[68,23],[70,24],[71,27],[73,29],[74,32],[76,35],[78,34],[80,31],[81,29],[84,28],[87,27],[90,26],[92,26],[94,28],[97,28],[97,25],[95,23],[92,24],[91,26],[89,25],[88,23],[86,21],[84,19],[82,17],[80,15],[79,12],[77,8],[76,9],[74,12],[73,15],[72,18],[72,20],[70,21],[68,22]];
  const top=outline.map(([lon,lat])=>this.project(...this.coords(lon,lat),.9));
  const bottom=outline.map(([lon,lat])=>this.project(...this.coords(lon,lat),0));
  this.poly(bottom,'#a18b68');for(let i=0;i<top.length;i++){let j=(i+1)%top.length;this.poly([top[i],top[j],bottom[j],bottom[i]],i%2?'#c0ad89':'#b39b76')}
  this.poly(top,'#f8efda','#a18c6c');
  const hints=[[[73,23],[77,24],[80,23],[83,21]],[[75,17],[78,18],[81,18]],[[79,28],[83,26],[87,25]]];hints.forEach(r=>r.slice(1).forEach((b,i)=>this.line(this.project(...this.coords(...r[i]),.91),this.project(...this.coords(...b),.91),'#c7bd9c',1.2)));
  // Closely spaced points are staggered just enough to keep them selectable; directory remains exact.
  const items=this.items.slice(0,1500).sort((a,b)=>a.lat-b.lat);const groups=new Map();for(const t of items){const a=this.project(...this.coords(t.lon,t.lat),1.15),key=Math.round(a[0]/20)+':'+Math.round(a[1]/20),n=groups.get(key)||0;groups.set(key,n+1);const angle=n*2.4,rad=n?Math.min(38,9*Math.sqrt(n)):0;const p=[a[0]+Math.cos(angle)*rad,a[1]+Math.sin(angle)*rad];if(items.length>45&&t.id!==this.selected?.id){c.beginPath();c.arc(...p,3,0,Math.PI*2);c.fillStyle=t.kind==='location'?'#7c8c75':'#9d513c';c.fill();this.hit.push({x:p[0],y:p[1],r:6,t});}else this.dot(t,p,t.id===this.selected?.id)}
  this.drawLabels();this.drawCompass();
 }
 drawCompass(){const c=this.ctx,x=42,y=this.h-65;c.save();c.translate(x,y);c.fillStyle='#f9f6eae8';c.strokeStyle='#cfc1a6';c.lineWidth=1;c.beginPath();c.arc(0,0,23,0,2*Math.PI);c.fill();c.stroke();c.rotate(this.rotation);this.poly([[0,-15],[5,6],[0,3],[-5,6]],'#9c4935');this.poly([[0,15],[5,-6],[0,-3],[-5,-6]],'#b9aa8d');c.restore();c.save();c.font='600 9px DM Sans, sans-serif';c.fillStyle='#74654d';c.textAlign='center';c.fillText('N',x+Math.sin(this.rotation)*19,y-Math.cos(this.rotation)*19+3);c.restore()}
 drawTelangana(){
  const c=this.ctx;
  // Hand-drawn, intentionally generalized Telangana silhouette; not a surveyed boundary.
  const outline=[[77.25,18.79],[77.62,19.02],[77.81,19.31],[78.08,19.42],[78.35,19.82],[78.68,19.88],[78.88,19.64],[79.22,19.52],[79.28,19.24],[79.55,19.38],[79.84,19.19],[80.12,18.98],[80.03,18.68],[80.45,18.58],[80.72,18.31],[81.00,18.19],[80.85,17.91],[81.28,17.77],[81.13,17.41],[80.78,17.23],[80.54,17.08],[80.12,16.80],[79.72,16.72],[79.45,16.50],[79.03,16.52],[78.83,16.13],[78.42,16.00],[78.13,15.75],[78.04,16.21],[77.76,16.16],[77.39,16.39],[77.42,16.73],[77.25,17.04],[77.42,17.39],[77.23,17.73],[77.52,18.15],[77.31,18.39]];
  const poly=outline.map(p=>this.coords(...p)), z=.75;
  const top=poly.map(p=>this.project(...p,z)), bottom=poly.map(p=>this.project(...p,-.65));
  c.save();c.shadowColor='#7a603e55';c.shadowBlur=32;c.shadowOffsetY=22;this.poly(bottom,'#d1bfa1');c.restore();
  this.poly(bottom,'#d1bfa1');
  for(let i=0;i<top.length;i++){let j=(i+1)%top.length;this.poly([top[i],top[j],bottom[j],bottom[i]],i%2?'#d3c4ab':'#e0d1b8','#cfbea1')}
  this.poly(top,'#fffdf7','#c5b598');const rim=poly.map(p=>this.project(...p,z-.11));for(let i=0;i<top.length;i++){const j=(i+1)%top.length;this.poly([top[i],top[j],rim[j],rim[i]],'#f0e5cf')}
  c.save();c.beginPath();top.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip();
  let seed=735;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  // Subtle layered terrain and vegetation, decorative rather than GIS.
  for(let i=0;i<48;i++){const x=-12+rnd()*24,y=-11+rnd()*22;const points=Array.from({length:9},(_,j)=>{let a=j*2*Math.PI/9,r=.55+rnd()*1.7;return this.project(x+Math.cos(a)*r,y+Math.sin(a)*r*.65,z+.01)});this.poly(points,['#eef1dc','#f8f5e6','#f4ecd3','#f6f5e0','#edf0df'][i%5]);}
  for(let i=0;i<24;i++){const x=-12+rnd()*24,y=-11+rnd()*22;const p=this.project(x,y,z+.02);c.fillStyle='#8b97744d';c.beginPath();c.ellipse(p[0],p[1],2.2,1.2,0,0,Math.PI*2);c.fill()}
  const rivers=[[[77.7,19.02],[78.35,18.83],[78.79,18.92],[79.17,18.65],[79.62,18.79],[80.15,18.51],[80.52,18.38],[80.79,18.05],[81.13,17.78]],[[77.4,16.45],[78.03,16.35],[78.42,16.15],[78.83,16.14],[79.2,16.51],[79.72,16.6],[80.12,16.84]]];
  rivers.forEach(r=>{const pts=r.map(p=>this.project(...this.coords(...p),z+.03));const path=()=>{c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length-1;i++)c.quadraticCurveTo(...pts[i],(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2);c.lineTo(...pts.at(-1))};c.lineJoin='round';c.lineCap='round';path();c.strokeStyle='#d4e2d6';c.lineWidth=10;c.stroke();path();c.strokeStyle='#81aaa5';c.lineWidth=5;c.stroke();path();c.strokeStyle='#bce0d6';c.lineWidth=1.5;c.stroke()});
  const hills=[[78.33,19.19],[79.5,18.87],[80.46,17.95],[78.55,16.6],[77.8,17.8]];
  hills.forEach(([lon,lat])=>{const [x,y]=this.coords(lon,lat);for(let i=0;i<3;i++){const dx=(rnd()-.5)*2.5,dy=(rnd()-.5)*2.5,h=1.1+rnd()*1.7,r=.65+rnd()*.7;const pts=Array.from({length:4},(_,j)=>this.project(x+dx+Math.cos(j*Math.PI/2+Math.PI/4)*r,y+dy+Math.sin(j*Math.PI/2+Math.PI/4)*r,z));const peak=this.project(x+dx,y+dy,z+h);for(let j=0;j<4;j++){this.poly([pts[j],pts[(j+1)%4],peak],['#ded1ad','#c8b28a','#eee6ce','#e8dbb6'][j]);const tip1=pts[j].map((a,k)=>peak[k]+(a-peak[k])*.36),tip2=pts[(j+1)%4].map((a,k)=>peak[k]+(a-peak[k])*.36);this.poly([tip1,tip2,peak],'#fffdf6')}}});
  // Low-poly conifers; visual landmarks, not real vegetation data.
  for(let i=0;i<48;i++){const x=-10+rnd()*20,y=-9+rnd()*18;const r=.24+rnd()*.24,h=.7+rnd()*.6;const base=this.project(x,y,z);c.beginPath();c.ellipse(base[0]+2,base[1]+2,r*this.scale*.85,r*this.scale*.35,0,0,Math.PI*2);c.fillStyle='#6a7c5630';c.fill();this.box(x-.05,y-.05,.1,.1,.3,z,['#b49764','#9b7c50','#806440']);for(let j=0;j<4;j++){const a=j*Math.PI/2+Math.PI/4,b=a+Math.PI/2;this.poly([this.project(x+Math.cos(a)*r,y+Math.sin(a)*r,z+.22),this.project(x+Math.cos(b)*r,y+Math.sin(b)*r,z+.22),this.project(x,y,z+h)],['#6e8f70','#4b7759','#8aa383','#688666'][j])}}
  c.restore();
  c.save();const p=this.project(...this.coords(78.75,17.02),z+.04);c.font='600 13px Cormorant Garamond, Georgia, serif';c.fillStyle='#787153';c.textAlign='center';c.fillText('T E L A N G A N A',...p);c.restore();
  const list=this.items.slice(0,1500).sort((a,b)=>b.lat-a.lat),placed=[];
  for(const t of list){let [x,y]=this.coords(t.lon,t.lat);const exact=[x,y];const chosen=t.id===this.selected?.id;
   if(t.kind==='location'||list.length>40){this.dot(t,this.project(x,y,z+.2),chosen);continue}
   // Shift closely spaced symbolic miniatures gently, keeping a tether to their data coordinate.
   let n=0;while(placed.some(p=>Math.hypot(x-p[0],y-p[1])<1.45)&&n<12){n++;const angle=n*2.399;const r=.65*Math.sqrt(n);x=exact[0]+Math.cos(angle)*r;y=exact[1]+Math.sin(angle)*r}placed.push([x,y,t,exact]);
  }
  placed.sort((a,b)=>this.project(a[0],a[1],z)[1]-this.project(b[0],b[1],z)[1]);
  for(const [x,y,t,exact] of placed){const chosen=t.id===this.selected?.id;const hover=t.id===this.hoverId;const ground=this.project(x,y,z+.03),origin=this.project(...exact,z+.03);
   if(Math.hypot(x-exact[0],y-exact[1])>.05){this.line(origin,ground,'#b49d70',1);c.beginPath();c.arc(...origin,2,0,2*Math.PI);c.fillStyle='#ae966a';c.fill()}
   const height=this.drawTemple(x,y,z+.04,t,chosen,hover);
   const [px,py]=this.project(x,y,z+height+.25);
   c.beginPath();c.arc(px,py,chosen?5:3.5,0,2*Math.PI);c.fillStyle=chosen?'#a03e2b':'#a68042';c.fill();c.strokeStyle='#fffdf6';c.lineWidth=1.6;c.stroke();
   const label=({ramappa:"Ramappa",yadadri:"Yadadri",keesara:"Keesaragutta",chilkur:"Chilkur Balaji",bhadrachalam:"Bhadrachalam",basara:"Basara",vemulawada:"Vemulawada",alampur:"Alampur",kolanupaka:"Kolanupaka",bhongir:"Bhuvanagiri Fort",kondagattu:"Kondagattu",thousand:"Thousand Pillar"})[t.id]||t.name;this.labels.push({label,x:px,y:py,chosen:chosen||hover,t});this.hit.push({rect:[Math.min(px,ground[0])-22,Math.min(py,ground[1])-8,44,Math.abs(ground[1]-py)+24],t});
  }
  this.drawLabels()
 }
 drawTemple(x,y,z,t,chosen,hover){
  const c=this.ctx,g=this.project(x,y,z);const bright=t.id==='birla';const dark=t.id==='yadadri';
  const top=chosen?'#d97c56':bright?'#f4ead9':dark?'#c6af89':'#edbf91',front=chosen?'#b54a34':bright?'#d3c5b2':dark?'#9a8060':'#c8835a',side=chosen?'#923d2c':bright?'#b9a994':dark?'#796950':'#ab6e48';
  const palette=[top,front,side],stone=['#f4e4c7','#d2bc99','#bda585'];
  c.save();c.shadowBlur=10;c.shadowColor='#58442f22';c.shadowOffsetY=5;c.fillStyle='#a88c6445';c.beginPath();c.ellipse(g[0]+3,g[1]+4,this.scale*.9,this.scale*.42,0,0,Math.PI*2);c.fill();c.restore();
  if(chosen||hover){c.beginPath();c.ellipse(g[0],g[1],this.scale*.98,this.scale*.48,0,0,2*Math.PI);c.strokeStyle=chosen?'#9c4533':'#c0a56b';c.lineWidth=2;c.stroke()}
  const box=(dx,dy,w,d,h,l=0,colors=palette)=>this.box(x+dx-w/2,y+dy-d/2,w,d,h,z+l,colors);
  if(t.kind==='heritage'){
   box(0,0,1.22,1.10,.17,0,stone);
   if(t.id==='warangal-fort'){box(-.39,0,.24,.30,.91,.17,stone);box(.39,0,.24,.30,.91,.17,stone);box(0,0,1.10,.37,.18,1.08,palette);box(0,0,1.18,.41,.10,1.26,stone);return 1.36}
   box(0,0,1.01,.94,.49,.17,stone);for(const dx of [-.43,0,.43])box(dx,.37,.22,.22,.32,.66,palette);box(0,-.25,.65,.48,.36,.66,palette);return 1.02
  }
  // Symbolic plinth and compact sanctuary. These are stylized markers, not architectural replicas.
  box(0,0,1.23,1.15,.11,0,stone);box(0,0,1.09,1.03,.13,.11,stone);
  const hall=t.id==='thousand'||t.id==='ramappa',wide=t.id==='yadadri'||t.id==='chilkur';
  if(hall){
   box(0,.19,1.04,.67,.33,.24,palette);
   for(const dx of [-.35,-.12,.12,.35])box(dx,.49,.09,.09,.42,.24,stone);
   box(0,.20,1.13,.76,.13,.67,palette);box(0,.20,.9,.58,.16,.8,palette);
   const levels=t.id==='ramappa'?4:2;let h=.24;
   for(let i=0;i<levels;i++){const w=.59-i*.095;box(0,-.32,w,w,.23,h,palette);h+=.23}
   box(0,-.32,.17,.17,.12,h,['#e2bf78','#b08e4d','#93703b']);return Math.max(h+.12,.96)
  }
  if(wide){
   box(0,.25,1,.60,.44,.24,palette);box(0,.25,1.06,.65,.12,.68,stone);
   let h=.24;for(let i=0;i<5;i++){const w=.82-i*.12;box(0,-.16,w,.58-i*.07,.23,h,palette);h+=.23;box(0,-.16,w+.04,.62-i*.07,.055,h,stone);h+=.055}
   for(const dx of [-.18,0,.18])box(dx,-.16,.10,.10,.15,h,['#e5c887','#b48b41','#927036']);return h+.15
  }
  box(0,0,.78,.72,.48,.24,palette);box(0,0,.86,.79,.11,.72,stone);
  if(bright){box(-.37,.23,.25,.3,.7,.24,palette);box(.37,.23,.25,.3,.7,.24,palette);box(-.37,.23,.18,.22,.23,.94,stone);box(.37,.23,.18,.22,.23,.94,stone)}
  let h=.83;for(let i=0;i<4;i++){const w=.68-i*.13;box(0,0,w,w,.25,h,palette);h+=.25;box(0,0,w+.055,w+.055,.05,h,stone);h+=.05}
  const peak=this.project(x,y,z+h+.37);for(let j=0;j<8;j++){const a=j*Math.PI/4,b=a+Math.PI/4;this.poly([this.project(x+Math.cos(a)*.14,y+Math.sin(a)*.14,z+h),this.project(x+Math.cos(b)*.14,y+Math.sin(b)*.14,z+h),peak],['#eac16f','#b28a42','#d9b354','#f2d080'][j%4])}return h+.37
 }
 drawPrecinct(){const c=this.ctx,t=this.precinct;const base=[[-13,-10],[13,-10],[13,10],[-13,10]].map(([x,y])=>this.project(x,y,0));this.poly(base,'#e4d5b8','#beab87');for(let k=-12;k<=12;k+=3)this.line(this.project(k,-10),this.project(k,10),'#c1ae89');for(let k=-9;k<=9;k+=3)this.line(this.project(-13,k),this.project(13,k),'#c1ae89');
  const objects=[];let seed=[...t.id].reduce((n,ch)=>n+ch.charCodeAt(0),0);const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280};
  for(let x=-11;x<=11;x+=3)for(let y=-8;y<=8;y+=3){if(Math.abs(x)<5&&Math.abs(y)<5)continue;if(rnd()>.86)continue;objects.push({x,y,w:1.2+rnd(),d:1.1+rnd(),h:.4+rnd()*1.8})}
  objects.push({x:-3,y:-2.8,w:6,d:5.6,h:.35,temple:true});objects.sort((a,b)=>this.project(a.x+a.w/2,a.y+a.d/2)[1]-this.project(b.x+b.w/2,b.y+b.d/2)[1]);objects.forEach(o=>{if(!o.temple){this.box(o.x,o.y,o.w,o.d,o.h);return}this.box(-3,-2.8,6,5.6,.35,0,['#ecd8ad','#b89a6c','#aa895c']);this.box(-2,-1.7,4,3.4,.7,.35,['#c97d56','#a45d3e','#8b4732']);this.box(-1.35,-1.25,2.7,2.5,1.3,1.05,['#d18e60','#a45d3e','#8b4732']);for(let i=0;i<4;i++){let w=2.25-i*.42;this.box(-w/2,-w/2,w,w,.65,2.35+i*.65,['#ddb276','#b47a48','#986036'])}this.box(-.25,-.25,.5,.5,.5,4.95,['#e8c180','#bd8e5b','#95603c'])});
  this.dot(t,this.project(0,0,6),true);c.fillStyle='#6c5942';c.font='11px system-ui';c.textAlign='center';c.fillText('Conceptual precinct · not a surveyed layout or actual temple model',this.w/2,this.h-22)
 }
}
