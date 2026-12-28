// Test mobile reveal behavior without a browser or live AI calls.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8');
let mobile=false,reduced=false,activeView='atlas',calls=[];
const ctx={matchMedia:q=>({matches:q.includes('850px')?mobile:reduced}),activeView};
vm.createContext(ctx);
vm.runInContext(js.slice(js.indexOf('const mobileLayout='),js.indexOf('function select(t,pan)')),ctx);
const card={hidden:false,scrollIntoView:x=>calls.push(x)};
ctx.card=card;
vm.runInContext('revealOnMobile(card)',ctx);assert.equal(calls.length,0);
mobile=true;
vm.runInContext('revealOnMobile(card)',ctx);assert.equal(calls[0].block,'nearest');assert.equal(calls[0].behavior,'smooth');
reduced=true;
vm.runInContext("revealOnMobile(card,'start')",ctx);assert.equal(calls[1].block,'start');assert.equal(calls[1].behavior,'instant');
card.hidden=true;vm.runInContext('revealOnMobile(card)',ctx);assert.equal(calls.length,2);
card.hidden=false;ctx.activeView='temple';vm.runInContext('revealOnMobile(card)',ctx);assert.equal(calls.length,2);
console.log('Mobile scroll routing, desktop isolation and reduced motion passed');
