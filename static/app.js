const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LANGS = [['en-IN','English'],['te-IN','తెలుగు'],['hi-IN','हिन्दी'],['ta-IN','தமிழ்'],['kn-IN','ಕನ್ನಡ'],['ml-IN','മലയാളം'],['mr-IN','मराठी'],['bn-IN','বাংলা'],['gu-IN','ગુજરાતી'],['pa-IN','ਪੰਜਾਬੀ'],['od-IN','ଓଡ଼ିଆ']];
const SECTIONS = [['all','Overview'],['history','History'],['scriptures','Scriptures'],['tradition','Traditions'],['architecture','Architecture'],['festivals','Festivals'],['inscriptions','Inscriptions']];
let data=[], trails=[], cities={}, osm=[], current=null, section='all', map, markers=[], smartIds=null, mapSequence=0, step=0, loadBusy=false;
let preferredLang="en-IN",mapVoice=false;
try{const saved=localStorage.getItem("kshetra-answer-language");if(LANGS.some(([id])=>id===saved))preferredLang=saved}catch{}
const LANG_NAMES=["English","Telugu","Hindi","Tamil","Kannada","Malayalam","Marathi","Bengali","Gujarati","Punjabi","Odia"];
function setLanguage(lang){
 if(!LANGS.some(([id])=>id===lang))return;
 preferredLang=lang;
 for(const id of ["globalLang","mapLang","lang","lensLanguage","storyLang","trailLang"]){const el=$(id);if(el&&el.options?.length)el.value=lang}
 try{localStorage.setItem("kshetra-answer-language",lang)}catch{}
}
function setupLanguage(){
 const el=$("globalLang");
 el.innerHTML=LANGS.map(([id,label],i)=>'<option value="'+id+'">'+esc(LANG_NAMES[i]+(id==="en-IN"?"":" · "+label))+'</option>').join("");
 for(const id of ["globalLang","mapLang","lensLanguage","storyLang","trailLang"]){$(id).onchange=()=>setLanguage($(id).value)}
 setLanguage(preferredLang);
}
function stripCitations(text){return text.replace(/\[\s*[A-Z]+[0-9]+(?:\s*[,;]\s*[A-Z]+[0-9]+)*\s*\]/g,"")}

let locationIndex=new Map(),templeHistory=[],mapHistory=[],mapLast=null,activeView="atlas",profileId=null,voiceQuestion=false;
async function api(url,opts){
  const headers=new Headers(opts?.headers);const code=$('accessCode')?.value;if(code)headers.set("X-Kshetra-Access-Code",code);
  let r;try{r=await fetch(url,{...opts,headers,signal:opts?.signal||(typeof AbortSignal.timeout==="function"?AbortSignal.timeout(210000):undefined)})}catch(e){throw Error(e.name==="TimeoutError"?"The AI request took too long. Wait before retrying.":"Unable to connect. Check your connection and try again.")}
  let j;try{j=await r.json()}catch{throw Error('The server did not return a usable response. Try again later.')}
  if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:'Request failed: '+r.status);
  if(r.ok&&url.startsWith("/api/"))recordDemoOutput(url,j);
  return j;
}
const post=(url,x)=>api(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});
const city=()=>$('city').value;
const REGIONS={telangana:'Telangana',karnataka:'Karnataka','tamil-nadu':'Tamil Nadu','andhra-pradesh':'Andhra Pradesh'};
const scope=()=>city();
const selectedCurated=()=>data.filter(t=>city()==='all'||t.area===city()||t.region===REGIONS[city()]);
function stateCities(){const state=$('state').value;const allowed=new Set(data.filter(t=>state==='all'||t.region===REGIONS[state]).map(t=>t.area));$('city').innerHTML='<option value="'+state+'">All cities</option>'+Object.entries(cities).filter(([id])=>allowed.has(id)).map(([id,c])=>'<option value="'+esc(id)+'">'+esc(c.name)+'</option>').join('');}
function goToTemple(t){if(!t)return;const state=Object.keys(REGIONS).find(k=>REGIONS[k]===t.region)||'all';$('state').value=state;stateCities();changeCity();select(t,true);openProfile();}
function visible(){
 const q=$('filter').value.trim().toLowerCase(), mode=$('coverage').value;
 const curated=mode==='location'?[]:selectedCurated().filter(t=>!smartIds||smartIds.has(t.id));
 const mapped=mode==='curated'||smartIds?[]:osm;
 const dynasty=$('dynasty').value.toLowerCase(),deity=$('deity').value.toLowerCase();return [...curated,...mapped].filter(t=>{const text=[t.name,t.city,t.deity,t.region,t.period,t.summary,...(t.profile||[]).map(x=>x.text)].join(' ').toLowerCase();return text.includes(q)&&(!dynasty||(dynasty==='modern'?/19[0-9]{2}|20[0-9]{2}/.test(t.period):text.includes(dynasty)))&&(!deity||String(t.deity).toLowerCase().includes(deity)||(deity==='vishnu'&&/venkateswara|narasimha/i.test(t.deity))) });
}
function renderList(){
 const items=visible();
 $('resultCount').textContent=items.length+' sites';
 locationIndex=new Map(items.map(t=>[t.id,t]));if(current&&!locationIndex.has(current.id)&&activeView==='atlas'){$('previewAudio')?.pause();$('preview').hidden=true;current=null;}
 const list=$('temples');const scroll=list.scrollTop;
 list.innerHTML=items.map(t=>'<button class="temple '+(current?.id===t.id?'active':'')+'" data-id="'+esc(t.id)+'" aria-pressed="'+String(current?.id===t.id)+'"><div class="thumb" aria-hidden="true"><span class="mini-shrine"></span></div><div class="temple-text"><strong>'+esc(t.name)+'</strong><small>'+esc(t.kind==='location'?'Mapped location':t.city+', '+t.region)+'</small><div class="card-tags"><span class="tag">'+esc(t.kind==='location'?'Unverified':t.period)+'</span><span class="tag deity">'+esc(t.kind==='heritage'?'Historic monument':t.deity||'Unknown')+'</span></div></div></button>').join('')||'<p style="padding:12px;color:#756f61">No matching sites.</p>';
 list.querySelectorAll('.temple').forEach(b=>{const t=locationIndex.get(b.dataset.id);b.onclick=()=>select(t,true);if(t.photos?.[0])mountPhoto(t.photos[0],b.querySelector('.thumb'),true)});
 list.scrollTop=scroll;if(map)map.setItems(items,current);
}
function fitCity(){if(map)map.overview()}
function fitResults(){if(!map)return;const list=visible();if(list.length===1)map.focus(list[0]);else map.overview()}
function changeCity(){
 mapSequence++;osm=[];smartIds=null;$('clearSearch').hidden=true;$('coverage').value='all';$('filter').value='';
 $('loadMap').hidden=!cities[city()];$('loadMap').disabled=!cities[city()]||loadBusy;
 $('mapStatus').textContent=city()==='all'?'All curated locations. Choose a city to load mapped temples.':'Research-backed locations already shown. Load additional OpenStreetMap temples when ready.';
 $('searchStatus').textContent='AI search uses the researched collection, with historical facts as context.';
 current=null;$('preview').hidden=true;$('profile').hidden=true;$('dynasty').value='';$('deity').value='';renderList();map?.setRegion($('state').value);
}
async function loadMap(){
 if(!cities[city()]||loadBusy)return;
 const chosen=city(), pointer=++mapSequence;loadBusy=true;
 $('loadMap').disabled=true;$('mapStatus').textContent='Fetching bounded OpenStreetMap data. No Sarvam credits are used.';
 try{
  const result=await api('/api/map/'+chosen);
  if(pointer!==mapSequence||city()!==chosen)return;
  osm=result.records;
  $('mapStatus').textContent=result.status==='unavailable'?'OpenStreetMap query unavailable; researched sites remain visible. Try again later.':('Showing '+osm.length+' additional mapped locations ('+result.status+').'+(result.limit_reached?' Result limit reached; coverage is partial.':' Coverage is not exhaustive.')+' © OpenStreetMap contributors.');
  renderList();fitCity();
 }catch(e){if(pointer===mapSequence)$('mapStatus').textContent=e.message}
 finally{loadBusy=false;$('loadMap').disabled=!cities[city()]}
}
function recordCard(p){
 const cls=p.type==='Sacred tradition'?'sacred':p.type==='Scriptural reference'?'scripture':p.type==='Festival tradition'?'festival':'';
 return '<article class="record"><span class="label '+cls+'">'+esc(p.type)+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.text)+'</p><a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.id+' · '+p.source)+' ↗</a></article>';
}
// Phone layouts keep cards in document flow, rather than obscuring the atlas.
const mobileLayout=()=>matchMedia('(max-width: 850px)').matches;
function revealOnMobile(el,block='nearest'){
 if(!mobileLayout()||!el||el.hidden||activeView!=='atlas')return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 el.scrollIntoView({block,behavior:reduced?'instant':'smooth'});
}
function select(t,pan){
 if(!t)return;$('previewAudio')?.pause();current=t;templeHistory=[];section='all';step=0;$('profile').hidden=true;document.querySelectorAll('.temple').forEach(b=>{const on=b.dataset.id===t.id;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});map?.setItems(visible(),current);renderPreview(t);
 if(pan&&map){map.focus(t);if(t.kind!=="location"&&!mobileLayout())offerTempleHint(t);requestAnimationFrame(()=>{if(current?.id===t.id)revealOnMobile($('preview'))});}
}
function activateView(view){
 if(view!=='atlas'){hideHint();$('previewAudio')?.pause();$('mapAudio')?.pause();}if(view!=='temple')$('audio')?.pause();activeView=view;$('explore').hidden=view!=='atlas';$('profile').hidden=view!=='temple'&&view!=='compare';$('chronology').hidden=view!=='connections';if(view!=='connections')$('trailAudio')?.pause();$('pageFooter').hidden=view==='atlas';
 document.querySelector('nav a[href="#explore"]').classList.toggle('nav-active',view==='atlas');$('navConnections').classList.toggle('nav-active',view==='connections');
 window.scrollTo({top:0,behavior:'instant'});if(view==='atlas'){document.title='Kshetra — Sacred Geography';requestAnimationFrame(()=>map?.draw())}
}
function route(){
 const hash=location.hash;
 if(hash.startsWith('#temple/')){const id=hash.slice(8);const t=data.find(x=>x.id===id)||locationIndex.get(id);if(t){if(current?.id!==id){current=t;templeHistory=[];section='all';step=0}if(activeView!=='temple'||profileId!==id||$('profile').hidden){activateView('temple');profileId=id;renderProfile();document.title=t.name+' — Kshetra'}return}}
 if(hash.startsWith('#compare/')){const ids=hash.slice(9).split(',').filter(id=>data.some(t=>t.id===id));if(ids.length>=2){renderComparison(ids);return}}
 if(hash==='#connections'){activateView('connections');return}
 const was=activeView;activateView('atlas');profileId=null;if(was!=='atlas'){renderList();if(current&&locationIndex.has(current.id))renderPreview(current);else $('preview').hidden=true;}
}
function openProfile(){if(!current)return;location.hash='temple/'+current.id;route()}
function renderProfile(){
 const t=current;if(!t)return;voiceQuestion=false;
 const back='<div class="breadcrumb"><a href="#explore">← Back to atlas</a><span> / </span><span>'+esc(t.name)+'</span></div>';
 if(t.kind==='location'){
  $('profile').innerHTML=back+'<div class="profile-top"><div><p class="kicker">OPENSTREETMAP · LOCATION ONLY</p><h2>'+esc(t.name)+'</h2><p>Geographic record, not a verified heritage profile.</p></div><a href="'+esc(t.locationSource)+'" target="_blank" rel="noopener">View mapped record ↗</a></div><div class="note">No researched history, deity details, scriptural references or festival dates have been established in Kshetra for this location. The AI guide is disabled rather than inventing information.</div>';return;
 }
 const categories=SECTIONS.filter(([key])=>key==='all'||t.profile.some(p=>p.section===key)||['scriptures','festivals'].includes(key));
 const prompts=[['History','What is the documented history of this temple?'],['Significance','What is the religious and cultural significance of this temple?'],['Sacred story','What sacred traditions or legends are associated with this temple?'],['Special events','What festivals or special events are documented?'],['Architecture','What is unique about the architecture?'],['Scriptures','Are any specific scripture passages verified?']];
 $('profile').innerHTML=back+
 '<div class="temple-page"><aside class="temple-overview"><div class="overview-image"><div class="photo-slot" aria-label="Illustrative placeholder until credited photograph loads"><span class="mini-shrine"></span></div></div><div class="overview-content"><p class="kicker">'+esc(t.city+' · '+t.region)+'</p><h1>'+esc(t.name)+'</h1><div class="profile-meta"><span class="badge">'+esc(t.kind==='heritage'?'Historic monument':t.deity)+'</span><span class="badge unknown">'+esc(t.period)+'</span></div><p class="overview-summary">'+esc(t.summary)+'</p><div class="overview-actions"><button id="listen" class="secondary">▶ Audio tour</button><button id="storyJourney" class="secondary">Story journey</button><button id="profileLens" class="secondary">✧ Kshetra Lens</button></div><details id="sourceDrawer" class="source-drawer"><summary><span>Historical sources</span><span class="source-count">'+t.profile.length+'</span></summary><div class="tabs" role="group" aria-label="Profile sections">'+categories.map(([key,label])=>'<button data-section="'+key+'" class="'+(key===section?'active':'')+'">'+label+'</button>').join('')+'</div><div id="records"></div></details><details class="source-drawer" id="relatedDrawer" hidden><summary>Related heritage</summary><div id="relatedContent"></div></details><a class="location-link" href="'+esc(t.locationSource)+'" target="_blank" rel="noopener">'+esc(t.locationPrecision||'View location source')+' ↗</a></div></aside>'+
 '<section class="ai temple-guide"><div class="temple-guide-head"><div class="guide-icon">✧</div><div><h2>Kshetra Guide</h2><p>Powered by Sarvam AI</p></div><button class="secondary" id="clearChat">New chat</button></div><div class="guide-settings"><div><label for="lang">Language</label><select id="lang">'+LANGS.map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('')+'</select></div><div><label for="answerStyle">Answer style</label><select id="answerStyle"><option value="concise">Quick answer</option><option value="story">Storyteller</option><option value="deep">Historical deep dive</option><option value="simple">Explain simply</option></select></div></div><div class="chat-messages" id="templeMessages" aria-live="polite"><div class="chat-welcome"><div class="guide-icon">✧</div><h3>What would you like to know?</h3><p>Explore the history and traditions of '+esc(t.name)+' in your own language.</p><div class="question-chips">'+prompts.map(([label,q])=>'<button class="secondary" data-question="'+esc(q)+'">'+label+' <span aria-hidden="true">↗</span></button>').join('')+'</div></div></div><div class="guide-composer-wrap"><div class="temple-composer"><input id="question" maxlength="350" aria-label="Ask the temple guide" placeholder="Ask in your own language…"><button id="mic" class="secondary" aria-label="Record question">🎙</button><button id="ask">Ask →</button></div><p id="answer" class="answer" role="status"></p><audio id="audio" controls hidden></audio><p class="guide-disclaimer">Answers use reviewed sources and distinguish history from tradition. <button id="prismHelp" type="button" class="text-button prism-help">How Prism works</button></p><p id="prismHelpText" hidden class="prism-help-text">Ask a question first, then choose <strong>Check with Prism</strong> below the answer. Prism assesses whether the supplied records support the claims; it cannot independently verify history or prove accuracy.</p></div></section></div>';
 if(t.photos?.[0])mountPhoto(t.photos[0],$('profile').querySelector('.photo-slot'));
 $('prismHelp').onclick=()=>{const help=$('prismHelpText');help.hidden=!help.hidden;$('prismHelp').setAttribute('aria-expanded',String(!help.hidden));};$('prismHelp').setAttribute('aria-expanded','false');$('prismHelp').setAttribute('aria-controls','prismHelpText');
 $('lang').value=preferredLang;$('lang').onchange=()=>setLanguage($('lang').value);$('storyJourney').onclick=()=>openStory(t);
 document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{section=b.dataset.section;document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x===b));renderRecords()});
 $('ask').onclick=ask;$('profile').querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{$('question').value=b.dataset.question;ask()});$('listen').onclick=listen;$('mic').onclick=()=>startRecording($('mic'),$('question'),$('answer'),r=>{voiceQuestion=true;if(LANGS.some(([id])=>id===r.language_code))setLanguage(r.language_code)});
 $('question').addEventListener('keydown',e=>{if(e.key==='Enter')ask()});$('question').oninput=()=>voiceQuestion=false;$('profileLens').onclick=()=>openLens(t.id);
 $('clearChat').onclick=()=>{if($('ask').disabled)return;templeHistory=[];$('profile').querySelector('.guide-composer-wrap .followup-chips')?.remove();$('templeMessages').replaceChildren();addBubble($('templeMessages'),'assistant','A fresh conversation. What would you like to explore?');const chips=document.createElement('div');chips.className='question-chips followup-chips';prompts.forEach(([label,q])=>{const b=document.createElement('button');b.className='secondary';b.textContent=label;b.onclick=()=>{$('question').value=q;ask()};chips.append(b)});$('profile').querySelector('.guide-composer-wrap').prepend(chips);$('answer').textContent='';$('audio').pause();$('audio').hidden=true;};
 renderRecords();renderConnections(t);
}
function renderRecords(){
 const t=current;
 let records=t.profile.filter(p=>section==='all'||p.section===section);
 let note='';
 if(section==='scriptures')note=t.scriptureNote||'No specific scripture passage is verified in this profile. This does not mean none exists.';
 if(section==='festivals')note='Festival traditions are not live schedules. Confirm the exact upcoming dates with the temple authority.';
 const diagram=t.reconstruction&&(section==='all'||section==='inscriptions')?'<div class="diagram"><p class="kicker">SHILALIPI · RECORD RECONSTRUCTION</p><h3>The sacred lamp economy</h3><p class="small-muted">Explore the documented relationship in inscription II.64.</p><div id="flow" class="flow"></div><p id="stepText" class="small-muted"></p><div class="step-controls"><button id="prev" class="secondary">Previous</button><a href="'+esc(t.profile.find(p=>p.id===t.reconstruction.source).url)+'" target="_blank" rel="noopener">Original scholarly record ↗</a><button id="next">Next</button></div></div>':'';
 $('records').innerHTML=(note?'<div class="note">'+esc(note)+'</div>':'')+diagram+'<div class="records">'+(records.length?records.map(recordCard).join(''):'<p class="small-muted">No verified records for this section yet.</p>')+'</div>';
 if(activeView==='temple')$('records').querySelectorAll('.record').forEach((card,i)=>{const b=document.createElement('button');b.className='secondary source-ask';b.textContent='✧ Explain this source';b.onclick=()=>{$('question').value='Explain record '+records[i].id+' in context and what it establishes.';ask();if(innerWidth<850)$('templeMessages').scrollIntoView({behavior:'smooth',block:'center'})};card.append(b)});
 if(diagram){$('prev').onclick=()=>{step=Math.max(0,step-1);renderFlow()};$('next').onclick=()=>{step=Math.min(3,step+1);renderFlow()};renderFlow()}
}
function renderFlow(){
 const r=current.reconstruction;
 const descriptions=['A royal donation supplied 69 ewes to the documented arrangement.','An additional 27 ewes were purchased.','The shepherd received a total of 96 ewes.','The endowment was intended to sustain ghee for a sacred lamp. The diagram is a reconstruction of documented relationships.'];
 $('flow').innerHTML='<div class="'+(step===0?'active':'')+'"><strong>'+r.donated+'</strong>Royal gift</div><span>+</span><div class="'+(step===1?'active':'')+'"><strong>'+r.purchased+'</strong>Purchased</div><span>→</span><div class="'+(step===2?'active':'')+'"><strong>'+r.total+'</strong>Assigned</div><div class="lamp '+(step===3?'active':'')+'">Ghee for sacred lamp</div>';
 $('stepText').textContent='Step '+(step+1)+' of 4 · '+descriptions[step];$('prev').disabled=step===0;$('next').disabled=step===3;
}
async function action(button,out,fn){
 if(button.disabled)return;button.disabled=true;out.classList.remove('error');out.textContent='Working… This can take a few moments.';out.setAttribute('aria-busy','true');
 try{await fn(out)}catch(e){out.textContent=e.message;out.classList.add('error')}finally{button.disabled=false;out.removeAttribute('aria-busy')}
}
function renderPrismAssessment(target,r){
 const labels={supported:'Supported by supplied evidence',partial:'Partially supported · review needed',unsupported:'Not supported by supplied evidence'};
 target.textContent='';
 const badge=document.createElement('strong');badge.className='prism-verdict '+r.assessment;badge.textContent='Prism · '+(labels[r.assessment]||'Assessment unavailable');target.append(badge);
 const note=document.createElement('small');note.textContent=r.warning;target.append(note);
 if(r.probabilities){const detail=document.createElement('small');detail.textContent='Model option probabilities: '+Object.entries(r.probabilities).map(([key,v])=>key+' '+Math.round(v*100)+'%').join(' · ');target.append(detail)}
}
function addBubble(target,role,message,sources=[]){
 const box=document.createElement('div');box.className='chat-bubble '+role;box.textContent=message;
 if(sources.length){const refs=document.createElement('div');refs.className='chat-refs';for(const p of sources){const a=document.createElement('a');a.href=p.url;a.target='_blank';a.rel='noopener';a.textContent=p.id+' · '+p.title;refs.append(a)}box.append(refs)}
 target.append(box);target.scrollTop=target.scrollHeight;
}
function ask(){
 const question=$('question').value.trim();if(!question||$('ask').disabled)return;
 const selected=current.id,lang=$('lang').value,out=$('answer'),messages=$('templeMessages'),history=templeHistory.slice(-6),style=$('answerStyle').value,spoken=voiceQuestion;voiceQuestion=false;
 const welcome=messages.querySelector('.chat-welcome');if(welcome){const chips=welcome.querySelector('.question-chips');if(chips){chips.classList.add('followup-chips');$('profile').querySelector('.guide-composer-wrap').prepend(chips)}welcome.remove()}addBubble(messages,'user',question);$('question').value='';
 action($('ask'),out,async()=>{const result=await post('/api/ask',{temple_id:selected,question,language:lang,history,style});if(current?.id!==selected||activeView!=='temple'||!messages.isConnected)return;
 addBubble(messages,'assistant',result.answer,result.sources);out.textContent='';templeHistory.push({role:'user',content:question},{role:'assistant',content:(result.original_answer||result.answer).slice(0,1200)});templeHistory=templeHistory.slice(-6);
 const bubble=messages.lastElementChild,tools=document.createElement('div');appendCitationStatus(bubble,result.citation_integrity);tools.className='answer-tools';
 const trace=document.createElement('small');trace.textContent=[...(spoken?['Saaras v4']:[]),...(result.providers||[result.provider])].join(' → ');tools.append(trace);
 const play=document.createElement('button');play.className='secondary';play.textContent='▶ Listen';play.onclick=()=>action(play,out,async()=>{const spokenText=stripCitations(result.answer).slice(0,1700);const r=await post('/api/speak',{text:spokenText,language:lang});if(!messages.isConnected)return;const audio=$('audio');audio.src='data:audio/wav;base64,'+r.audio;audio.hidden=false;try{await audio.play()}catch{}out.textContent='Bulbul audio ready';});tools.append(play);
 const check=document.createElement('button');check.className='secondary';check.textContent='Check with Prism';check.title='Assess this answer against the reviewed evidence';const assessment=document.createElement('p');assessment.className='assessment';check.onclick=()=>action(check,assessment,async()=>{const r=await post('/api/evidence/check',{temple_id:selected,answer:(result.original_answer||result.answer).slice(0,2000)});renderPrismAssessment(assessment,r);messages.scrollTop=messages.scrollHeight;});tools.append(check,assessment);bubble.append(tools);messages.scrollTop=messages.scrollHeight;
 });
}
function listen(){
 const selected=current.id,out=$('answer'), audio=$('audio');
 action($('listen'),out,async()=>{const x=await post('/api/narrate',{temple_id:selected,language:$('lang').value});if(!audio.isConnected||activeView!=='temple')return;out.textContent='Audio tour ready · Bulbul';audio.src='data:audio/wav;base64,'+x.audio;audio.hidden=false;try{await audio.play()}catch{/* Browser may require manual play. */}});
}
async function startRecording(button,input,out,onTranscript){
 if(button.disabled)return;
 if(!navigator.mediaDevices||!window.MediaRecorder){out.textContent='Microphone requires HTTPS or localhost.';return}
 const old=button.textContent;button.disabled=true;
 let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1}});
  const preferred=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  const rec=new MediaRecorder(stream,preferred?{mimeType:preferred}:undefined),chunks=[];
  button.textContent='Recording…';out.textContent='Speak now (8 seconds).';
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const blob=await new Promise((resolve,reject)=>{rec.onerror=reject;rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType}));rec.start();setTimeout(()=>{if(rec.state==='recording')rec.stop()},8000)});
  stream.getTracks().forEach(t=>t.stop());
  if(!blob.size)throw Error('No audio captured.');
  const form=new FormData();form.append('file',blob,'question.'+(blob.type.includes('mp4')?'mp4':blob.type.includes('ogg')?'ogg':'webm'));
  out.textContent='Transcribing with Saaras…';const x=await api('/api/transcribe',{method:'POST',body:form});if(!input.isConnected)return;input.value=x.transcript;onTranscript?.(x);out.textContent='Transcript ready. Review and submit.';
 }catch(e){out.textContent=e.message}finally{stream?.getTracks().forEach(t=>t.stop());button.disabled=false;button.textContent=old}
}
function appendCitationStatus(target,integrity){
 if(!integrity)return;
 const small=document.createElement('small');small.className='citation-status '+(integrity.status==='cited'?'good':'caution');
 small.textContent=integrity.status==='cited'?integrity.valid_ids.length+' source ID'+(integrity.valid_ids.length===1?'':'s')+' matched':integrity.status==='unknown_ids'?'Unrecognized source ID — review the evidence':'No citations in this answer — may be a statement of uncertainty';
 small.title=integrity.note;target.append(small);
}
async function playMapReply(){
 const item=mapLast;if(!item)return;
 const r=await post('/api/speak',{text:stripCitations(item.text).slice(0,1700),language:item.language});
 if(item!==mapLast||activeView!=='atlas'||$('mapGuide').hidden)return;
 $('mapAudio').src='data:audio/wav;base64,'+r.audio;$('mapAudio').hidden=false;try{await $('mapAudio').play()}catch{}$('searchStatus').textContent='Bulbul narration ready';
}
function smartSearch(){
 const question=$('smartQuery').value.trim();if(!question||$('smartSearch').disabled)return;
 const chosen=$('mapAll').checked?'all':scope(),language=$('mapLang').value,sequence=mapSequence,spoken=mapVoice;mapVoice=false;setLanguage(language);
 $('mapGuide').hidden=false;$('mapAudio').pause();$('mapAudio').hidden=true;addBubble($('mapMessages'),'user',question);$('smartQuery').value='';
 action($('smartSearch'),$('searchStatus'),async out=>{
  const result=await post('/api/atlas/chat',{question,city:chosen,current_id:current?.id||null,language,history:mapHistory.slice(-6)});
  if(sequence!==mapSequence||activeView!=='atlas')return;
  addBubble($('mapMessages'),'assistant',result.answer,result.sources);const bubble=$('mapMessages').lastElementChild;appendCitationStatus(bubble,result.citation_integrity);
  const trace=document.createElement('small');trace.className='provider-trace';trace.textContent=[...(spoken?['Saaras v4']:[]),...(result.providers||[result.provider])].join(' → ');bubble.append(trace);
  mapHistory.push({role:'user',content:question},{role:'assistant',content:(result.original_answer||result.answer).slice(0,1200)});mapHistory=mapHistory.slice(-6);mapLast={text:result.answer,language};$('mapListen').hidden=false;out.textContent='Sarvam 105B · '+result.action;
  if(result.action==='answer'){if($('mapAutoSpeak').checked)await playMapReply();return}
  if(result.action==='overview'){smartIds=null;$('clearSearch').hidden=true;$('coverage').value='all';renderList();map.overview();if($('mapAutoSpeak').checked)await playMapReply();return}
  const targets=data.filter(t=>result.ids.includes(t.id));
  if(targets.some(t=>!selectedCurated().some(x=>x.id===t.id))){
   const regions=[...new Set(targets.map(t=>t.region))];$('state').value=regions.length===1?(Object.keys(REGIONS).find(k=>REGIONS[k]===regions[0])||'all'):'all';stateCities();changeCity();
  }
  if(result.action==='lens'){openLens(result.ids[0]||current?.id);return}
  if(result.action==='timeline'){if(result.ids[0]){select(data.find(t=>t.id===result.ids[0]),true);openProfile();section='history';document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.section===section));renderRecords();if($('sourceDrawer'))$('sourceDrawer').open=true}else{location.hash='connections';route()}return}
  smartIds=new Set(result.ids);$('filter').value='';$('dynasty').value='';$('deity').value='';$('coverage').value='curated';$('clearSearch').hidden=false;
  const first=data.find(t=>smartIds.has(t.id));if(first){select(first,false);renderList();fitResults();if(result.action==='open')openProfile();if(result.action==='compare')showComparison(result.ids)}else{current=null;$('preview').hidden=true;renderList();map.overview()}
  if(result.action==='search'&&$('mapAutoSpeak').checked)await playMapReply();
 });
}
function showComparison(ids){location.hash='compare/'+ids.join(',');route()}
function renderComparison(ids){
 const temples=ids.map(id=>data.find(t=>t.id===id)).filter(Boolean);if(temples.length<2)return;
 activateView('compare');profileId=null;$('profile').innerHTML='<div class="breadcrumb"><a href="#explore">← Back to atlas</a></div><div class="profile-top"><div><p class="kicker">SOURCE-BACKED COMPARISON</p><h2>Compare temples</h2><p>Reviewed evidence side by side. No shared dynasty or historical link is inferred.</p></div></div><div class="compare-grid">'+temples.map(t=>'<div class="record"><h3>'+esc(t.name)+'</h3><p>'+esc(t.period+' · '+t.deity)+'</p>'+t.profile.filter(p=>['history','architecture'].includes(p.section)).slice(0,3).map(recordCard).join('')+'<button data-compare="'+esc(t.id)+'">Read profile</button></div>').join('')+'</div>';
 document.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>{select(data.find(t=>t.id===b.dataset.compare),true);openProfile()});
}
function renderTimeline(){
 let events=data.flatMap(t=>t.profile.filter(p=>Number.isInteger(p.year)).map(p=>({...p,temple:t}))).sort((a,b)=>a.year-b.year);
 const period=$('timelineFilter').value;events=events.filter(e=>period==='all'||(period==='medieval'&&e.year<1500)||(period==='early'&&e.year>=1500&&e.year<1900)||(period==='modern'&&e.year>=1900));$('timelineCount').textContent=events.length+' sourced events';
 $('timeline').innerHTML=events.map(e=>'<button class="event" data-id="'+esc(e.temple.id)+'"><strong>'+e.year+' CE</strong>'+esc(e.title)+'<span>'+esc(e.temple.name)+'</span></button>').join('');
 document.querySelectorAll('.event').forEach(b=>b.onclick=()=>{const t=data.find(x=>x.id===b.dataset.id);goToTemple(t);});
}
(async()=>{
 try{
  [data,cities,trails]=await Promise.all([api('/api/temples'),api('/api/cities'),api('/api/trails')]);
  $('curatedCount').textContent=data.length;$('evidenceCount').textContent=data.reduce((n,t)=>n+t.profile.length,0);
  stateCities();
  try{const s=await api('/api/status');$('accessPanel').hidden=!s.access_required;$('status').textContent=s.key_configured?(s.public_demo?'Sarvam · shared demo':'Sarvam key configured'):'Read-only mode';$('status').title='Local estimated cap: '+s.local_cap+' · not your account balance'}catch{$('status').textContent='Status unavailable'}
  map=new HeritageAtlas($('atlasCanvas'),t=>select(t,true),mode=>{$('mapMode').textContent=mode});document.fonts?.ready.then(()=>map?.draw());
  $('tiltMap').onclick=()=>{const is3d=map.toggle();$('tiltMap').setAttribute('aria-pressed',String(!is3d));$('tiltMap').textContent=is3d?'Top View':'3D View'};
  $('rotateMap').onclick=()=>map.rotate();$('focusMap').onclick=()=>{if(current)map.centerOn(current);else map.overview()};$('resetMap').onclick=()=>{map.overview();$('tiltMap').setAttribute('aria-pressed','false');$('tiltMap').textContent='Top View';$('previewAudio')?.pause();$('preview').hidden=true};$('zoomIn').onclick=()=>map.adjustZoom(1.2);$('zoomOut').onclick=()=>map.adjustZoom(.83);
  $('state').onchange=()=>{stateCities();changeCity()};$('city').onchange=changeCity;$('dynasty').onchange=renderList;$('deity').onchange=renderList;$('coverage').onchange=renderList;$('filter').oninput=renderList;$('loadMap').onclick=loadMap;
  $('mapLang').innerHTML=LANGS.map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');$('mapLang').onchange=()=>preferredLang=$('mapLang').value;
  $('navGuide').onclick=()=>{location.hash='explore';route();$('mapGuide').hidden=false;if(mobileLayout())revealOnMobile($('askDock')||$('smartQuery'));else $('smartQuery').focus();requestAnimationFrame(()=>map?.draw())};$('guideClose').onclick=()=>{$('mapGuide').hidden=true;$('mapAudio').pause();requestAnimationFrame(()=>map?.draw())};$('mapListen').onclick=()=>action($('mapListen'),$('searchStatus'),playMapReply);
  $('smartSearch').onclick=smartSearch;$('smartQuery').onkeydown=e=>{if(e.key==='Enter')smartSearch()};$('smartQuery').oninput=()=>mapVoice=false;
  $('smartMic').onclick=()=>{$('mapGuide').hidden=false;startRecording($('smartMic'),$('smartQuery'),$('searchStatus'),r=>{mapVoice=true;if($('mapMatch').checked&&LANGS.some(([id])=>id===r.language_code)){setLanguage(r.language_code);}})};
  $('clearSearch').onclick=()=>{smartIds=null;$('smartQuery').value='';$('coverage').value='all';$('clearSearch').hidden=true;$('searchStatus').textContent='AI search cleared.';renderList();fitCity()};
  $('timelineFilter').onchange=renderTimeline;setupLens();setupTrails();setupStory();setupLanguage();setupDemo();
  changeCity();renderTimeline();window.addEventListener('hashchange',route);route();if(activeView==='atlas'&&selectedCurated().length)select(selectedCurated().find(t=>t.id==='ramappa')||selectedCurated()[0],false);offerWelcomeDemo();
  const syncMobile=()=>{$('mobileBrowse').hidden=!mobileLayout()};
  syncMobile();const mobileMedia=matchMedia('(max-width: 850px)');mobileMedia.addEventListener?.('change',syncMobile);
  $('mobileBrowse').onclick=()=>{if($('explore').classList.contains('directory-collapsed'))$('collapseDirectory').click();revealOnMobile($('siteDirectory'),'start');};
  $('collapseDirectory').onclick=()=>{const pane=$('explore');const collapsed=pane.classList.toggle('directory-collapsed');$('collapseDirectory').setAttribute('aria-expanded',String(!collapsed));$('collapseDirectory').textContent=collapsed?'›':'‹';requestAnimationFrame(()=>map?.draw());};
  document.querySelectorAll('[data-map-prompt]').forEach(b=>b.onclick=()=>{if(b.dataset.telugu)setLanguage('te-IN');$('smartQuery').value=b.dataset.mapPrompt;smartSearch()});
 }catch(e){$('status').textContent=e.message}
})();

const photoCache=new Map();
const galleryPromise=fetch("/gallery.json").then(r=>r.ok?r.json():{}).catch(()=>({}));
function photoInfo(name){
 if(!photoCache.has(name))photoCache.set(name,(async()=>{
 const gallery=await galleryPromise;const bundled=gallery[name];if(bundled?.local)return {...bundled,url:bundled.local};
 const filename='File:'+name, source='https://commons.wikimedia.org/wiki/'+encodeURIComponent(filename.replaceAll(' ','_'));
 const params=new URLSearchParams({action:'query',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'900',titles:filename,format:'json',origin:'*'});
 const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params);if(!r.ok)throw Error('Photo unavailable');
 const json=await r.json(),info=Object.values(json.query.pages)[0].imageinfo[0],metadata=info.extmetadata;
 const license=metadata.LicenseShortName?.value||'',artist=new DOMParser().parseFromString(metadata.Artist?.value||'','text/html').body.textContent.trim();
 const url=new URL(info.thumburl||info.url);if(url.protocol!=='https:'||!['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname)||!artist||!(/CC BY|CC0|Public domain/i.test(license)))throw Error('Photo license unavailable');
 return {url:url.href,artist,license,source};
 })().catch(()=>null));return photoCache.get(name)
}
async function mountPhoto(name,slot,thumb=false){
 const photo=await photoInfo(name);if(!slot.isConnected)return;if(!photo){if(!thumb){const note=document.createElement('span');note.className='photo-fallback';note.textContent='Illustration · photo unavailable';slot.append(note)}return;}const img=document.createElement('img');img.alt=name.replace(/\.[^.]+$/,'');img.loading='eager';img.title=photo.artist+' · '+photo.license+(photo.changes?' · '+photo.changes:'');img.onload=()=>{if(!slot.isConnected)return;slot.replaceChildren(img);if(!thumb){const a=document.createElement('a');a.className='photo-credit';a.href=photo.source;a.target='_blank';a.rel='noopener';a.textContent=photo.artist+' · '+photo.license+' ↗';a.title=photo.artist+' · '+photo.license+(photo.changes?' · '+photo.changes:'');slot.append(a)}};img.onerror=()=>{if(!thumb&&slot.isConnected){const note=document.createElement('span');note.className='photo-fallback';note.textContent='Illustration · photo unavailable';slot.append(note)}};img.src=photo.url;
}
function renderPreview(t){
 const el=$('preview');el.hidden=false;
 el.innerHTML='<div class="preview-image"><div class="photo-slot" aria-label="Illustrative placeholder until credited photograph loads"><span class="mini-shrine"></span></div><button class="preview-close" aria-label="Close preview">×</button><div class="preview-heading"><h3>'+esc(t.name)+'</h3><p>'+esc(t.city+', '+(t.region||''))+'</p></div></div><div class="preview-body"><div class="card-tags"><span class="tag">'+esc(t.kind==='location'?'Mapped location':t.period)+'</span><span class="tag deity">'+esc(t.kind==='heritage'?'Historic monument':t.deity||'Unknown')+'</span></div><p>'+esc(t.kind==='location'?'Map listing only. Historical details are not verified.':t.summary)+'</p><div class="preview-actions">'+(t.kind!=='location'?'<button id="previewListen" class="secondary"><span class="preview-listen-icon" aria-hidden="true">🔊</span> Listen</button><button id="previewLens" class="secondary" aria-label="Kshetra Lens" title="Kshetra Lens">✧</button>':'')+'<button id="previewRead">Read More →</button></div><p id="previewStatus" class="small-muted" role="status"></p><audio id="previewAudio" controls hidden></audio></div>';
 el.querySelector('.preview-close').onclick=()=>{el.hidden=true;$('previewAudio').pause();map?.draw()};
 $('previewRead').onclick=openProfile;if(t.photos?.[0])mountPhoto(t.photos[0],el.querySelector('.photo-slot'));
 if($('previewLens'))$('previewLens').onclick=()=>openLens(t.id);
 if($('previewListen'))$('previewListen').onclick=()=>{const out=$('previewStatus'),audio=$('previewAudio');action($('previewListen'),out,async()=>{const r=await post('/api/narrate',{temple_id:t.id,language:$('mapLang').value});if(!audio.isConnected||el.hidden||activeView!=='atlas')return;audio.src='data:audio/wav;base64,'+r.audio;audio.hidden=false;out.textContent='Bulbul narration ready';try{await audio.play()}catch{}})};
}
let lensFile=null,lensUrl=null,lensResult=null,lensEpoch=0;
function resetLensResult(){lensEpoch++;lensResult=null;$('lensOutput').innerHTML='';$('listenLens').hidden=true;$('lensAudio').pause();$('lensAudio').hidden=true;$('lensFollowup').hidden=true;$('lensTurns').replaceChildren();$('lensFollowStatus').textContent='';$('lensFollowQuestion').value='';$('lensContextNote').textContent='';}
function updateLensScope(){
 const auto=$('lensTemple').value==='auto';
 $('lensCompareOption').hidden=!auto;
 $('analyseLens').textContent=auto?'Identify & explain →':'Interpret photo →';
 $('lensScopeNote').textContent=auto?'Automatic exploration searches '+data.length+' researched sites. No temple selection is required.':'Use this known site as historical context, not as proof of the image location.';
}
function openLens(id){const value=id&&data.some(t=>t.id===id)?id:'auto';if($('lensTemple').value!==value){$('lensTemple').value=value;resetLensResult()}$('lensLanguage').value=preferredLang;updateLensScope();if(!$('lensDialog').open)$('lensDialog').showModal()}
function chooseLensContext(id){
 if(!lensResult)return;
 lensEpoch++;lensResult={...lensResult,templeId:id};$('lensContext').value=id;$('lensTurns').replaceChildren();$('lensFollowStatus').textContent='';$('lensFollowQuestion').value='';
 const t=data.find(x=>x.id===id);$('lensContextNote').textContent=t?'Explaining this photo using '+t.name+' records as context. The location is not confirmed.':'General visual explanation only · no site selected.';
 $('lensOutput').querySelectorAll('[data-use-context]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.useContext===id));b.textContent=b.dataset.useContext===id?'Context selected':'Use as context'});
}
function renderLensResult(r){
 const output=$('lensOutput');
 if(r.mode==='auto'){
  output.innerHTML='<article class="record lens-visual"><span class="label">Visual reading · AI interpretation</span><h3>What the photo may show</h3><p>'+esc(r.observation)+'</p></article><div class="lens-match-title"><h3>'+(r.matches.length?'Possible heritage matches':'Location not established')+'</h3><span class="small-muted">'+esc(r.catalog_size)+' researched sites · '+esc(r.artifact_count||0)+' detailed artifacts</span></div><p class="small-muted">'+esc(r.context)+'</p>'+r.matches.map(m=>'<article class="lens-match-card"><div class="lens-match-photo photo-slot" aria-label="Site overview photograph, not an artifact match"><span class="mini-shrine"></span></div><div class="lens-match-body"><span class="label">'+(m.photo_similarity==='different'?'Text candidate · visual differences':m.photo_similarity==='distinctive'?'Distinctive photo similarities':m.artifact?'Documented artifact clues':m.match_basis==='photo_comparison'?'Photo comparison · possible match':'Possible catalog match')+'</span><h4>'+esc(m.artifact||m.name)+'</h4>'+(m.artifact?'<p><strong>'+esc(m.name)+'</strong></p>':'')+'<p class="small-muted">'+esc(m.city+' · '+m.region)+'</p><p>'+esc(m.reason)+(m.translation_unavailable?' <small>(English fallback)</small>':'')+'</p>'+(m.reference_url?'<a class="lens-reference" href="'+esc(m.reference_url)+'" target="_blank" rel="noopener">Compare source illustration · '+esc(m.reference_label)+' ↗</a>':'')+'<details><summary>Supporting records ('+m.sources.length+')</summary>'+m.sources.map(p=>'<div class="lens-match-source"><a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.id+' · '+p.title)+' ↗</a><p>'+esc(p.text)+'</p></div>').join('')+'</details><div class="lens-match-actions"><button class="secondary" data-use-context="'+esc(m.site_id)+'" aria-pressed="false">Use as context</button><button class="secondary" data-open-site="'+esc(m.site_id)+'">View site →</button></div></div></article>').join('')+'<p class="note">'+esc(r.warning)+'</p>';
  if(r.photo_comparison){
   const pc=r.photo_comparison,section=document.createElement('details');section.className='lens-photo-comparison';section.open=!r.matches.length;
   const labels={distinctive:'Distinctive similarities',general:'Shared subject',different:'Visible differences',unclear:'Unclear'};
   section.innerHTML='<summary>'+ (pc.status==='compared'?'Compare '+pc.references.length+' reference photos · Gemma 4':'Reference comparison unavailable') +'</summary><p class="small-muted">'+esc(pc.note)+'</p><div class="lens-reference-grid">'+pc.references.map(ref=>'<article class="lens-reference-item"><img src="'+esc(ref.photo.local)+'" alt="'+esc(ref.subject+' at '+ref.name)+'"><div><strong>'+esc(ref.name)+'</strong><p>'+esc(labels[ref.similarity]||ref.subject)+'</p>'+(ref.reason?'<p>'+esc(ref.reason)+(ref.translation_unavailable?' <small>(English fallback)</small>':'')+'</p>':'')+'<a href="'+esc(ref.photo.source)+'" target="_blank" rel="noopener">'+esc(ref.photo.artist+' · '+ref.photo.license)+' ↗</a><small>Resized photo</small></div></article>').join('')+'</div>';
   output.querySelector('.lens-match-title').after(section);
  }
  output.querySelectorAll('[data-use-context]').forEach(b=>{const t=data.find(x=>x.id===b.dataset.useContext);const slot=b.closest('.lens-match-card').querySelector('.photo-slot');const ref=r.photo_comparison?.references.find(ref=>ref.site_id===b.dataset.useContext);if(ref?.file){slot.setAttribute('aria-label','Attributed reference photo, not confirmed match');mountPhoto(ref.file,slot)}else if(t?.photos?.[0])mountPhoto(t.photos[0],slot);b.onclick=()=>{chooseLensContext(b.dataset.useContext);$('lensFollowQuestion').focus()}});
  output.querySelectorAll('[data-open-site]').forEach(b=>b.onclick=()=>{$('lensDialog').close();goToTemple(data.find(t=>t.id===b.dataset.openSite))});
 }else{
  output.innerHTML='<article class="record lens-visual"><span class="label">Visual reading · unverified</span><h3>What the photo shows</h3><p>'+esc(r.observation)+'</p></article><article class="record"><span class="label">Reviewed-source context</span><p>'+esc(r.context)+'</p>'+r.sources.map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.id+' · '+p.title)+' ↗</a>').join('<br>')+'</article><p class="note">'+esc(r.warning)+'</p>';appendCitationStatus(output,r.citation_integrity);
 }
 $('listenLens').hidden=false;$('lensFollowup').hidden=false;chooseLensContext(lensResult.templeId);
}
function setupLens(){
 const options='<option value="auto">Not sure — identify automatically</option>'+data.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');
 $('lensTemple').innerHTML=options;$('lensContext').innerHTML=options;$('lensLanguage').innerHTML=LANGS.map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');
 $('navLens').onclick=()=>openLens();$('closeLens').onclick=()=>$('lensDialog').close();$('lensDialog').onclose=()=>{$('lensAudio').pause();lensEpoch++;sampleEpoch++};
 document.querySelectorAll('[data-lens-sample]').forEach(b=>b.onclick=()=>loadLensSample(b.dataset.lensSample));
 $('lensTemple').onchange=()=>{resetLensResult();updateLensScope()};$('lensContext').onchange=()=>chooseLensContext($('lensContext').value);
 document.querySelectorAll('[data-lens-prompt]').forEach(b=>b.onclick=()=>{$('lensQuestion').value=b.dataset.lensPrompt;});
 for(const input of [$('lensFile'),$('lensCamera')])input.onchange=()=>{const file=input.files[0];if(!file)return;sampleEpoch++;$('lensSampleCredit').hidden=true;if(file.size>8000000){$('lensClearPhoto').click();$('lensStatus').textContent='Choose a photo under 8 MB.';return}lensFile=file;if(lensUrl)URL.revokeObjectURL(lensUrl);lensUrl=URL.createObjectURL(file);$('lensPreview').src=lensUrl;$('lensPreview').hidden=false;$('lensPlaceholder').hidden=true;$('lensClearPhoto').hidden=false;$('lensPermission').checked=false;resetLensResult();$('lensStatus').textContent='Photo ready. Confirm permission and select Identify & explain.';};
 $('lensClearPhoto').onclick=()=>{sampleEpoch++;$('lensSampleCredit').hidden=true;if(lensUrl)URL.revokeObjectURL(lensUrl);lensUrl=null;lensFile=null;$('lensFile').value='';$('lensCamera').value='';$('lensPreview').removeAttribute('src');$('lensPreview').hidden=true;$('lensPlaceholder').hidden=false;$('lensClearPhoto').hidden=true;$('lensPermission').checked=false;resetLensResult();$('lensStatus').textContent='Upload a photo to begin.';};
 $('analyseLens').onclick=async()=>{
  const out=$('lensStatus');if(!lensFile){out.textContent='Select a photo first.';return}if(!$('lensPermission').checked){out.textContent='Please confirm photo permission.';return}
  if(lensFile.size>8000000){out.textContent='Choose a photo under 8 MB.';return}
  resetLensResult();const request=lensEpoch,templeId=$('lensTemple').value;
  const f=new FormData();f.append('file',lensFile);f.append('temple_id',templeId);f.append('language',$('lensLanguage').value);f.append('question',$('lensQuestion').value.trim()||'What does this photo show? Explain recognizable heritage details and possible identity clues.');f.append('permission','true');f.append('compare_photos',String(templeId==='auto'&&$('lensComparePhotos').checked));
  await action($('analyseLens'),out,async()=>{out.textContent=templeId==='auto'?'Reading the photo and comparing clues with the heritage catalog…':'Reading the photo and retrieving reviewed historical context…';const r=await api('/api/lens',{method:'POST',body:f});if(request!==lensEpoch||!$('lensDialog').open)return;lensResult={...r,templeId};out.textContent=r.providers.join(' → ');renderLensResult(r);if(mobileLayout())$('lensStatus').scrollIntoView({block:'start',behavior:'instant'});});
 };
 $('listenLens').onclick=()=>{const r=lensResult;if(!r)return;const details=r.mode==='auto'?(r.matches.length?' '+r.matches.filter(m=>!m.translation_unavailable).map(m=>m.name+': '+m.reason).join(' '):''):' '+r.context;action($('listenLens'),$('lensStatus'),async()=>{const x=await post('/api/speak',{text:stripCitations(r.observation+details).slice(0,1700),language:r.language});if(r!==lensResult||!$('lensDialog').open)return;$('lensAudio').src='data:audio/wav;base64,'+x.audio;$('lensAudio').hidden=false;$('lensStatus').textContent='Bulbul narration ready';try{await $('lensAudio').play()}catch{}})};
 const follow=()=>{const base=lensResult,question=$('lensFollowQuestion').value.trim();if(!base||!question||$('lensFollowAsk').disabled)return;const request=lensEpoch,lang=$('lensLanguage').value;addBubble($('lensTurns'),'user',question);$('lensFollowQuestion').value='';action($('lensFollowAsk'),$('lensFollowStatus'),async()=>{const r=await post('/api/lens/followup',{temple_id:base.templeId,observation:base.original_observation,question,language:lang});if(request!==lensEpoch||!$('lensDialog').open)return;addBubble($('lensTurns'),'assistant',r.answer,r.sources);if(base.templeId!=='auto')appendCitationStatus($('lensTurns').lastElementChild,r.citation_integrity);$('lensFollowStatus').textContent=r.providers.join(' → ')+' · Photo not resent.'})};
 $('lensFollowAsk').onclick=follow;$('lensFollowQuestion').onkeydown=e=>{if(e.key==='Enter')follow()};updateLensScope();
}

let storySite=null,storyResult=null,storyIndex=0,storyEpoch=0;
function openStory(t){
 storySite=t;storyResult=null;storyEpoch++;$('storyName').textContent=t.name;$('storyLang').value=preferredLang;$('storyContent').hidden=true;$('storyAudio').pause();$('storyAudio').hidden=true;$('storyStatus').textContent='Generate a journey to begin. Audio is created only when you choose Listen.';$('storyDialog').showModal();
}
function showStoryChapter(index){
 if(!storyResult)return;storyIndex=index;$('storyAudio').pause();$('storyAudio').hidden=true;
 const c=storyResult.chapters[index];$('storyProgress').textContent='Chapter '+(index+1)+' of '+storyResult.chapters.length;$('storyTitle').textContent=c.title;$('storyNarration').textContent=c.narration;$('storySources').innerHTML=c.sources.map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.id+' · '+p.type+' · '+p.title)+' ↗</a>').join('');
 $('storyPrev').disabled=index===0;$('storyNext').disabled=index===storyResult.chapters.length-1;
 $('storySteps').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
}
function setupStory(){
 $('storyLang').innerHTML=LANGS.map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');
 $('closeStory').onclick=()=>$('storyDialog').close();$('storyDialog').onclose=()=>{$('storyAudio').pause();storyEpoch++};
 $('generateStory').onclick=()=>{if(!storySite)return;const request=++storyEpoch,t=storySite,lang=$('storyLang').value;storyResult=null;$('storyContent').hidden=true;$('storyAudio').pause();action($('generateStory'),$('storyStatus'),async()=>{const r=await post('/api/story',{temple_id:t.id,language:lang});if(request!==storyEpoch||!$('storyDialog').open)return;storyResult=r;$('storyContent').hidden=false;$('storyStatus').textContent=r.providers.join(' → ');$('storyNote').textContent=r.note;$('storySteps').innerHTML=r.chapters.map((c,i)=>'<button class="secondary" data-step="'+i+'">'+esc((i+1)+'. '+c.title)+'</button>').join('');$('storySteps').querySelectorAll('button').forEach(b=>b.onclick=()=>showStoryChapter(Number(b.dataset.step)));const previous=$('storyContent').querySelector('.story-photo'),slot=previous.cloneNode(false);previous.replaceWith(slot);slot.innerHTML='<span class="mini-shrine"></span>';if(t.photos?.[0])mountPhoto(t.photos[0],slot);showStoryChapter(0)})};
 $('storyPrev').onclick=()=>showStoryChapter(storyIndex-1);$('storyNext').onclick=()=>showStoryChapter(storyIndex+1);
 $('storyListen').onclick=()=>{if(!storyResult)return;const r=storyResult,i=storyIndex;action($('storyListen'),$('storyStatus'),async()=>{const a=await post('/api/speak',{text:stripCitations(r.chapters[i].narration).slice(0,1700),language:r.language});if(r!==storyResult||i!==storyIndex||!$('storyDialog').open)return;$('storyAudio').src='data:audio/wav;base64,'+a.audio;$('storyAudio').hidden=false;$('storyStatus').textContent='Bulbul narration ready';try{await $('storyAudio').play()}catch{}})};
}

function renderConnections(t){
 const groups=trails.filter(x=>x.ids.includes(t.id));if(!groups.length||!$('relatedDrawer'))return;
 $('relatedDrawer').hidden=false;
 $('relatedContent').innerHTML=groups.map(g=>'<button class="related-link secondary" data-trail="'+esc(g.id)+'">'+esc(g.name)+' →</button>').join('');
 $('relatedContent').querySelectorAll('[data-trail]').forEach(b=>b.onclick=()=>{chooseTrail(b.dataset.trail);location.hash='connections';route()});
}
let activeTrail=null,trailResult=null,trailEpoch=0;
function chooseTrail(id){
 const trail=trails.find(t=>t.id===id);if(!trail)return;activeTrail=trail;trailEpoch++;trailResult=null;
 $('trailAudio').pause();$('trailAudio').hidden=true;$('trailActions').hidden=true;$('trailReviewOutput').textContent='';$('trailStatus').textContent='';$('trailQuestion').value='';$('trailOutput').innerHTML='';
 $('trailPicker').innerHTML=trails.map(t=>'<button class="trail-choice '+(t.id===id?'selected':'')+'" data-id="'+esc(t.id)+'" aria-pressed="'+(t.id===id)+'"><span>'+esc(t.subtitle)+'</span><strong>'+esc(t.name)+'</strong><small>'+t.ids.length+' sites</small></button>').join('');
 $('trailPicker').querySelectorAll('button').forEach(b=>b.onclick=()=>chooseTrail(b.dataset.id));
 $('trailIntro').innerHTML='<h3>'+esc(trail.name)+'</h3><p>'+esc(trail.description)+'</p>';
 $('trailSites').innerHTML=trail.ids.map(id=>{const t=data.find(x=>x.id===id);return '<article class="trail-site" data-id="'+esc(id)+'"><div class="photo-slot"><span class="mini-shrine"></span></div><div class="trail-site-copy"><span class="small-muted">'+esc(t.city+' · '+t.period)+'</span><h4>'+esc(t.name)+'</h4><p>'+esc(t.summary)+'</p><button class="secondary">Read More →</button></div></article>'}).join('');
 $('trailSites').querySelectorAll('.trail-site').forEach(c=>{const t=data.find(x=>x.id===c.dataset.id);c.querySelector('button').onclick=()=>goToTemple(t);if(t.photos?.[0])mountPhoto(t.photos[0],c.querySelector('.photo-slot'))});
 $('trailPrompts').innerHTML=trail.prompts.map(q=>'<button class="secondary" data-question="'+esc(q)+'">'+esc(q)+'</button>').join('');
 $('trailPrompts').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('trailQuestion').value=b.dataset.question;$('trailQuestion').focus()});
}
async function askTrail(){
 if(!activeTrail||!$('trailQuestion').value.trim()||$('trailAsk').disabled)return;
 const request=++trailEpoch,trail=activeTrail.id,language=$('trailLang').value,question=$('trailQuestion').value.trim();
 trailResult=null;$('trailActions').hidden=true;$('trailAudio').pause();$('trailAudio').hidden=true;$('trailReviewOutput').textContent='';$('trailOutput').innerHTML='';
 await action($('trailAsk'),$('trailStatus'),async()=>{
  $('trailStatus').textContent='Comparing reviewed records…';
  const r=await post('/api/trail',{trail_id:trail,question,language});if(request!==trailEpoch)return;
  trailResult={...r,trail};$('trailStatus').textContent=r.providers.join(' + ')+' · '+r.evidence_count+' records supplied';
  $('trailOutput').innerHTML='<div class="trail-answer"><strong>'+esc(question)+'</strong><p>'+esc(r.answer)+'</p><div class="answerSources">'+(r.sources.length?r.sources.map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.id+' · '+p.site+' · '+p.title)+' ↗</a>').join(''):'<p class="small-muted">No record IDs cited. Check the evidence before relying on this answer.</p>')+'</div>'+(r.citation_warning?'<p class="note">Some citations are missing or outside this collection. Review the sources before relying on the answer.</p>':'')+'</div>';
  $('trailActions').hidden=false;
 });
}
function setupTrails(){
 $('trailLang').innerHTML=LANGS.map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');
 $('trailAsk').onclick=askTrail;$('trailQuestion').onkeydown=e=>{if(e.key==='Enter')askTrail()};$('trailMic').onclick=()=>startRecording($('trailMic'),$('trailQuestion'),$('trailStatus'),r=>{if(LANGS.some(([id])=>id===r.language_code))setLanguage(r.language_code)});
 $('trailListen').onclick=()=>{if(!trailResult)return;const r=trailResult;action($('trailListen'),$('trailStatus'),async()=>{const a=await post('/api/speak',{text:stripCitations(r.answer).slice(0,1700),language:r.language});if(trailResult!==r)return;$('trailAudio').src='data:audio/wav;base64,'+a.audio;$('trailAudio').hidden=false;try{await $('trailAudio').play()}catch{}$('trailStatus').textContent='Bulbul narration ready'})};
 $('trailReview').onclick=()=>{if(!trailResult)return;const r=trailResult;action($('trailReview'),$('trailReviewOutput'),async()=>{const a=await post('/api/trail/review',{trail_id:r.trail,answer:r.original_answer.slice(0,2000)});if(trailResult!==r)return;renderPrismAssessment($('trailReviewOutput'),a)})};
 if(trails.length)chooseTrail(trails[0].id);
}

// V13 guided discovery. This state reflects returned outputs, never assumed connectivity.
const DEMO_PRODUCTS=[["Token Factory","Gemma 4 · image understanding"],["Sarvam 105B","Historical reasoning and map actions"],["Saaras","Voice recognition"],["Sarvam Translate","Regional-language responses"],["Bulbul","Spoken heritage stories"],["Sarvam Prism","Evidence support assessment"]];
const demoOutputs=new Set();
let sampleEpoch=0,hintTimer=null,hintHandler=null,welcomeShown=false;
function recordDemoOutput(url,r){
 if(!r||typeof r!=="object")return;
 const p=[...(Array.isArray(r.providers)?r.providers:[]),r.provider||""].filter(x=>typeof x==="string");
 if(url==="/api/lens"&&r.observation)demoOutputs.add("Token Factory");
 if(p.some(x=>x.includes("105B"))&&url.startsWith("/api/"))demoOutputs.add("Sarvam 105B");
 if(p.some(x=>x.includes("Translate")))demoOutputs.add("Sarvam Translate");
 if(p.some(x=>x.includes("Saaras"))&&r.transcript)demoOutputs.add("Saaras");
 if(p.some(x=>x.includes("Bulbul"))&&r.audio)demoOutputs.add("Bulbul");
 if(p.includes("Sarvam Prism")&&["supported","partial","unsupported"].includes(r.assessment))demoOutputs.add("Sarvam Prism");
 if($("demoServices"))renderDemoServices();
}
function renderDemoServices(){
 $("demoProgress").textContent=demoOutputs.size?demoOutputs.size+"/"+DEMO_PRODUCTS.length+" outputs received":DEMO_PRODUCTS.length+" integrations";
 $("demoServices").innerHTML=DEMO_PRODUCTS.map(([name,desc])=>'<li><span><strong>'+esc(name)+'</strong><small>'+esc(desc)+'</small></span><span class="demo-service-state '+(demoOutputs.has(name)?'received':'')+'">'+(demoOutputs.has(name)?'Output received':'Not tried')+'</span></li>').join("");
}
function seenHint(key){try{return localStorage.getItem("kshetra-v15-"+key)==="1"}catch{return false}}
function markHint(key){try{localStorage.setItem("kshetra-v15-"+key,"1")}catch{}}
function hideHint(){clearTimeout(hintTimer);$("discoveryHint").hidden=true;hintHandler=null}
function showHint(key,title,text,action,fn){
 if(seenHint(key)||!$("discoveryHint").hidden||document.querySelector("dialog[open]"))return;
 markHint(key);$("hintTitle").textContent=title;$("hintText").textContent=text;$("hintAction").textContent=action;hintHandler=fn;$("discoveryHint").hidden=false;
 clearTimeout(hintTimer);hintTimer=setTimeout(hideHint,14000);
}
function offerTempleHint(t){
 if(activeView!=="atlas"||!t||!$("demoDialog")||!seenHint("welcome"))return;
 showHint("temple","Explore in your language","Open the temple guide for source-backed history and audio.", "Open guide",()=>{goToTemple(t)});
}
function showDemo(){hideHint();renderDemoServices();$("demoApiStatus").textContent=$("status").textContent;if(!$("demoDialog").open)$("demoDialog").showModal();welcomeShown=true;markHint("welcome-v19");markHint("welcome")}
function offerWelcomeDemo(){
 // Only the first visit to the atlas, never each navigation or reload.
 // No paid requests are triggered by opening the guide.
 if(activeView!=="atlas"||welcomeShown||seenHint("welcome-v19")||document.querySelector("dialog[open]"))return;
 showDemo();
}
function setupDemo(){
 $("navDemo").onclick=showDemo;$("atlasPowered").onclick=showDemo;$("closeDemo").onclick=()=>$("demoDialog").close();
 $("demoExplore").onclick=()=>{$("demoDialog").close();if(activeView!=="atlas"){location.hash="explore";route()}};
 $("hintClose").onclick=hideHint;$("hintAction").onclick=()=>{const fn=hintHandler;hideHint();fn?.()};
 renderDemoServices();
 document.querySelectorAll("[data-demo-action]").forEach(b=>b.onclick=()=>runDemoAction(b.dataset.demoAction));

}
function runDemoAction(step){
 $("demoDialog").close();hideHint();
 const t=data.find(t=>t.id==="ramappa");
 if(step==="lens"){openLens();loadLensSample("nandi");return}
 if(step==="map"){$("navGuide").click();setLanguage("en-IN");$("smartQuery").value="Show Shiva temples in Telangana";$("searchStatus").textContent="Press Explore, or record your own question.";return}
 if(step==="telugu"&&t){goToTemple(t);setLanguage("te-IN");$("question").value="రామప్ప ఆలయం ప్రత్యేకత ఏమిటి?";if(!mobileLayout())$("question").focus();return}
 if(step==="prism"&&t){goToTemple(t);setLanguage("en-IN");$("question").value="Why does Ramappa Temple use lightweight bricks in its roof?";$("answer").textContent="Press Ask, then select Check with Prism below the answer to assess its historical support."; if(!mobileLayout())$("question").focus();return}
 if(step==="story"&&t){goToTemple(t);openStory(t);return}
 if(step==="trail"){location.hash="connections";route();const trail=trails.find(t=>t.id==="kakatiya");if(trail){chooseTrail(trail.id);$("trailQuestion").value="What connects these sites?"}return}
}
async function loadLensSample(kind){
 const name=kind==="dancer"?"Madanika Sculptures at Ramappa Temple, Palampet, Telangana.png":"Nandi Bull Lepakshi.jpg";
 const request=++sampleEpoch;resetLensResult();$("lensSampleCredit").hidden=true;$("lensPermission").checked=false;lensFile=null;if(lensUrl)URL.revokeObjectURL(lensUrl);lensUrl=null;$("lensPreview").hidden=true;$("lensPlaceholder").hidden=false;$("lensClearPhoto").hidden=true;
 const out=$("lensStatus");out.textContent="Loading attributed sample photo…";
 try{
  const item=(await galleryPromise)[name];if(!item?.local)throw Error("Sample not available");
  const response=await fetch(item.local);if(!response.ok)throw Error("Sample not available");
  const blob=await response.blob();if(request!==sampleEpoch||!$("lensDialog").open)return;
  if(lensUrl)URL.revokeObjectURL(lensUrl);
  lensFile=new File([blob],"heritage-sample.jpg",{type:"image/jpeg"});lensUrl=URL.createObjectURL(lensFile);
  $("lensFile").value="";$("lensCamera").value="";$("lensPreview").src=lensUrl;$("lensPreview").hidden=false;$("lensPlaceholder").hidden=true;$("lensClearPhoto").hidden=false;
  $("lensTemple").value="auto";$("lensQuestion").value="";$("lensComparePhotos").checked=true;updateLensScope();
  const credit=$("lensSampleCredit");credit.hidden=false;credit.textContent="Curated demonstration photo · ";const link=document.createElement("a");link.href=item.source;link.target="_blank";link.rel="noopener";link.textContent=item.artist+" · "+item.license+" ↗";credit.append(link);
  out.textContent="Sample ready. Confirm permission and press Identify & explain. Compare the visual clues before choosing a site as context.";
 }catch(e){if(request===sampleEpoch){out.textContent="Sample unavailable. You can still upload a photo.";}}
}
