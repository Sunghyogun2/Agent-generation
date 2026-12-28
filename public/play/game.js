const $=s=>document.querySelector(s),ui=$('#ui'),main=$('main')
const icons={go:'M6 4Q6 1 9 3L21 11Q23 12 21 14L9 21Q6 23 6 20Z',left:'M15 3Q18 0 20 5L12 12L20 19Q18 24 15 21L5 12Z',right:'M9 3Q6 0 4 5L12 12L4 19Q6 24 9 21L19 12Z',up:'M3 12L12 3L21 12L18 15L14 11V22H10V11L6 15Z',pause:'M5 3H10V21H5ZM14 3H19V21H14Z',group:'M10 3a4 4 0 1 0 .01 0M2 20v-2a8 6 0 0 1 16 0v2ZM15 4a4 4 0 0 1 0 7a6 6 0 0 0 0-7M18 12Q24 13 24 20H20Q21 15 18 12',home:'M2 11L12 2L22 11V13H20V22H14V15H10V22H4V13H2Z'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
const pos=(y,body,cls='')=>'<div class="pos '+cls+'" style="top:'+y+'px">'+body+'</div>'
const row=(y,body)=>pos(y,body,'row')
const btn=(id,txt,cls='',label=id)=>'<button data-act="'+id+'" class="'+cls+'" aria-label="'+label+'">'+txt+'</button>'
const home=()=>btn('home',icon('home'),'circle','Home')
const card=(y,title,body)=>pos(y,'<h2>'+title+'</h2>'+body,'card')
const title=(y,str)=>pos(y,'<h2>'+str+'</h2>')
const stat=(name,value)=>'<div class="stat"><span>'+name+'</span><b>'+value+'</b></div>'
const colors=['Snow','Sunbeam','Orchid','Aurora'],cost=[0,40,100,180],faces=['fox','bear','bunny','deer']
let save={coins:0,best:0,trail:0,runs:[]}
try{Object.assign(save,JSON.parse(localStorage.getItem('summit-v1')||'{}'))}catch{}
function persist(){try{localStorage.setItem('summit-v1',JSON.stringify(save))}catch{}}
let page='loading',r,others=[],room=null,bot='',raceNumber=0,frameTime=0,until=0,acc=0,clock=0,seq=0,flash=0,paused=false,started=false,pauseTime,finalized=false,n=0,serial=0,netTimer,pendingJump=false,target=0,lastOK=0,busy=false,toastTimer
// Viewport insets from the shared helper (SafeArea.fromTelegram combines the
// device safeAreaInset and Telegram's contentSafeAreaInset, e.g. a 76 px
// header with zero device inset). Zeros everywhere in ordinary browsers.
const inset={top:0,right:0,bottom:0,left:0}
function scale(){main.style.setProperty('--scale',Math.min((innerWidth-inset.left-inset.right)/390,(innerHeight-inset.top-inset.bottom)/844))}
scale();window.addEventListener('resize',scale)
function applyInsets(){
 const tg=window.Telegram?.WebApp
 if(tg&&window.SafeArea)Object.assign(inset,SafeArea.fromTelegram(tg))
 main.style.setProperty('--shift-x',((inset.left-inset.right)/2)+'px')
 main.style.setProperty('--shift-y',((inset.top-inset.bottom)/2)+'px')
 scale()
}
function toast(t){$('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function haptic(kind,detail){try{window.Telegram?.WebApp?.HapticFeedback?.[kind]?.(detail)}catch{}}
function show(k,html){page=k;ui.innerHTML=html;$('#toast').textContent='';window.Telegram?.WebApp?.BackButton?.show?.()}
function start(){
 if(room)leave();raceNumber=0
 paused=false;started=false;others=[]
 show('home',pos(31,'<span class="pill">'+sprite('star',25)+save.coins+'</span><span class="row">'+btn('store',icon('home'),'circle','Game store')+btn('help','?','circle','How to play')+'</span>','row split')+
 pos(82,'<h1>GIFT<span>DRIFT</span></h1>')+pos(244,'Summit Sprint','ribbon')+
 row(601,btn('solo',icon('go')+'Solo ride','hot','Solo ride'))+
 row(689,btn('friends',icon('group')+'Race friends','mint','Race friends'))+
 row(765,btn('records',sprite('cup',29)+'Records')+btn('shop',sprite('star',26)+'Trails')))
}
function help(){
 const line=(p,a,b)=>'<div class="line">'+sprite(p,53)+'<div><b>'+a+'</b><p>'+b+'</p></div></div>'
 show('help',card(156,'How to ride',line('back','Carve left or right','Tap the arrows, drag across the slope or use ← and →.')+line('gift','Follow the presents','Collect gifts in any lane. Teal chevrons give you a boost.')+line('front','Jump over red blocks','Tap Jump or press Space. Yellow ramps launch you automatically.')+line('cup','Aim for gold','Finish in 30s with 15 gifts. For silver, get 8 gifts in 32s.')+ '<p>Earn stars to unlock snow trails.</p>')+row(694,home()+btn('solo','Solo ride','hot')))
}
function records(){
 show('records',card(178,'Best rides',sprite('cup',92)+'<p>Your five fastest solo and group runs</p>'+(save.runs.map((v,i)=>'<div class="rank"><span>'+(i+1)+' · '+v.medal+'</span><span>'+v.gifts+' gifts</span><span>'+v.time.toFixed(2)+'s</span></div>').join('')||'<div class="reward">Finish a ride to set a time.</div>'))+row(675,home()+btn('solo','Solo ride','hot')))
}
function trails(){
 show('shop',card(165,'Snow trails',sprite('star',58)+'<b> '+save.coins+' stars</b><p>Trails unlock automatically. Keep all your stars.</p>'+colors.map((name,i)=>'<div class="rank '+(save.trail===i?'me':'')+'"><span style="color:'+['#336589','#a15b03','#843981','#086857'][i]+'">'+name+'</span>'+(save.coins<cost[i]?cost[i]+' stars':btn('trail'+i,save.trail===i?'Equipped':'Equip'))+'</div>').join(''))+row(712,home()+btn('solo','Solo ride','hot')))
}
function friends(code=''){
 let offline=location.protocol==='file:'
 show('friends',card(176,'Race friends',sprite('front',111)+'<p>2–4 riders · First to the finish wins</p>'+
 (offline?'<div class="reward">Open the local race server to play together.</div><br><p>Extract the multiplayer kit, run Start Game.cmd and open the address it prints. Friends on your Wi-Fi can join there.</p>':
 btn('create','Create room','hot')+'<p>or enter a room code</p><div class="row"><input aria-label="Room code" maxlength="6" id="code" autocomplete="off" placeholder="ABC123" value="'+code+'">'+btn('join','Join')+'</div>'))+row(666,home()))
}
function lobby(){
 const host=room.host===room.id,all=room.users
 let body='<div class="code">'+room.code+'</div><p>Share this code with friends.</p>'+btn('invite',bot?'Invite in Telegram':'Copy invite')+
 all.map(u=>'<div class="rank '+(u.id===room.id?'me':'')+'">'+sprite(faces[u.id],34)+u.name+(u.id===room.id?' · You':'')+'<span>'+(u.id===room.host?'Host':'Ready')+'</span></div>').join('')+
 (host&&all.length>=2?btn('launch','Start race','hot'):'<p>'+(host?'Waiting for another rider…':'Waiting for the host…')+'</p>')
 if(page!=='lobby'||ui.dataset.body!==body){show('lobby',card(125,'Race room',body)+row(731,btn('home','Leave room')));ui.dataset.body=body}
}
function begin(wait=3000){
 started=true;finalized=false;paused=false;pendingJump=false;seq=0;target=0;flash=0;acc=0
 if(!room){r=Course.rider();others=[]}
 until=performance.now()+wait;frameTime=until
 show('race',pos(35,'<span class="pill" id="timer">0.00s</span><span class="pill">'+sprite('gift',25)+'<span id="gifts">0</span></span>'+(room?'<span class="pill" id="place"></span>':btn('pause',icon('pause'),'circle','Pause')),'row split')+
 pos(105,'<div id="fill"></div>','track').replace('class="pos track"','class="pos track" id="meter"')+
 pos(127,'<span id="meters"></span>')+pos(279,'<h2 id="signal"></h2>')+
 pos(672,'<span id="boost"></span>')+
 pos(720,btn('left',icon('left'),'circle','Left')+btn('jump',icon('up')+'Jump','hot')+btn('right',icon('right'),'circle','Right'),'row').replace('class="pos row"','class="pos row" id="controls"')+
 pos(810,'<div id="hint">Swipe to steer · Tap to jump</div>'))
}
function score(){
 if(finalized)return
 finalized=true
 const {stars,medal,coins}=Course.rate(r)
 haptic('notificationOccurred',stars===3?'success':stars===2?'warning':'error')
 const before=save.coins
 save.coins+=coins;save.best=save.best?Math.min(save.best,r.time):r.time
 save.runs.push({time:r.time,medal,gifts:r.gifts});save.runs.sort((a,b)=>a.time-b.time);save.runs.length=Math.min(5,save.runs.length);persist()
 const unlock=cost.findIndex(v=>v>before&&v<=save.coins)
 show('score',card(142,medal+' run!', '<div class="row">'+[1,2,3].map(i=>'<span style="opacity:'+(i<=stars?1:.22)+'">'+sprite('star',i===2?81:58,(i-2)*13)+'</span>').join('')+'</div><div class="big">'+r.time.toFixed(2)+'s</div><p>Personal best · '+save.best.toFixed(2)+'s</p>'+
 stat('Gifts collected',r.gifts)+stat('Boost pads',r.pads)+stat('Blocks cleared',r.clears)+stat('Collisions',r.hits)+'<div class="reward">+'+coins+' stars'+(unlock>0?' · '+colors[unlock]+' unlocked!':' · '+save.coins+' total')+'</div>')+
 row(647,home()+btn('solo','Ride again','hot'))+row(738,btn('records','Records')+btn('shop','Trails')))
}
function groupScore(){
 if(!finalized)score()
 let riders=[...room.users].sort((a,b)=>b.r.z-a.r.z||a.r.time-b.r.time)
 let body=sprite('cup',67)+'<div class="big">'+r.time.toFixed(2)+'s</div><p>'+Course.rate(r).medal+' · '+r.gifts+' gifts · +'+Course.rate(r).coins+' stars</p>'+
 riders.map((p,i)=>'<div class="rank '+(p.id===room.id?'me':'')+'"><span>'+(i+1)+' · '+p.name+(p.id===room.id?' (You)':'')+'</span><span>'+(p.r.done?p.r.time.toFixed(2)+'s':Math.floor(p.r.z)+' m')+'</span></div>').join('')+
 (room.phase==='end'?(room.id===room.host?btn('rematch','Rematch','hot'):'<p>Waiting for a rematch…</p>'):'<p>Waiting for the finish…</p>')
 if(page!=='results'||ui.dataset.body!==body){show('results',card(121,room.phase==='end'?'Race results':'Finished!',body)+row(738,btn('home','Leave room')));ui.dataset.body=body}
}
function pause(){
 if(page!=='race'||room||paused)return
 paused=true;pauseTime=performance.now()
 ui.insertAdjacentHTML('beforeend','<div class="dim">'+card(298,'Paused',btn('resume','Resume','hot')+btn('home','End ride'))+'</div>')
}
function resume(){if(!paused)return;paused=false;until+=performance.now()-pauseTime;frameTime=performance.now();$('.dim')?.remove()}
function rideInput(lane,jump=false){
 if(page!=='race'||paused||performance.now()<until||r.done)return
 target=Math.max(-1,Math.min(1,lane));Course.input(r,target,jump)
 if(room){pendingJump||=jump;pollSoon()}
}
function hud(t){
 $('#timer').textContent=r.time.toFixed(2)+'s';$('#gifts').textContent=r.gifts
 $('#fill').style.width=(100*r.z/600)+'%';$('#meters').textContent=Math.floor(r.z)+' / 600 m'
 if(room)$('#place').textContent=(1+others.filter(u=>u.r.z>r.z).length)+' / '+room.users.length
 if(seq!==r.seq){seq=r.seq;flash=t+540;haptic('impactOccurred','light')}
 $('#signal').textContent=t<until?Math.min(3,Math.ceil((until-t)/1000)):t<until+500?'Go!':t<flash?r.msg:''
 $('#boost').textContent=t<until?'Ready':r.slow?'Slowed down':r.boost?'Turbo · 101 km/h':Math.round(Course.speed(r)*3.6)+' km/h'
 $('#hint').textContent=room?'Racing as '+room.users.find(u=>u.id===room.id).name:r.time<5?'Swipe to steer · Tap to jump':'Summit Sprint'
}
function draw(t){
 if(page==='race'){
  if(!paused){
   if(t>=until&&!r.done){
    acc+=Math.min(.5,Math.max(0,(t-frameTime)/1000));frameTime=t
    while(acc>=Course.dt){Course.step(r);for(let u of others)Course.step(u.r);acc-=Course.dt}
   }
   raceScene(r,others,t/1000,save.trail);hud(t)
   if(!room&&r.done)score()
  }
 }else if(page==='home')menuScene(t/1000)
 else if(page!=='loading'){
  ctx.drawImage(pics[2],-297,0,980,552);ctx.fillStyle=grad(550,294,['#e5f2fd','#b9e0fa']);ctx.fillRect(0,550,390,295)
  toy('tree',25,698,153);toy('tree',369,670,148);flakes(t/1000)
 }
 requestAnimationFrame(draw)
}

async function request(obj){
 const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj),signal:AbortSignal.timeout(4000)})
 let v=await res.json();if(!res.ok)throw Error(v.error||'Connection failed.');return v
}
let actionQueued='',quick=false
function leave(){
 let old=room;serial++;room=null;busy=false;actionQueued='';quick=false;clearTimeout(netTimer)
 if(old)request({action:'leave',key:old.key,code:old.code}).catch(()=>{})
}
function pollSoon(action=''){
 if(action)actionQueued=action
 if(busy){quick=true;return}
 clearTimeout(netTimer);netTimer=setTimeout(()=>sync(),0)
}
async function sync(action='',code=''){
 if(busy||(!room&&!action))return
 busy=true
 let current=serial,stamp=performance.now(),jump=pendingJump
 pendingJump=false;action=action||actionQueued;actionQueued=''
 try{
  let v=await request({action,code:room?.code||code,key:room?.key,n:++n,lane:target,jump})
  if(current!==serial)return
  let received=performance.now(),lag=Math.min(130,(received-stamp)/2)
  lastOK=received;room=v
  if(v.phase==='wait'){raceNumber=0;lobby()}
  else{
   let me=v.users.find(u=>u.id===v.id)
   r={...me.r};others=v.users.filter(u=>u!==me).map(u=>({...u,r:{...u.r}}))
   if(raceNumber!==v.round){raceNumber=v.round;begin(v.until-lag)}
   if(me.r.done)groupScore()
   else{
    if(v.until>0)until=received+v.until-lag
    frameTime=Math.max(until,received-lag);acc=0
    if(v.until<=0)Course.input(r,target,pendingJump)
   }
  }
 }catch(e){
  if(current!==serial)return
  if(!room){toast(e.message);return}
  if(performance.now()-lastOK>6500||e.message.includes('expired')){leave();friends();toast('Disconnected. Join a new room.')}
  else if(action)toast(e.message)
 }finally{
  if(current===serial){
   busy=false
   if(room){clearTimeout(netTimer);netTimer=setTimeout(()=>sync(),quick?0:page==='race'?85:450);quick=false}
  }
 }
}
async function invite(){
 const link=bot?'https://t.me/'+bot+'?startapp='+room.code:location.origin+'/?room='+room.code
 if(bot&&window.Telegram?.WebApp?.initData){window.Telegram.WebApp.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('Race me on Summit Sprint!'));return}
 if(!bot&&['localhost','127.0.0.1'].includes(location.hostname)){toast('Friends need the network address printed by the server and code '+room.code);return}
 try{await navigator.clipboard.writeText(link);toast('Invite copied')}catch{window.prompt('Share this race link',link)}
}
function act(k){
 if(k==='home'){if(!room)serial++;busy=false;start()}
 if(k==='store')goStore()
 if(k==='help')help()
 if(k==='records')records()
 if(k==='shop')trails()
 if(k.startsWith('trail')){save.trail=+k.slice(-1);persist();trails()}
 if(k==='solo')begin()
 if(k==='friends')friends()
 if(k==='create')sync('create')
 if(k==='join'){let c=$('#code').value.toUpperCase().trim();if(!/^[A-Z0-9]{6}$/.test(c))toast('Enter the six-character room code.');else sync('join',c)}
 if(k==='launch')pollSoon('start')
 if(k==='rematch')pollSoon('rematch')
 if(k==='invite')invite()
 if(k==='pause')pause()
 if(k==='resume')resume()
 if(k==='left')rideInput(target-1)
 if(k==='right')rideInput(target+1)
 if(k==='jump')rideInput(target,true)
}
let drag
ui.addEventListener('pointerdown',e=>{
 let b=e.target.closest('button')
 if(b&&['left','right','jump'].includes(b.dataset.act)){act(b.dataset.act);return}
 if(page!=='race'||paused||b)return
 drag={x:e.clientX,y:e.clientY,lane:target,moved:false}
 ui.setPointerCapture(e.pointerId)
})
ui.onpointermove=e=>{
 if(!drag)return
 let dx=(e.clientX-drag.x)*390/main.getBoundingClientRect().width
 if(Math.abs(dx)>25){rideInput(drag.lane+Math.sign(dx)*(Math.abs(dx)>108?2:1));drag.moved=true}
}
ui.onpointerup=e=>{if(drag&&!drag.moved)rideInput(target,true);drag=null}
ui.onpointercancel=()=>drag=null
ui.onclick=e=>{const k=e.target.closest('button')?.dataset.act;if(k&&(!['left','right','jump'].includes(k)||!e.detail))act(k)}
// Return to the game store (one level above every game page).
function goStore(){if(location.protocol==='file:')return toast('The game store lives at the site root.');location.assign('../')}
function back(){if(page==='race'&&!room){if(paused)resume();else pause()}else if(page!=='home')act('home');else goStore()}
window.onkeydown=e=>{
 if(e.key==='Escape'){back();return}
 if(e.target.tagName==='INPUT'){if(e.key==='Enter')act('join');return}
 if(page!=='race'||e.repeat)return
 let k={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump',KeyP:paused?'resume':'pause'}[e.code]
 if(k){e.preventDefault();act(k)}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
// Telegram Mini App setup. The SDK script may finish loading before or after
// this file (index.html injects it asynchronously), so init runs at most once
// no matter which order or how many call sites fire. Every call is guarded so
// an ordinary browser without Telegram keeps working unchanged.
let telegramOn=false
window.initTelegram=()=>{
 const tg=window.Telegram?.WebApp
 if(!tg||telegramOn)return
 telegramOn=true
 try{tg.ready()}catch{}
 try{tg.expand()}catch{}
 try{scale()}catch{}
 if(tg.isVersionAtLeast?.('7.7'))try{tg.disableVerticalSwipes()}catch{}
 try{tg.onEvent?.('viewportChanged',scale)}catch{}
 try{tg.onEvent?.('safeAreaChanged',applyInsets)}catch{}
 try{tg.onEvent?.('contentSafeAreaChanged',applyInsets)}catch{}
 try{applyInsets()}catch{}
 try{tg.BackButton?.onClick(back)}catch{}
 tg.BackButton?.show?.()
}
window.initTelegram()
loaded.then(async()=>{
 for(let i=0;i<2;i++){
  let src=media[i]
  if(src.startsWith('data:'))src=URL.createObjectURL(new Blob([Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}))
  main.style.setProperty('--pic'+i,'url("'+src+'")')
 }
 window.initTelegram()
 start();requestAnimationFrame(draw)
 if(location.protocol!=='file:'){
  fetch('/config.json').then(r=>r.json()).then(v=>bot=v.bot).catch(()=>{})
  // Launch parameters are untrusted hints only. A Telegram startapp payload
  // arrives via the hash params, a plain web link via the query string. A
  // six-character code prefills the join screen and the rider confirms by
  // pressing Join — identity is never claimed from any of this.
  const args=new URLSearchParams(location.search+'&'+location.hash.replace(/^#/,''))
  const code=args.get('room')||args.get('tgWebAppStartParam')||window.Telegram?.WebApp?.initDataUnsafe?.start_param
  if(code&&/^[A-Z0-9]{6}$/.test(code)){friends(code);toast('Room '+code+' ready — press Join to confirm')}
 }
}).catch(()=>{ui.textContent='Could not load the artwork. Please reopen the game.'})

