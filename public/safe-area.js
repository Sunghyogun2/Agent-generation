// Telegram viewport insets, shared by the store and every game page.
// Telegram reports two independent layers:
//   safeAreaInset          — the device notch / home bar / rounded corners
//   contentSafeAreaInset   — Telegram's own UI (header bar, e.g. 76 px)
// A stage must dodge both, so the effective inset per edge is the maximum.
const SafeArea=(()=>{
 const zero={top:0,right:0,bottom:0,left:0}
 function pick(v){
  const o={...zero}
  if(v&&typeof v==='object')for(const k of ['top','right','bottom','left']){
   const n=Number(v[k])
   if(Number.isFinite(n)&&n>0)o[k]=Math.round(n)
  }
  return o
 }
 function resolve(device,content){
  const d=pick(device),c=pick(content)
  return {top:Math.max(d.top,c.top),right:Math.max(d.right,c.right),
   bottom:Math.max(d.bottom,c.bottom),left:Math.max(d.left,c.left)}
 }
 function fromTelegram(tg){
  return resolve(tg&&tg.safeAreaInset,tg&&tg.contentSafeAreaInset)
 }
 const api={zero,resolve,fromTelegram}
 if(typeof window!=='undefined')window.SafeArea=api
 if(typeof module!=='undefined')module.exports=api
 return api
})()
