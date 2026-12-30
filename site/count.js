'use strict';
{
// 上香與訪客人數。只送出隨機代碼，不送任何個人資料；API 連不上時整區隱藏，不影響地圖。
const api=window.MAZU_API,$=i=>document.getElementById(i),fane=$('fane'),joss=$('joss'),KEY='mazu-joss';
const store={get(){try{return localStorage.getItem(KEY)}catch{return null}},set(v){try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch{}}};
let token=store.get(),lit=!!token;
const num=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('zh-TW'):'–';
function face(note){joss.setAttribute('aria-pressed',lit);$('jt').textContent=note||(lit?'已上香，再按可收回':'為媽祖上一炷香')}
function show(d){$('jn').textContent=num(d.likes);$('vd').textContent=num(d.today);$('vt').textContent=num(d.visitors)}
async function ask(path,body){
  const r=await fetch(api+path,{method:body===undefined?'GET':'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(8000),
    ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!r.ok)throw r.status;return r.json()}
if(/^https:\/\/[a-z0-9.-]+$/i.test(api)||/^http:\/\/localhost:\d+$/.test(api)){
  face();
  ask('/visit',null).then(d=>{show(d);fane.hidden=false}).catch(()=>{});
  joss.onclick=async()=>{
    const on=!lit,id=token||crypto.randomUUID();joss.disabled=true;joss.classList.remove('new');
    try{const d=await ask('/like',{token:id,on});lit=on;token=on?id:null;store.set(token);show(d);face();if(on)joss.classList.add('new')}
    catch(e){face(e===429?'香客眾多，請稍後再上香':'暫時連不上，請稍後再試')}
    joss.disabled=false};
}
}
