'use strict';
const $=id=>document.getElementById(id),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
const src=['SceneReco','WiFiConnect','WiFiStable','Timing'],colors=['#a5358e','#de701d','#18868d','#315dde'];
const role=['','STAY 长停','STOP 短停候选','复现 GPS'],ink=['','#007466','#c06b10','#3f66bf'];
const station=['','地铁','','铁路','机场'],wp=['','定时定位','地铁途经','地铁上车线索','地铁下车线索','地铁换乘线索','铁路途经','出发定位','无线途经','折返线索','交通枢纽'];
const flags=['','DAY START','DAY END','DAY START · END'],levels=['未计 OD','OD','OD · 两端已确认'],paint=['#617384','#4263c7','#00665e'];
const layers={chain:false,spatial:true,activity:false};
function edgeStyle(k){return k===2&&layers.activity?2:k&&layers.spatial?1:layers.chain?0:-1}
const axis=['','#369988','#e8b457','#597bce','#e3eaec'],states=['','会话覆盖','推断在场','移动','未知'];
const meters=['<150 m','150–500 m','0.5–1 km','1–3 km','3–5 km','5–10 km','10–20 km','20–50 km','≥50 km'];
const tally=(x,f)=>x.reduce((a,v)=>a+Number(f(v)),0), num=x=>x.toLocaleString('en-US'),pad=x=>String(x).padStart(2,'0');
const time=b=>pad(Math.floor(b/60))+':'+pad(b%60),period=(a,b)=>a===b?time(a)+' 同分钟':time(a)+' – '+time(b);
const dot=c=>'<i class="dot" style="background:'+c+'"></i>',tag=(s,k='')=>s?'<span class="badge '+k+'">'+s+'</span>':'';
const escaped=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const label=i=>city.id.toUpperCase()+'-'+String(i+1).padStart(3,'0');
let meta,city,rows,shown=[],ix=-1,rec,sel=null,only=false,token=0,cityMap,registry;
const cache=new Map();
async function get(path){
 if(window.packed)return window.packed[path];
 if(!cache.has(path))cache.set(path,fetch('./'+path+'?map=133h3',{credentials:'omit'}).then(res=>{if(!res.ok)throw Error('加载失败 '+res.status);return res.json()}).catch(e=>{cache.delete(path);throw e}));
 return cache.get(path);
}
function error(e){$('alert').hidden=false;$('alert').textContent='无法加载演示数据。请通过项目网站或本地启动器打开。'+e.message}
function option(x,t){return '<option value="'+x+'">'+t+'</option>'}
async function loadCity(id,index){
 const ticket=++token,c=meta.cities.find(x=>x.id===id)||meta.cities[0];
 $('alert').hidden=true;$('work').setAttribute('aria-busy','true');
 try{
 const [data,base,tiles]=await Promise.all([get(c.file),get('data/'+c.id+'-map.json'),get('basemap/index.json')]);
 if(token!==ticket)return;
 city=c;rows=data;cityMap=base;sel=null;
 $('cities').innerHTML=meta.cities.map(x=>'<button data-city="'+x.id+'" aria-pressed="'+(x===c)+'" class="'+(x===c?'active':'')+'">'+x.name+'</button>').join('');
 $('day').innerHTML=(c.id==='sh'?option(0,'全部日期'):'')+Object.keys(c.days).map(d=>option(d,c.month.slice(-2)+'-'+pad(d))).join('');
 $('filter').value='all';$('query').value='';only=false;
 registry=tiles;
 filter(Number.isInteger(index)&&index>=0&&index<rows.length?index:c.example-1);
 $('work').removeAttribute('aria-busy');
 }catch(e){if(ticket===token)error(e)}
}
function filter(target){
 const q=$('query').value.trim().toUpperCase(),f=$('filter').value,day=+$('day').value;
 shown=rows.map((r,i)=>i).filter(i=>{
  const r=rows[i];if(day&&day!==r.d||q&&!label(i).includes(q))return false;
  if(f==='all4')return new Set(r.o.map(o=>o[1])).size===4;
  if(f==='metro')return r.w.some(w=>w[5]===1||w[5]===3);
  if(f==='solo')return !r.s.some(s=>s[2]);
  return f==='all'||r.s.some(s=>s[2]>=(f==='activity'?2:1))
 });
 $('match').textContent=shown.length+' / 500 个设备日';
 $('list').innerHTML=shown.map(i=>{
  const r=rows[i];let prev=0;
  const strip=r.a.map(([b,k])=>{const w=b-prev;prev=b;return '<i style="background:'+axis[k]+';width:'+(w*100/1440)+'%"></i>'}).join('');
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

 for(const root of all('.rows'))root.scrollTop=0;
 track.prepare(registry,cityMap[ix]);
 redraw();
}
function active(){
 const v=new Set(),w=new Set(),s=new Set(),o=new Set();
 if(sel){
  const [kind,id]=sel;
  if(kind==='g')rec.o.forEach((p,i)=>{
   if(p[6]!==id||!track.enabled(p[1]))return;
   o.add(i);if(p[2])v.add(p[2]);if(p[3])w.add(p[3]);
  });
  if(kind==='v'){v.add(id);rec.w.forEach((q,i)=>{if(q[4]===id)w.add(i+1)})}
  if(kind==='s'){s.add(id);v.add(rec.s[id-1][0]);v.add(rec.s[id-1][1]);rec.w.forEach((q,i)=>{if(q[3]===id)w.add(i+1)})}
  if(kind==='w'){w.add(id);const p=rec.w[id-1];if(p[3])s.add(p[3]);if(p[4])v.add(p[4])}
  if(kind==='o'){const p=rec.o[id];if(p[2])v.add(p[2]);if(p[3]){w.add(p[3]);let e=rec.w[p[3]-1];if(e[3])s.add(e[3])}o.add(id)}
  if(kind!=='o'&&kind!=='g')rec.o.forEach((p,i)=>{if(v.has(p[2])||w.has(p[3]))o.add(i)})
 }
 return {v,w,s,o};
}
function select(kind,id){
 sel=sel&&sel[0]===kind&&sel[1]===id?null:[kind,id];redraw(true);
}
function redraw(focus=false){
 if(!rec)return;
 const a=active();
 for(const el of all('[data-layer]')){
  const name=el.dataset.layer;
  el.setAttribute('aria-pressed',layers[name]);
  $(name+'Legend').hidden=!layers[name];
 }
 $('only').setAttribute('aria-pressed',!!(only&&sel));$('only').disabled=!sel;
 $('clear').hidden=!sel;
 const total=tally(rec.o,o=>o[5]),filtered=tally(rec.o,o=>o[4]?0:o[5]);
 let text=rec.v.length+' 次到访　'+rec.w.length+' 个途经点　'+tally(rec.s,s=>s[2]>0)+' 条 OD　'+num(total)+' 条原报';
 if(sel){const [k,id]=sel;
  text=({g:'原报格 '+id,v:'到访 '+id,s:'连接 '+id,w:'途经点 '+id,o:'上报组 '+(id+1)})[k]+'　·　'+tally([...a.o],i=>rec.o[i][5])+' 条关联上报';
  if(k==='s')text+='（含两端和途经点）';
  if(k==='o'&&!a.v.size&&!a.w.size)text+=rec.o[id][4]?' · 未归入节点':' · 已过滤';
 }
 $('info').textContent=text;
 clock(a);details(a,total,filtered);
 track.highlight(a);
 if(focus&&sel){
  for(const key of ['events','trips','visits'])reveal($(key),$(key).querySelector('.active'));
 }
}
function clock(a){
 const root=$('clock'),width=Math.max(260,root.clientWidth-24),left=92,d=(width-left-11)/1440,x=b=>left+d*b;
 let h='<svg viewBox="0 0 '+width+' 113" preserveAspectRatio="none" aria-label="全天状态和四种来源上报，点击刻度查看">';
 let b=0;
 for(const [e,k] of rec.a){h+='<rect x="'+x(b)+'" y="5" width="'+d*(e-b)+'" height="13" fill="'+axis[k]+'"><title>'+states[k]+' '+period(b,e)+'</title></rect>';b=e}
 h+='<text x="0" y="16" fill="#466572" font-size="11">全天状态</text>';
 for(let hour=0;hour<=24;hour+=width<470?6:3){
  const pos=x(hour*60);
  h+='<path d="M'+pos+' 20V90" stroke="#dfe9ed"/><text y="105" x="'+pos+'" font-size="11" text-anchor="'+(hour===24?'end':hour?'middle':'start')+'" fill="#5a717e">'+pad(hour)+':00</text>'
 }
 for(let k=0;k<4;k++){
  const y=30+k*16;
  h+='<circle cx="4" cy="'+y+'" r="3.5" fill="'+colors[k]+'"/><text font-weight="600" x="12" y="'+(y+4)+'" font-size="11" fill="'+colors[k]+'">'+src[k]+'</text><path d="M'+left+' '+y+'H'+x(1440)+'" stroke="#e8eff0"/>'
 }
 const order=rec.o.map((o,i)=>i).sort((i,j)=>Number(a.o.has(i))-Number(a.o.has(j))||rec.o[i][4]-rec.o[j][4]);
 for(const i of order){
  const [bin,k,,,kept,n]=rec.o[i],on=a.o.has(i),y=30+k*16,w=on?4:Math.min(2.8,Math.max(1.45,d*3.2));
  h+='<rect data-o="'+i+'" x="'+(x(bin+.5)-w/2)+'" y="'+(y-(on?7:5))+'" rx="1" width="'+w+'" height="'+(on?14:10)+'" stroke="'+(on?'#23333c':'none')+'" opacity="'+(sel&&!on?.18:1)+'" fill="'+(kept?colors[k]:'#b8c6cd')+'"><title>'+src[k]+' · '+time(bin)+' · '+n+' 条</title></rect>'
 }
 root.innerHTML=h+'</svg>';
 $('timeLegend').innerHTML=states.map((t,i)=>i?'<span>'+dot(axis[i])+t+'</span>':'').join('');
 $('hint').textContent='点击彩色刻度查看上报归属 · 浅灰刻度为已过滤 · 精确到分钟';
 root.querySelector('svg').onpointermove=e=>{
  const x0=e.currentTarget.getBoundingClientRect(),b=Math.floor(((e.clientX-x0.left)*width/x0.width-left)/d);
  if(b>=0&&b<1440)$('hint').textContent=time(b)+' · '+states[rec.a.find(t=>t[0]>b)[1]]+'　'+src.map((k,n)=>k+' '+tally(rec.o,o=>o[0]===b&&o[1]===n?o[5]:0)).join('　')
 }
}
function card(type,i,on,top,mid,bottom='',k=''){
 return '<button class="card '+k+(on?' active':'')+'" data-'+type+'="'+i+'" aria-pressed="'+on+'"><div class="row">'+top+'</div><div class="row">'+mid+'</div>'+(bottom?'<div class="muted">'+bottom+'</div>':'')+'</button>'
}
function details(a,total,filtered){
 let trips='',vis='',obs='';
 const put=(id,html,msg)=>{$(id).innerHTML=html||'<div class="empty">'+msg+'</div>'};
 const head=(id,t,n)=>$(id).innerHTML=t+'<b>'+num(n)+'</b>';
 const trail=w=>(wp[w[2]]||'途经')+(w[8]?' · '+escaped(w[8]):'');
 for(let i=0;i<rec.s.length;i++){
  const [u,v,l,dist,nom,gap]=rec.s[i];if(!l&&!layers.chain)continue;
  const points=rec.w.map((w,j)=>[w,j]).filter(([w])=>w[3]===i+1).sort((a,b)=>a[0][6]-b[0][6]);
  trips+=card('s',i+1,a.s.has(i+1),'<b>'+u+' → '+v+'</b>'+tag(levels[l],l?'level2':'level0'),'<span>'+meters[dist]+'</span><span>名义时差 '+(nom?'约 '+nom+' 分':'不足 1 分')+'</span>',(points.length?points.length+' 个途经点':'无途经点')+(gap===1?' · 会话与首个远点重叠':''));
  for(const [w,j] of points)trips+=card('w',j+1,a.w.has(j+1),'<b>◆ '+w[6]+' · '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' · '+src[w[1]]+'</small>','','way');
 }
 for(let i=0;i<rec.v.length;i++){
  const v=rec.v[i],n=tally(rec.o,o=>o[2]===i+1?o[5]:0);
  vis+=card('v',i+1,a.v.has(i+1),'<b>'+dot(ink[v[2]])+(i+1)+' · '+role[v[2]]+'</b>'+tag(v[3]?'活动有支持':'未确认',v[3]?'':'pale'),
    '<span>'+period(v[0],v[1])+'</span>'+tag('格 '+v[6],'r'+v[2]),
    (v[8]?'<strong class="poi">'+escaped(v[8])+'</strong>':'')+(flags[v[4]]?flags[v[4]]+' · ':'')+(station[v[5]]?station[v[5]]+' · ':'')+n+' 条上报 · '+(v[7]?'会话约 '+v[7]+' 分':v[2]===3?'离散复现':'会话不足 1 分'));
  rec.w.forEach((w,j)=>{if(!w[3]&&w[4]===i+1)vis+=card('w',j+1,a.w.has(j+1),'<b>◆ '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' · '+src[w[1]]+'</small>','','way')});
 }
 rec.w.forEach((w,j)=>{if(!w[3]&&!w[4])vis+=card('w',j+1,a.w.has(j+1),'<b>◆ '+trail(w)+'</b>'+tag('WAYPOINT'),'<small>'+time(w[0])+' · '+src[w[1]]+'</small>','','way')});
 rec.o.forEach(([bin,k,v,w,kept,n],i)=>{
  if(sel&&only&&!a.o.has(i))return;
  const trace=w?trail(rec.w[w-1])+(rec.w[w-1][3]?' · 段 '+rec.w[w-1][3]:''):v?'到访 '+v:'独立上报';
  obs+=card('o',i,a.o.has(i),'<b>'+dot(colors[k])+src[k]+'</b>'+tag(kept?trace:'已过滤',kept?(w?'purple':''):'pale'),'<small>'+time(bin)+' · 格 '+rec.o[i][6]+'</small><strong>'+n+' 条</strong>');
 });
 head('tripHead',layers.chain?'连接':'移动',tally(rec.s,s=>layers.chain||s[2]>0));head('visitHead','到访',rec.v.length);
 head('obsHead','上报',sel&&only?tally([...a.o],i=>rec.o[i][5]):total);

 $('tripStats').textContent='OD '+tally(rec.s,s=>s[2]>0)+' · 其中两端已确认 '+tally(rec.s,s=>s[2]===2);
 put('trips',trips,rec.s.length?'没有计入 OD 的移动。打开“全段”可查看相邻到访。':'当天只有一次到访，没有相邻连接。');
 put('visits',vis,'当日没有到访。');put('events',obs,'当前选择没有直接归属的上报。');
}
function overview(show){
 $('summary').hidden=!show;$('explorer').hidden=show;$('overview').classList.toggle('on',show);$('explore').classList.toggle('on',!show);
 if(!show){if(rec){track.fit();redraw()}return}
 let tr=(name,n,s)=>'<tr><td>'+name+'</td>'+[n,s.visits,s.waypoints,s.links,s.spatial,s.activity,s.noOD].map(x=>'<td>'+num(x)+'</td>').join('')+'</tr>';
 $('summary').innerHTML='<h1>十城 · 5,000 个真实设备日</h1><p>大湾区内地九市 2024-12-24 · 上海 2026-05-01 至 05-14。点击城市进入样本。各组等额抽样，仅用于查看重建结果。</p><section><table><thead><tr>'+['城市','设备日','到访','途经点','全部连接','OD','其中两端已确认','无 OD 的设备日'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+meta.cities.map(c=>tr('<button data-city="'+c.id+'">'+c.name+' ↗</button>',c.count,c.stats)).join('')+'</tbody><tfoot>'+tr('合计',5000,meta.stats)+'</tfoot></table></section><p>样本含 '+num(meta.stats.reports)+' 条上报。OD 按空间移动统计。两端已确认的 OD 已包含在总数中。无 OD 的设备日仍计入设备日总数。</p>';
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-index],[data-city],[data-layer],[data-v],[data-s],[data-o],[data-w],[data-g]');
 if(!el)return;
 const d=el.dataset;
 if(d.city){overview(false);loadCity(d.city);return}
 if(d.index!==undefined){pick(+d.index);return}
 if(Object.hasOwn(layers,d.layer)){layers[d.layer]=!layers[d.layer];sel=null;redraw();return}
 for(const k of ['v','w','o','s','g'])if(d[k]!==undefined){select(k,+d[k]);break}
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
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(rec&&!$('explorer').hidden){track.resize();clock(active());reveal($('list'),$('list').querySelector('.active'))}},100)});
(async()=>{
 meta=await get('data/manifest.json');
 const q=new URLSearchParams(location.search),arg=(q.get('sample')||'').toUpperCase(),id=(q.get('city')||arg.split('-')[0]||'gz').toLowerCase();
 if(location.protocol==='file:')$('share').hidden=true;
 if(window.packed){$('homeLink').removeAttribute('href');$('homeLink').removeAttribute('title')}
 await loadCity(id,Number(arg.split('-').pop())-1);
})().catch(error);
