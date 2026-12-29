// Lightweight offline contract test of guided-demo routing and sample consent.
// Uses real frontend functions with stubbed DOM elements, not a browser render.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8').split('// V13 guided discovery. This state reflects returned outputs, never assumed connectivity.')[1];
const elements=new Map(),memory=new Map();
function $(id){if(!elements.has(id))elements.set(id,{hidden:true,open:false,value:'',textContent:'',checked:false,innerHTML:'',append(){},focus(){this.focused=true},click(){this.clicked=true},close(){this.open=false},showModal(){this.open=true}});return elements.get(id)}
const ctx=vm.createContext({
 $,console,localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},document:{querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({})},
 setTimeout:()=>1,clearTimeout:()=>{},esc:String,activeView:'atlas',data:[{id:'ramappa'}],trails:[{id:'kakatiya'}],location:{},preferredLang:'en-IN',mobileLayout:()=>false,setLanguage:lang=>{for(const id of ['lang','mapLang','globalLang','trailLang','lensLanguage','storyLang'])$(id).value=lang},
 lensFile:null,lensUrl:null,galleryPromise:Promise.resolve({'Nandi Bull Lepakshi.jpg':{local:'/photos/test.jpg',source:'https://commons.wikimedia.org/wiki/File:Nandi_Bull_Lepakshi.jpg',artist:'Example',license:'CC BY 4.0'}}),
 resetLensResult:()=>{},updateLensScope:()=>{},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{}},File:class{constructor(parts,name,opts){this.name=name;this.type=opts.type;}},
 fetch:async url=>{assert.equal(url,'/photos/test.jpg');return {ok:true,blob:async()=>({})}},
 openLens:()=>{$('lensDialog').open=true},goToTemple:()=>{},openStory:()=>{$('storyDialog').open=true},route:()=>{},chooseTrail:id=>{$('trailPicker').value=id}
});
vm.runInContext(source,ctx);
(async()=>{
 vm.runInContext('setupDemo();offerWelcomeDemo()',ctx);assert.equal($('demoDialog').open,true);assert.equal($('demoProgress').textContent,'6 integrations');
 assert.equal(memory.get('kshetra-v15-welcome-v19'),'1');
 $('demoExplore').onclick();assert.equal($('demoDialog').open,false);
 vm.runInContext('offerWelcomeDemo()',ctx);assert.equal($('demoDialog').open,false,'No repeated popup in the same session');
 vm.runInContext('welcomeShown=false;offerWelcomeDemo()',ctx);assert.equal($('demoDialog').open,false,'No popup after saved first visit');
 $('navDemo').onclick();assert.equal($('demoDialog').open,true,'Manual guide remains available');
 const html=fs.readFileSync(path.join(__dirname,'../static/index.html'),'utf8');
 assert.match(html,/As a resident of Telangana/);assert.match(html,/id="demoExplore"/);
 const fullJs=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8');assert.match(fullJs,/title="Kshetra Lens"/);assert.match(fullJs,/preview-listen-icon/);
 vm.runInContext('recordDemoOutput("/api/status",{key_configured:true});',ctx);assert.equal($('demoProgress').textContent,'6 integrations');
 vm.runInContext('recordDemoOutput("/api/lens",{observation:"A sculpture",providers:["Gemma 4 via Sarvam Token Factory"]})',ctx);assert.equal($('demoProgress').textContent,'1/6 outputs received');
 vm.runInContext('recordDemoOutput("/api/ask",{providers:["Sarvam 105B Conversations","Sarvam Translate"]})',ctx);assert.equal($('demoProgress').textContent,'3/6 outputs received');
 vm.runInContext('openLens();loadLensSample("nandi")',ctx);await new Promise(r=>setImmediate(r));
 assert.equal($('lensPermission').checked,false);assert.equal($('lensComparePhotos').checked,true);assert.equal($('lensTemple').value,'auto');assert.equal($('lensPreview').hidden,false);assert.equal($('lensSampleCredit').hidden,false);
 vm.runInContext('runDemoAction("telugu")',ctx);assert.equal($('lang').value,'te-IN');assert.ok($('question').value);
 vm.runInContext('runDemoAction("prism")',ctx);assert.equal($('lang').value,'en-IN');assert.match($('answer').textContent,/Check with Prism/);
 vm.runInContext('recordDemoOutput("/api/evidence/check",{provider:"Sarvam Prism",assessment:"supported"})',ctx);assert.equal($('demoProgress').textContent,'4/6 outputs received');
 vm.runInContext('runDemoAction("trail")',ctx);assert.equal($('trailPicker').value,'kakatiya');
 console.log('Demo guide, output states, local sample, consent and routing contract passed');
})().catch(e=>{console.error(e);process.exitCode=1});
