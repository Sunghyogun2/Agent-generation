// Simulation shared by the standalone game and the room server.
// Positions are metres along the trail and lanes across it (-1, 0, 1).
const Course=(()=>{
const length=600,dt=1/60
const objects=[]
function add(z,lane,type){objects.push({z,lane,type})}
function gifts(z,lane,n=3){for(let i=0;i<n;i++)add(z+i*6,lane,'gift')}
gifts(15,0); add(39,0,'boost'); gifts(52,-1); add(69,0,'block')
add(86,-1,'ramp'); add(98,-1,'block');gifts(97,1)
gifts(122,0); add(144,1,'boost');add(144,-1,'block')
add(168,0,'block');add(168,1,'block');gifts(179,-1)
add(206,0,'ramp');add(219,0,'block');add(219,-1,'block')
gifts(236,1);add(255,1,'boost');add(280,-1,'block');add(280,0,'block')
gifts(284,1);gifts(310,0);add(337,1,'block');add(337,0,'block')
add(357,-1,'boost');gifts(373,-1);add(398,-1,'block')
add(413,1,'ramp');add(425,1,'block');add(425,0,'block')
gifts(439,0);add(464,0,'boost');gifts(478,1)
for(let lane of [-1,0,1])add(507,lane,'block')
gifts(520,-1);add(543,-1,'boost');add(543,0,'block')
gifts(561,0);gifts(579,1)
objects.sort((a,b)=>a.z-b.z)
const rider=()=>({z:0,x:0,lane:0,jump:0,boost:0,slow:0,time:0,gifts:0,hits:0,clears:0,pads:0,done:false,idx:0,seq:0,msg:''})
function input(r,lane,jump){
 if(r.done)return
 if([-1,0,1].includes(lane))r.lane=lane
 if(jump&&r.jump<=0&&r.slow<.65)r.jump=r.air=1
}
function event(r,msg){r.msg=msg;r.seq++}
function speed(r){return r.done?0:r.slow>0?10:r.boost>0?28:20}
function step(r){
 if(r.done)return
 r.x+=Math.sign(r.lane-r.x)*Math.min(5*dt,Math.abs(r.lane-r.x))
 for(let k of ['jump','slow','boost'])r[k]=Math.max(0,r[k]-dt)
 const v=speed(r)
 r.time+=dt;r.z+=v*dt
 while(r.idx<objects.length&&objects[r.idx].z<=r.z){
  let o=objects[r.idx++]
  if(Math.abs(o.lane-r.x)>(o.type==='block'?.62:.52))continue
  if(o.type==='gift'){r.gifts++;event(r,'+1 gift')}
  if(o.type==='boost'&&r.jump<.1){r.boost=1.65;r.slow=0;r.pads++;event(r,'Turbo!')}
  if(o.type==='ramp'&&r.jump<.1){r.jump=r.air=1.15;event(r,'Big air!')}
  if(o.type==='block'){
   if(r.jump>.06&&r.jump<r.air-.045){r.clears++;event(r,'Cleared!')}
   else{r.hits++;r.slow=1.05;r.boost=0;event(r,'Bump!')}
  }
 }
 if(r.z>=length){r.time-=(r.z-length)/v;r.z=length;r.done=true}
}
function rate(r){
 const stars=r.time<=30.000001&&r.gifts>=15?3:r.time<=32.000001&&r.gifts>=8?2:1
 return {stars,medal:['','Bronze','Silver','Gold'][stars],coins:stars*10+r.gifts*2+5*r.clears}
}
return {length,objects,rider,input,speed,step,dt,rate}
})()
if(typeof module!=='undefined')module.exports=Course
