// Run with node test.js. No packages or running server required.
const C=require('./public/rules.js'),assert=require('node:assert/strict')
function simulate(controller){
 let r=C.rider()
 for(let i=0;i<3600&&!r.done;i++){controller(r);C.step(r)}
 assert.equal(r.z,600);assert(r.done)
 return r
}
const still=simulate(()=>{})
assert(still.time>29&&still.time<36)
assert(still.hits>0&&still.pads>0&&still.clears>0)
const pilot=simulate(r=>{
 let o=C.objects.slice(r.idx).find(o=>o.type!=='block')
 let jump=C.objects.slice(r.idx).some(b=>b.type==='block'&&b.lane===r.lane&&b.z-r.z<9)
 C.input(r,o?o.lane:0,jump)
})
assert(C.rate(pilot).stars===3)
assert(pilot.time<still.time&&pilot.gifts>=15)
assert.equal(C.rate({...still,time:31,gifts:10}).stars,2)
assert.equal(C.rate({...still,time:39,gifts:0}).stars,1)
console.log('Straight run',still.time.toFixed(2),'s. Gold run',pilot.time.toFixed(2),'s and',pilot.gifts,'gifts.')

