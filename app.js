const API='https://script.google.com/macros/s/AKfycbwZ0XHhUnzrCqDDS7AzLRBu5vgcNcKCcVndpAhJo0Egu3_N2hh-KQ-36SuXKhhrPIJblQ/exec';
const CATS={'সবাই':'','★ প্রিয়':'*','আইসিটি':'ICT','এইচআর':'HR','অর্থ':'Finance','প্রকৌশল':'Engineer','অন্যান্য':'Others'};
const $=i=>document.getElementById(i);
let people=[],cat='সবাই',limit=50,busy=false;
let fav=new Set(JSON.parse(localStorage.getItem('fav')||'[]'));

// ফোনের অফলাইন ডাটাবেস (IndexedDB)
const db=new Promise((ok,no)=>{const r=indexedDB.open('phonebook',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})}

const esc=v=>String(v||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=t=>String(t).normalize('NFC').toLowerCase().replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[ঃ:.]/g,'');

// একই ID-র সব সারি মিলিয়ে একজন
function group(rows){
  const m=new Map();
  for(const r of rows){if(!m.has(r.id))m.set(r.id,[]);m.get(r.id).push(r)}
  return [...m.values()].map(rs=>{
    rs.sort((a,b)=>a.extra-b.extra);
    return {...rs[0],rows:rs,text:norm(rs.map(r=>Object.values(r).join(' ')).join(' '))};
  });
}

const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const I={call:icon('M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z'),
 sms:icon('M4 4h16v12H9l-5 4zM8 10h8'),
 wa:icon('M12 3a9 9 0 0 0-8 13l-1 5 5-1a9 9 0 1 0 4-17zM9 9c0 3 3 6 6 6'),
 mail:icon('M3 5h18v14H3zM3 6l9 7 9-7')};

const office=r=>r.office?r.office+'-এর দপ্তর':'';
const role=(r,n)=>(n&&r.extra?'অতিঃ দায়িত্ব: ':'')+r.post;
function card(p){
  const tel=String(p.phone||'').replace(/[^\d+]/g,''),mob=/^01\d{9}$/.test(tel);
  const link=(href,i,label,color,more='')=>`<a href="${href}" style="color:${color}"${more}>${I[i]}${label}</a>`;
  return `<article><div class="top"><img src="${p.sex==='F'?'female':'male'}.png" alt="">
  <section><h2>${esc(p.name)}</h2><div class="en">${esc(p.nameEn)}</div><small>আইডি: ${esc(p.id)}</small></section>
  <div class="bg">${esc(p.blood)}<br><button class="star" data-fav="${esc(p.id)}">${fav.has(p.id)?'★':'☆'}</button></div></div>
  <div class="sec">
  ${p.rows.map((r,n)=>`<div class="${n&&r.extra?'role extra':'role'}"><div class="post">${esc(role(r,n))}</div><div class="off">${esc(office(r))}</div></div>`).join('')}</div>
  <div class="sec"><div class="num">${tel}${tel?`<button data-copy="${tel}">কপি</button>`:''}<button data-save="${esc(p.id)}">SAVE</button><button class="cardcopy" data-card="${esc(p.id)}">কার্ড কপি</button></div><div class="mail">${esc(p.email)}</div></div>
  <div class="act">${tel?link('tel:'+tel,'call','CALL','#1976d2'):''}
  ${mob?link('sms:'+tel,'sms','SMS','#c77700')+link('https://wa.me/88'+tel,'wa','WhatsApp','#1a9e4b',' target="_blank" rel="noopener"'):''}
  ${p.email?link('mailto:'+esc(p.email),'mail','EMAIL','#d32f2f'):''}</div></article>`;
}
function copy(text,btn){
  const done=()=>{const old=btn.textContent;btn.textContent='কপি হয়েছে';setTimeout(()=>btn.textContent=old,1500)};
  navigator.clipboard.writeText(text).then(done);
}

// ইংরেজি নামে contact ফাইল (vCard)
function saveContact(p){
  const v=t=>String(t||'').replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,' ');
  const tel=String(p.phone||'').replace(/[^\d+]/g,''),name=(p.nameEn||p.name)+' (DPDC)';
  const card=['BEGIN:VCARD','VERSION:3.0','N:;'+v(name)+';;;','FN:'+v(name),
    'ORG:DPDC;'+v(p.officeEn),'TITLE:'+v(p.postEn),
    tel&&'TEL;TYPE=CELL:'+(/^01\d{9}$/.test(tel)?'+88'+tel:tel),
    p.email&&'EMAIL;TYPE=WORK:'+v(p.email),'END:VCARD'].filter(Boolean).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([card],{type:'text/vcard;charset=utf-8'}));
  a.download=name.replace(/[^\w ()-]/g,'')+'.vcf';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

function draw(){
  $('nav').innerHTML=Object.keys(CATS).map(n=>`<button aria-pressed="${n===cat}">${n}</button>`).join('');
  const q=norm($('q').value.trim()),c=CATS[cat];
  const found=people.filter(p=>(!c||(c==='*'?fav.has(p.id):p.rows.some(r=>r.cat===c)))&&p.text.includes(q));
  $('list').innerHTML=found.slice(0,limit).map(card).join('')+(found.length>limit?'<p class="note"><button id="more">আরও দেখুন</button></p>':'')||`<p class="note">${people.length?'কিছু পাওয়া যায়নি':problem?'ডাটা আসছে না: '+esc(problem):'ডাটা আনা হচ্ছে…'}</p>`;
}

// ব্যাকগ্রাউন্ডে নীরবে আপডেট
let problem='';
async function sync(){
  if(busy||!navigator.onLine)return;
  busy=true;
  try{
    if(!API.startsWith('https://'))throw new Error('app.js-এর প্রথম লাইনে URL বসানো হয়নি');
    const res=await (await fetch(API,{cache:'no-store'})).json();
    if(!res.rows||!res.rows.length)throw new Error(res.error||'শিট থেকে কোনো সারি আসেনি');
    await store('readwrite',s=>s.put({rows:res.rows},'data'));
    problem='';await load();
  }catch(e){problem=e.message}
  busy=false;draw();
}
async function load(){
  const d=await store('readonly',s=>s.get('data'));
  if(d)people=group(d.rows);
}

$('q').oninput=()=>{limit=50;draw()};
$('nav').onclick=e=>{if(e.target.tagName==='BUTTON'){cat=e.target.textContent;limit=50;draw()}};
$('list').onclick=e=>{
  const off=e.target.closest('.off');if(off)off.classList.toggle('full');
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='more'){limit+=50;draw()}
  if(b.dataset.save)saveContact(people.find(x=>x.id===b.dataset.save));
  if(b.dataset.copy)copy(b.dataset.copy,b);
  if(b.dataset.card){
    const p=people.find(x=>x.id===b.dataset.card),tel=p.phone||'';
    copy([p.name,p.nameEn,...p.rows.map((r,n)=>role(r,n)+'\n'+office(r)),(tel.startsWith('01')?'মোবাইল: ':'ফোন: ')+tel,'ইমেইল: '+p.email].join('\n'),b);
  }
  const id=b.dataset.fav;
  if(id){fav.has(id)?fav.delete(id):fav.add(id);localStorage.setItem('fav',JSON.stringify([...fav]));draw()}
};
window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(sync,10*60*1000);

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
load().then(()=>{draw();sync()});

// ইনস্টল অপশন
let ask=null;
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(!installed&&/iphone|ipad|ipod/i.test(navigator.userAgent)){
  $('install').hidden=false;$('ibtn').hidden=true;
  $('itext').textContent='ইনস্টল করতে: Safari-তে Share → Add to Home Screen';
}
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();ask=e;
  $('install').hidden=false;$('itext').textContent='অ্যাপটি ফোনে ইনস্টল করুন';
});
$('ibtn').onclick=()=>{ask?.prompt();$('install').hidden=true};
$('iclose').onclick=()=>$('install').hidden=true;
