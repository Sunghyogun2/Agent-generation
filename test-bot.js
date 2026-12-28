// Run with node test-bot.js. Uses a mocked Telegram transport — no network
// access and no real bot token are involved.
const assert=require('node:assert/strict')
const {createBot,parseCommand,validateAppUrl,joinLink}=require('./bot.js')
const TOKEN='1234567890:AAExampleTokenExampleTokenExample'
const USERNAME='SummitSprintBot'
const APP_URL='https://summit.example.org/'
async function main(){
const sent=[]
const calls=[]
const transport=async(method,payload)=>{calls.push([method,payload]);if(method==='sendMessage')return {message_id:1};return true}
const bot=createBot({token:TOKEN,username:USERNAME,appUrl:APP_URL,transport,log:()=>{}})

// --- configuration validation -------------------------------------------------
assert.throws(()=>createBot({token:'not-a-token',username:USERNAME,appUrl:APP_URL,transport}),/BOT_TOKEN/)
assert.throws(()=>createBot({token:TOKEN,username:'bad name!',appUrl:APP_URL,transport}),/BOT_USERNAME/)
assert.throws(()=>createBot({token:TOKEN,username:USERNAME,appUrl:'http://summit.example.org',transport}),/https/)
assert.throws(()=>createBot({token:TOKEN,username:USERNAME,appUrl:'',transport}),/APP_URL/)
assert.throws(()=>createBot({token:TOKEN,username:USERNAME,appUrl:'https://user:pw@summit.example.org',transport}),/credentials/)
assert.throws(()=>validateAppUrl('ftp://summit.example.org'),/https/)
assert.equal(validateAppUrl('https://summit.example.org/app/'),APP_URL+'app/')
assert.equal(createBot({token:TOKEN,username:USERNAME,appUrl:APP_URL,transport,log:()=>{}}).appUrl,APP_URL)

// --- launch-parameter parsing (untrusted hints) --------------------------------
assert.deepEqual(parseCommand('/start'),{command:'start',payload:''})
assert.deepEqual(parseCommand('/start abc123'),{command:'start',payload:'ABC123'})
assert.deepEqual(parseCommand('  /PLAY  '),{command:'play',payload:''})
assert.equal(parseCommand('/start ABC123 extra'),null)
assert.equal(parseCommand('/help'),null)
assert.equal(parseCommand('hello'),null)
assert.equal(parseCommand(undefined),null)

// --- message composition --------------------------------------------------------
const welcome=bot.replyFor('start','')
assert.match(welcome.text,/Gift Drift/)
assert.equal(welcome.reply_markup.inline_keyboard[0][0].web_app.url,APP_URL,'/start opens the store')
assert.match(welcome.reply_markup.inline_keyboard[0][0].text,/store/i)
assert.equal(bot.replyFor('play','').reply_markup.inline_keyboard[0][0].web_app.url,APP_URL+'play/')
assert.notEqual(bot.replyFor('play','').text,welcome.text)
// A valid six-character room code produces the startapp invite button.
const join=bot.replyFor('start','ABC123')
assert.match(join.text,/ABC123/)
assert.equal(join.reply_markup.inline_keyboard[0][0].url,joinLink(USERNAME,'ABC123'))
assert.equal(join.reply_markup.inline_keyboard[0][0].url,'https://t.me/SummitSprintBot?startapp=ABC123')
assert.equal(join.reply_markup.inline_keyboard[1][0].web_app.url,APP_URL+'play/?room=ABC123')
// Malformed payloads fall back to the welcome text and are never echoed back.
const hostile=bot.replyFor('start','DROP;TABLE')
assert.equal(hostile.text,welcome.text)
assert.ok(!JSON.stringify(hostile).includes('DROP'))
assert.ok(!JSON.stringify(hostile).includes('TABLE'))

// --- update handling ------------------------------------------------------------
const base={message:{message_id:9,date:1,chat:{id:42,type:'private'}}}
const run=update=>bot.handleUpdate(update)
calls.length=0
await run({...base,message:{...base.message,text:'/start'}})
let p=calls.at(-1)[1]
assert.equal(p.chat_id,42)
assert.match(p.text,/Welcome/)
assert.equal(p.link_preview_options.is_disabled,true)
await run({...base,message:{...base.message,text:'/start ab12cd'}})
p=calls.at(-1)[1]
assert.match(p.text,/AB12CD/)
assert.equal(p.reply_markup.inline_keyboard[0][0].url,'https://t.me/SummitSprintBot?startapp=AB12CD')
await run({...base,message:{...base.message,text:'what is this?'}})
assert.match(calls.at(-1)[1].text,/Send \/start or \/play/)
// Groups, channels, stickers and attachment-only messages are ignored.
const before=calls.length
assert.equal(await run({...base,message:{...base.message,chat:{id:1,type:'group'},text:'/start'}}),null)
assert.equal(await run({...base,message:{...base.message,chat:{id:1,type:'channel'},text:'/start'}}),null)
assert.equal(await run({...base,message:{...base.message,sticker:{}}}),null)
assert.equal(await run({callback_query:{id:'1'}}),null)
assert.equal(await run(undefined),null)
assert.equal(calls.length,before,'ignored updates produce no Telegram requests')

// --- token secrecy ----------------------------------------------------------------
for(const [method,payload] of calls)assert.ok(!JSON.stringify(payload).includes(TOKEN),'token leaked via '+method)
for(const r of [welcome,join])assert.ok(!JSON.stringify(r).includes(TOKEN))
assert.ok(!('token' in bot)&&!JSON.stringify(bot).includes(TOKEN))
// Failing transport: the token must not appear in error paths or logs either.
const logLines=[]
const broken=createBot({token:TOKEN,username:USERNAME,appUrl:APP_URL,
 transport:async()=>{throw Error('network unreachable')},log:(...a)=>logLines.push(a.join(' ')),retryDelay:1})
let polls=0
const failBot=createBot({token:TOKEN,username:USERNAME,appUrl:APP_URL,
 transport:async(method)=>{
  if(method!=='getUpdates')throw Error('unexpected '+method)
  polls++
  if(polls>=3){failBot.stop();throw Error('network unreachable')}
  throw Error('network unreachable')
 },log:(...a)=>logLines.push(a.join(' ')),retryDelay:1})
await failBot.run()
assert.equal(polls,3)
assert.equal(logLines.filter(l=>l.includes('Poll failed')).length,2)
assert.ok(!logLines.join('\n').includes(TOKEN))

// --- long polling with mocked requests ---------------------------------------------
calls.length=0;sent.length=0
let pollCount=0
const loop=createBot({token:TOKEN,username:USERNAME,appUrl:APP_URL,log:()=>{},
 transport:async(method,payload)=>{
  calls.push([method,payload])
  if(method==='getUpdates'){
   pollCount++
   if(pollCount===1)return [{update_id:10,message:{message_id:1,date:0,chat:{id:7,type:'private'},text:'/start'}}]
   loop.stop();return []
  }
  if(method==='sendMessage'){sent.push(payload);return {message_id:2}}
  return true
 }})
await loop.run()
assert.deepEqual(calls.map(c=>c[0]),['getUpdates','sendMessage','getUpdates'])
assert.deepEqual(calls[0][1].allowed_updates,['message'])
assert.equal(calls[1][1].chat_id,7)
assert.match(calls[1][1].text,/Welcome/)
assert.equal(calls[2][1].offset,11,'processed updates are acked with offset+1')
assert.equal(sent.length,1)

// --- announce: command menu and Play menu button -------------------------------------
calls.length=0
assert.equal(await bot.announce(),true)
assert.equal(calls[0][0],'setMyCommands')
assert.deepEqual(calls[0][1].commands.map(c=>c.command),['start','play'])
assert.equal(calls[1][0],'setChatMenuButton')
assert.equal(calls[1][1].menu_button.type,'web_app')
assert.equal(calls[1][1].menu_button.web_app.url,APP_URL)
}
main().then(()=>console.log('Telegram bot tests passed: mocked transport, /start, /play, startapp codes, secrecy, long polling.'))
 .catch(e=>{console.error(e);process.exit(1)})
