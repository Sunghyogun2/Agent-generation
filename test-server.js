// Run with node test-server.js. Starts the real HTTP server in-process on an
// ephemeral port and checks the request layer: static files, the room API,
// origin/size guards and token secrecy. No Telegram network traffic — the bot
// only starts in server.js's main(), which requiring the module does not run.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
process.env.BOT_TOKEN='1234567890:AAExampleTokenExampleTokenExample'
process.env.BOT_USERNAME='SummitSprintBot'
process.env.APP_URL='https://summit.example.org'
const S=require('./server.js')
const server=S.server
async function main(){
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port
const TOKEN=process.env.BOT_TOKEN

try{
 // --- static files -----------------------------------------------------------
 const index=await fetch(base+'/')
 assert.equal(index.status,200)
 assert.match(await index.text(),/<title>Gift Drift · Game Store<\/title>/)
 const game=await fetch(base+'/play/')
 assert.equal(game.status,200)
 assert.match(await game.text(),/<title>Gift Drift · Summit Sprint<\/title>/)
 assert.equal((await fetch(base+'/play')).status,200,'directory path without slash resolves too')
 const css=await fetch(base+'/play/style.css')
 assert.equal(css.headers.get('content-type'),'text/css')
 assert.equal(css.status,200)
 assert.equal((await fetch(base+'/games.js')).status,200)
 assert.equal((await fetch(base+'/safe-area.js')).status,200)
 assert.equal((await fetch(base+'/rules.js')).status,200,'shared simulation stays at the root')
 assert.equal((await fetch(base+'/missing.js')).status,404)
 assert.equal((await fetch(base+'/nope/')).status,404)
 assert.equal((await fetch(base+'/../server.js')).status,404,'path traversal is not served')

 // --- /config.json exposes the public username only, never the token ----------
 const cfg=await fetch(base+'/config.json')
 assert.deepEqual(await cfg.json(),{bot:'SummitSprintBot'})
 const cfgText=await (await fetch(base+'/config.json')).text()
 assert.ok(!cfgText.includes(TOKEN),'the bot token must never reach the client')
 // None of the browser-facing files may reference the token either.
 for(const name of fs.readdirSync(path.join(__dirname,'public'))){
  if(!/\.(js|html|css)$/.test(name))continue
  const body=fs.readFileSync(path.join(__dirname,'public',name),'utf8')
  assert.ok(!body.includes('BOT_TOKEN')&&!body.includes(TOKEN),name+' must stay token-free')
 }

 // --- room API happy path -------------------------------------------------------
 const create=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action:'create'})})
 assert.equal(create.status,200)
 assert.match(create.headers.get('content-type'),/application\/json/)
 const room=await create.json()
 assert.match(room.code,/^[A-Z0-9]{6}$/)
 assert.equal(room.users.length,1)
 const sameOrigin=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json',
  'Origin':base},body:JSON.stringify({action:'join',code:room.code})})
 assert.equal(sameOrigin.status,200)
 assert.equal((await sameOrigin.json()).users.length,2)

 // --- guards ---------------------------------------------------------------------
 const spoofed=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json',
  'Origin':'https://evil.example'},body:JSON.stringify({action:'join',code:room.code})})
 assert.equal(spoofed.status,400)
 assert.match((await spoofed.json()).error,/hostname/)
 const wrongType=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'text/plain'},body:'{}'})
 assert.equal(wrongType.status,400)
 const badJson=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json'},body:'{oops'})
 assert.equal(badJson.status,400)
 assert.match((await badJson.json()).error,/Invalid input/)
 const huge=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action:'create',pad:'x'.repeat(1600)})})
 assert.equal(huge.status,400)
 assert.match((await huge.json()).error,/Input too large/)
 const unknown=await fetch(base+'/room',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({action:'join',code:'ZZZZZZ'})})
 assert.equal(unknown.status,400)
 assert.match((await unknown.json()).error,/expired or code incorrect/)
}finally{
 await new Promise(r=>server.close(r))
 S.setClock(null)
}
}
main().then(()=>console.log('Server tests passed: static files, config.json secrecy, room API, origin/size guards.'))
 .catch(e=>{console.error(e);process.exit(1)})
