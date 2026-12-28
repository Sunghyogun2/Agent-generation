const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
ctx.scale(2,2)
const atlas={
 front:[0,46,34,528,558],back:[0,671,36,508,555],tree:[0,90,660,442,569],house:[0,642,686,575,535],
 gift:[1,407,54,275,298],mint:[1,763,51,276,300],cup:[1,24,400,320,310],star:[1,398,399,289,285],heart:[1,751,421,300,257],
 fox:[1,29,744,313,329],bear:[1,385,740,313,334],deer:[1,730,749,337,325],bunny:[1,1089,741,344,334]}
const media=['../riders.png','../toys.png','../resort.png'],pics=media.map(src=>{let im=new Image();im.src=src;return im})
const loaded=Promise.all(pics.map(im=>im.decode()).concat(['Soft','Round','Body'].map(f=>document.fonts.load('20px '+f))))
function sprite(name,w,angle=0){
 const [i,x,y,a,b]=atlas[name],s=w/a
 return '<i class="sprite" style="background-image:var(--pic'+i+');width:'+w+'px;height:'+b*s+'px;background-size:'+pics[i].naturalWidth*s+'px '+pics[i].naturalHeight*s+'px;background-position:-'+x*s+'px -'+y*s+'px;transform:rotate('+angle+'deg)"></i>'
}
function toy(name,x,y,w,angle=0){
 const [i,a,b,c,d]=atlas[name],h=w*d/c
 ctx.save();ctx.translate(x,y-h/2);ctx.rotate(angle);ctx.drawImage(pics[i],a,b,c,d,-w/2,-h/2,w,h);ctx.restore()
}
function oval(x,y,w,h,c){ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function round(x,y,w,h,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function poly(c,...p){ctx.fillStyle=c;ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill()}
function grad(y,h,colors){let g=ctx.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function textAt(t,x,y,s,c='#fff'){ctx.fillStyle=c;ctx.font=s+'px Soft';ctx.textAlign='center';ctx.fillText(t,x,y)}
function flakes(time){
 for(let i=0;i<43;i++){
  let x=(i*83.69+Math.sin(i+time*.7)*12+390)%390,y=(i*215.9+time*(6+i%11))%830
  oval(x,y,1+i%3,1+i%3,'#ffffffaa')
 }
}
function menuScene(t){
 ctx.fillStyle=grad(370,485,['#d5eaff','#eef9ff','#acd4ee']);ctx.fillRect(0,0,390,844)
 ctx.drawImage(pics[2],-299,0,1035,583)
 toy('tree',16,537,137);toy('tree',372,533,126)
 oval(198,577,141,19,'#397bb636');oval(190,575,103,10,'#397bb61c')
 for(let i=0;i<54;i++)oval((i*77.3)%390,553+Math.sin(i*5)*19,2+i%6,2+i%6,'#ffffffb0')
 toy('front',191,568+Math.sin(t*2.1)*4,260)
 toy('gift',4,829,120,.24);toy('mint',377,877,137,-.21)
 flakes(t)
}
function center(z){return 230*Math.sin(z*.043)+103*Math.sin(z*.078+.4)}
function project(z,base){
 const d=z-base,f=26/(26+d),y=203+440*f
 return {x:195+(center(z)-center(base))*f,w:178*f,y,f}
}
function strip(p,q,l,r,c){
 poly(c,p.x+p.w*l,p.y+1,p.x+p.w*r,p.y+1,q.x+q.w*r,q.y,q.x+q.w*l,q.y)
}
function gate(p,finish){
 const w=p.w*2,h=150*p.f
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.f,p.f)
 for(let i of [-1,1]){
  round(i*174-8,-154,16,156,7,'#ad263c')
  for(let j=0;j<5;j++)round(i*174-8,-28*j-14,16,12,3,'#fff5e3')
  oval(i*174,-155,12,12,'#ffc536')
 }
 round(-184,-178,368,53,15,'#ae203a')
 round(-184,-182,368,51,15,grad(-182,51,['#ff7963','#e82843']))
 textAt(finish?'FINISH':'START',0,-145,37)
 for(let x of [-110,110])toy('star',x,-137,39)
 ctx.restore()
}
function item(o,p){
 const x=p.x+o.lane*p.w*.63,y=p.y,k=p.f
 ctx.save();ctx.translate(x,y);ctx.scale(k,k)
 if(o.type==='gift'){
  oval(0,0,23,7,'#4275a255');toy('gift',0,-7,50,.1)
 }else if(o.type==='block'){
  oval(0,0,57,9,'#21587755')
  round(-50,-39,100,43,9,'#aa1932');round(-50,-44,100,41,9,grad(-44,45,['#ff7160','#eb273b']))
  for(let i=-45;i<30;i+=29)poly('#fff7e7',i,-6,i+14,-6,i+32,-40,i+18,-40)
  round(-50,-46,100,7,4,'#fff3dd')
 }else{
  let ramp=o.type==='ramp'
  poly(ramp?'#b3651e':'#047088',-57,7,57,7,46,-49,-46,-49)
  poly(ramp?'#ffb11a':'#08ceb8',-56,0,56,0,45,-49,-45,-49)
  for(let j=0;j<2;j++){
   let h=j*-21;poly('white',-36,h-5,0,h-23,36,h-5,20,h-5,0,h-14,-20,h-5)
  }
  if(ramp){round(-47,-66,94,24,6,'#f5901e');textAt('JUMP',0,-47,21)}
 }
 ctx.restore()
}
function raceScene(r,others,t,trail){
 const base=r.z
 ctx.drawImage(pics[2],-137-Math.sin(base*.038)*64,0,635,357)
 ctx.fillStyle=grad(252,592,['#c2e0fa','#86badf','#c9e8ff']);ctx.fillRect(0,255,390,590)
 ctx.fillStyle=grad(247,38,['#c1e0f700','#bfdff9']);ctx.fillRect(0,247,390,38)
 const floor=grad(255,515,['#cde6f9','#f1f9ff','#ddeffd'])
 const start=Math.floor(base)-10,end=Math.floor(base)+178
 for(let z=end;z>=start;z--){
  const p=project(z,base),q=project(z+1,base)
  strip(p,q,-1.12,1.12,'#79b5dc')
  strip(p,q,-1.06,1.06,Math.floor(z/4)%2?'#ff5760':'#fff9e9')
  strip(p,q,-1,1,floor)
  for(let a of [-1,1]){
   if(z%6<3)strip(p,q,a*.315-.008,a*.315+.008,'#93badd66')
   strip(p,q,a*.92-.009,a*.92+.009,'#9ccbecaa')
  }
  if(z===0||z===599||z===600){
   for(let i=0;i<18;i++)strip(p,q,i/9-1,(i+1)/9-1,(z+i)%2?'#224969':'#fff')
  }
 }
 let list=[]
 for(let z=Math.ceil(start/8)*8;z<end;z+=8){
  for(let sign of [-1,1]){
   let p=project(z,base),x=p.x+sign*p.w*1.11
   if(z%16===0)list.push({z,draw:()=>{
    round(x-3*p.f,p.y-53*p.f,6*p.f,54*p.f,3*p.f,'#165779')
    poly(sign===1?'#f73446':'#009e93',x,p.y-52*p.f,x+sign*30*p.f,p.y-41*p.f,x,p.y-30*p.f)
   }})
   if(z%16===0&&sign===1||z%16!==0&&sign===-1){
    let house=(z+8)%80===0,xx=p.x+sign*p.w*(house?2.13:1.72)
    list.push({z,draw:()=>{oval(xx,p.y,75*p.f,13*p.f,'#22548133');toy(house?'house':'tree',xx,p.y,(house?245:145)*p.f)}})
   }
  }
 }
 for(let i=r.idx;i<Course.objects.length;i++){
  let o=Course.objects[i];if(o.z>end)break
  list.push({z:o.z,draw:()=>item(o,project(o.z,base))})
 }
 for(let z of [0,600]){
  if(z>=base-6&&z<end)list.push({z,draw:()=>{ctx.globalAlpha=Math.min(1,Math.max(0,1+(z-base)/6));gate(project(z,base),z===600);ctx.globalAlpha=1}})
 }
 for(let u of others){
  let other=u.r
  if(other.z<base-7||other.z>end)continue
  list.push({z:other.z+.2,draw:()=>{
   let p=project(other.z,base),x=p.x+other.x*p.w*.63,y=p.y-Math.sin(Math.PI*other.jump/(other.air||1))*75
   ctx.globalAlpha=.72;toy('back',x,y,78*p.f);ctx.globalAlpha=1
   let labelX=Math.max(27,Math.min(363,x+(Math.abs(other.x-r.x)<.44&&Math.abs(other.z-base)<5?(u.id-1.5)*48:0)));round(labelX-24,y-108*p.f-18,48,19,8,'#215275');textAt(u.name,labelX,y-108*p.f-4,14)
  }})
 }
 list.sort((a,b)=>b.z-a.z).forEach(e=>e.draw())
 const x=195+r.x*112,y=643-Math.max(0,Math.sin(Math.PI*r.jump/(r.air||1)))*108
 const powder=['#ffffff','#ffb614','#e15dff','#0ccdb5'][trail]
 for(let side of [-1,1])for(let i=0;i<17;i++){
  let f=(i/17+t*1.9)%1
  oval(x+side*(20+f*52+9*Math.sin(i*61)),645+f*64+12*Math.cos(i),2+(1-f)*5,2+(1-f)*5,r.boost>0?'#ffcc23':powder)
 }
 oval(x,644,49,12,'#36597e40')
 let lean=(r.lane-r.x)*.22+Math.cos(base*.043)*.065
 toy('back',x,y,97,lean+(r.slow>0?.15*Math.sin(t*35):0))
 if(r.z>507-Course.speed(r)*.9&&r.z<506&&r.jump<=0) {round(128,345,134,37,16,'#ce293c');textAt('Jump now!',195,371,23)}
}

