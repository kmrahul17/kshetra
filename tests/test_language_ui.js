// Test real global language functions against stubbed select elements.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8').split('let locationIndex=')[0];
const ids=['globalLang','mapLang','lang','lensLanguage','storyLang','trailLang'];
const elements=Object.fromEntries(ids.map(id=>[id,{options:new Array(11),value:'en-IN',innerHTML:''}]));
const store=new Map([['kshetra-answer-language','ta-IN']]);
const ctx=vm.createContext({document:{getElementById:id=>elements[id]},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
vm.runInContext(code+'\nsetupLanguage()',ctx);
assert.equal(elements.globalLang.innerHTML.match(/<option /g).length,11);
for(const id of ids)assert.equal(elements[id].value,'ta-IN');
elements.trailLang.value='od-IN';elements.trailLang.onchange();
for(const id of ids)assert.equal(elements[id].value,'od-IN');
assert.equal(store.get('kshetra-answer-language'),'od-IN');
vm.runInContext('setLanguage("invalid")',ctx);
assert.equal(elements.globalLang.value,'od-IN');
assert.equal(vm.runInContext('stripCitations("Fact [R1, R2; R3].")',ctx),'Fact .');
console.log('Global language selector synchronization, persistence and grouped citation stripping passed');
