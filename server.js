'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
// Optional .env file next to server.js. Real environment variables always win.
try{for(let line of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)){
 let m=/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line)
 if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].trim().replace(/^(['"])(.*)\1$/,'$2')
}}catch{}
const telegramBot=require('./bot.js')
const Course=require('./public/rules.js'), rooms=new Map(),port=Number(process.env.PORT||8087)
const bot=/^[A-Za-z0-9_]{5,32}$/.test(process.env.BOT_USERNAME||'')?process.env.BOT_USERNAME:''
// Static frontend, straight from public/ — the store page is /, each game
// lives in its own folder (public/games.js maps ids to launch targets).
const files=new Map()
;(function collect(dir,base=''){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const rel=base+'/'+entry.name
  if(entry.isDirectory())collect(path.join(dir,entry.name),rel)
  else files.set(rel,fs.readFileSync(path.join(dir,entry.name)))
 }
})(path.join(__dirname,'public'))
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript; charset=utf-8',png:'image/png',woff2:'font/woff2'}
const token=()=>crypto.randomBytes(18).toString('hex')
function check(cond,msg){if(!cond)throw Error(msg)}
const aliases=['Pip','Coco','Lulu','Rudy']
function create(){
 check(rooms.size<200,'Room limit reached. Try again later.')
 let code
 do{code=Array.from({length:6},()=> 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[crypto.randomInt(31)]).join('')}while(rooms.has(code))
 let room={code,users:[],phase:'wait',start:0,updated:Date.now(),ticks:0,round:0}
 rooms.set(code,room);return room
}
function advance(room,now){
 if(room.phase!=='run')return
 const limit=Math.min(60*50,Math.floor((now-room.start)*60/1000))
 while(room.ticks<limit){
  for(let u of room.users)Course.step(u.r)
  room.ticks++
 }
 if(room.users.every(u=>u.r.done))room.phase='end'
}
// Tests pin this clock to make races deterministic; production keeps Date.now.
let clock=Date.now
function setClock(fn){clock=fn||Date.now}
setInterval(()=>{
 const now=Date.now()
 for(let [key,room] of rooms){
  if(now-room.updated>600000){rooms.delete(key);continue}
  if(room.phase==='wait'){
   room.users=room.users.filter(u=>now-u.seen<90000)
   if(!room.users.length)rooms.delete(key)
  }
  advance(room,now)
 }
},100).unref?.()
function api(data){
 let now=clock(),room=data.action==='create'?create():rooms.get(data.code)
 check(room,'Room expired or code incorrect.')
 advance(room,now)
 let u=room.users.find(i=>i.key===data.key)
 if(!u&&['create','join'].includes(data.action)){
  check(room.phase==='wait','Race already started. Ask for a new room.')
  check(room.users.length<4,'This room is full.')
  let id=[0,1,2,3].find(i=>!room.users.some(p=>p.id===i))
  u={id,key:token(),r:Course.rider(),name:aliases[id],last:0};room.users.push(u)
 }
 check(u,'You left this room. Join again.')
 room.updated=u.seen=now
 if(data.action==='leave'){
  room.users=room.users.filter(i=>i!==u)
  if(!room.users.length)rooms.delete(room.code)
  return {left:true}
 }
 if(data.action==='start'){
  check(u===room.users[0]&&room.phase==='wait','Only the host can start.')
  check(room.users.length>=2,'Waiting for a friend.')
  room.phase='run';room.start=now+3500;room.round++
 }
 if(data.action==='rematch'&&room.phase==='end'&&u===room.users[0]){
  room.phase='wait';room.ticks=0;room.start=0
  for(let p of room.users){p.r=Course.rider();p.last=0}
 }
 if(room.phase==='run'&&now>=room.start&&Number.isSafeInteger(data.n)&&data.n>u.last){
  u.last=data.n;Course.input(u.r,data.lane,data.jump===true)
 }
 return {key:u.key,id:u.id,host:room.users[0].id,phase:room.phase,code:room.code,until:room.start-now,round:room.round,
  users:room.users.map(p=>({id:p.id,name:p.name,r:p.r}))}
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 try{
 const url=new URL(req.url,'http://localhost')
 if(req.method==='POST'&&url.pathname==='/room'){
  res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
  check(req.headers['content-type']==='application/json','JSON required.')
  if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host,'Check server hostname.')
  let body='';for await(const chunk of req){body+=chunk;check(body.length<=1500,'Input too large.')}
  return res.end(JSON.stringify(api(JSON.parse(body))))
 }
 if(req.method==='GET'&&url.pathname==='/config.json'){
  res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({bot}))
 }
 let key=url.pathname==='/'?'/index.html':url.pathname
 if(req.method!=='GET'||!files.has(key)){
  if(req.method==='GET'&&files.has(key.replace(/\/$/,'')+'/index.html'))key=key.replace(/\/$/,'')+'/index.html'
  else{res.writeHead(404);return res.end()}
 }
 res.setHeader('Content-Type',types[key.split('.').pop()]||'application/octet-stream')
 res.end(files.get(key))
 }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e instanceof SyntaxError?'Invalid input.':e.message}))}
})
function main(){
 server.listen(port,process.env.HOST||'0.0.0.0',()=>{
  console.log('Gift Drift | Summit Sprint\nThis computer    http://localhost:'+port)
  if(!process.env.HOST)for(let adapters of Object.values(os.networkInterfaces()))for(let a of adapters)
  if(!a.internal&&a.family==='IPv4')console.log('Local network    http://'+a.address+':'+port)
  console.log('Keep this window open while racing. Press Ctrl+C to stop.')
  if(process.env.LAUNCH_BROWSER==='yes'&&process.platform==='win32'){
   require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler','http://localhost:'+port+'/'],()=>{})
  }
  // Optional Telegram bot. Needs BOT_TOKEN + BOT_USERNAME + APP_URL (HTTPS).
  // Without them the server stays in token-free local-play mode.
  if(process.env.BOT_TOKEN)try{
   const tg=telegramBot.createBot({token:process.env.BOT_TOKEN,username:process.env.BOT_USERNAME,appUrl:process.env.APP_URL})
   console.log('Telegram bot @'+tg.username+' enabled — /start or /play opens '+tg.appUrl)
   tg.announce().catch(e=>console.log('Telegram registration failed:',e.message))
   tg.run().catch(e=>console.log('Telegram polling stopped:',e.message))
  }catch(e){console.log('Telegram bot disabled:',e.message)}
 })
}
if(require.main===module)main()
module.exports={api,server,setClock}
