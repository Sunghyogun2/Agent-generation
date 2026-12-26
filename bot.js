// Optional Telegram bot entry point for Gift Drift · Summit Sprint.
// Enabled by server.js only when BOT_TOKEN, BOT_USERNAME and APP_URL are all
// configured. Requires Node 18+ (built-in fetch), no packages.
//
// Secrecy: the bot token stays inside this process. It is only used to build
// api.telegram.org request URLs and is never placed in a message, a button, a
// log line, a return value or any client-facing payload. /config.json exposes
// nothing but the public bot username.
//
// Trust: everything that arrives from users is treated as an untrusted hint.
// Message text is parsed for /start and /play, and a six-character room code is
// the only payload ever echoed back — after strict validation. The bot never
// asserts who a rider is; the room server keeps assigning guest aliases.
'use strict'

const ROOM_CODE=/^[A-Z0-9]{6}$/
const BOT_USERNAME=/^[A-Za-z0-9_]{5,32}$/
const BOT_TOKEN=/^[0-9]{5,32}:[A-Za-z0-9_-]{25,}$/

function check(cond,msg){if(!cond)throw Error(msg)}

// Telegram refuses to open Mini Apps that are not public HTTPS web addresses.
function validateAppUrl(raw){
 check(typeof raw==='string'&&raw.trim().length>0,'APP_URL is required when the Telegram bot is enabled (the public https:// origin of the Mini App).')
 check(raw.length<=512,'APP_URL is too long.')
 let url
 try{url=new URL(raw)}catch{throw Error('APP_URL is not a valid URL.')}
 check(url.protocol==='https:','APP_URL must start with https:// — Telegram will not open plain HTTP Mini Apps.')
 check(url.hostname.length>0,'APP_URL needs a hostname.')
 check(!url.username&&!url.password,'APP_URL must not embed credentials.')
 return url.toString()
}

function joinLink(username,code){
 return 'https://t.me/'+username+'?startapp='+code
}

// Extracts the command and payload from a private message. Returns null for
// anything that is not /start or /play. The payload is upper-cased because room
// codes are upper-case; anything strange fails validation later and is ignored.
function parseCommand(text){
 if(typeof text!=='string')return null
 const m=/^\/(start|play)(?:\s+(\S+))?$/.exec(text.trim().toLowerCase())
 if(!m)return null
 return {command:m[1],payload:m[2]?m[2].toUpperCase():''}
}

// Fetch-based transport for production. Test suites inject their own transport
// instead, so no network access happens under `node test-bot.js`.
function fetchTransport(token){
 const base='https://api.telegram.org/bot'+token+'/'
 return async(method,payload,timeoutMs=45000)=>{
  let res
  try{
   res=await fetch(base+method,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(timeoutMs)})
  }catch(e){throw Error('Telegram request failed: '+(e&&e.name==='TimeoutError'?'timed out':'network error'))}
  let body
  try{body=await res.json()}catch{throw Error('Telegram returned invalid JSON for '+method+'.')}
  if(!body.ok)throw Error('Telegram API error '+method+': '+(body.description||res.status))
  return body.result
 }
}

function createBot(options={}){
 const token=typeof options.token==='string'?options.token:(process.env.BOT_TOKEN||'')
 const username=typeof options.username==='string'?options.username:(process.env.BOT_USERNAME||'')
 const appUrl=validateAppUrl(typeof options.appUrl==='string'?options.appUrl:(process.env.APP_URL||''))
 check(BOT_TOKEN.test(token.trim()),'BOT_TOKEN is missing or malformed — it looks like 1234567890:AA… and comes from @BotFather.')
 check(BOT_USERNAME.test(username),'BOT_USERNAME must be the bot handle without @ (5–32 letters, digits or underscore).')
 const call=options.transport||fetchTransport(token.trim())
 const log=options.log||((...a)=>console.log('[bot]',...a))
 const pollTimeout=options.pollTimeout??25
 const retryDelay=options.retryDelay??3000

 function playKeyboard(){
  return {inline_keyboard:[[{text:'Open Summit Sprint',web_app:{url:appUrl}}]]}
 }
 function joinKeyboard(code){
  return {inline_keyboard:[
   [{text:'Join room '+code,url:joinLink(username,code)}],
   [{text:'Open Summit Sprint',web_app:{url:appUrl}}]]}
 }
 const WELCOME='❄ Welcome to Gift Drift · Summit Sprint!\n\nA penguin courier, 600 metres of winding piste and a trail of presents. Ride solo, or create a room and race up to three friends.\n\nTap the button below to open the Mini App.'
 const roomMessage=code=>'Room '+code+' is waiting on the hill.\n\nOpen the Mini App with the button below, then press Join to confirm your seat. Rooms hold 2–4 riders and the host starts the countdown.'

 // Pure message composer: command plus validated payload in, text and buttons
 // out. Invalid payloads fall back to the welcome message and are never echoed.
 function replyFor(command,payload=''){
  if(command==='start'&&ROOM_CODE.test(payload))
   return {text:roomMessage(payload),reply_markup:joinKeyboard(payload)}
  return {text:WELCOME,reply_markup:playKeyboard()}
 }

 // Handles one Telegram update. Only private-chat text messages are answered;
 // groups, channels, stickers and attachments are ignored.
 async function handleUpdate(update){
  const message=update&&update.message
  if(!message||!message.chat||message.chat.type!=='private')return null
  const text=typeof message.text==='string'?message.text:''
  let out
  const parsed=parseCommand(text)
  if(parsed)out=replyFor(parsed.command,parsed.payload)
  else if(text.trim())out={text:'I open the race. Send /start or /play to ride.'}
  else return null
  return call('sendMessage',{chat_id:message.chat.id,text:out.text,
   reply_markup:out.reply_markup,link_preview_options:{is_disabled:true}})
 }

 // Registers the command menu and the chat menu button ("Play" entry point)
 // that opens the Mini App. Runs once at startup.
 async function announce(){
  await call('setMyCommands',{commands:[
   {command:'start',description:'Welcome and open the race'},
   {command:'play',description:'Play Summit Sprint'}]})
  await call('setChatMenuButton',{menu_button:{type:'web_app',text:'Summit Sprint',web_app:{url:appUrl}}})
  return true
 }

 // Long-polling loop. Falls back and retries on network errors; acks each
 // update even if handling fails so one bad update cannot wedge the queue.
 let offset=0,running=false
 async function run(){
  running=true
  while(running){
   let updates
   try{updates=await call('getUpdates',{offset,timeout:pollTimeout,allowed_updates:['message']})}
   catch(e){
    if(!running)break
    log('Poll failed:',e.message)
    await new Promise(r=>setTimeout(r,retryDelay))
    continue
   }
   for(const u of updates||[]){
    offset=Number(u.update_id)+1
    try{await handleUpdate(u)}catch(e){log('Update '+u.update_id+' failed:',e.message)}
    if(!running)break
   }
  }
 }
 function stop(){running=false}

 return {username,appUrl,replyFor,handleUpdate,announce,run,stop}
}

module.exports={createBot,parseCommand,validateAppUrl,joinLink}
