'use strict';
{
// 各縣市廟數，載入 temples.json 後計算
const COUNT={};let act=[],live=[],year=2026,meas='n',brk=[],HOME=location.origin+location.pathname;
// 剪黏釉色：相鄰縣市不同色
const G={pink:[214,146,118],butter:[222,184,104],sky:[116,158,166],jade:[128,164,122],lilac:[176,152,150]};
const HUE={基隆市:'pink',台北市:'butter',新北市:'sky',桃園市:'lilac',新竹縣:'pink',新竹市:'butter',苗栗縣:'sky',台中市:'butter',彰化縣:'pink',南投縣:'jade',雲林縣:'sky',嘉義縣:'butter',嘉義市:'pink',台南市:'pink',高雄市:'sky',屏東縣:'butter',台東縣:'pink',花蓮縣:'lilac',宜蘭縣:'jade',澎湖縣:'butter',金門縣:'pink',連江縣:'jade'};
const $=i=>document.getElementById(i),svg=$('svg'),world=$('world'),land=$('land'),labels=$('labels'),marks=$('marks'),tip=$('tip'),body=$('body'),q=$('q'),hits=$('hits');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const norm=s=>s.replace(/臺/g,'台');
const mix=(c,k)=>'rgb('+c.map((v,i)=>Math.round(v+([250,240,214][i]-v)*k))+')';
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let towns=[],temples=[],counties={},mode='A',sel={},v={x:0,y:0,k:1},base=1,raf=0;

// 密度圖：n 座數、p 每萬人、a 每平方公里（顯示為每 10 平方公里）
const MEAS={n:['座數','座',0],p:['每萬人','座／萬人',1],a:['每 10 平方公里','座／10 km²',1]};
const val=(t,m=meas)=>{const n=here(t).length;return m==='n'?n:m==='p'?n/t.p*1e4:n/t.a*10};
const fmt=(x,m=meas)=>m==='n'?String(x):x&&x<.05?'<0.1':x.toFixed(1);
const RAMP=[[240,228,198],[240,205,158],[228,162,112],[206,108,72],[170,48,34],[106,18,20]];
const cls=x=>{if(!x)return 0;let i=1;while(i<5&&x>=brk[i-1])i++;return i};
const here=t=>t.temples.filter(p=>p.on);
function scale(){const a=towns.map(t=>val(t)).filter(Boolean).sort((x,y)=>x-y),q=f=>a[Math.floor(f*(a.length-1))]||0;
  brk=meas==='n'?[2,4,7,12]:[.3,.55,.78,.92].map(f=>+q(f).toFixed(1))}
const shade=t=>mode==='B'?mix(RAMP[cls(val(t))],0):mix(G[HUE[t.c]],mode==='C'?.45+t.tone*.6:t.tone);
// 未選到的縣市往淺海色淡出
const fade=c=>{const n=c.match(/\d+/g).map(Number),s=[230,215,176];return'rgb('+n.map((v,i)=>Math.round(v*.22+s[i]*.78))+')'};

function paint(){
  towns.forEach(t=>{t.el.setAttribute('fill',sel.c&&t.c!==sel.c?fade(shade(t)):shade(t));t.el.classList.toggle('on',sel.t===t)});
}

// 群聚：同一縮放層級結果固定，平移時數字不會跳動
const MAXZ=300,cache=new Map();
const level=k=>Math.round(Math.log2(k/base)*2)/2;
function groups(lv){
  const key=lv+'|'+base+'|'+act.length;let G=cache.get(key);if(G)return G;
  const k=base*2**lv,R=(lv<3.5?46:lv<5.5?32:15)/k,grid=new Map(),used=new Uint8Array(temples.length),cell=(x,y)=>Math.floor(x/R)+','+Math.floor(y/R);
  for(const p of act){const c=cell(p.x,p.y);grid.has(c)?grid.get(c).push(p):grid.set(c,[p])}
  G=[];
  for(const p of act){if(used[p.i])continue;const L=[];
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of grid.get(cell(p.x+a*R,p.y+b*R))||[])
      if(!used[o.i]&&Math.hypot(o.x-p.x,o.y-p.y)<=R){used[o.i]=1;L.push(o)}
    G.push({L,x:L.reduce((s,o)=>s+o.x,0)/L.length,y:L.reduce((s,o)=>s+o.y,0)/L.length,nat:L.some(o=>o.grade==='國定古蹟')})}
  if(cache.size>60)cache.clear();
  cache.set(key,G);return G}
let shown=[];
// 道路分級。0 國道、1 快速公路、2 省道與主要道路、3 縣市道、7 匝道來自 roads.json；
// 4 鄉鎮道路、5 街道、6 巷弄與小路在 streets/，拉近到該區才載入。z 是相對全島的倍率，k 是每單位（約 300 公尺）的像素
const ROAD={0:{z:0,c:'#355a72',w:[1.2,7]},1:{z:1.4,c:'#5f8494',w:[1,6]},2:{z:2.2,c:'#927d58',w:[.8,5.5]},3:{z:6.5,c:'#ab9870',w:[.7,4.5]},
  4:{k:12,c:'#fffaea',w:[.9,5.5]},5:{k:22,c:'#fffaea',w:[.8,4.5]},6:{k:50,c:'#fffaeab8',w:[.8,2.6]},7:{z:14,c:'#5f8494',w:[.8,3]}};
const SIGN=['#355a72','#9a531c','#3f7f86'],NS='http://www.w3.org/2000/svg',STREET_K=12;
const TEMPLE='M-10-4.6Q-6.8-4-5-7.6Q0-5.4 5-7.6Q6.8-4 10-4.6Q8-.4 6.2 0H-6.2Q-8-.4-10-4.6ZM-5 .9H5V7H2V3H-2V7H-5ZM-6.8 7.6H6.8V9H-6.8Z';
// 主要山頭：名稱、位置、高度（百公尺）；沒有名稱的是陪襯的山
const PEAK=[['七星山',805,124,13],['北插天山',768,264,17],['大霸尖山',704,392,33],['雪山',692,424,39],['太平山',796,377,20],['南湖大山',766,428,37],['加里山',619,350,22],['鳶嘴山',602,474,22],['奇萊山',742,524,36],['合歡山',704,508,33],['能高山',706,572,33],['干卓萬山',650,612,32],['丹大山',694,713,33],['秀姑巒山',648,752,37],['玉山',598,764,40],['大塔山',545,732,25],['新康山',667,824,32],['關山',588,852,36],['卑南主山',576,925,32],['霧頭山',527,1032,26],['北大武山',540,1078,31],['里龍山',527,1244,12],['新港山',739,873,16],
  ['',731,474,29],['',746,624,25],['',610,676,27],['',612,898,26],['',560,981,27],['',560,1140,19],['',667,331,23],['',821,331,15],['',774,732,10],['',658,478,24],['',735,360,21],['',640,560,22],['',742,684,22],['',586,800,24],['',640,866,25],['',592,1000,20],['',545,1190,14],['',752,800,12],['',718,930,11],['',668,672,27],['',560,890,20]];
function scenery(){
  const peak=([n,x,y,e],i)=>{const h=e*1.55,w=h*(.82+i%3*.09),f=a=>a.map((q,j)=>(j%2?y+q*h:x+q*w).toFixed(1)).join(' ');
    return`<path d="M${f([-1,.1])}C${f([-.72,0,-.55,-.42,-.36,-.52])}S${f([-.14,-.98,0,-1])}S${f([.17,-.7,.33,-.6])}S${f([.72,-.02,1,.1])}Q${f([0,.24,-1,.1])}Z" fill="url(#pk)"/><path d="M${f([0,-1])}C${f([.13,-.95,.17,-.7,.33,-.6])}S${f([.72,-.02,1,.1])}Q${f([.4,.14,.12,.1])}C${f([.3,-.25,.02,-.4,.08,-.62])}S${f([-.03,-.86,0,-1])}Z" fill="url(#sh)"/><path d="M${f([-1,.1])}C${f([-.72,0,-.55,-.42,-.36,-.52])}S${f([-.14,-.98,0,-1])}S${f([.17,-.7,.33,-.6])}S${f([.72,-.02,1,.1])}M${f([-.05,-.86])}Q${f([-.2,-.55,-.16,-.3])}M${f([-.34,-.42])}Q${f([-.46,-.2,-.4,-.04])}M${f([.32,-.5])}Q${f([.3,-.28,.44,-.1])}M${f([.02,-.6])}Q${f([-.04,-.36,.08,-.16])}" fill="none" stroke="#1d3a44" stroke-width="1.5" stroke-linecap="round" stroke-opacity=".8"/>`};
  $('hills').innerHTML=[...PEAK].sort((a,b)=>a[2]-b[2]).map(peak).join('');
  const ship=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k} ${Math.abs(k)})" stroke="#3a2a16" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M-38 8Q-34 24-22 26H24Q36 22 44 2Q30 10 12 10H-20Q-30 10-38 8Z" fill="#8d4a26"/><path d="M-33 16Q0 20 37 13" fill="none" stroke="#e8b93e"/><path d="M-14 10V-46M18 10V-34" fill="none" stroke-width="2.4"/><path d="M-14-44Q10-40 12-6Q0-2-26 2Q-20-22-14-44Z" fill="#e9d3a0"/><path d="M-16-34Q0-32 6-28M-19-23Q0-20 10-19M-22-11Q0-9 12-9" fill="none" stroke-width="1.1"/><path d="M18-32Q34-26 36-2Q26 2 12 2Q14-16 18-32Z" fill="#dfc288"/><path d="M17-22Q28-19 33-15M14-9Q26-7 35-7" fill="none" stroke-width="1.1"/><path d="M-14-46Q-6-52 2-47Q-6-46-14-43Z" fill="#a8281e"/><path d="M-54 32Q-44 26-34 32T-14 32T6 32T26 32T46 32T62 32" fill="none" stroke="#2f6a76" stroke-width="1.8"/></g>`;
  const cloud=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="#f7ebcb" stroke="#3f7d86" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M-70 14C-88 12-86-8-68-8C-66-26-40-30-32-16C-24-34 8-34 12-14C24-26 46-18 42-2C60-4 70 12 54 16Q20 20-20 16Q-46 18-70 14Z"/><path d="M-60 5C-58-4-46-3-47 4C-48 9-55 8-54 4M-24-2C-22-16-4-15-5-4C-6 4-17 3-16-4M20-1C22-10 34-8 33-1C32 4 25 3 26-1" fill="none"/><path d="M-96 24H-30M-14 26H84M-60 32H20" fill="none" stroke-opacity=".6"/></g>`;
  const Z='子丑寅卯辰巳午未申酉戌亥',cp=(x,y)=>`<g transform="translate(${x} ${y})" stroke="#4a3a24" fill="none"><circle r="74" fill="#f3e4bd" fill-opacity=".9" stroke-width="2.4"/><circle r="69" stroke-width=".9"/><circle r="46" stroke-width=".9"/><circle r="42" stroke-width="1.8" fill="#dcc38a" fill-opacity=".6"/>${[...Z].map((c,i)=>`<path d="M0-46V-69" stroke-width=".7" transform="rotate(${i*30+15})"/><text text-anchor="middle" y="-51.5" transform="rotate(${i*30})" font-size="16" fill="${i%3?'#4a3a24':'#a8281e'}" stroke="none" font-weight="700" font-family="LXGW WenKai TC,Kaiti TC,BiauKai,serif">${c}</text>`).join('')}<path d="M0-38L6 0H-6Z" fill="#a8281e" stroke="#5a120c"/><path d="M0 38L6 0H-6Z" fill="#24505c" stroke="#12303a"/><circle r="4" fill="#e8b93e"/></g>`;
  $('sea').innerHTML=cloud(345,95,.62)+cloud(905,650,.6)+cloud(170,1215,.75)+ship(345,335,.85)+ship(180,1010,1.05)+ship(905,860,-.75)+'<g class="cmp">'+cp(850,1150)+'</g>';
}
scenery();
let roads=[],refs=[],roadOn=true,cells=[];
const layer={};
for(const c of['6','5','4e','4','7','3','2','1e','0e','1','0']){const g=layer[c]=document.createElementNS(NS,'g');g.setAttribute('transform',/[456]/.test(c)?'scale(.005)':'scale(.01)');$('roads').append(g)}
const addRoad=(o,edge,cell)=>roads.push({c:o[0],b:o.slice(1,5),d:o[5],edge,cell,on:false});
// 水系與鐵路（nature.json）：W 大水面、w 小水面、c 溪流河床（含沙洲，拉近才淡淡畫出，遠看只畫中線）、R 主要河、s 其他河、r 臺鐵、h 高鐵、m 捷運
const NAT={W:{k:0,f:1,c:'#3b7c88'},c:{k:12,f:1,o:.6,c:'#a9c4b4'},w:{k:9,f:1,c:'#3b7c88'},R:{k:0,c:'#3b7c88',w:[.9,3]},s:{k:9,c:'#3b7c88',w:[.6,2]},
  r:{k:0,c:'#4a3b2a',w:[1.1,3.6],rail:1},h:{k:0,c:'#b5621a',w:[1.1,3.4],rail:1},m:{k:7,c:'#74508a',w:[1,3.4],rail:1}};
let nat=[],rivers=[],stations=[],waterOn=true,railOn=true;
function drawNature(z,W,H){
  $('water').style.display=waterOn?'':'none';$('rail').style.display=railOn?'':'none';
  const k=v.k,x0=-v.x/k,y0=-v.y/k,x1=x0+W/k,y1=y0+H/k,f=Math.max(0,Math.min(1,Math.log2(Math.max(z,1))/7));
  for(const r of nat){const q=NAT[r.t],on=(q.rail?railOn:waterOn)&&k>=q.k&&(z>1.25||q.f||r.t==='h')&&(!r.dash||k>=10)&&r.b[0]<x1&&r.b[2]>x0&&r.b[1]<y1&&r.b[3]>y0;
    if(on&&!r.el){r.el=document.createElementNS(NS,'path');r.el.setAttribute('d',r.d);r.el.setAttribute('fill',q.f?q.c:'none');if(q.f)r.el.setAttribute('fill-rule','evenodd');else r.el.style.stroke=r.dash?'#fbf3dd':q.c;
      if(r.dash)r.el.style.strokeDasharray='7 7';if(q.o)r.el.style.opacity=q.o;$(q.rail?'rail':'water')[q.f?'prepend':'append'](r.el)}
    else if(r.el&&on!==r.on)r.el.style.display=on?'':'none';
    r.on=on;if(on&&!q.f){const w=(q.w[0]+(q.w[1]-q.w[0])*f)*(r.dash?.5:1);r.el.style.strokeWidth=w.toFixed(1)}}
}
function initNature(d){
  for(const o of d.shapes){const e={t:o[0],b:o.slice(1,5),d:o[5]};nat.push(e);if(o[0]==='r')nat.push({...e,dash:1})}
  rivers=d.rivers;stations=d.stations;draw();
}
function drawRoads(z,W,H){
  $('roads').style.display=roadOn?'':'none';if(!roadOn)return;
  const k=v.k,x0=-v.x/k,y0=-v.y/k,x1=x0+W/k,y1=y0+H/k,wide={};
  for(const c in ROAD){const r=ROAD[c],a=r.k||r.z*base||base,f=Math.max(0,Math.min(1,Math.log2(k/a)/Math.log2(190/a)));wide[c]=(r.w[0]+(r.w[1]-r.w[0])*f).toFixed(1)}
  for(const r of roads){const q=ROAD[r.c],on=(q.k?k>=q.k:z>=q.z)&&r.b[0]<x1&&r.b[2]>x0&&r.b[1]<y1&&r.b[3]>y0;
    if(on&&!r.el){r.el=document.createElementNS(NS,'path');r.el.setAttribute('d',r.d);r.el.style.stroke=r.edge?(r.c===4?'#a8946a':'#fbf3dd'):q.c;layer[r.c+(r.edge?'e':'')].append(r.el)}
    else if(on!==r.on)r.el.style.display=on?'':'none';
    r.on=on;const w=r.edge?(+wide[r.c]+1.6).toFixed(1):wide[r.c];if(on&&w!==r.w)r.el.style.strokeWidth=r.w=w}
  clearTimeout(drawRoads.t);if(k>=STREET_K&&cells.length)drawRoads.t=setTimeout(()=>loadStreets(x0,y0,x1,y1),140);
}
// 只抓畫面內的街道檔，太久沒看到的就丟掉
function loadStreets(x0,y0,x1,y1){
  const now=Date.now();
  cells.forEach((c,i)=>{const b=c.b;if(!(b[0]<x1&&b[2]>x0&&b[1]<y1&&b[3]>y0))return;c.t=now;if(c.state)return;c.state=1;
    fetch(`streets/${i}.json`).then(r=>{if(!r.ok)throw r.status;return r.json()}).then(d=>{c.state=2;c.names=d.names;
      for(const o of d.roads){if(o[0]===4)addRoad(o,true,c);addRoad(o,false,c)}draw()}).catch(()=>{c.state=0})});
  const full=cells.filter(c=>c.state===2);
  if(full.length>50){const old=new Set(full.sort((a,b)=>a.t-b.t).slice(0,full.length-35).filter(c=>c.t<now));
    roads=roads.filter(r=>{if(!old.has(r.cell))return true;r.el?.remove();return false});old.forEach(c=>{c.state=0;c.names=null})}
}
function initRoads(d){
  for(const o of d.roads){if(o[0]<2)addRoad(o,true);addRoad(o,false)}
  refs=d.refs;draw();
}
function place(){
  world.setAttribute('transform',`translate(${v.x} ${v.y}) scale(${v.k})`);
  const u=1/v.k,z=v.k/base,W=svg.clientWidth,H=svg.clientHeight;
  const sx=x=>x*v.k+v.x,sy=y=>y*v.k+v.y,seen=(x,y)=>{const a=sx(x),b=sy(y);return a>-60&&a<W+60&&b>-30&&b<H+30};
  drawRoads(z,W,H);drawNature(z,W,H);
  const hz=mode==='B'?0:Math.max(0,Math.min(1,(5.5-z)/2.7))*(sel.c&&z<2.8?.75:1);$('hills').style.display=hz?'':'none';$('hills').style.opacity=hz;
  const sd=land.querySelector('.shd');if(sd){const o=Math.max(0,.55*Math.min(1,(4-z)/2));sd.style.display=o?'':'none';sd.style.opacity=o}
  land.classList.toggle('near',z>6);land.classList.toggle('street',roadOn&&v.k>=22);
  // 已佔用的畫面區塊，文字放得下才放
  const boxes=[],free=b=>boxes.every(o=>b[2]<o[0]||b[0]>o[2]||b[3]<o[1]||b[1]>o[3]);
  let m='',l='';const solo=[];shown=[];
  const dot=(p,on)=>{const nat=p.grade==='國定古蹟',R=(on?8:nat?6:4.8)*u;solo.push([p,on]);
    const X=sx(p.x),Y=sy(p.y);boxes.push(z>=3?[X-9,Y-9,X+9,Y+9]:[X-6,Y-6,X+6,Y+6]);
    const ic=z>=3||on||mode==='C'&&0,F=nat?'#d99a1c':p.approx?'#fbf3dd':p.ext?'#2f6b4c':'#a8281e',E=nat||p.approx?'#8a1a12':'#fbf3dd',K=(on?1.75:nat?1.15:.92)*u;
    if(ic)m+=`<g data-p="${p.i}"><circle cx="${p.x}" cy="${p.y}" r="${13*u}" fill="transparent"/><path d="${TEMPLE}" transform="translate(${p.x} ${p.y}) scale(${K})" fill="${F}" stroke="${E}" stroke-width="${nat||p.approx?1.5:2.2}" stroke-linejoin="round" paint-order="stroke"/></g>`;
    else m+=`<g data-p="${p.i}"><circle cx="${p.x}" cy="${p.y}" r="${12*u}" fill="transparent"/><circle cx="${p.x}" cy="${p.y}" r="${R}" fill="${F}" stroke="${E}" stroke-width="${(nat||p.approx?2.4:1.3)*u}"/></g>`};
  if(mode==='A'){
    for(const g of groups(level(v.k))){if(!seen(g.x,g.y))continue;const n=g.L.length;
      if(n===1){if(g.L[0]!==sel.p)dot(g.L[0]);continue}
      const r=n<10?11:n<30?14:n<100?17:21,X=sx(g.x),Y=sy(g.y),fs=n<10?12.5:n<100?13.5:14;
      boxes.push([X-r,Y-r,X+r,Y+r]);
      m+=`<g data-g="${shown.push(g)-1}"><circle cx="${g.x}" cy="${g.y}" r="${Math.max(r,16)*u}" fill="transparent"/><circle cx="${g.x}" cy="${g.y}" r="${r*u}" fill="#a8281e" stroke="${g.nat?'#e8b93e':'#fbf3dd'}" stroke-width="${(g.nat?2.6:1.5)*u}"/><circle cx="${g.x}" cy="${g.y}" r="${(r-3)*u}" fill="none" stroke="#f3d9a4" stroke-opacity=".75" stroke-width="${.9*u}"/><text class="num" text-anchor="middle" x="${g.x}" y="${g.y+fs*.36*u}" font-size="${fs*u}">${n}</text></g>`}
    if(sel.p)dot(sel.p,true)}
  // 年代模式：不合併，剛創建的廟加光圈
  if(mode==='C'){m+=`<path d="${act.filter(p=>!p.year&&seen(p.x,p.y)).map(p=>`M${p.x} ${p.y}h0`).join('')}" stroke="#6d5a38" stroke-opacity=".42" stroke-width="${5*u}" stroke-linecap="round" fill="none" pointer-events="none"/>`;
    for(const p of live){if(!seen(p.x,p.y)||p===sel.p)continue;
      if(year-p.year<12&&year<2026)m+=`<circle cx="${p.x}" cy="${p.y}" r="${(18-(year-p.year)*.7)*u}" fill="#e8b93e" fill-opacity="${.75-(year-p.year)*.05}"/>`;dot(p)}
    if(sel.p&&sel.p.on)dot(sel.p,true)}
  marks.innerHTML=m;
  // 地名：遠看縣市，近看鄉鎮；避開標記
  const put=(txt,x,y,fs,cls,must)=>{const w=[...txt].reduce((s,c)=>s+(c>'\u2e80'?1:.6),0)*fs/2+2,X=sx(x),Y=sy(y);
    for(const[dx,dy]of[[0,0],[0,22],[0,-22],[w*.7,14],[-w*.7,14],[w*.7,-14],[-w*.7,-14],[0,36],[0,-36]]){const b=[X+dx-w,Y+dy-fs*.6,X+dx+w,Y+dy+fs*.6];
      if(free(b)){boxes.push(b);l+=`<text class="${cls}" text-anchor="middle" x="${x+dx*u}" y="${y+(dy+fs*.35)*u}" font-size="${fs*u}" stroke-width="${3*u}">${txt}</text>`;return}}
    if(must)l+=`<text class="${cls}" text-anchor="middle" x="${x}" y="${y+fs*.35*u}" font-size="${fs*u}" stroke-width="${3.5*u}">${txt}</text>`};
  if(sel.p&&mode!=='B'){const p=sel.p,X=sx(p.x),Y=sy(p.y);boxes.push([X+14,Y-9,X+20+p.name.length*14,Y+9]);
    l+=`<text class="tn" x="${p.x+21*u}" y="${p.y+5*u}" font-size="${14*u}" stroke-width="${4*u}">${esc(p.name)}</text>`}
  if(z<2.6)for(const c in counties){const o=counties[c];
    if(z<1.5&&o.small)continue;
    put(c,o.x,o.y,base<.45?13:17,'cty',mode==='B'&&base>=.45)}
  else for(const t of towns){if(!seen(t.x,t.y))continue;
    if((t.b[2]-t.b[0])*v.k<t.n.length*13*.95&&sel.t!==t)continue;
    put(mode==='B'&&here(t).length?t.n+' '+fmt(val(t)):t.n,t.x,t.y,z>12?16:13,'',sel.t===t)}
  if(z>=5)for(const[p,on]of solo){if(on)continue;const X=sx(p.x),Y=sy(p.y),w=p.name.length*13;
    for(const[a,b]of[[[X+10,Y-8,X+12+w,Y+8],1],[[X-12-w,Y-8,X-10,Y+8],-1]])if(free(a)){boxes.push(a);
      l+=`<text class="tn" ${b<0?'text-anchor="end"':''} x="${p.x+b*12*u}" y="${p.y+4.5*u}" font-size="${13*u}" stroke-width="${3.5*u}">${esc(p.name)}</text>`;break}}
  if(mode==='A'&&z<4.2)for(const[n,x,y,e]of PEAK){if(!n||z<(e>35?1:1.9)||base<.45&&z<1.6||!seen(x,y))continue;put(n,x,y+9*u,z<1.5?11.5:13,'mt')}
  // 車站與河名
  if(railOn)for(const[t,n,x,y]of stations){if(v.k<(t==='h'?3:t==='r'?9:45))continue;const X=sx(x),Y=sy(y);if(X<0||X>W||Y<0||Y>H)continue;
    const w=[...n].length*12,a=[X-5,Y-5,X+8+w,Y+7];if(!free([X-5,Y-5,X+5,Y+5]))continue;const lab=free(a);boxes.push(lab?a:[X-5,Y-5,X+5,Y+5]);
    l+=`<rect x="${x-4*u}" y="${y-4*u}" width="${8*u}" height="${8*u}" rx="${1.5*u}" fill="#fff" stroke="${NAT[t].c}" stroke-width="${2.4*u}"/>`+(lab?`<text class="sta" x="${x+8*u}" y="${y+4.3*u}" font-size="${12*u}" stroke-width="${3*u}">${esc(n)}</text>`:'')}
  if(waterOn)for(const[n,big,P]of rivers){if(v.k<(big?2.2:14))continue;const near=[];
    for(const[x,y,g]of P){const X=sx(x),Y=sy(y);if(X<20||X>W-20||Y<10||Y>H-10||near.some(q=>Math.hypot(q[0]-X,q[1]-Y)<320))continue;
      const a=g*Math.PI/180,N=n.length,bs=Array.from({length:N},(_,i)=>{const d=(i-(N-1)/2)*14,p=X+d*Math.cos(a),q=Y+d*Math.sin(a);return[p-7,q-7,p+7,q+7]});
      if(!bs.every(free))continue;boxes.push(...bs);near.push([X,Y]);
      l+=`<text class="riv" text-anchor="middle" transform="translate(${x} ${y}) rotate(${g})" y="${4.5*u}" font-size="${13*u}" letter-spacing="${1*u}" stroke-width="${3*u}">${esc(n)}</text>`}}
  // 路線編號：固定在整數公里處，平移時不會跳動
  if(roadOn){const px=3.35*v.k,step=[1,2,5,10,20,50,100].find(n=>n*px>=240)||200;
    for(const[c,n,P]of refs){if(z<[1.4,2.6,3.6][c])continue;const w=(n.length*.5+.9)*11/2+3;
      for(const[km,x,y]of P){if(km%step!==step>>1)continue;const X=sx(x),Y=sy(y);if(X<0||X>W||Y<0||Y>H)continue;
        const b=[X-w,Y-8,X+w,Y+8];if(!free(b))continue;boxes.push(b);
        l+=`<rect x="${x-w*u}" y="${y-8*u}" width="${2*w*u}" height="${16*u}" rx="${4*u}" fill="${SIGN[c]}" stroke="#fff" stroke-width="${1.2*u}"/><text class="ref" text-anchor="middle" x="${x}" y="${y+4*u}" font-size="${11*u}" >${n}</text>`}}}
  // 路名：順著路的方向寫，寫得下、不擋到別的字才寫；縣市道另標編號
  if(roadOn&&v.k>=14){const cand=[],last=new Map(),k=v.k;
    for(const c of cells){if(!c.names)continue;const b=c.b;if(sx(b[2])<0||sx(b[0])>W||sy(b[3])<0||sy(b[1])>H)continue;
      for(const n of c.names){const X=sx(n[1]),Y=sy(n[2]);if(X<0||X>W||Y<0||Y>H||k<(n[4]<5?14:n[4]<6?45:100))continue;cand.push([n,X,Y])}}
    cand.sort((a,b)=>a[0][4]-b[0][4]||b[0][5]-a[0][5]);
    for(const[[t,x,y,ang,c,len],X,Y]of cand){const num=t[0]==='#',ch=[...t],near=last.get(t)||[];
      if(near.some(q=>Math.hypot(q[0]-X,q[1]-Y)<(num?300:240)))continue;
      const fs=c<5?12:11;let bs;
      if(num){const w=(t.length-1)*3.6+5;bs=[[X-w,Y-8,X+w,Y+8]]}
      else{const w=ch.reduce((s,q)=>s+(q>'\u2e80'?1:.58),0)*fs;if(len*k<w*1.05)continue;const a=ang*Math.PI/180,n=Math.max(1,Math.round(w/fs)),h=fs*.55;
        bs=Array.from({length:n},(_,i)=>{const d=(i-(n-1)/2)*fs,p=X+d*Math.cos(a),q=Y+d*Math.sin(a);return[p-h,q-h,p+h,q+h]})}
      if(!bs.every(free))continue;boxes.push(...bs);near.push([X,Y]);last.set(t,near);
      l+=num?`<rect x="${bs[0][0]*u-v.x*u}" y="${y-8*u}" width="${(bs[0][2]-bs[0][0])*u}" height="${16*u}" rx="${3*u}" fill="#fbf3dd" stroke="#5a4526" stroke-width="${1.3*u}"/><text class="cref" text-anchor="middle" x="${x}" y="${y+4*u}" font-size="${11*u}">${esc(t.slice(1))}</text>`
        :`<text class="st" text-anchor="middle" transform="translate(${x} ${y}) rotate(${ang})" y="${fs*.36*u}" font-size="${fs*u}" stroke-width="${3*u}">${esc(t)}</text>`}}
  labels.innerHTML=l;
}
const draw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;place()})};
let anim=0;
// 手機的底部面板：收合、半開、全開三段
const aside=document.querySelector('aside'),head=document.querySelector('header'),mq=matchMedia('(max-width:640px)'),phone=()=>mq.matches;
let stop=0,sheet=0;
const peek=()=>head.offsetHeight,stops=()=>[peek(),Math.max(peek()+120,innerHeight*.5),innerHeight-40];
const cover=()=>(phone()?Math.min(sheet,stops()[1]):0)+(mode==='C'?$('time').offsetHeight+66:0);
function setSheet(i,px){stop=i;const r=document.documentElement.style;if(!phone()){r.removeProperty('--peek');return}
  sheet=px??stops()[i];r.setProperty('--sheet',sheet+'px');aside.classList.toggle('low',sheet<=peek()+2);r.setProperty('--peek',Math.min(sheet,stops()[1])+'px')}
function fly(b,pad=.82){
  cancelAnimationFrame(anim);
  const W=svg.clientWidth,H=svg.clientHeight-cover(),k=Math.min(base*MAXZ,pad*Math.min(W/(b[2]-b[0]),H/(b[3]-b[1]))),
    to={k,x:W/2-k*(b[0]+b[2])/2,y:H/2-k*(b[1]+b[3])/2},fr={...v},s=performance.now();
  if(calm){v=to;return draw()}
  const cx=o=>(W/2-o.x)/o.k,cy=o=>(H/2-o.y)/o.k,A=[cx(fr),cy(fr)],B=[cx(to),cy(to)];
  (function step(n){const e=Math.min(1,Math.max(0,n-s)/650),f=e*e*(3-2*e),kk=fr.k*(to.k/fr.k)**f,g=Math.abs(to.k-fr.k)<1e-6?f:(1/fr.k-1/kk)/(1/fr.k-1/to.k);
    v={k:kk,x:W/2-kk*(A[0]+(B[0]-A[0])*g),y:H/2-kk*(A[1]+(B[1]-A[1])*g)};place();if(e<1)anim=requestAnimationFrame(step)})(s);
}
const ALL=[20,20,975,1400];
function fitBase(){const W=svg.clientWidth,H=svg.clientHeight-(phone()?peek():0);base=.98*Math.min(W/(ALL[2]-ALL[0]),H/(ALL[3]-ALL[1]))}
function zoomAt(x,y,f){cancelAnimationFrame(anim);const k=Math.max(base*.8,Math.min(base*MAXZ,v.k*f));f=k/v.k;v={k,x:x-(x-v.x)*f,y:y-(y-v.y)*f};draw()}

const row=(p,town)=>`<button class="row ${p.grade==='國定古蹟'?'nat':p.approx?'apx':p.ext?'ext':''}" data-p="${p.i}"><span>${esc(p.name)}</span><small>${esc(town===true?p.t.n:p.addr)}</small></button>`;
const BY={o:'OpenStreetMap 標示的廟宇位置',a:'登記地址的門牌位置',m:'內政部名冊座標',w:'維基百科條目的座標',r:'依同一條路的門牌推估，可能差一兩百公尺',v:'查無準確位置，標在村里中央',t:'查無準確位置，標在鄉鎮中央'};
const YS={b:'e-books.tw、維基百科',w:'維基百科',m:'內政部 2010 年寺廟調查（廟方自述）',s:'中研院網站「高雄縣媽祖廟」表',c:'中研院文化資源地理資訊系統',k:'客家雲',n:'國家文化記憶庫'};
const src=()=>`<p class="note">資料來源：內政部全國宗教資訊系統「<a href="https://data.gov.tw/dataset/8203">寺廟</a>」開放資料，2026 年 12 月 29 日版，取自 <a href="https://github.com/kiang/religion">kiang/religion</a> 的每日封存。收錄主祀神祇欄含天上聖母或媽祖的寺廟，合祀也算。名冊中同址重複的 2 筆已合併；玉里媽祖宮不在名冊內，沿用舊資料。綠色的 ${temples.filter(p=>p.ext).length} 座也不在名冊內，依 OpenStreetMap 與維基百科補入。另有幾座廟的名冊主祀寫別的神，其他資料寫媽祖，也一併收錄；查證結果寫在各廟的「主祀查證」。<br>廟的位置用登記地址的門牌、OpenStreetMap 的同名廟宇與村里界線核對過，名冊座標明顯不符的已更正。空心圓的 ${temples.filter(p=>p.approx).length} 座查無準確位置，標在推估的路段、所屬村里或鄉鎮中央。<br>創建年代各文獻說法不一，僅供參考，取自 <a href="http://www.e-books.tw/TEMPLE-05">e-books.tw</a>、<a href="https://zh.wikipedia.org/wiki/台灣媽祖信仰">維基百科</a>（各廟條目，CC BY-SA 4.0）、內政部 2010 年「全國寺院宮廟基本資料」（廟方自述）、中研院文化資源地理資訊系統、客家雲、國家文化記憶庫與<a href="https://twstudy.iis.sinica.edu.tw/Han/Paper/mazu/a1.pdf">中研院網站的高雄縣媽祖廟表</a>。<br>人口為 2026 年 11 月戶籍人口（戶政司，<a href="https://github.com/david594david-netizen/populationTW">populationTW</a> 整理），土地面積為 2024 年底戶政司資料。離島位置與比例經過調整，東沙、南沙、釣魚臺等遠方島嶼未繪出。山形依主要山頭的位置繪成，大小與數量為示意；帆船、祥雲與羅盤為裝飾。溪流遠看只畫中線，粗細不代表實際河寬；拉近後的淺色帶是河床範圍；部分出海口在圖資中沒有畫到海邊，已補接示意。界線：內政部圖資（taiwan-atlas）。<br>道路、水系、鐵路與車站：<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>（ODbL，2026 年 9 月版，經 <a href="https://github.com/FreddyCro/happy-path-osm">happy-path-osm</a> 與 <a href="https://github.com/Jiruiii/Resilient_Geo_Mesh">Resilient_Geo_Mesh</a> 的 Protomaps 圖磚整理）。路線編號依公路局與高速公路局里程資料（<a href="https://github.com/Sphenolithus/taiwan-road-mileage-locator">taiwan-road-mileage-locator</a> 整理）。</p>`;
const link=p=>HOME+'#t-'+p.id;
const bars=(L,max,f)=>L.map(f).join('');
function panel(keep){
  const top=body.scrollTop,back='<button id="back">← 回到全台</button>',sub='style="font-size:21px;margin-top:26px"',f=filtered(),of=f?'符合條件的廟有':'主祀媽祖的廟有';let h;
  if(sel.g){h=back+`<h2>這裡有 ${sel.g.length} 座</h2>`+sel.g.map(p=>row(p)).join('')}
  else if(sel.p){const p=sel.p;
    h=back+`<h2>${esc(p.name)}</h2><dl><dt>所在地</dt><dd>${esc(p.c+p.t.n+p.addr)}</dd>${p.god?`<dt>主祀</dt><dd>${esc(p.god)}</dd>`:''}${p.year?`<dt>創建</dt><dd>${p.era?esc(p.era)+'（時間軸以 '+p.year+' 年計）':'約 '+p.year+' 年'}<br><small style="color:var(--soft)">來源：${YS[p.ys]}</small></dd>`:''}${p.grade?`<dt>文化資產</dt><dd>${esc(p.grade)}</dd>`:''}<dt>登記</dt><dd>${p.reg||'內政部名冊未列'}</dd>${p.note||p.ext?`<dt>主祀查證</dt><dd>${esc(p.note||'只有 OpenStreetMap 的廟名，主祀是不是媽祖待確認。')}</dd>`:''}<dt>位置依據</dt><dd>${BY[p.by]}</dd></dl><div class="act"><button class="cp" id="copy">複製這座廟的連結</button><a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name+' '+p.c+p.t.n+p.addr)}">在 Google 地圖開啟</a>${p.wiki?`<a class="go" target="_blank" rel="noopener" href="https://zh.wikipedia.org/wiki/${encodeURIComponent(p.wiki)}">維基百科條目</a>`:''}</div><div id="cpd"></div>`;
    const o=here(p.t).filter(x=>x!==p);if(o.length)h+=`<h2 ${sub}>${p.t.n}的其他媽祖廟</h2>`+o.map(x=>row(x)).join('')
    h+=`<button class="more" data-c="${p.c}">看${p.c}全部 ${COUNT[p.c]||0} 座</button>`}
  else if(sel.t){const t=sel.t,L=here(t);
    h=back+`<h2>${sel.c}${t.n}</h2><p>${L.length?`${of} <b>${L.length}</b> 座。`:f?'這裡沒有符合條件的廟。':'這裡沒有登記主祀媽祖的廟。'}</p>${L.length?`<dl><dt>每萬人</dt><dd>${fmt(val(t,'p'),'p')} 座（人口 ${t.p.toLocaleString()}）</dd><dt>每 10 km²</dt><dd>${fmt(val(t,'a'),'a')} 座（面積 ${t.a} km²）</dd></dl>`:''}`+L.map(x=>row(x)).join('')+`<button class="more" data-c="${sel.c}">看${sel.c}全部 ${COUNT[sel.c]||0} 座</button>`}
  else if(sel.c){
    h=back+`<h2>${sel.c}</h2><p>${of} <b>${COUNT[sel.c]||0}</b> 座。</p>`
      +towns.filter(t=>t.c===sel.c&&here(t).length).sort((a,b)=>here(b).length-here(a).length).map(t=>`<h3>${t.n}<small>${here(t).length} 座</small></h3>`+here(t).map(x=>row(x)).join('')).join('')}
  else if(mode==='B'){const L=[...towns].sort((a,b)=>val(b)-val(a)).filter(t=>val(t)).slice(0,30),mx=L.length?val(L[0]):1,z=towns.filter(t=>!here(t).length).length;
    h=`<h2>哪裡的媽祖廟最密</h2><div class="seg">${Object.keys(MEAS).map(m=>`<button data-m="${m}" aria-pressed="${m===meas}">${MEAS[m][0]}</button>`).join('')}</div><p>${meas==='p'?'人口很少的鄉鎮，一兩座廟就會讓數字變高。':meas==='a'?'面積小的市區容易排在前面。':'368 個鄉鎮市區中，'+(368-z)+' 個有'+(f?'符合條件的':'')+'廟，'+z+' 個沒有。'}</p>`
      +L.map(t=>`<button class="bar tw" data-t="${t.i}"><span>${t.c.slice(0,2)} ${t.n}</span><i style="width:${val(t)/mx*100}%"></i><b>${fmt(val(t))}</b></button>`).join('')+'<p class="note" style="border:0">只列前 30 名，點鄉鎮可看完整名單。</p>'}
  else if(mode==='C'){const L=[...live].sort((a,b)=>b.year-a.year||a.i-b.i),k=act.filter(p=>p.year).length;
    h=`<h2>到 ${year} 年，已有 ${L.length} 座</h2><p>${act.length.toLocaleString()} 座中查得到年代的有 ${k} 座（${act.length?Math.round(k/act.length*100):0}%），其中 ${act.filter(p=>p.era).length} 座只有年號或有兩種說法，以估計的年份標示。灰點是年代待考的廟，一直顯示在底下。各縣市查到的比例不同，疏密不能直接比較。</p>`
      +L.slice(0,60).map(p=>`<button class="row ${p.grade==='國定古蹟'?'nat':''}" data-p="${p.i}"><span>${p.era?'約 ':''}${p.year}　${esc(p.name)}</span><small>${p.c.slice(0,2)}${p.t.n}</small></button>`).join('')+(L.length>60?`<p>另有 ${L.length-60} 座更早的廟，把年代往左拖就會看到。</p>`:'')+'<h3>各縣市查到年代的比例</h3>'+Object.keys(COUNT).map(c=>{const a=act.filter(p=>p.c===c),n=a.filter(p=>p.year).length;return[c,n,a.length]}).sort((a,b)=>b[1]/b[2]-a[1]/a[2]).map(([c,n,t])=>`<button class="bar cv" data-c="${c}"><span>${c}</span><i style="width:${n/t*100}%"></i><b>${n}／${t}</b></button>`).join('')}
  else{const E=Object.entries(COUNT).sort((a,b)=>b[1]-a[1]),mx=E.length?E[0][1]:1;
    h=`<div class="big">${act.length.toLocaleString()}</div><p>${f?(act.length?'座廟符合篩選條件。':'沒有廟符合條件，放寬篩選試試。'):`座媽祖廟，${E[0][0]}最多。其中 ${temples.filter(p=>p.reg).length.toLocaleString()} 座在內政部名冊，另補入 ${temples.filter(p=>!p.reg).length} 座名冊外的廟。數字代表合併在一起的廟，點一下或拉近就會散開。`}</p>${f?'':'<p class="kinds"><i></i>名冊內<i class="n"></i>國定古蹟<i class="x"></i>名冊外<i class="a"></i>位置概略</p>'}`+E.map(([c,n])=>`<button class="bar" data-c="${c}"><span>${c}</span><i style="width:${n/mx*100}%"></i><b>${n}</b></button>`).join('')
      +(f&&act.length&&act.length<=40?act.map(p=>row(p,true)).join(''):'')}
  body.innerHTML=h+src();body.scrollTop=keep?top:0;
}
// 篩選
const FS=['f0','f1','f2','f3','f4'].map($),filtered=()=>FS.some(s=>s.value);
function apply(move){
  const[c,g,y,w,o]=FS.map(s=>s.value);
  for(const p of temples){const r=y&&y!=='none'?y.split('-').map(Number):0;
    p.on=(!c||p.c===c)&&(!g||(g==='any'?!!p.grade:p.grade===g))&&(!y||(r?p.year>=r[0]&&p.year<=r[1]&&p.year>0:!p.year))&&(!w||(w==='ok'?!p.approx:w==='apx'?!!p.approx:p.by==='m'))&&(!o||(o==='ext'?!!p.ext:o==='wiki'?!!p.wiki:o==='q'?p.q:!!p.reg))}
  act=temples.filter(p=>p.on);cache.clear();for(const k in COUNT)delete COUNT[k];for(const p of act)COUNT[p.c]=(COUNT[p.c]||0)+1;
  const n=FS.filter(s=>s.value).length;$('fb').textContent=n?'篩選 '+n:'篩選';$('fb').classList.toggle('on',n>0);$('fx').hidden=!n;
  if(sel.p&&!sel.p.on||sel.g)sel={};
  refresh();if(move)choose(c?{c}:{});
}
function refresh(){scale();live=act.filter(p=>p.year&&p.year<=year);paint();panel(true);legend();draw()}
function legend(){
  const K=$('key');K.hidden=mode!=='B';$('time').hidden=mode!=='C';
  if(mode==='B'){const d=meas==='n'?0:1,x=n=>n.toFixed(d),st=meas==='n'?1:.1,r=['0'];let lo=meas==='n'?1:0;
    brk.forEach(b=>{r.push(meas==='n'?(lo===b-1?x(lo):x(lo)+'–'+x(b-1)):lo?x(lo)+'–'+x(b-st):'未滿 '+x(b));lo=b});r.push(x(lo)+' 以上');
    K.innerHTML=`<b>${MEAS[meas][1]}</b>`+r.map((t,i)=>`<div><i style="background:rgb(${RAMP[i]})"></i>${t}</div>`).join('')}
  if(mode==='C'){$('yo').textContent=year;$('yn').textContent=`年，${live.length} 座`;
    const B=Array(43).fill(0);for(const p of act)if(p.year)B[Math.min(42,Math.floor((p.year-1600)/10))]++;const m=Math.max(1,...B);
    $('hist').innerHTML=B.map((n,i)=>`<i class="${1600+i*10<=year?'on':''}" style="height:${n?Math.max(6,n/m*100):0}%"></i>`).join('')}
}
let playing=0;
function setYear(y){year=y;$('yr').value=y;live=act.filter(p=>p.year&&p.year<=year);legend();draw()}
function halt(){clearInterval(playing);playing=0;$('play').textContent='播放';if(mode==='C'&&!sel.c)panel()}
function play(){if(playing)return halt();if(phone())setSheet(0);if(sel.c)choose({});if(year>=2026)setYear(1600);$('play').textContent='暫停';
  playing=setInterval(()=>{if(year>=2026)return halt();setYear(Math.min(2026,year+2))},70)}
// 網址：#t-編號 直接開到那座廟
let mine='';
function setHash(){const h=sel.p?'#t-'+sel.p.id:'';if((location.hash||'')!==h){mine=h;location.hash=h}}
function route(){const m=/^#t-([a-z0-9-]+)$/.exec(location.hash),p=m&&temples.find(p=>p.id===m[1]);if(location.hash===mine)return;mine=location.hash;if(p)pick(p);else if(sel.p)choose({})}
function choose(s,move=true){if(playing)halt();sel=s;if(phone()&&(s.p||s.g||s.t||s.c))setSheet(1);paint();panel();setHash();
  if(!move)return draw();
  // 選到單一座廟：拉近到它不再和別座合併
  if(s.p){let lv=5;while(2**lv<MAXZ/1.5&&groups(lv).find(g=>g.L.includes(s.p)).L.length>1)lv+=.5;
    const k=base*2**lv,w=svg.clientWidth/k/2,h=(svg.clientHeight-cover())/k/2;fly([s.p.x-w,s.p.y-h,s.p.x+w,s.p.y+h],1)}
  else if(s.t){const b=s.t.b,w=Math.max(b[2]-b[0],b[3]-b[1],46)/2,x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;fly([x-w,y-w,x+w,y+w],.6)}
  else fly(s.c?counties[s.c].b:ALL,s.c?.85:.98)}
// 點數字：飛到成員範圍讓它散開，最近仍分不開就列在側欄
function burst(L){const X=L.map(p=>p.x),Y=L.map(p=>p.y),b=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)],s=Math.max(b[2]-b[0],b[3]-b[1]);
  if(s*base*MAXZ<40){sel={g:L};paint();panel();return draw()}
  const e=s*.08;fly([b[0]-e,b[1]-e,b[2]+e,b[3]+e],.8)}
const pick=p=>{if(!p.on){FS.forEach(s=>s.value='');apply()}if(mode==='B'||mode==='C'&&!p.year)setMode('A');else if(mode==='C'&&p.year>year)setYear(p.year);choose({c:p.c,t:p.t,p})};
function setMode(x){if(playing)halt();mode=x;for(const m of'ABC')$('m'+m).setAttribute('aria-pressed',m===x);tip.style.opacity=0;const all=!sel.c&&v.k/base<1.3;refresh();if(all)fly(ALL,.98)}

// 拖曳、滾輪、雙指縮放
const pts=new Map();let moved=0;
const at=e=>{const r=svg.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
svg.addEventListener('pointerdown',e=>{if(!pts.size)moved=0;pts.set(e.pointerId,at(e));cancelAnimationFrame(anim)});
addEventListener('pointermove',e=>{
  if(!pts.has(e.pointerId))return;
  const o=pts.get(e.pointerId),n=at(e);
  if(pts.size===1){v.x+=n[0]-o[0];v.y+=n[1]-o[1];moved+=Math.hypot(n[0]-o[0],n[1]-o[1]);if(moved>6)svg.classList.add('drag')}
  else{const other=[...pts].find(([i])=>i!==e.pointerId)[1],d=p=>Math.hypot(p[0]-other[0],p[1]-other[1])||1;moved=99;zoomAt((n[0]+other[0])/2,(n[1]+other[1])/2,d(n)/d(o));v.x+=(n[0]-o[0])/2;v.y+=(n[1]-o[1])/2}
  pts.set(e.pointerId,n);tip.style.opacity=0;draw()});
for(const x of['pointerup','pointercancel'])addEventListener(x,e=>{pts.delete(e.pointerId);svg.classList.remove('drag')});
svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(...at(e),Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)))},{passive:false});
svg.addEventListener('click',e=>{if(moved>6)return;
  const g=e.target.closest('[data-p]');if(g)return pick(temples[g.dataset.p]);
  const cl=e.target.closest('[data-g]');if(cl)return burst(shown[cl.dataset.g].L);
  const t=e.target.closest('.town');if(!t)return;const o=towns[t.dataset.i];
  // 全島視角先進縣市，已在該縣市內再選鄉鎮
  choose(sel.c===o.c||v.k/base>3?{c:o.c,t:o}:{c:o.c})});
svg.addEventListener('mousemove',e=>{if(pts.size)return;const g=e.target.closest('[data-p]'),cl=e.target.closest('[data-g]'),t=e.target.closest('.town');
  if(!g&&!t&&!cl)return tip.style.opacity=0;
  if(g)tip.textContent=temples[g.dataset.p].name;else if(cl)tip.textContent=shown[cl.dataset.g].L.length+' 座，點一下散開';else{const o=towns[t.dataset.i];tip.textContent=o.c+o.n+(here(o).length?`，${here(o).length} 座`+(mode==='B'&&meas!=='n'?`，${fmt(val(o))} ${MEAS[meas][1]}`:''):'')}
  const[x,y]=at(e),w=tip.offsetWidth;tip.style.opacity=1;tip.style.transform=`translate(${Math.max(4,Math.min(x+14,svg.clientWidth-w-4))}px,${y>50?y-42:y+22}px)`});
svg.addEventListener('mouseleave',()=>tip.style.opacity=0);
$('rd').onclick=()=>{roadOn=!roadOn;$('rd').setAttribute('aria-pressed',roadOn);draw()};
$('wd').onclick=()=>{waterOn=!waterOn;$('wd').setAttribute('aria-pressed',waterOn);draw()};
$('ld').onclick=()=>{railOn=!railOn;$('ld').setAttribute('aria-pressed',railOn);draw()};
$('yr').oninput=e=>{if(playing)halt();setYear(+e.target.value)};$('yr').onchange=()=>{if(!sel.c)panel()};$('play').onclick=play;
$('fb').onclick=()=>{const o=$('filt').hidden;$('filt').hidden=!o;$('fb').setAttribute('aria-expanded',o);setSheet(phone()&&o?Math.max(stop,1):stop)};
FS.forEach(s=>s.onchange=()=>apply(true));$('fx').onclick=()=>{FS.forEach(s=>s.value='');apply(true)};
addEventListener('hashchange',route);
// 面板拖曳：放手時停在最近的一段
{let y0=0,s0=0,far=0,on=false;
 head.addEventListener('pointerdown',e=>{if(!phone()||e.target.closest('input,select,#hits,#fb,#fx'))return;on=true;far=0;y0=e.clientY;s0=sheet;head.setPointerCapture(e.pointerId);aside.classList.add('pull')});
 head.addEventListener('pointermove',e=>{if(!on)return;const d=y0-e.clientY;far=Math.max(far,Math.abs(d));const S=stops();setSheet(stop,Math.max(S[0],Math.min(S[2],s0+d)))});
 const end=e=>{if(!on)return;on=false;aside.classList.remove('pull');const S=stops();if(far<6)return setSheet(stop?0:1);
   const d=sheet-s0;let i=S.reduce((b,q,j)=>Math.abs(q-sheet)<Math.abs(S[b]-sheet)?j:b,0);if(i===stop&&Math.abs(d)>40)i=Math.max(0,Math.min(2,stop+Math.sign(d)));setSheet(i)};
 head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);
 $('grip').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSheet((stop+1)%3)}});
 q.addEventListener('focus',()=>{if(phone())setSheet(2)});}
$('zi').onclick=()=>zoomAt(svg.clientWidth/2,svg.clientHeight/2,1.7);
$('zo').onclick=()=>zoomAt(svg.clientWidth/2,svg.clientHeight/2,1/1.7);
$('zr').onclick=()=>choose({});
for(const x of'ABC')$('m'+x).onclick=()=>setMode(x);
body.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='back')choose({});else if(b.dataset.m){meas=b.dataset.m;refresh()}else if(b.dataset.t){const t=towns[b.dataset.t];choose({c:t.c,t})}
  else if(b.id==='copy'){const u=link(sel.p),show=ok=>{$('cpd').innerHTML=`<input class="url" readonly value="${esc(u)}" aria-label="這座廟的連結">`;b.textContent=ok?'已複製連結':'請手動複製下方連結';if(!ok)$('cpd').firstChild.select()};
    try{navigator.clipboard.writeText(u).then(()=>show(true),()=>show(false))}catch{show(false)}}
  else if(b.dataset.c)choose({c:b.dataset.c});else if(b.dataset.p)pick(temples[b.dataset.p])});

let found=[];
q.addEventListener('input',()=>{const s=norm(q.value.trim());
  found=!s?[]:[...Object.keys(counties).filter(c=>norm(c).includes(s)).map(c=>({a:c,b:'縣市',go:()=>choose({c})})),
    ...towns.filter(t=>norm(t.c+t.n).includes(s)).slice(0,s.length>1?12:5).map(t=>({a:t.n,b:t.c+' '+here(t).length+' 座',go:()=>choose({c:t.c,t})})),
    ...temples.filter(p=>s.split(/\s+/).every(w=>p.key.includes(w))).sort((a,b)=>norm(b.name).includes(s)-norm(a.name).includes(s)).map(p=>({a:p.name,b:p.c+p.t.n,go:()=>pick(p)}))].slice(0,80);
  hits.hidden=!s;hits.innerHTML=found.map((f,i)=>`<button data-i="${i}">${esc(f.a)}<small>${esc(f.b)}</small></button>`).join('')||'<p style="padding:0 14px">找不到，換個字試試</p>'});
const go=i=>{if(!found[i])return;if(phone())setSheet(1);found[i].go();hits.hidden=true;q.value='';q.blur();if(phone())setSheet(1)};
q.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)go(0);if(e.key==='Escape')hits.hidden=true});
hits.addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(b.dataset.i)});
addEventListener('pointerdown',e=>{if(!e.target.closest('#find'))hits.hidden=true});

Promise.all(['map.json','temples.json'].map(f=>fetch(f).then(r=>{if(!r.ok)throw r.status;return r.json()}))).then(([[meta,...T],P])=>{
  towns=T;
  towns.forEach((t,i)=>{let h=7;for(const c of t.c+t.n)h=(h*31+c.charCodeAt())%9973;t.tone=(h%6)*.085;t.temples=[];t.i=i;
    const o=counties[t.c]??={b:[1e9,1e9,-1e9,-1e9],a:0,x:0,y:0};
    const s=(t.b[2]-t.b[0])*(t.b[3]-t.b[1]);o.a+=s;o.x+=t.x*s;o.y+=t.y*s;
    o.b=[Math.min(o.b[0],t.b[0]),Math.min(o.b[1],t.b[1]),Math.max(o.b[2],t.b[2]),Math.max(o.b[3],t.b[3])]});
  for(const c in counties){const o=counties[c];o.x/=o.a;o.y/=o.a;o.small=/基隆|新竹市|嘉義市|台北/.test(c)}
  Object.assign(counties['金門縣'],{x:145,y:232});Object.assign(counties['連江縣'],{x:145,y:462});
  Object.assign(counties['基隆市'],{x:counties['基隆市'].x+18,y:counties['基隆市'].y-14});
  counties['嘉義縣'].y+=16;counties['嘉義縣'].x+=24;counties['嘉義市'].x-=22;counties['嘉義市'].y-=8;
  Object.assign(counties['新竹市'],{x:counties['新竹市'].x-34});Object.assign(counties['新北市'],{y:counties['新北市'].y+42});
  temples=P.map(([name,c,n,addr,year,grade,x,y,approx,god,reg,id,by,ys,era,ext,note,wiki],i)=>{const t=towns.find(t=>t.c===c&&t.n===n);const p={i,name,c,t,addr,year,grade,x,y,approx,god,reg,by,ys,era,ext,note,wiki,q:/推定|待確認/.test(note)||!!(ext&&!note),on:true,id:id||'yuli',key:norm(name+' '+c+n+addr)};if(!t)throw Error('找不到 '+c+n);t.temples.push(p);return p});
  $('f0').insertAdjacentHTML('beforeend',Object.keys(HUE).map(c=>`<option>${c}</option>`).join(''));
  const d=towns.map(t=>t.d).join('');
  land.innerHTML='<image class="halo" href="coast.webp" x="-20" y="-20" width="1040" height="1460"/>'
    +`<path d="${d}" transform="translate(5 7)" class="shd" fill="#7d6230"/>`
    +'<rect class="box" x="25" y="70" width="240" height="175" rx="8"/><rect class="box" x="25" y="265" width="240" height="210" rx="8"/>'
    +towns.map(t=>`<path class="town" data-i="${t.i}" d="${t.d}"/>`).join('')+`<path class="bord" d="${meta.border}"/>`;
  land.querySelectorAll('.town').forEach((e,i)=>towns[i].el=e);
  setSheet(0);apply();
  fetch('nature.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(initNature).catch(()=>{$('wd').hidden=$('ld').hidden=true});
  fetch('streets/index.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(d=>{cells=d.map(b=>({b,state:0}));draw()}).catch(()=>{});
  fetch('roads.json').then(r=>{if(!r.ok)throw r.status;return r.json()}).then(initRoads).catch(()=>{$('rd').hidden=true});
  let first=true;
  const ro=new ResizeObserver(()=>{setSheet(stop);fitBase();cache.clear();if(first||!sel.c){const W=svg.clientWidth,H=svg.clientHeight-(phone()?peek():0);v={k:base,x:W/2-base*(ALL[0]+ALL[2])/2,y:H/2-base*(ALL[1]+ALL[3])/2}}draw();if(first){first=false;route()}});ro.observe(svg);
}).catch(e=>{body.textContent='地圖資料載入失敗，請重新整理頁面。'+(e.message||'')});
}

// 手機：只有清單自己還能捲動時才放行，其他往下拉的動作都擋掉，避免頁面被重新整理或被 App 關閉
{let y0=0,x0=0;
addEventListener('touchstart',e=>{y0=e.touches[0].clientY;x0=e.touches[0].clientX},{passive:true});
addEventListener('touchmove',e=>{
  if(!e.cancelable||e.target.closest('input,select'))return;
  const t=e.touches[0],dy=t.clientY-y0,dx=t.clientX-x0,box=e.target.closest('#hits,#body');
  if(box&&e.touches.length===1&&box.scrollHeight>box.clientHeight+1&&!(dy>0&&dy>Math.abs(dx)&&box.scrollTop<=0))return;
  e.preventDefault()},{passive:false})}
