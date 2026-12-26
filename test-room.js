// Run with node test-room.js. Exercises the real room server logic in-process
// with a pinned clock, so the whole race is deterministic and instant.
// Covers: shared countdown, lane/jump inputs, consistent results on both
// clients, rematch, guest aliases and the four-player room limit.
const assert=require('node:assert/strict')
const C=require('./public/rules.js')
const S=require('./server.js')

// Pin the clock 10 minutes ahead so the real-time sweeper interval (which uses
// Date.now() directly) stays a no-op while this test drives virtual time.
let now=Date.now()+600000
S.setClock(()=>now)
const CODE=/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/

// --- four-player limit -------------------------------------------------------
const full=S.api({action:'create'})
assert.match(full.code,CODE)
for(let i=0;i<3;i++)S.api({action:'join',code:full.code})
const fview=S.api({action:'',code:full.code,key:full.key,n:1})
assert.deepEqual(fview.users.map(u=>u.id),[0,1,2,3])
assert.deepEqual(fview.users.map(u=>u.name),['Pip','Coco','Lulu','Rudy'])
assert.throws(()=>S.api({action:'join',code:full.code}),/This room is full\./,'a fifth rider cannot enter a full room')

// --- two-player room ----------------------------------------------------------
const a=S.api({action:'create'})
const b=S.api({action:'join',code:a.code})
assert.equal(a.id,0);assert.equal(a.users[0].name,'Pip')
assert.equal(b.id,1);assert.equal(b.users[1].name,'Coco')
assert.equal(b.host,0)
assert.throws(()=>S.api({action:'start',code:a.code,key:b.key}),/Only the host can start\./)
assert.throws(()=>S.api({action:'start',code:a.code,key:'bogus'}),/You left this room|expired or code incorrect|Join again/)

// --- common countdown -----------------------------------------------------------
const startAt=now
const sa=S.api({action:'start',code:a.code,key:a.key})
assert.equal(sa.phase,'run');assert.equal(sa.round,1)
const sb=S.api({action:'',code:a.code,key:b.key,n:0})
assert.equal(sa.until,3500);assert.equal(sb.until,3500,'both riders see the same countdown')
let n1=0,n2=0
n1++;const early=S.api({action:'',code:a.code,key:a.key,n:n1,lane:1,jump:true})
now=startAt+1200
n1++;const countdown=S.api({action:'',code:a.code,key:a.key,n:n1,lane:1,jump:true})
assert.equal(countdown.until,2300)
assert.equal(countdown.users[0].r.lane,0,'inputs are ignored during the countdown')
assert.equal(countdown.users[0].r.jump,0)

// --- the race: rider A follows the pickups, rider B rides straight ---------------
const pilot=view=>{
 const r=view.users[0].r
 const o=C.objects.slice(r.idx).find(o=>o.type!=='block')
 const jump=C.objects.slice(r.idx).some(bl=>bl.type==='block'&&bl.lane===r.lane&&bl.z-r.z<9)
 return [o?o.lane:0,jump]
}
let viewA=sa,viewB=sb,probed=false,steps=0
while(steps++<1600&&!(viewA.users.every(u=>u.r.done))){
 now+=50
 const [lane,jump]=pilot(viewA)
 n1++;viewA=S.api({action:'',code:a.code,key:a.key,n:n1,lane,jump})
 n2++;viewB=S.api({action:'',code:a.code,key:b.key,n:n2,lane:0})
 if(!probed&&viewA.users[0].r.lane===1){
  // A stale input counter must be ignored: same n, different lane, no effect.
  const stale=S.api({action:'',code:a.code,key:a.key,n:n1,lane:-1})
  assert.equal(stale.users[0].r.lane,1,'stale inputs are rejected')
  probed=true
 }
}
assert.ok(probed,'the steered rider changed lanes')
assert.ok(steps<1600,'both riders finished inside the simulation cap')
assert.equal(viewA.phase,'end');assert.equal(viewB.phase,'end')
// Both clients hold identical, consistent results.
assert.equal(JSON.stringify(viewA.users),JSON.stringify(viewB.users),'rider snapshots agree on both clients')
assert.equal(viewA.round,viewB.round)
const [ra,rb]=viewA.users.map(u=>u.r)
assert.ok(ra.done&&rb.done)
assert.ok(ra.time>25&&ra.time<34,'steered run lands in the gold range, got '+ra.time.toFixed(2)+'s')
assert.ok(rb.time>29&&rb.time<45,'straight run is slow, got '+rb.time.toFixed(2)+'s')
assert.ok(ra.time<rb.time,'steering beats riding straight')
assert.ok(ra.clears>=1,'jump inputs cleared at least one barrier')
assert.ok(ra.pads>=1,'boost pads triggered')
assert.ok(ra.gifts>=10,'gifts collected along the line')

// --- rematch ----------------------------------------------------------------------
n2++;const notHost=S.api({action:'rematch',code:a.code,key:b.key,n:n2,lane:0})
assert.equal(notHost.phase,'end','only the host can call a rematch')
n1++;const rm=S.api({action:'rematch',code:a.code,key:a.key,n:n1,lane:0})
assert.equal(rm.phase,'wait')
assert.equal(rm.round,1,'the round counter only advances when the host starts')
assert.ok(rm.users.every(u=>u.r.z===0&&u.r.time===0&&u.r.gifts===0&&!u.r.done),'riders reset for round two')
const s2=S.api({action:'start',code:a.code,key:a.key})
assert.equal(s2.round,2);assert.equal(s2.until,3500)
now+=3600
n1++;const mid2=S.api({action:'',code:a.code,key:a.key,n:n1,lane:-1})
assert.equal(mid2.users[0].r.lane,-1,'inputs work again in round two')
assert.ok(mid2.users[0].r.z>0,'the second race is moving')

// --- leaving ------------------------------------------------------------------------
assert.deepEqual(S.api({action:'leave',code:a.code,key:b.key}),{left:true})
n1++;const alone=S.api({action:'',code:a.code,key:a.key,n:n1,lane:0})
assert.equal(alone.users.length,1)
S.api({action:'leave',code:a.code,key:a.key})
assert.throws(()=>S.api({action:'',code:a.code,key:a.key,n:++n1,lane:0}),/expired or code incorrect/)

console.log('Room tests passed: 4-player limit, common countdown, inputs, consistent results, rematch, leave.')
