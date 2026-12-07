const $ = id => document.getElementById(id);
const state = {
  lang: localStorage.getItem('naeem_lang') || 'ar',
  messages: [],
  tasks: JSON.parse(localStorage.getItem('naeem_tasks') || '[]'),
  busy: false
};
const copy = {
  ar: {
    subtitle:'المدير التنفيذي الذكي', welcome:'مرحباً، أنا Naeem AI', intro:'مساعدك التنفيذي لشركة منيو واضح. أبحث وأحلل وأنظم أعمالك دون اختلاق معلومات.',
    s1:'ابحث عن خمسة مطاعم', s2:'جهّز رسالة تسويقية', s3:'نظّم مهامي', s4:'حلّل فرصة تجارية', tasks:'مهامي', taskPlaceholder:'أضف مهمة...', add:'إضافة', prompt:'اكتب أمرك هنا...', foot:'لا أرسل أو أنشر أو أحذف أو أعدّل أي شيء خارجياً دون موافقتك.',
    settings:'الإعدادات', settingsDesc:'مفتاح الذكاء الاصطناعي محفوظ على خادم Railway، وليس في هذا الجهاز.', voice:'الصوت', save:'حفظ الإعدادات', clear:'مسح بيانات الجهاز', privacy:'لا ترسل كلمات مرور أو بيانات مالية أو معلومات حساسة.', empty:'اكتب أمراً أو اختر أحد الاقتراحات.', thinking:'أعمل على طلبك وأتحقق من المعلومات...', error:'تعذر إكمال الطلب. حاول مجدداً.', listening:'أستمع إليك…', noSpeech:'الإملاء الصوتي غير مدعوم هنا. جرّب Chrome على Android.', taskDone:'تم تحديث المهمة.', saved:'تم حفظ تفضيل الصوت.', cleared:'تم مسح بيانات الجهاز.', serverError:'الخادم غير جاهز. تحقق من إعداد GEMINI_API_KEY في Railway.'
  },
  en: {
    subtitle:'Executive AI assistant', welcome:"Hello, I'm Naeem AI", intro:'Your executive assistant for Menu Wadeh. Research, analyze and organize without inventing facts.',
    s1:'Find five restaurants', s2:'Prepare a sales message', s3:'Organize my tasks', s4:'Analyze a business opportunity', tasks:'My tasks', taskPlaceholder:'Add a task...', add:'Add', prompt:'Type your command...', foot:'I will not send, publish, delete or change anything externally without your approval.',
    settings:'Settings', settingsDesc:'The AI key is stored on Railway, not on this device.', voice:'Voice', save:'Save settings', clear:'Clear device data', privacy:'Do not enter passwords, financial details, or sensitive information.', empty:'Type a command or choose a suggestion.', thinking:'Working on your request and checking information...', error:'Could not complete the request. Please try again.', listening:'Listening…', noSpeech:'Speech input is not supported here. Try Chrome on Android.', taskDone:'Task updated.', saved:'Voice preference saved.', cleared:'Device data cleared.', serverError:'The server is not ready. Check GEMINI_API_KEY in Railway.'
  }
};
function t(k){ return copy[state.lang][k] || k; }
function setLang(lang){
  state.lang=lang; localStorage.setItem('naeem_lang',lang);
  document.documentElement.lang=lang; document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  $('langBtn').textContent=lang==='ar'?'EN':'ع'; $('subtitle').textContent=t('subtitle');
  $('welcomeTitle').textContent=t('welcome'); $('welcomeText').textContent=t('intro');
  const ids=['s1','s2','s3','s4','tasksTitle','addTaskBtn','settingsTitle','settingsDesc','voiceLabel','saveSettings','clearData','privacyHint','footnote'];
  const keys=['s1','s2','s3','s4','tasks','add','settings','settingsDesc','voice','save','clear','privacy','foot'];
  ids.forEach((id,i)=>$(id).textContent=t(keys[i]));
  $('taskInput').placeholder=t('taskPlaceholder'); $('prompt').placeholder=t('prompt'); renderTasks();
}
function toast(msg){ $('toast').textContent=msg; $('toast').classList.add('show'); setTimeout(()=>$('toast').classList.remove('show'),2800); }
function addMessage(role,text,sources=[]){
  const el=document.createElement('div'); el.className='message '+role;
  const avatar=document.createElement('div'); avatar.className='avatar'; avatar.textContent=role==='user'?'أ':'N';
  const bubble=document.createElement('div'); bubble.className='bubble';
  const body=document.createElement('div'); body.textContent=text; bubble.append(body);
  if(role==='assistant'){
    const speak=document.createElement('button'); speak.className='speak'; speak.textContent='🔊 '+(state.lang==='ar'?'استمع':'Listen'); speak.onclick=()=>speakText(text); bubble.append(speak);
    if(sources.length){
      const box=document.createElement('div'); box.className='sources';
      const heading=document.createElement('strong'); heading.textContent=state.lang==='ar'?'المصادر التي استندت إليها:':'Sources:'; box.append(heading);
      sources.slice(0,8).forEach((s,i)=>{ if(!s.uri) return; const a=document.createElement('a'); a.href=s.uri; a.target='_blank'; a.rel='noopener noreferrer'; a.textContent=(i+1)+'. '+(s.title||s.uri); box.append(a); });
      if(box.querySelectorAll('a').length) bubble.append(box);
    }
  }
  el.append(avatar,bubble); $('chat').append(el); el.scrollIntoView({behavior:'smooth',block:'end'}); return el;
}
async function checkServer(){
  try{ const r=await fetch('/api/health',{cache:'no-store'}); const d=await r.json(); return r.ok&&d.ok; }catch{return false;}
}
async function sendMessage(text){
  text=text.trim(); if(!text||state.busy)return;
  $('welcome').hidden=true; addMessage('user',text); state.messages.push({role:'user',parts:[{text}]});
  $('prompt').value=''; state.busy=true; $('sendBtn').disabled=true; const pending=addMessage('assistant',t('thinking'));
  try{
    const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:state.messages.slice(-16),language:state.lang})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||('HTTP '+response.status));
    const answer=(data.text||'').trim(); if(!answer) throw new Error('لم يصل رد نصي من خدمة الذكاء الاصطناعي.');
    pending.querySelector('.bubble').replaceChildren();
    const body=document.createElement('div'); body.textContent=answer; pending.querySelector('.bubble').append(body);
    const btn=document.createElement('button'); btn.className='speak'; btn.textContent='🔊 '+(state.lang==='ar'?'استمع':'Listen'); btn.onclick=()=>speakText(answer); pending.querySelector('.bubble').append(btn);
    const sources=Array.isArray(data.sources)?data.sources:[];
    if(sources.length){const box=document.createElement('div');box.className='sources';const h=document.createElement('strong');h.textContent=state.lang==='ar'?'المصادر:':'Sources:';box.append(h);sources.slice(0,8).forEach((s,i)=>{if(!s.uri)return;const a=document.createElement('a');a.href=s.uri;a.target='_blank';a.rel='noopener noreferrer';a.textContent=(i+1)+'. '+(s.title||s.uri);box.append(a)});if(box.querySelectorAll('a').length)pending.querySelector('.bubble').append(box)}
    state.messages.push({role:'model',parts:[{text:answer}]});
  }catch(e){
    const msg=String(e.message||e); pending.querySelector('.bubble').textContent=(msg.includes('GEMINI_API_KEY')||msg.includes('not configured')?t('serverError'):t('error')+'\n'+msg.slice(0,260)); state.messages.pop();
  }finally{state.busy=false;$('sendBtn').disabled=false;}
}
function speakText(text){
  if(!('speechSynthesis'in window)){toast('Speech output is not supported here.');return;}
  speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text); const voices=speechSynthesis.getVoices();
  const selected=$('voiceSelect').value;
  if(selected!=='auto'){const v=voices.find(x=>x.name===selected);if(v)u.voice=v;}
  else if(state.lang==='ar'){
    const v=voices.find(x=>/^ar[-_]LB/i.test(x.lang))||voices.find(x=>/^ar/i.test(x.lang)); if(v)u.voice=v; u.lang=v?.lang||'ar-SA';
  } else u.lang='en-US';
  u.rate=0.96; speechSynthesis.speak(u);
}
function initVoices(){
  if(!('speechSynthesis'in window))return; const sel=$('voiceSelect'); const current=localStorage.getItem('naeem_voice')||'auto';
  const voices=speechSynthesis.getVoices(); const existing=new Set([...sel.options].map(o=>o.value));
  voices.filter(v=>/^ar/i.test(v.lang)||/^en/i.test(v.lang)).forEach(v=>{if(!existing.has(v.name)){const o=document.createElement('option');o.value=v.name;o.textContent=v.name+' ('+v.lang+')';sel.append(o)}}); sel.value=[...sel.options].some(o=>o.value===current)?current:'auto';
}
function listen(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition; if(!SR){toast(t('noSpeech'));return;}
  const rec=new SR(); rec.lang=state.lang==='ar'?'ar-SA':'en-US'; rec.interimResults=false; rec.maxAlternatives=1; toast(t('listening'));
  rec.onresult=e=>{$('prompt').value=($('prompt').value+' '+e.results[0][0].transcript).trim()}; rec.onerror=()=>toast(t('noSpeech')); rec.start();
}
function renderTasks(){
  const ul=$('taskList'); ul.replaceChildren(); state.tasks.forEach((task,i)=>{const li=document.createElement('li');if(task.done)li.classList.add('done');const cb=document.createElement('input');cb.type='checkbox';cb.checked=task.done;cb.onchange=()=>{task.done=cb.checked;saveTasks();renderTasks()};const span=document.createElement('span');span.textContent=task.text;const del=document.createElement('button');del.textContent='✕';del.setAttribute('aria-label','Delete task');del.onclick=()=>{state.tasks.splice(i,1);saveTasks();renderTasks()};li.append(cb,span,del);ul.append(li)}); $('taskCount').textContent=state.tasks.filter(x=>!x.done).length;
}
function saveTasks(){localStorage.setItem('naeem_tasks',JSON.stringify(state.tasks));}
$('sendBtn').onclick=()=>sendMessage($('prompt').value); $('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage($('prompt').value)}});
$('micBtn').onclick=listen; $('langBtn').onclick=()=>setLang(state.lang==='ar'?'en':'ar');
$('settingsBtn').onclick=()=>{initVoices();$('settingsDialog').showModal()};
$('saveSettings').onclick=()=>{localStorage.setItem('naeem_voice',$('voiceSelect').value);$('settingsDialog').close();toast(t('saved'))};
$('clearData').onclick=()=>{if(confirm(state.lang==='ar'?'هل تريد مسح المهام وسجل المحادثة وتفضيل الصوت من هذا الجهاز؟':'Clear tasks, chat and voice preference from this device?')){localStorage.removeItem('naeem_tasks');localStorage.removeItem('naeem_voice');state.tasks=[];state.messages=[];$('chat').replaceChildren();$('welcome').hidden=false;renderTasks();initVoices();toast(t('cleared'))}};
$('taskForm').onsubmit=e=>{e.preventDefault();const v=$('taskInput').value.trim();if(!v)return;state.tasks.unshift({text:v,done:false});$('taskInput').value='';saveTasks();renderTasks()};
document.querySelectorAll('.suggestion').forEach(b=>b.onclick=()=>sendMessage(b.dataset[state.lang==='ar'?'promptAr':'promptEn']));
setLang(state.lang);renderTasks();initVoices();if('speechSynthesis'in window)speechSynthesis.onvoiceschanged=initVoices;
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
checkServer().then(ok=>{if(!ok)toast(t('serverError'))});
