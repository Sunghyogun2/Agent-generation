// Run with node test-store.js. Checks the game store manifest, the shared
// Telegram safe-area helper and the bot's store wiring. No network, no token.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const GAMES=require('./public/games.js')
const SafeArea=require('./public/safe-area.js')
const {createBot}=require('./bot.js')
async function main(){
// --- manifest: Summit Sprint is the first and only currently available game ---
assert.equal(GAMES.length,1)
const g=GAMES[0]
assert.equal(g.id,'summit-sprint')
assert.match(g.title,/Summit Sprint/)
for(const f of ['title','artwork','players','url'])assert.ok(g[f],f+' is required in every manifest entry')
assert.ok(g.solo&&g.multi,'solo and multiplayer info is required')
assert.ok(g.url.startsWith('/')&&g.url.endsWith('/'),'launch targets are root-relative directories')
assert.ok(fs.existsSync(path.join(__dirname,'public',g.artwork)),'artwork file must exist')
assert.ok(fs.existsSync(path.join(__dirname,'public',g.url,'index.html')),'launch target must contain index.html')

// --- safe areas: device inset and Telegram content inset combine per edge ----
assert.deepEqual(SafeArea.resolve(undefined,undefined),{top:0,right:0,bottom:0,left:0})
// Telegram's own chrome is a content inset: 76 px with zero device inset.
assert.deepEqual(SafeArea.resolve({top:0,right:0,bottom:0,left:0},{top:76,right:0,bottom:0,left:0}),
 {top:76,right:0,bottom:0,left:0})
assert.equal(SafeArea.resolve({},{top:76}).top,76,'partial insets still resolve')
assert.equal(SafeArea.resolve({top:59,bottom:34},{top:76}).top,76,'layers take the maximum')
assert.equal(SafeArea.resolve({top:59,bottom:34},{top:76}).bottom,34)
assert.equal(SafeArea.resolve({left:-9},{right:12}).right,12,'negative and missing values count as zero')
assert.equal(SafeArea.fromTelegram({safeAreaInset:{top:20,bottom:21},contentSafeAreaInset:{top:76,bottom:0}}).top,76)
assert.equal(SafeArea.fromTelegram({safeAreaInset:{top:20},contentSafeAreaInset:{top:76}}).bottom,0)
assert.deepEqual(SafeArea.fromTelegram(undefined),{top:0,right:0,bottom:0,left:0})

// --- bot wiring: menu button opens the store, /play launches the first game --
const APP_URL='https://summit.example.org/'
const calls=[]
const bot=createBot({token:'1234567890:AAExampleTokenExampleTokenExample',username:'SummitSprintBot',
 appUrl:APP_URL,transport:async(method,payload)=>{calls.push([method,payload]);return method==='sendMessage'?{message_id:1}:true},log:()=>{}})
const play=bot.replyFor('play','')
assert.equal(play.reply_markup.inline_keyboard[0][0].web_app.url,new URL(GAMES[0].url,APP_URL).toString())
assert.match(play.reply_markup.inline_keyboard[0][0].text,/Summit Sprint/)
const start=bot.replyFor('start','')
assert.equal(start.reply_markup.inline_keyboard[0][0].web_app.url,APP_URL)
const join=bot.replyFor('start','AB12CD')
assert.equal(join.reply_markup.inline_keyboard[1][0].web_app.url,
 new URL(GAMES[0].url,APP_URL).toString()+'?room=AB12CD')
calls.length=0
assert.equal(await bot.announce(),true)
assert.equal(calls[1][1].menu_button.web_app.url,APP_URL,'the chat menu button opens the store')
assert.deepEqual(calls[0][1].commands.map(c=>c.command),['start','play'])
assert.match(calls[0][1].commands[1].description,/Summit Sprint/)

// --- the pages reference what they need ---------------------------------------
const storeHtml=fs.readFileSync(path.join(__dirname,'public/index.html'),'utf8')
for(const f of ['games.js','safe-area.js','store.js'])assert.ok(storeHtml.includes(f),'store loads '+f)
assert.ok(storeHtml.includes('id="games"'),'the store has a games section')
const gameHtml=fs.readFileSync(path.join(__dirname,'public/play/index.html'),'utf8')
for(const f of ['../safe-area.js','../rules.js'])assert.ok(gameHtml.includes(f),'the game loads '+f)
const gameJs=fs.readFileSync(path.join(__dirname,'public/play/game.js'),'utf8')
assert.ok(gameJs.includes('contentSafeAreaChanged')&&gameJs.includes('safeAreaChanged'),'both inset events are handled')
assert.ok(gameJs.includes('goStore'),'the game can return to the store')
const storeJs=fs.readFileSync(path.join(__dirname,'public/store.js'),'utf8')
assert.ok(storeJs.includes('contentSafeAreaChanged'),'the store handles the content inset event')
assert.ok(storeJs.includes("location.replace(games[0].url+'?room='+code)"),'room codes hop to the join screen')
console.log('Store tests passed: manifest, safe-area insets (76 px content case), bot wiring, page references.')
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
