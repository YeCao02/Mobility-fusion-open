'use strict';
const $ = id => document.getElementById(id);
const roles = ['日始','停留','短停','日终','交通途经点','GPS 途经点'];
const places = ['','地铁','公交','铁路','机场','场景观测'];
const sources = ['场景识别','Wi-Fi 连接','Wi-Fi 稳定','定时 GPS'];
const levels = ['一般连接','空间 OD','严格 OD','常规计时 OD'];
const states = ['', '会话支持','推断在场','移动证据','未知'];
const colors = ['', '#00776d','#79cbb1','#e38a3e','#d6e0e2'];
let cities, city, data, sample, kind, index, minute, timer, request=0;
const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const pad=x=>String(x).padStart(2,'0');
const time=t=>pad(Math.floor(t/60))+':'+pad(t%60);
const span=(a,b)=>time(a)+(a===b?'':' – '+time(b));
const duration=m=>(m>=60?Math.floor(m/60)+'h ':'')+(m%60||m===0?m%60+'m':'');
const pct=m=>100*m/1440+'%';
const title=i=>sample.nodes[i][7]||places[sample.nodes[i][5]]||roles[sample.nodes[i][4]];
const query=new URLSearchParams(location.search);
async function load(url){
  const r=await fetch(url);
  if(!r.ok)throw Error('Data unavailable');
  return r.json();
}
function error(){
  $('loading').hidden=false;
  $('loading').textContent='样本暂时无法加载，请切换城市或刷新页面。';
  $('dashboard').hidden=true;
}
async function start(){
  const info=await load('./data/manifest.json?v=12');
  cities=info.cities;
  $('city').replaceChildren(...cities.map(c=>new Option(c.name,c.id)));
  $('city').disabled=false;
  $('city').onchange=()=>selectCity($('city').value);
  await selectCity(query.get('city'),query.get('sample'));
}
async function selectCity(id,key){
  const ticket=++request;
  $('waypoints').disabled=$('gps').disabled=true;
  pause();
  $('dashboard').hidden=true;
  $('loading').textContent='正在读取城市样本…';
  $('loading').hidden=false;
  document.querySelectorAll('.sampler button, #sample').forEach(b=>b.disabled=true);
  city=cities.find(c=>c.id===id)||cities[0];
  $('city').value=city.id;
  $('date').textContent=city.date;
  $('version').textContent='V'+city.version;
  $('sampleLabel').textContent=city.synthetic?'合成示例':'历史样本';
  $('summary').hidden=$('gps').hidden=$('gpsKey').hidden=$('pointNote').hidden=!city.synthetic;
  $('context').textContent=city.synthetic?'上方两种计时重合 '+city.summary.both+' 条。下方为独立合成示例，与真实样本无逐条对应关系。'+(city.summary.transit===0?'本市抽样未记录交通途经点，示例仍可演示该功能。':'可点击途经点查看完整连接。'):'上海 · V11.1.1 历史样本，随机抽取 500 个设备日。上海 V12 尚未发布。';
  $('explain').textContent=city.synthetic?'合成轨迹按 5 分钟分档，使用公共地标演示，未复现单台设备的行程。':'上海历史样本按 15 分钟分档，仅展示随机代号、网格中心和部分公共场所名称。';
  if(city.synthetic){
    const s=city.summary;
    $('sampleTitle').textContent=city.name+' · '+s.n+' 个设备日';
    $('aggregates').replaceChildren(...[
      ['空间 OD',s.spatial],['严格 OD',s.strict],['常规计时',s.timed],
      ['点间计时',s.direct],['交通途经点',s.transit],['GPS 途经点',s.gps]
    ].map(([label,n])=>{
      const box=el('div');box.append(el('small',label),el('b',n.toLocaleString('zh-CN')));return box;
    }));
  }
  try{
    const rows=await load(city.file+(city.synthetic?'?v=12':''));
    if(ticket!==request)return;
    data=rows;
    $('waypoints').disabled=!rows.some(d=>d.nodes.some(n=>n[4]===4));
    $('gps').disabled=!rows.some(d=>d.nodes.some(n=>n[4]===5));
    $('waypoints').title=$('waypoints').disabled?'该组示例无交通途经点':'定位下一处交通途经点';
    $('gps').title=$('gps').disabled?'该组示例无 GPS 途经点':'定位下一处 GPS 途经点';
    $('sample').replaceChildren(...rows.map(s=>new Option(s.id,s.id)));
    $('loading').hidden=true;
    $('dashboard').hidden=false;
    document.querySelectorAll('.sampler button, #sample').forEach(b=>b.disabled=false);
    select(rows.find(d=>d.id===key)||rows.find(d=>d.id===city.featured)||rows[0]);
  }catch(e){if(ticket===request){console.error(e);error()}}
}
function select(d,role=4){
  pause();
  sample=d;
  $('sample').value=d.id;
  document.title=city.name+' · '+d.id+' | Mobility Fusion';
  history.replaceState(null,'','?'+new URLSearchParams({city:city.id,sample:d.id}));
  $('nodes').textContent='节点 · '+d.nodes.length;
  $('od').textContent='连接 · '+d.od.length;
  metrics();
  timeline();
  kind='nodes';index=d.nodes.findIndex(n=>n[4]===role);
  if(index<0)index=d.nodes.findIndex(n=>n[4]===5);
  if(index<0)index=d.nodes.findIndex(n=>n[4]===1&&n[7]);
  if(index<0)index=Math.max(0,d.nodes.findIndex(n=>n[4]===1));
  buildList();
  fit();
  focusItem(index,false);
}
$('sample').onchange=()=>select(data[$('sample').selectedIndex]);
function offset(n){select(data[($('sample').selectedIndex+n+data.length)%data.length])}
$('prev').onclick=()=>offset(-1);
$('next').onclick=()=>offset(1);
$('random').onclick=()=>offset(1+Math.floor(Math.random()*(data.length-1)));
$('featured').onclick=()=>select(data.find(d=>d.id===city.featured)||data[0]);
for(const [id,role] of [['waypoints',4],['gps',5]]){
  $(id).onclick=()=>{
    const first=data.indexOf(sample)+1;
    const next=data.slice(first).concat(data.slice(0,first)).find(d=>d.nodes.some(n=>n[4]===role));
    if(next)select(next,role);
  };
}
function legLabel(row){
  return levels[row[4]]+(row[5]===1?' · 点间计时':'');
}
function metrics(){
  function table(id,rows){
    $(id).replaceChildren(...rows.map(([label,count])=>{
      const p=el('p',label);p.append(el('b',count));return p;
    }));
  }
  const nodes=sample.nodes;
  table('roles',roles.slice(0,city.synthetic?6:5).map((v,i)=>[v,nodes.filter(n=>n[4]===i).length]));
  table('places',places.map((v,i)=>[v,nodes.filter(n=>n[5]===i).length]).filter(x=>x[0]&&(x[0]!=='公交'||x[1]))
    .concat([['含场所名',nodes.filter(n=>n[7]).length]]));
  const counts=levels.slice(1).map((v,i)=>[v,sample.od.filter(s=>s[4]>i).length]);
  if(city.synthetic){
    counts.push(['点间计时',sample.od.filter(s=>s[5]===1).length],
                ['两种计时重合',sample.od.filter(s=>s[4]===3&&s[5]===1).length]);
  }
  table('counts',counts);
  table('sources',sources.map((v,i)=>[v,nodes.filter(n=>n[6]===i).length]));
}
function timeline(){
  const totals=[0,0,0,0,0];
  const bar=$('track');bar.replaceChildren();
  sample.axis.forEach(([a,b,s])=>{
    totals[s]+=b-a;
    if(b<=a)return;
    const btn=el('button');
    btn.style.width=pct(b-a);btn.style.background=colors[s];
    btn.title=span(a,b)+' · '+states[s];
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=e=>{
      const step=city.synthetic?5:15;
      const t=e.detail?Math.min(b-step,Math.max(a,Math.floor((e.clientX-bar.getBoundingClientRect().left)/bar.clientWidth*1440/step)*step)):a;
      seek(t);
    };
    bar.append(btn);
  });
  const cursor=el('div');cursor.id='cursor';bar.append(cursor);
  $('durations').replaceChildren(...states.slice(1).map((name,i)=>{
    const entry=el('span'), swatch=el('i');
    swatch.style.background=colors[i+1];
    entry.append(swatch,name,el('b',duration(totals[i+1])));return entry;
  }));
}
function setMinute(t){
  minute=t;
  $('cursor').style.left=pct(t);
  const period=sample.axis.find(([a,b])=>a<=Math.min(1439,t)&&Math.min(1439,t)<b);
  $('clock').textContent=time(t)+'　'+(period?states[period[2]]+' · '+span(period[0],period[1]):'');
}
function seek(t){
  pause();
  for(const tab of ['nodes','od']){
    const j=sample[tab].findIndex(r=>r[2]<=t&&r[3]>t);
    if(j>=0){if(kind!==tab){kind=tab;buildList()}focusItem(j,true,t);return}
  }
  index=-1;
  $('items').querySelectorAll('button').forEach(b=>b.removeAttribute('aria-current'));
  $('details').replaceChildren(el('b',time(t)+' · 全天状态'),el('div','这个时间档未落入节点或路段区间。'));
  if(!sample[kind].length){kind='nodes';buildList();for(const id of ['play','forward','back'])$(id).disabled=false}
  setMinute(t);draw();
}
function buildList(){
  const isNode=kind==='nodes';
  $('nodes').setAttribute('aria-pressed',isNode);
  $('od').setAttribute('aria-pressed',!isNode);
  const items=$('items');
  items.replaceChildren(...sample[kind].map((r,i)=>{
    const btn=el('button'), box=el('div');
    const caption=isNode?title(i):'节点 '+(r[0]+1)+' → '+(r[1]+1);
    const note=isNode?[roles[r[4]],places[r[5]],sources[r[6]]].filter(s=>s&&s!==caption).slice(0,2).join(' · '):legLabel(r);
    box.append(el('b',caption),el('small',note));
    btn.append(el('em',pad(i+1)),box,el('time',span(r[2],r[3])));
    if(isNode&&r[4]>=4)btn.className=r[4]===4?'waypoint':'gps';
    btn.title=caption+' · '+note;
    btn.onclick=()=>{pause();focusItem(i)};
    return btn;
  }));
  if(!sample[kind].length)items.append(el('p','此样本没有日内路段'));
}
function focusItem(i,pan=true,t){
  index=i;
  const row=sample[kind][i];
  Array.from($('items').children).forEach((b,j)=>b.setAttribute('aria-current',j===i));
  const info=$('details');
  info.replaceChildren();
  if(row){
    const list=$('items'), target=list.children[i];
    const d=target.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if(d<0||d+target.offsetHeight>list.clientHeight)list.scrollTop+=d-list.clientHeight/2+target.offsetHeight/2;
    const [a,b,start,end,k]=row;
    if(kind==='nodes'){
      info.append(el('b',pad(i+1)+'　'+title(i)),el('div',[span(start,end),roles[k],places[row[5]],sources[row[6]]].filter(s=>s&&s!==title(i)).join(' · ')));
      if(k===4||k===5){
        const parent=sample.od.findIndex(r=>r[0]<i&&i<r[1]);
        const explanation=k===4?'交通途经，未据此判断上下车。':'GPS 路径观测，未据此判断停留。';
        if(parent>=0){
          const [from,to]=sample.od[parent];
          const button=el('button','查看完整连接 '+pad(from+1)+' → '+pad(to+1));
          button.onclick=()=>{pause();kind='od';buildList();focusItem(parent);fit(sample.nodes.slice(from,to+1))};
          info.append(button);
        }
        info.append(el('div',explanation));
      }
    }else{
      info.append(el('b',title(a)+' → '+title(b)),el('div',span(start,end)+' · '+legLabel(row)+' · 节点 '+(a+1)+' → '+(b+1)));
      const via=sample.nodes.slice(a+1,b).map((n,j)=>n[4]>=4?pad(a+2+j)+' '+(n[7]||roles[n[4]]):null).filter(Boolean);
      if(via.length)info.append(el('div','途中经过 '+via.join(' → ')));
    }
    setMinute(t??start);
    if(pan)ensureVisible();
  }else{
    info.textContent='可在活动节点和时间轴中查看当天记录。';
  }
  for(const id of ['play','forward','back'])$(id).disabled=!row&&sample[kind].length===0;
  draw();
}
for(const tab of ['nodes','od'])$(tab).onclick=()=>{
  pause();let target=sample[tab].findIndex(r=>r[2]<=minute&&minute<r[3]);
  if(target<0)target=sample[tab].findIndex(r=>r[2]>=minute);
  kind=tab;buildList();focusItem(Math.max(0,target));
};
function pause(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function step(by){const n=sample[kind].length;if(n)focusItem(index<0?(by>0?0:n-1):(index+by+n)%n)}
$('forward').onclick=()=>{pause();step(1)};
$('back').onclick=()=>{pause();step(-1)};
$('play').onclick=()=>{
  if(timer){pause();return}
  if(index<0||index===sample[kind].length-1)focusItem(0);
  $('play').textContent='Ⅱ 暂停';
  timer=setInterval(()=>{
    if(index===sample[kind].length-1)pause();else step(1);
  },1500);
};


// Web Mercator. Only visible tiles are requested; the interactive SVG works without a tile service.
const canvas=$('canvas'),plot=$('plot');
let zoom=12,center=[0,0],showTiles=true,drag=null,ignoreClick=false;
const world=()=>256*2**zoom;
function project([lon,lat]){
  return [(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
}
function xy(row){
  const [x,y]=project(row);
  return [(x-center[0])*world()+canvas.clientWidth/2,(y-center[1])*world()+canvas.clientHeight/2];
}
function fit(subset){
  const pts=(Array.isArray(subset)?subset:sample.nodes).map(project), bounds=[0,1].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
  center=bounds.map(([a,b])=>(a+b)/2);
  zoom=Math.max(2,Math.min(15,...bounds.map(([a,b],i)=>Math.log2(Math.max(80,i?canvas.clientHeight-136:canvas.clientWidth-118)/256/(b-a)))));
  draw();
}
function current(){
  if(index<0||!sample[kind][index])return [];
  return kind==='nodes'?[index]:sample.od[index].slice(0,2);
}
function ensureVisible(){
  const points=current().map(i=>xy(sample.nodes[i]));
  if(points.some(([x,y])=>x<38||x>canvas.clientWidth-55||y<55||y>canvas.clientHeight-48)){
    if(points.length===1)center=project(sample.nodes[index]);else fit();
  }
}
function tileLayer(){
  const root=$('tiles');
  $('credit').hidden=!showTiles;
  $('tileToggle').textContent=showTiles?'隐藏底图':'加载底图';
  $('tileToggle').setAttribute('aria-pressed',showTiles);
  if(!showTiles){root.replaceChildren();$('tileStatus').textContent='网格示意';return}
  const tileZoom=Math.round(zoom), tileSize=world()/2**tileZoom;
  const left=center[0]*world()-canvas.clientWidth/2, top=center[1]*world()-canvas.clientHeight/2;
  const old=new Map(Array.from(root.children).map(n=>[n.dataset.id,n]));
  function status(){
    const tiles=Array.from(root.children);
    $('tileStatus').textContent=tiles.some(t=>t.dataset.bad)?'部分底图不可用 · 网格示意':'';
  }
  for(let x=Math.floor(left/tileSize);x*tileSize<left+canvas.clientWidth;x++){
    for(let y=Math.floor(top/tileSize);y*tileSize<top+canvas.clientHeight;y++){
      if(y<0||x<0||x>=2**tileZoom||y>=2**tileZoom)continue;
      const key=tileZoom+'/'+x+'/'+y;
      let img=old.get(key);
      if(!img){
        img=el('img');img.alt='';img.dataset.id=key;
        img.onerror=()=>{img.hidden=true;img.dataset.bad='1';status()};
        img.src='https://tile.openstreetmap.org/'+key+'.png';
        root.append(img);
      }
      old.delete(key);
      const px=Math.round(x*tileSize-left), py=Math.round(y*tileSize-top);
      img.style.left=px+'px';img.style.top=py+'px';
      img.style.width=(Math.round((x+1)*tileSize-left)-px)+'px';
      img.style.height=(Math.round((y+1)*tileSize-top)-py)+'px';
    }
  }
  old.forEach(n=>n.remove());status();
}
function svg(tag,attrs,parent=plot,label){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  if(label!=null)n.textContent=label;
  parent.append(n);return n;
}
function target(label,select){
  const g=svg('g',{role:'button',tabindex:0,'aria-label':label});
  svg('title',{},g,label);
  g.onclick=()=>{if(!ignoreClick)select()};
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}};
  return g;
}
function draw(){
  if(!sample||!canvas.clientWidth)return;
  if(!drag)tileLayer();
  plot.replaceChildren();
  const meters=40075017/Math.cosh((.5-center[1])*2*Math.PI)/world();
  const base=10**Math.floor(Math.log10(68*meters));
  const size=[5,2,1].map(x=>x*base).find(x=>x<=68*meters);
  $('scale').style.width=(size/meters)+'px';
  $('scale').textContent=size>=1000?size/1000+' km':size+' m';
  const point=sample.nodes.map(xy), selected=current(), groups=new Map();
  point.forEach((p,i)=>{
    const key=p.map(x=>Math.round(x)).join(',');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  });
  const legs=sample.od.map((r,i)=>i).sort((a,b)=>Number(a===index)-Number(b===index));
  for(const i of legs){
    const [a,b,,,tier]=sample.od[i], [x,y]=point[a],[u,v]=point[b];
    const active=kind==='od'&&index===i, dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    const line=active?'#ce5122':tier?'#116e78':'#52738b';
    const label='路段 '+(i+1)+' · '+title(a)+' → '+title(b)+' · '+legLabel(sample.od[i]);
    const group=target(label,()=>{pause();kind='od';buildList();focusItem(i)});
    const mx=(x+u)/2,my=(y+v)/2;
    const bend=Math.min(50,len*.16);
    const cx=mx-dy*bend/(len||1),cy=my+dx*bend/(len||1);
    const d=len<1?'M'+x+' '+y+' c-48 -58 48 -58 0 0':'M'+x+' '+y+' Q'+cx+' '+cy+' '+u+' '+v;
    svg('path',{d,stroke:'transparent','stroke-width':16,fill:'none'},group);
    svg('path',{d,stroke:'white','stroke-width':active?7:5,fill:'none'},group);
    svg('path',{d,stroke:line,'stroke-width':active?4:2.6,'stroke-dasharray':tier?'none':'5 4',fill:'none'},group);
    if(len>54)svg('path',{d:'M-6 -5L6 0L-6 5Z',fill:line,transform:'translate('+(mx+cx)/2+' '+(my+cy)/2+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')'},group);
  }
  // Only illustrate the observation order, without fitting a road or rail route.
  const selectedLeg=kind==='od'?sample.od[index]:
    sample.od.find(([i,j])=>i<index&&index<j&&sample.nodes[index][4]>=4);
  if(selectedLeg){
    const [a,b]=selectedLeg;
    const path=point.slice(a,b+1).filter((_,k)=>k===0||k===b-a||sample.nodes[a+k][4]>=4);
    if(path.length>2){
      const d='M'+path.map(([x,y])=>x+' '+y).join(' L');
      svg('path',{d,stroke:'#fff','stroke-width':4,fill:'none','pointer-events':'none'});
      svg('path',{d,stroke:'#5271a3','stroke-width':2.5,'stroke-dasharray':'1 6','stroke-linecap':'round',fill:'none','pointer-events':'none'});
    }
  }
  const ordered=Array.from(groups.values()).sort((a,b)=>Number(a.some(i=>selected.includes(i)))-Number(b.some(i=>selected.includes(i))));
  for(const ids of ordered){
    const here=ids.find(i=>selected.includes(i)), active=here!==undefined;
    const waypoint=ids.find(j=>sample.nodes[j][4]>=4);
    const i=active?here:(waypoint??ids[0]), [x,y]=point[i];
    const label=ids.map(j=>pad(j+1)+' '+title(j)+' · '+span(...sample.nodes[j].slice(2,4))).join('\n');
    const group=target(label,()=>{
      pause();const next=kind==='nodes'&&active?ids[(ids.indexOf(index)+1)%ids.length]:i;
      if(kind!=='nodes'){kind='nodes';buildList()}focusItem(next);
    });
    group.setAttribute('transform','translate('+x+' '+y+')');
    const compact=canvas.clientWidth<520;
    const color=active?'#ce5122':'#006b63';
    if(active)svg('circle',{r:21,fill:color,opacity:.2},group);
    const marker={transform:compact?'scale(.78)':'scale(1)',stroke:active?'#ee6a2f':'white','stroke-width':active?4:2.5};
    if(sample.nodes[i][4]===4)svg('rect',{x:-14,y:-14,width:28,height:28,rx:5,fill:'#5647ab',...marker},group);
    else if(sample.nodes[i][4]===5)svg('path',{d:'M0 -19 L19 0 L0 19 L-19 0 Z',fill:'#1769a5',...marker},group);
    else svg('circle',{r:compact?10:active?15:13,fill:color,stroke:'white','stroke-width':2.5},group);
    svg('text',{y:compact?3:4,fill:'white','font-size':compact?10:12,'font-weight':700,'text-anchor':'middle'},group,pad(i+1));
    if(ids.length>1){
      svg('rect',{x:8,y:-20,width:22,height:15,rx:7,fill:'#163437'},group);
      svg('text',{x:19,y:-9,fill:'white','font-size':10,'text-anchor':'middle'},group,'×'+ids.length);
    }
    const place=sample.nodes[i][7];
    if(place&&active){
      const name=place.length>16?place.slice(0,15)+'…':place;
      const w=name.length*12+22;
      const tx=Math.max(-x+4,Math.min(canvas.clientWidth-x-w-4,-w/2));
      const ty=[23,-49].find(top=>y+top>=50&&y+top+25<canvas.clientHeight-45&&
        point.every(([u,v])=>u<x+tx-18||u>x+tx+w+18||v<y+top-18||v>y+top+43));
      if(ty!==undefined){
        svg('rect',{x:tx,y:ty,width:w,height:25,rx:7,fill:'#163437'},group);
        svg('text',{x:tx+w/2,y:ty+17,fill:'white','font-size':12,'text-anchor':'middle'},group,name);
      }
    }
  }
}
function zoomBy(change,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const prev=world();
  zoom=Math.min(15,Math.max(2,zoom+change));
  const ratio=1/prev-1/world();
  center=[center[0]+(x-canvas.clientWidth/2)*ratio,center[1]+(y-canvas.clientHeight/2)*ratio];
  draw();
}
$('plus').onclick=()=>zoomBy(1);
$('minus').onclick=()=>zoomBy(-1);
$('fit').onclick=fit;
$('tileToggle').onclick=()=>{showTiles=!showTiles;draw()};
canvas.onkeydown=e=>{if(e.key==='+'||e.key==='=')zoomBy(1);if(e.key==='-')zoomBy(-1)};
canvas.onwheel=e=>{
  e.preventDefault();const r=canvas.getBoundingClientRect();
  zoomBy(Math.sign(-e.deltaY),e.clientX-r.left,e.clientY-r.top);
};
canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  ignoreClick=false;drag={x:e.clientX,y:e.clientY,center,id:e.pointerId};
};
canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!ignoreClick&&Math.hypot(dx,dy)<5)return;
  canvas.setPointerCapture(e.pointerId);ignoreClick=true;
  center=[drag.center[0]-dx/world(),drag.center[1]-dy/world()];
  $('tiles').style.transform='translate('+dx+'px,'+dy+'px)';draw();
};
window.onpointerup=window.onpointercancel=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  drag=null;
  if(ignoreClick){$('tiles').style.transform='';draw()}
};
new ResizeObserver(()=>{if(sample&&canvas.clientWidth)fit()}).observe(canvas);
start().catch(error);
