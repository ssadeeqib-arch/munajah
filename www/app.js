const VERSION='1.2';
const $=s=>document.querySelector(s),view=$('#view'),top_=$('#top'),sheet=$('#sheet');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const native=window.Capacitor?.Plugins?.Voice;
let D,I,byId={},folders=load('folders',{Favourites:[]}),stack=[['home']];
const COL=['#f5832a','#4f46e5','#0891b2','#7c3aed','#db2777','#dc2626','#059669','#64748b','#0284c7','#b45309','#c026d3','#65a30d','#0f766e'];
const ICON=['🌅','🌙','💧','🤲','🏡','🛡️','👨‍👩‍👧','🕊️','🌧️','✈️','🕋','✨','🤲'];
const gc=g=>COL[D.groups.indexOf(g)]||'#6a3df0';
document.documentElement.style.setProperty('--fs',load('fs',1));

function card(d){const fav=Object.values(folders).some(f=>f.includes(d.id));
 const refs=d.refs.map(([i,full])=>{const r=D.refs[i];return `<details><summary>${esc(r.b)} · ${esc(r.c)}${full?'':' (similar wording)'}</summary><div class="ar">${esc(r.ar)}</div><p>${esc(r.en)}</p></details>`}).join('');
 return `<article class="card" style="--c:${gc(d.g)}" id="c-${d.id}"><div class="tag">${esc(d.cat)}${d.n>1?` · ${d.n} times`:''}</div>
 <div class="ar">${esc(d.ar.replace(/\(\(|\)\)/g,''))}</div>${d.en?`<p class="en">${d.src=='Hisn al-Muslim'?'':'<b>Full narration:</b> '}${esc(d.en)}</p>`:''}${d.tr?`<p class="tr">${esc(d.tr)}</p>`:''}
 <div class="acts"><button class="btn main" data-play="${d.id}">${playLabel(d.id,d.audio)}</button><button class="btn" data-fav="${d.id}">${fav?'★ Saved':'☆ Save'}</button></div>
 <details><summary>Source: ${esc(d.src)}${d.quran?' · Qur’anic text':''}</summary>${d.note?`<p class="ar">${esc(d.note)}</p>`:''}</details>
 ${refs?`<p class="tag" style="margin-top:8px">Wording also found in</p>${refs}`:(d.quran||d.src!='Hisn al-Muslim')?'':'<p class="warn">Hadith reference not yet verified</p>'}</article>`}

function head(t,sub,c){document.body.style.setProperty('--c',c||'#6a3df0');top_.innerHTML=(stack.length>1?'<button class="back" data-back>‹ Back</button>':'')+`<h1>${esc(t)}</h1><p>${esc(sub)}</p>`}
const row=(go,a,t,b)=>`<button class="row" data-go="${go}" data-a="${esc(a)}"><b>${esc(t)}</b><small>${esc(b)}</small></button>`;
const count=(n,w)=>`${n} ${w}${n==1?'':'s'}`;
const V={
 home(){head('Munajah','Du’as from the Qur’an and Sunnah, offline');view.innerHTML=getAudio()+'<div class="grid">'+D.groups.map((g,i)=>`<button class="tile" style="--c:${COL[i]}" data-go="group" data-a="${esc(g)}"><span>${ICON[i]}</span><b>${esc(g)}</b><small>${count(D.duas.filter(d=>d.g==g).length,'du’a')}</small></button>`).join('')+'</div>'},
 group(g){head(g,'Choose an occasion',gc(g));const m={};D.duas.filter(d=>d.g==g).forEach(d=>m[d.cat]=(m[d.cat]||0)+1);view.innerHTML=Object.entries(m).map(([c,n])=>row('cat',g+'|'+c,c,n)).join('')},
 cat(a){const [g,c]=a.split('|');head(c,g,gc(g));view.innerHTML=D.duas.filter(d=>d.g==g&&d.cat==c).map(card).join('')},
 find(){head('Find a du’a','Recite it, or type a few words');view.innerHTML=`<button class="mic" id="mic">🎙</button><p class="hint" id="heard">Tap and recite in Arabic</p><input id="q" placeholder="Type Arabic or English"><div id="res"></div>`},
 folders(){head('My folders','Your saved du’as','#db2777');view.innerHTML=Object.entries(folders).map(([n,l])=>row('folder',n,'📁 '+n,count(l.length,'du’a'))).join('')+'<button class="btn main" id="newf">+ New folder</button>'},
 folder(n){head(n,count(folders[n].length,'du’a'),'#db2777');view.innerHTML=(folders[n].map(i=>byId[i]).filter(Boolean).map(card).join('')||'<p class="hint">Nothing here yet. Tap ☆ Save on any du’a.</p>')+(n=='Favourites'?'':`<button class="btn" id="delf" data-a="${esc(n)}">Delete this folder</button>`)},
 names(){head('99 Names of Allah','Al-Asma’ al-Husna','#059669');view.innerHTML=`<div class="card"><small>That Allah has ninety-nine names is reported by al-Bukhari and Muslim. This listing comes from al-Tirmidhi’s narration, which he graded gharib; many scholars hold the list itself is not firmly established from the Prophet ﷺ.</small></div>`+D.names.map((x,i)=>`<div class="card name" style="--c:${COL[i%12]}"><div><b>${i+1}. ${esc(x.tr)}</b><br>${esc(x.en)}<br><button class="btn" data-say="${i}">${playLabel('n'+i)}</button></div><div class="ar">${esc(x.ar)}</div></div>`).join('')},
 about(){head('Settings','Version '+VERSION,'#4f46e5');view.innerHTML=getAudio()+(native?'<div class="card"><b>Updates</b><p>You have version '+VERSION+'. Get the latest only when told there is one.</p><div class="acts"><button class="btn main" id="upd">Get latest version</button></div></div>':'')+`<div class="card"><b>Arabic text size</b><div class="acts"><button class="btn" data-fs="-1">A−</button><button class="btn" data-fs="1">A+</button></div></div>
 <div class="card"><b>About the sources</b><p>Hisn al-Muslim text: rn0x/Adhkar-json. English: Islamic-Pro-azkar-API. Recitation: Hamad Al-Duraihim. Hadith texts: AhmedBaset/hadith-json. References are matched by wording, not copied from the printed footnotes. Please verify with a scholar anything you are unsure of.</p></div>`}
};
function show(keep){const [v,a]=stack.at(-1),y=scrollY;V[v](a);scrollTo(0,keep?y:0);
 $('#tabs').innerHTML=[['home','🏠','Du’as'],['find','🎙','Find'],['folders','📁','Folders'],['names','✨','99 Names'],['about','⚙️','Settings']].map(([k,i,t])=>`<button class="${stack[0][0]==k?'on':''}" data-tab="${k}"><span>${i}</span>${t}</button>`).join('')}
function back(){if(sheet.open){sheet.close();return true}if(stack.length>1){stack.pop();show();return true}return false}

// ---- recitations kept on the phone
let files=[],audioDir='',missing=0,busy=false,dl='';
function getAudio(){if(!native||!missing)return'';return `<div class="card"><b>Get the recitations</b><p>${missing} of ${files.length} still to download (up to 116 MB, once). Finished files are kept if the connection drops.</p><div class="acts"><button class="btn main" id="dl">${busy?'Stop':'Download'}</button></div><p class="tag" id="dlp">${esc(dl)}</p></div>`}
const refresh=()=>{if(['home','about'].includes(stack.at(-1)[0]))show(true)};
async function audioCheck(){if(!native)return;const r=await native.audioStatus({files});audioDir=r.dir;missing=r.missing;busy=r.busy;refresh()}
async function download(){if(busy)return native.stopDownloading();busy=true;dl='Starting…';refresh();
 try{await native.download({files});dl=''}catch(e){dl=e.message}await audioCheck()}
native?.addListener('progress',p=>{dl=`${p.done} of ${p.total} downloaded`;const e=$('#dlp');if(e)e.textContent=dl});

// ---- audio
const au=new Audio();let now=null,left=1,loop=false,voice=null;
function playLabel(id,rec){if(voice===id)return'■ Stop';if(now?.id===id)return au.paused?'▶ Resume':'❚❚ Pause';return '▶ '+(rec||(rec===undefined&&!String(id).startsWith('n'))?'Play':'Phone voice')}
function marks(){document.querySelectorAll('[data-play]').forEach(b=>b.textContent=playLabel(b.dataset.play,byId[b.dataset.play].audio));document.querySelectorAll('[data-say]').forEach(b=>b.textContent=playLabel('n'+b.dataset.say))}
function bar(){const p=$('#player');p.hidden=!now;marks();if(!now)return;p.innerHTML=`<button id="pp">${au.paused?'▶':'❚❚'}</button><progress value="${au.currentTime}" max="${au.duration||1}"></progress><button id="rep">${loop?'🔁 On':'🔁 Off'}</button><button id="stop">✕</button>`}
let turn=0;
async function say(t,id){stop();voice=id;const mine=++turn;marks();
 try{if(native)await native.speak({text:t});else if(speechSynthesis.getVoices().some(v=>v.lang.startsWith('ar')))await new Promise(ok=>{const u=new SpeechSynthesisUtterance(t);u.lang='ar';u.onend=u.onerror=ok;speechSynthesis.speak(u)});else alert('No Arabic voice is installed on this device.')}catch(e){alert(e.message)}
 if(mine===turn){voice=null;marks()}}
function stop(){turn++;voice=null;au.pause();native?.stopSpeaking();window.speechSynthesis?.cancel();now=null;bar()}
async function play(d){if(voice===d.id)return stop();if(now?.id===d.id)return au.paused?au.play():au.pause();if(!d.audio)return say(d.ar,d.id);stop();
 if(native){if(!audioDir)await audioCheck();au.src=Capacitor.convertFileSrc(audioDir+'/'+d.audio)}else au.src='../audio/'+d.audio;
 now=d;bar();au.play().catch(()=>{stop();alert('This recitation is not on your phone yet. Open the Du’as tab and tap Download.')})}
au.onplay=au.onpause=bar;au.ontimeupdate=()=>{const p=$('#player progress');if(p){p.value=au.currentTime;p.max=au.duration||1}};
au.onended=()=>{if(loop){au.play()}else{now=null;bar()}};

// ---- find by recitation / typing
function results(list,note){$('#res').innerHTML=list.length?(note?`<p class="hint">${note}</p>`:'')+list.map(card).join(''):'<p class="hint">No close match. Try a few more words.</p>'}
function search(s){if(/[\u0621-\u064a]/.test(s))return results(match(I,s,15).map(r=>r.d));const w=s.toLowerCase().split(/\s+/).filter(Boolean);if(s.length<3)return $('#res').innerHTML='';
 results(D.duas.filter(d=>{const h=(d.cat+' '+d.en+' '+d.tr).toLowerCase();return w.every(x=>h.includes(x))}).slice(0,30))}
function recited(alts){let best=[],text=alts[0]||'';for(const a of alts){const r=match(I,a,6);if(r.length&&(!best.length||r[0].s>best[0].s)){best=r;text=a}}
 const h=$('#heard');if(!h)return;h.textContent=text?'I heard: '+text:'I could not hear that. Try again.';results(best.map(r=>r.d),'Closest matches — please confirm the wording')}
async function listen(){const m=$('#mic');if(m.classList.contains('on'))return;stop();m.classList.add('on');$('#heard').textContent='Listening…';
 const fail=e=>{const h=$('#heard');if(h)h.textContent=e};
 try{if(native){recited((await native.listen()).matches||[])}else{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)throw Error('Recognition is available in the phone app.');
  await new Promise((ok,no)=>{const r=new R();r.lang='ar-SA';r.maxAlternatives=5;r.onresult=e=>recited([...e.results[0]].map(x=>x.transcript));r.onerror=e=>no(Error('Could not listen: '+e.error));r.onend=ok;r.start()})}}
 catch(e){fail(e.message)}m.classList.remove('on')}

// ---- folders
function saveSheet(id){sheet.innerHTML='<b>Save to folder</b>'+Object.entries(folders).map(([n,l])=>`<button class="row" data-toggle="${esc(n)}" data-id="${id}"><b>📁 ${esc(n)}</b><small>${l.includes(id)?'✓ saved':''}</small></button>`).join('')+`<input id="fname" placeholder="New folder name"><button class="btn main" data-make="${id}">Create and save</button> <button class="btn" data-close>Done</button>`;if(!sheet.open)sheet.showModal()}
function make(n){n=n.trim().slice(0,40);if(!n||n.includes('__'))return;if(!Object.hasOwn(folders,n))folders[n]=[];return n}

document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const s=t.dataset;
 if(s.tab){stack=[[s.tab]];show()}else if(s.go){stack.push([s.go,s.a]);show()}else if('back'in s)back();
 else if(s.play)play(byId[s.play]);else if(s.say)voice==='n'+s.say?stop():say(D.names[s.say].ar,'n'+s.say);else if(t.id=='dl')download();else if(t.id=='upd')native.update();else if(s.fav)saveSheet(s.fav);
 else if(s.toggle){const l=folders[s.toggle],i=l.indexOf(s.id);i<0?l.push(s.id):l.splice(i,1);save('folders',folders);saveSheet(s.id)}
 else if(s.make){const n=make($('#fname').value);if(n&&!folders[n].includes(s.make))folders[n].push(s.make);save('folders',folders);saveSheet(s.make)}
 else if('close'in s){sheet.close();const q=$('#q');if(!q)show(true)}
 else if(s.fs){const f=Math.min(1.6,Math.max(.8,load('fs',1)+.1*s.fs));save('fs',f);document.documentElement.style.setProperty('--fs',f)}
 else if(t.id=='newf'){sheet.innerHTML='<input id="fname" placeholder="Folder name"><button class="btn main" id="mk">Create</button> <button class="btn" data-close>Cancel</button>';sheet.showModal()}
 else if(t.id=='mk'){make($('#fname').value);save('folders',folders);sheet.close();show()}
 else if(t.id=='delf'){if(confirm('Delete this folder? The du’as stay in the app.')){delete folders[s.a];save('folders',folders);back()}}
 else if(t.id=='mic')listen();else if(t.id=='pp')au.paused?au.play():au.pause();else if(t.id=='rep'){loop=!loop;bar()}else if(t.id=='stop')stop()});
document.addEventListener('input',e=>{if(e.target.id=='q')search(e.target.value)});
window.appBack=back;
sheet.addEventListener('click',e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top){sheet.close();if(!$('#q'))show(true)}});
fetch('data/lib.json').then(r=>r.json()).then(j=>{D=j;D.duas.forEach(d=>byId[d.id]=d);I=makeIndex(D.duas);files=[...new Set(D.duas.map(d=>d.audio).filter(Boolean))];show();audioCheck()});
