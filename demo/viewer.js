'use strict';
const $=id=>document.getElementById(id),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
const src=['SceneReco','WiFiConnect','WiFiStable','Timing'],colors=['#a33186','#dd6a12','#138889','#355ee5'];
const role=['','STAY 长停','STOP 短停候选','复现 GPS'],ink=['','#007466','#c06b10','#3f66bf'];
const station=['','地铁','','铁路','机场'],wp=['','定时定位','地铁途经','地铁上车线索','地铁下车线索','地铁换乘线索','铁路途经','出发定位','无线途经','折返线索','交通枢纽'];
const flags=['','DAY START','DAY END','DAY START · END'],levels=['相邻记录','空间 OD','双端活动'],paint=['#94a6b2','#4671dd','#007366'];
const axis=['','#369988','#e8b457','#597bce','#e3eaec'],states=['','会话覆盖','推断在场','移动','未知'];
const meters=['<150 m','150–500 m','0.5–1 km','1–3 km','3–5 km','5–10 km','10–20 km','20–50 km','≥50 km'];
const tally=(x,f)=>x.reduce((a,v)=>a+Number(f(v)),0), num=x=>x.toLocaleString('en-US'),pad=x=>String(x).padStart(2,'0');
const time=b=>pad(Math.floor(b/4))+':'+pad((b%4)*15),period=(a,b)=>a===b?time(a)+' 同档':time(a)+' – '+time(b);
const dot=c=>'<i class="dot" style="background:'+c+'"></i>',tag=(s,k='')=>s?'<span class="badge '+k+'">'+s+'</span>':'';
const mono=n=>n>26?mono(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):String.fromCharCode(64+n);
const label=i=>city.id.toUpperCase()+'-'+String(i+1).padStart(3,'0'),geoLocal=window.localDisplay;
let meta,city,rows,shown=[],ix=-1,rec,level=0,sel=null,only=false,token=0,cityMap,zoomState;
const cache=new Map();
async function get(path){
 if(window.packed)return window.packed[path];
 if(!cache.has(path))cache.set(path,fetch('./'+path+'?h=1331',{credentials:'omit'}).then(res=>{if(!res.ok)throw Error('加载失败 '+res.status);return res.json()}).catch(e=>{cache.delete(path);throw e}));
 return cache.get(path);
}
function error(e){$('alert').hidden=false;$('alert').textContent='无法加载演示数据。请通过项目网站或本地启动器打开。'+e.message}
function option(x,t){return '<option value="'+x+'">'+t+'</option>'}
async function loadCity(id,index){
 const ticket=++token,c=meta.cities.find(x=>x.id===id)||meta.cities[0];
 $('alert').hidden=true;$('work').setAttribute('aria-busy','true');
 try{
 const [data,base]=await Promise.all([get(c.file),geoLocal?geoLocal.load(c.id):get('data/'+c.id+'-map.json')]);
 if(token!==ticket)return;
 city=c;rows=data;cityMap=base;sel=null;
 $('cities').innerHTML=meta.cities.map(x=>'<button data-city="'+x.id+'" aria-pressed="'+(x===c)+'" class="'+(x===c?'active':'')+'">'+x.name+'</button>').join('');
 $('day').innerHTML=(c.id==='sh'?option(0,'全部日期'):'')+Object.keys(c.days).map(d=>option(d,c.month.slice(-2)+'-'+pad(d))).join('');
 $('filter').value='all';$('query').value='';level=0;only=false;
 if(!geoLocal)mapDraw();else geoLocal.setup();
 filter(Number.isInteger(index)&&index>=0&&index<rows.length?index:c.example-1);
 $('work').removeAttribute('aria-busy');
 }catch(e){if(ticket===token)error(e)}
}
function filter(target){
 const q=$('query').value.trim().toUpperCase(),f=$('filter').value,day=+$('day').value;
 shown=rows.map((r,i)=>i).filter(i=>{
  const r=rows[i];if(day&&day!==r.d||q&&!label(i).includes(q))return false;
  if(f==='metro')return r.w.some(w=>w[5]===1||w[5]===3);
  if(f==='solo')return !r.s.some(s=>s[2]);
  return f==='all'||r.s.some(s=>s[2]>=(f==='activity'?2:1))
 });
 $('match').textContent=shown.length+' / 500 个设备日';
 $('list').innerHTML=shown.map(i=>{
  const r=rows[i];let prev=0;
  const strip=r.a.map(([b,k])=>{const w=b-prev;prev=b;return '<i style="background:'+axis[k]+';width:'+(w*100/96)+'%"></i>'}).join('');
  return '<button class="sample" data-index="'+i+'"><div class="row"><b>'+label(i)+'</b><small>'+(city.id==='sh'?('05-'+pad(r.d)+' · '):'')+r.v.length+' 访 · '+tally(r.s,s=>s[2]>0)+' OD</small></div><div class="strip">'+strip+'</div></button>'
 }).join('')||'<div class="empty">没有匹配项</div>';
 if(!shown.includes(target))target=shown[0];
 pick(target);
}
function reveal(root,el,center=false){
 if(!el)return;
 const a=root.getBoundingClientRect(),b=el.getBoundingClientRect();
 if(b.top<a.top||b.bottom>a.bottom||center)root.scrollTop+=b.top-a.top-(a.height-b.height)/2;
 if(b.left<a.left||b.right>a.right)root.scrollLeft+=b.left-a.left-(a.width-b.width)/2;
}
function pick(i){
 ix=Number.isInteger(i)?i:-1;rec=rows[ix];sel=null;
 const j=shown.indexOf(ix);
 $('next').disabled=j<0||j>=shown.length-1;$('prev').disabled=j<=0;
 $('share').disabled=$('shuffle').disabled=!rec;
 $('nothing').hidden=!!rec;$('detail').hidden=!rec;
 $('title').textContent=city.name+(rec?' · '+label(ix):'');$('date').textContent=rec?city.month+'-'+pad(rec.d):'';
 all('.sample.active').forEach(x=>{x.classList.remove('active');x.removeAttribute('aria-current')});
 if(!rec){if(location.protocol!=='file:')history.replaceState(null,'','?city='+city.id);return}
 const item=$('list').querySelector('[data-index="'+ix+'"]');
 item.classList.add('active');item.setAttribute('aria-current','true');reveal($('list'),item);
 if(location.protocol!=='file:')history.replaceState(null,'','?city='+city.id+'&sample='+label(ix));
 $('route').scrollLeft=0;$('route').scrollTop=0;
 for(const root of all('.rows'))root.scrollTop=0;
 if(geoLocal)geoLocal.draw(rec,cityMap[ix]);
 redraw();
}
function active(){
 const v=new Set(),w=new Set(),s=new Set(),o=new Set();
 if(sel){
  const [kind,id]=sel;
  if(kind==='v'){v.add(id);rec.w.forEach((q,i)=>{if(q[4]===id)w.add(i+1)})}
  if(kind==='s'){s.add(id);v.add(rec.s[id-1][0]);v.add(rec.s[id-1][1]);rec.w.forEach((q,i)=>{if(q[3]===id)w.add(i+1)})}
  if(kind==='w'){w.add(id);const p=rec.w[id-1];if(p[3])s.add(p[3]);if(p[4])v.add(p[4])}
  if(kind==='o'){const p=rec.o[id];if(p[2])v.add(p[2]);if(p[3]){w.add(p[3]);let e=rec.w[p[3]-1];if(e[3])s.add(e[3])}o.add(id)}
  if(kind!=='o')rec.o.forEach((p,i)=>{if(v.has(p[2])||w.has(p[3]))o.add(i)})
 }
 return {v,w,s,o};
}
function select(kind,id){
 sel=sel&&sel[0]===kind&&sel[1]===id?null:[kind,id];redraw(true);
}
function redraw(focus=false){
 if(!rec)return;
 const a=active();
 all('[data-level]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.level===level));
 all('[data-level]').forEach(el=>el.classList.toggle('active',+el.dataset.level===level));
 $('only').setAttribute('aria-pressed',!!(only&&sel));$('only').disabled=!sel;
 $('clear').hidden=!sel;
 const total=tally(rec.o,o=>o[5]),filtered=tally(rec.o,o=>o[4]?0:o[5]);
 let text=rec.v.length+' 次到访　'+rec.w.length+' 个途经点　'+tally(rec.s,s=>s[2]>0)+' 条空间 OD　'+num(total)+' 条原报';
 if(sel){const [k,id]=sel;
  text=({v:'到访 '+id,s:'连接 '+id,w:'途经点 '+id,o:'上报组 '+(id+1)})[k]+'　·　'+tally([...a.o],i=>rec.o[i][5])+' 条关联上报';
  if(k==='s')text+='（含两端和途经点）';
  if(k==='o'&&!a.v.size&&!a.w.size)text+=rec.o[id][4]?' · 未归入节点':' · 已过滤';
 }
 $('info').textContent=text;
 chain(a);clock(a);details(a,total,filtered);
 if(geoLocal)geoLocal.highlight(a,level);
 if(focus&&sel){
  for(const key of ['events','trips','visits'])reveal($(key),$(key).querySelector('.active'));
  const node=$('route').querySelector('.chosen');if(node)reveal($('route'),node);
 }
}
function chain(a){
 const target=$('route'),n=rec.v.length;
 const compact=target.clientWidth<520, width=Math.max(target.clientWidth,compact?86+(n-1)*62:134+(n-1)*102),height=Math.max(175,target.clientHeight-(width>target.clientWidth?15:0),90+(Math.max(...rec.v.map(v=>v[6]))-1)*45);
 const places=Math.max(...rec.v.map(v=>v[6]));
 const X=i=>n===1?width/2:(compact?45:77)+(width-(compact?83:135))*i/(n-1), Y=p=>places===1?height/2:45+(height-91)*(p-1)/(places-1);
 let s='<svg width="'+width+'" height="'+height+'" role="group" aria-label="按顺序的到访与移动">';
 for(let p=1;p<=places;p++){
  const y=Y(p);s+='<path stroke="#e3eaed" stroke-dasharray="4 5" d="M38 '+y+'H'+(width-12)+'"/><text x="18" y="'+(y+4)+'" fill="#71858d" font-size="12" font-weight="600">'+mono(p)+'</text>';
 }
 rec.s.forEach(([u,v,l,dist],i)=>{
  if(l<level)return;
  let x=X(u-1),y=Y(rec.v[u-1][6]),x2=X(v-1),y2=Y(rec.v[v-1][6]),m=(x+x2)/2,b=(y+y2)/2;
  const d='M'+x+' '+y+' C'+m+' '+y+' '+m+' '+y2+' '+x2+' '+y2;
  const chosen=a.s.has(i+1),color=chosen?'#da7014':paint[l],opacity=sel&&!chosen&&!a.v.has(u)&&!a.v.has(v)?.27:1;
  const via=rec.w.filter(w=>w[3]===i+1).length;
  const theta=Math.atan2(y2-y,(x2-x)/2)*180/Math.PI;
  s+='<g tabindex="0" role="button" aria-label="连接 '+u+' 到 '+v+'" data-s="'+(i+1)+'" class="'+(chosen?'chosen':'')+'" opacity="'+opacity+'"><title>'+u+' → '+v+' · '+levels[l]+' · '+meters[dist]+'</title><path d="'+d+'" stroke="transparent" fill="none" stroke-width="19"/><path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+(chosen?4:2.6)+'" '+(l===2?'':'stroke-dasharray="6 4"')+'/>';
  if(via)s+='<g transform="translate('+m+' '+b+')"><rect transform="rotate(45)" x="-10" y="-10" width="20" height="20" rx="4" fill="#8152ae" stroke="white" stroke-width="1.5"/><text y="4" text-anchor="middle" fill="white" font-size="11">'+via+'</text></g>';
  else s+='<path transform="translate('+m+' '+b+') rotate('+theta+')" d="M-4 -5 L5 0 -4 5" fill="none" stroke="'+color+'" stroke-width="2.4"/>';
  s+='</g>'
 });
 rec.v.forEach((v,i)=>{
  const x=X(i),y=Y(v[6]),on=a.v.has(i+1),c=ink[v[2]],t=v[4]===3?'首末':v[4]===1?'日首':v[4]===2?'日末':v[2]===1?'长停':v[2]===3?'GPS 复现':'短停';
  s+='<g transform="translate('+x+' '+y+')" data-v="'+(i+1)+'" tabindex="0" role="button" aria-label="到访 '+(i+1)+' '+t+'" class="'+(on?'chosen':'')+'"><title>'+role[v[2]]+' · '+period(v[0],v[1])+'</title><circle r="21" fill="'+(on?'#f9dfb1':c+'18')+'"/><circle r="15" stroke="'+(on?'#fdad37':'#fff')+'" stroke-width="2" fill="'+c+'"/><text y="4.5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">'+(i+1)+'</text><text y="-26" text-anchor="middle" font-size="11.5" font-weight="600" fill="'+c+'">'+t+'</text><text y="34" fill="#385565" text-anchor="middle" font-size="12">'+time(v[0])+'</text></g>';
 });
 target.innerHTML=s+'</svg>';
 $('chainLegend').innerHTML='<span>'+dot('#007466')+'长停</span><span>'+dot('#c06b10')+'短停</span><span style="color:#7748a4">◆ 途经数</span><span>同字母为同一区格</span>';
}

function clock(a){
 const root=$('clock'),width=Math.max(260,root.clientWidth-24),left=92,d=(width-left-11)/96,x=b=>left+d*b;
 let h='<svg viewBox="0 0 '+width+' 113" preserveAspectRatio="none" aria-label="全天状态和四种来源上报，点击刻度查看">';
 let b=0;
 for(const [e,k] of rec.a){h+='<rect x="'+x(b)+'" y="5" width="'+d*(e-b)+'" height="13" fill="'+axis[k]+'"><title>'+states[k]+' '+period(b,e)+'</title></rect>';b=e}
 h+='<text x="0" y="16" fill="#466572" font-size="11">全天状态</text>';
 for(let hour=0;hour<=24;hour+=width<470?6:3){
  const pos=x(hour*4);
  h+='<path d="M'+pos+' 20V90" stroke="#dfe9ed"/><text y="105" x="'+pos+'" font-size="11" text-anchor="'+(hour===24?'end':hour?'middle':'start')+'" fill="#5a717e">'+pad(hour)+':00</text>'
 }
 for(let k=0;k<4;k++){
  const y=30+k*16;
  h+='<circle cx="4" cy="'+y+'" r="3.5" fill="'+colors[k]+'"/><text font-weight="600" x="12" y="'+(y+4)+'" font-size="11" fill="'+colors[k]+'">'+src[k]+'</text><path d="M'+left+' '+y+'H'+x(96)+'" stroke="#e8eff0"/>'
 }
 const order=rec.o.map((o,i)=>i).sort((i,j)=>Number(a.o.has(i))-Number(a.o.has(j))||rec.o[i][4]-rec.o[j][4]);
 for(const i of order){
  const [bin,k,,,kept,n]=rec.o[i],on=a.o.has(i),y=30+k*16,w=on?Math.max(3,d*.85):Math.max(1.6,Math.min(5,d*.74));
  h+='<rect data-o="'+i+'" x="'+(x(bin+.5)-w/2)+'" y="'+(y-(on?7:5))+'" rx="1" width="'+w+'" height="'+(on?14:10)+'" stroke="'+(on?'#23333c':'none')+'" opacity="'+(sel&&!on?.18:1)+'" fill="'+(kept?colors[k]:'#b8c6cd')+'"><title>'+src[k]+' · '+period(bin,bin+1)+' · '+n+' 条</title></rect>'
 }
 root.innerHTML=h+'</svg>';
 $('timeLegend').innerHTML=states.map((t,i)=>i?'<span>'+dot(axis[i])+t+'</span>':'').join('');
 $('hint').textContent='点击彩色刻度查看上报归属 · 浅灰刻度为已过滤 · 15 分钟一档';
 root.querySelector('svg').onpointermove=e=>{
  const x0=e.currentTarget.getBoundingClientRect(),b=Math.floor(((e.clientX-x0.left)*width/x0.width-left)/d);
  if(b>=0&&b<96)$('hint').textContent=period(b,b+1)+' · '+states[rec.a.find(t=>t[0]>b)[1]]+'　'+src.map((k,n)=>k+' '+tally(rec.o,o=>o[0]===b&&o[1]===n?o[5]:0)).join('　')
 }
}
function card(type,i,on,top,mid,bottom='',k=''){
 return '<button class="card '+k+(on?' active':'')+'" data-'+type+'="'+i+'" aria-pressed="'+on+'"><div class="row">'+top+'</div><div class="row">'+mid+'</div>'+(bottom?'<div class="muted">'+bottom+'</div>':'')+'</button>'
}
function details(a,total,filtered){
 let trips='',vis='',obs='';
 const put=(id,html,msg)=>{$(id).innerHTML=html||'<div class="empty">'+msg+'</div>'};
 const head=(id,t,n)=>$(id).innerHTML=t+'<b>'+num(n)+'</b>';
 const trail=w=>wp[w[2]]||'途经';
 for(let i=0;i<rec.s.length;i++){
  const [u,v,l,dist,nom,gap]=rec.s[i];if(l<level)continue;
  const points=rec.w.map((w,j)=>[w,j]).filter(([w])=>w[3]===i+1).sort((a,b)=>a[0][6]-b[0][6]);
  trips+=card('s',i+1,a.s.has(i+1),'<b>'+u+' → '+v+'</b>'+tag(levels[l],'level'+l),'<span>'+meters[dist]+'</span><span>名义时差 '+(nom?'约 '+nom*15+' 分':'不足一档')+'</span>',(points.length?points.length+' 个途经点':'无途经点')+(gap===1?' · 会话与首个远点重叠':''));
  for(const [w,j] of points)trips+=card('w',j+1,a.w.has(j+1),'<b>◆ '+w[6]+' · '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' 档 · '+src[w[1]]+'</small>','','way');
 }
 for(let i=0;i<rec.v.length;i++){
  const v=rec.v[i],n=tally(rec.o,o=>o[2]===i+1?o[5]:0);
  vis+=card('v',i+1,a.v.has(i+1),'<b>'+dot(ink[v[2]])+(i+1)+' · '+role[v[2]]+'</b>'+tag(v[3]?'活动有支持':'未确认',v[3]?'':'pale'),
    '<span>'+period(v[0],v[1])+'</span>'+tag(mono(v[6])+' 区格','r'+v[2]),
    (flags[v[4]]?flags[v[4]]+' · ':'')+(station[v[5]]?station[v[5]]+' · ':'')+n+' 条上报 · '+(v[7]?'会话约 '+v[7]*15+' 分':'会话不足一档'));
  rec.w.forEach((w,j)=>{if(!w[3]&&w[4]===i+1)vis+=card('w',j+1,a.w.has(j+1),'<b>◆ '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' 档 · '+src[w[1]]+'</small>','','way')});
 }
 rec.w.forEach((w,j)=>{if(!w[3]&&!w[4])vis+=card('w',j+1,a.w.has(j+1),'<b>◆ '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' 档 · '+src[w[1]]+'</small>','','way')});
 rec.o.forEach(([bin,k,v,w,kept,n],i)=>{
  if(sel&&only&&!a.o.has(i))return;
  const trace=w?trail(rec.w[w-1])+(rec.w[w-1][3]?' · 段 '+rec.w[w-1][3]:''):v?'到访 '+v:'独立上报';
  obs+=card('o',i,a.o.has(i),'<b>'+dot(colors[k])+src[k]+'</b>'+tag(kept?trace:'已过滤',kept?(w?'purple':''):'pale'),'<small>'+period(bin,bin+1)+'</small><strong>'+n+' 条</strong>');
 });
 head('tripHead','移动',tally(rec.s,s=>s[2]>=level));head('visitHead','到访',rec.v.length);
 head('obsHead','上报',sel&&only?tally([...a.o],i=>rec.o[i][5]):total);
 $('tripStats').textContent='空间 '+tally(rec.s,s=>s[2]>0)+' · 双端 '+tally(rec.s,s=>s[2]===2);
 put('trips',trips,rec.s.length?'当前口径没有符合条件的连接。可切换至全部连接。':'当天只有一次到访，没有相邻连接。');
 put('visits',vis,'当日没有到访。');put('events',obs,'当前选择没有直接归属的上报。');
}
function mapDraw(){
 const m=cityMap,root=$('mapView'),hi=m.hexes[0][1];
 $('mapTitle').textContent=city.name+'组 · 到访分布';$('mapCaption').textContent='全组 500 个设备日';
 let svg='<svg viewBox="0 0 1000 780" preserveAspectRatio="xMidYMid meet" aria-label="全组网格到访频数"><rect x="-100" y="-100" width="1200" height="980" fill="#eef3f3"/>';
 const line=q=>'M'+q.map(x=>x.join(' ')).join('L');
 for(const i of [3,2,1,0]){
  if(!m.layers[i].length)continue;
  svg+='<path d="'+m.layers[i].map(p=>line(p)+(i?'':'Z')).join('')+'" stroke="'+['none','#ccd5d7','#d9e1e2','#fff'][i]+'" stroke-width="'+[0,3,2,1.8][i]+'" fill="'+(i?'none':'#c7dce6')+'"/>';
 }
 m.hexes.forEach(([[x,y],n,ring],i)=>{
  const f=(n-10)/Math.max(1,hi-10),c=f>.75?'#00594f':f>.44?'#048678':f>.21?'#26a58e':f>.07?'#5ab89f':'#89cfb6';
  svg+='<polygon data-tile="'+i+'" tabindex="0" role="button" aria-label="'+n+' 台" points="'+ring.map(q=>q.join(',')).join(' ')+'" fill="'+c+'" fill-opacity=".91"><title>'+n+' 台设备在此格有到访</title></polygon>'
 });
 m.hexes.slice(0,4).forEach(([[x,y],n,ring])=>{const size=Math.abs(ring[0][0]-x)+Math.abs(ring[0][1]-y);if(size>21)svg+='<text pointer-events="none" x="'+x+'" y="'+(y+8)+'" font-size="24" font-weight="650" text-anchor="middle" fill="'+(n>(10+hi)*.5?'white':'#113f42')+'">'+n+'</text>'});
 root.innerHTML=svg+'</svg>';
 const el=root.firstChild,tip=$('mapTip');
 let z=1,cx=500,cy=390,start=null;
 const update=()=>{const w=1000/z,h=780/z;cx=Math.min(1000-w/2,Math.max(w/2,cx));cy=Math.min(780-h/2,Math.max(h/2,cy));el.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '))};
 const zoom=k=>{z=Math.max(1,Math.min(8,k));update()};
 const desc=i=>{if(i!==undefined)tip.textContent='本格 '+m.hexes[i][1]+' 台 · 每台只计一次'};
 $('plus').onclick=()=>zoom(z*1.5);$('minus').onclick=()=>zoom(z/1.5);$('fit').onclick=()=>zoom(1);
 el.onpointerdown=e=>{const pt=el.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const mat=el.getScreenCTM().inverse();start=[pt.matrixTransform(mat),mat,cx,cy];desc(e.target.dataset.tile);el.setPointerCapture(e.pointerId)};
 el.onpointermove=e=>{if(!start){desc(e.target.dataset.tile);return}const pt=el.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(start[1]);cx=start[2]-p.x+start[0].x;cy=start[3]-p.y+start[0].y;update()};
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>{start=null};
 el.onfocusin=e=>desc(e.target.dataset.tile);
 el.onwheel=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();zoom(z*(e.deltaY<0?1.25:.8))};
 tip.textContent='全组分布 · 与单日样本分开显示';
 $('mapLegend').innerHTML='<span>H3-6　10 <i></i> '+hi+' 台</span><a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';
}
function overview(show){
 $('summary').hidden=!show;$('explorer').hidden=show;$('overview').classList.toggle('on',show);$('explore').classList.toggle('on',!show);
 if(!show){if(geoLocal)geoLocal.fit();if(rec)redraw();return}
 let tr=(name,n,s)=>'<tr><td>'+name+'</td>'+[n,s.visits,s.waypoints,s.links,s.spatial,s.activity,s.noOD].map(x=>'<td>'+num(x)+'</td>').join('')+'</tr>';
 $('summary').innerHTML='<h1>十城 · 5,000 个真实设备日</h1><p>大湾区内地九市 2024-12-24 · 上海 2026-05-01 至 05-14。点击城市进入样本。各组等额抽样，仅用于查看重建结果。</p><section><table><thead><tr>'+['城市','设备日','到访','途经点','全部连接','空间 OD','双端活动','无空间 OD 的设备日'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+meta.cities.map(c=>tr('<button data-city="'+c.id+'">'+c.name+' ↗</button>',c.count,c.stats)).join('')+'</tbody><tfoot>'+tr('合计',5000,meta.stats)+'</tfoot></table></section><p>样本含 '+num(meta.stats.reports)+' 条上报。空间 OD 和双端活动属于全部连接的子集，二者有重叠。无空间 OD 的设备日仍保留在分母中。</p>';
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-index],[data-city],[data-level],[data-v],[data-s],[data-o],[data-w]');
 if(!el)return;
 const d=el.dataset;
 if(d.city){overview(false);loadCity(d.city);return}
 if(d.index!==undefined){pick(+d.index);return}
 if(d.level!==undefined){level=+d.level;sel=null;redraw();return}
 for(const k of ['v','w','o','s'])if(d[k]!==undefined){select(k,+d[k]);break}
});
$('help').onclick=()=>$('guide').showModal();
$('overview').onclick=()=>{if(meta)overview(true)};
$('explore').onclick=()=>overview(false);
$('filter').onchange=$('day').onchange=$('query').oninput=()=>filter(ix);
$('reset').onclick=()=>{$('query').value='';$('filter').value='all';$('day').selectedIndex=0;filter(city.example-1)};
$('prev').onclick=()=>pick(shown[shown.indexOf(ix)-1]);
$('next').onclick=()=>pick(shown[shown.indexOf(ix)+1]);
$('shuffle').onclick=()=>{const j=shown.indexOf(ix);pick(shown[(j+1+Math.floor(Math.random()*Math.max(1,shown.length-1)))%shown.length])};
$('clear').onclick=()=>{sel=null;redraw()};
$('only').onclick=()=>{only=!only;redraw(true)};
$('share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);$('share').textContent='已复制'}catch{$('share').textContent='请复制地址栏'}setTimeout(()=>$('share').textContent='复制链接',1800)};
document.addEventListener('keydown',e=>{
 if($('guide').open||!rec||$('explorer').hidden||['SELECT','INPUT'].includes(e.target.tagName))return;
 if(e.key==='Escape')$('clear').click();
 if(e.key==='ArrowLeft')$('prev').click();
 if(e.key==='ArrowRight')$('next').click();
 if(['Enter',' '].includes(e.key)&&e.target.matches('g[tabindex]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
});
let timer;
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(rec&&!$('explorer').hidden){chain(active());clock(active());reveal($('list'),$('list').querySelector('.active'))}},100)});
(async()=>{
 meta=await get('data/manifest.json');
 const q=new URLSearchParams(location.search),arg=(q.get('sample')||'').toUpperCase(),id=(q.get('city')||arg.split('-')[0]||'gz').toLowerCase();
 if(location.protocol==='file:')$('share').hidden=true;
 if(geoLocal||window.packed){$('homeLink').removeAttribute('href');$('homeLink').removeAttribute('title')}
 await loadCity(id,Number(arg.split('-').pop())-1);
})().catch(error);
