// Game store front page. Static, no build step: renders cards from the
// manifest in games.js and hops room-code deep links to the game's Join
// screen. Telegram setup mirrors the game page and is idempotent/race-safe.
const main=document.querySelector('main')
const inset={top:0,right:0,bottom:0,left:0}
function scale(){main.style.setProperty('--scale',Math.min((innerWidth-inset.left-inset.right)/390,(innerHeight-inset.top-inset.bottom)/844))}
function applyInsets(){
 const tg=window.Telegram?.WebApp
 if(tg&&window.SafeArea)Object.assign(inset,SafeArea.fromTelegram(tg))
 main.style.setProperty('--shift-x',((inset.left-inset.right)/2)+'px')
 main.style.setProperty('--shift-y',((inset.top-inset.bottom)/2)+'px')
 scale()
}
scale();addEventListener('resize',scale)

const games=window.GAMES||[]
// Six-character room codes from t.me/<bot>?startapp=CODE or /?room=CODE go
// straight to the first game's Join confirmation screen. Launch parameters are
// untrusted hints: only the strictly validated code is forwarded.
const args=new URLSearchParams(location.search+'&'+location.hash.replace(/^#/,''))
const code=args.get('room')||args.get('tgWebAppStartParam')||window.Telegram?.WebApp?.initDataUnsafe?.start_param
if(code&&/^[A-Z0-9]{6}$/.test(code)&&games[0])location.replace(games[0].url+'?room='+code)

function card(g){
 const badges=[[g.solo,'mint'],[g.multi,'coral'],[g.players,'']]
  .filter(([v])=>v).map(([v,c])=>'<span class="badge '+c+'">'+v+'</span>').join('')
 return '<article class="card"><div class="art" style="background-image:url('+g.artwork+')"></div>'+
  '<h2>'+g.title+'</h2>'+(g.tagline?'<p class="tag">'+g.tagline+'</p>':'')+
  (badges?'<div class="badges">'+badges+'</div>':'')+
  '<button class="play" data-url="'+g.url+'">Play</button></article>'
}
document.getElementById('games').innerHTML=games.map(card).join('')||
 '<article class="card"><p class="tag">No games listed yet.</p></article>'
document.getElementById('games').addEventListener('click',e=>{
 const b=e.target.closest('button[data-url]')
 if(b)location.assign(b.dataset.url)
})

// Gentle snow, matching the game menu. Static for reduced-motion users.
{
 const cv=document.getElementById('snow'),cx=cv.getContext('2d')
 cv.width=780;cv.height=1688;cx.scale(2,2)
 const dots=Array.from({length:44},(_,i)=>({x:(i*83.69+29)%390,y:(i*215.9+13)%830,r:1+i%3,v:6+i%11}))
 const paint=()=>{cx.clearRect(0,0,390,844);cx.fillStyle='#ffffffaa'
  for(const f of dots){cx.beginPath();cx.ellipse(f.x,f.y,f.r,f.r,0,0,Math.PI*2);cx.fill()}}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)paint()
 else (function tick(){
  for(const f of dots)f.y=(f.y+f.v/60)%832
  paint();requestAnimationFrame(tick)})()
}

// Telegram Mini App setup: at most once, whichever order the async SDK and
// this script finish in. Every call is guarded so a plain browser works too.
let telegramOn=false
window.initTelegram=()=>{
 const tg=window.Telegram?.WebApp
 if(!tg||telegramOn)return
 telegramOn=true
 try{tg.ready()}catch{}
 try{tg.expand()}catch{}
 if(tg.isVersionAtLeast?.('7.7'))try{tg.disableVerticalSwipes()}catch{}
 try{tg.onEvent?.('viewportChanged',scale)}catch{}
 try{tg.onEvent?.('safeAreaChanged',applyInsets)}catch{}
 try{tg.onEvent?.('contentSafeAreaChanged',applyInsets)}catch{}
 try{applyInsets()}catch{}
 try{tg.BackButton?.hide?.()}catch{}
}
window.initTelegram()
