'use strict';
const $ = id => document.getElementById(id);
const roles = ['日始','停留','短停','日终','交通途经点','GPS 途经点'];
const places = ['','地铁','站名已排除','铁路','机场','场景观测'];
const sources = ['场景识别','Wi-Fi 连接','Wi-Fi 稳定','定时 GPS'];
const levels = ['未计出行','空间 OD','严格 OD','常规计时 OD'];
const observedStates = ['', '会话支持','推断在场','移动证据','未知'];
let states=observedStates;
const offline=$('local-samples');
const embedded=offline?JSON.parse(offline.textContent):null;
const colors = ['', '#00776d','#79cbb1','#e38a3e','#d6e0e2'];
let cities, city, data, sample, kind, index, minute, timer, request=0;
const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
const pad=x=>String(x).padStart(2,'0');
const time=t=>pad(Math.floor(t/60))+':'+pad(t%60);
const span=(a,b)=>time(a)+(a===b?'':' – '+time(b));
const duration=m=>(m>=60?Math.floor(m/60)+'h ':'')+(m%60||m===0?m%60+'m':'');
const pct=m=>100*m/1440+'%';
function roleName(n){return n[4]===2&&n[10]&&n[8]===1?'单次 GPS · 短停候选':roles[n[4]]}
const title=i=>sample.nodes[i][7]||places[sample.nodes[i][5]]||roleName(sample.nodes[i]);
const query=new URLSearchParams(location.search);
async function load(url){
  if(embedded)return embedded[url.split('?')[0].replace(/^\.\//,'')];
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
  const info=await load('./data/manifest.json?v=12obs4');
  cities=info.cities;
  $('city').replaceChildren(...cities.map(c=>new Option(c.name,c.id)));
  $('city').disabled=false;
  $('city').onchange=()=>selectCity($('city').value);
  await selectCity(query.get('city'),query.get('sample'));
}
function showAggregate(raw){
  const panel=$('cityPanel');
  panel.replaceChildren();sample=null;data=[];
  const note=el('p','九城展示同批设备日的实际统计。逐设备位置和时间轴仅在本地核查页显示。');
  panel.append(el('h2',city.name+' · 相邻记录能说明什么？'),note);
  const labels=['停留 → 停留','停留 → 短停','短停 → 停留','短停 → 短停'];
  const counts=raw.pairs.reduce((a,v)=>a.map((x,i)=>x+v[i]),[0,0,0,0,0,0]);
  const info=el('div');info.className='steps';
  const tips=['按发生顺序记录相邻的停留或短停。日始和日终不在其中。','通过空间条件的端点联系。单次 GPS 也可能成为候选短停。','两端位置有交叉支持，仍需单独判断时刻。','起止时刻和路径检查也通过，可用于常规耗时分析。'];
  const names=['相邻记录','空间 OD','严格 OD','常规计时'];
  const msg=el('p');
  const table=el('table');
  const head=el('tr');for(const title of ['两端类型',...names,'点间计时'])head.append(el('th',title));table.append(head);
  for(const [j,line] of raw.pairs.concat([counts]).entries()){
    const tr=el('tr');tr.append(el('th',labels[j]||'合计'));
    line.slice(0,5).forEach(x=>tr.append(el('td',x.toLocaleString('zh-CN'))));table.append(tr);
  }
  for(let i=0;i<4;i++){
    const btn=el('button');btn.append(el('span',names[i]),el('b',counts[i].toLocaleString('zh-CN')+' 条'),el('small',raw.days[i]+' 个设备日'));
    btn.onclick=()=>{
      for(const b of info.children)b.setAttribute('aria-pressed',String(b===btn));
      for(const r of table.rows)Array.from(r.cells).forEach((c,j)=>c.classList.toggle('chosen',j===i+1));
      msg.textContent=tips[i];
    };
    info.append(btn)
  }
  const wrap=el('div');wrap.className='scroller';wrap.append(table);
  panel.append(info,msg,wrap,el('p','点间计时独立判定，其中 '+counts[5]+' 条也可常规计时。当天有 '+raw.unknown+' 个设备日的分钟时间轴全为未知，仍可有瞬时观测。'));
  const foot=el('div');foot.className='roleTotals';
  raw.roles.forEach((v,i)=>foot.append(el('span',roles[i]+' '+v.toLocaleString('zh-CN'))));panel.append(foot);
  info.children[1].click();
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
  states=observedStates;
  $('countTitle').textContent='当前样本';
  $('aggregates').replaceChildren();
  $('date').textContent=city.date;
  $('version').textContent='V'+city.version;
  $('sampleLabel').textContent=city.realV12?'实测样本':'历史样本';
  $('gps').hidden=$('gpsKey').hidden=$('pointNote').hidden=!city.realV12;
  $('summary').hidden=!city.summary;
  const replaced=city.realV12&&query.get('city')===city.id&&/-D\d+$/.test(query.get('sample')||'');
  $('context').textContent=city.realV12?(replaced?'原 D 系列为合成例，已下线。':'')+
    '日始和日终只标日界。同格编号按时间排列。实线计入空间 OD，虚线只标相邻关系。':
    '上海 · V11.1.1 历史样本。';
  $('explain').textContent=city.realV12?(city.precision||'')+' 直线表示端点关系，无法据此确定交通方式。':
    '上海历史样本按 15 分钟分档，仅展示随机代号、网格中心和部分公共场所名称。';
  if(city.summary){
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
    const raw=await load(city.file+'?v=12obs4');
    if(ticket!==request)return;
    const aggregate=!!city.aggregateOnly;
    $('cityPanel').hidden=!aggregate;
    document.querySelectorAll('.focus,.timeline,.metrics,footer,.sampler,.jumps').forEach(n=>n.hidden=aggregate);
    if(aggregate){
      $('context').textContent=replaced?'旧 D 系列与真实样本没有对应关系，已撤下。':'';
      showAggregate(raw);$('dashboard').hidden=false;$('loading').hidden=true;
      if(!embedded)history.replaceState(null,'','?city='+city.id);
      return;
    }
    const rows=raw;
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
  if(!embedded)history.replaceState(null,'','?'+new URLSearchParams({city:city.id,sample:d.id}));
  $('nodes').textContent='节点 · '+d.nodes.length;
  $('od').textContent=city.realV12?'相邻记录 '+d.od.length+' · 空间 OD '+d.od.filter(r=>r[4]>0).length:'连接 · '+d.od.length;
  $('od').title='只显示成果中实际存在的段。';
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
  if(city.realV12&&row[4]===0){
    if(row[11]===0)return '未通过基础检查';
    if(row[9]===0)return '相距 '+Math.round(row[7])+' 米 · 未计出行';
    return ['近距离','另有限制','另有限制','定位冲突','绕行风险','空档异地','位置有歧义'][row[9]]+' · 未计出行'
  }
  return levels[row[4]]+(row[6]===1?' · 点间计时':'');
}
function distance(i,j){
  const [x,y]=sample.nodes[i], [u,v]=sample.nodes[j], rad=Math.PI/180;
  const h=Math.sin((v-y)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
function legEvidence(row){
  const [i,j,a,b,tier,direct,timing]=row;
  const net=distance(i,j),minutes=b-a;
  const values='时差 '+minutes+' 分钟 · 直线 '+net.toFixed(2)+' km · '+
    (minutes>0&&net>0?'约 '+(net*60/minutes).toFixed(1)+' km/h':net===0?'同网格，速度不详':'时差不足，速度不详');
  const reason=sample.reasons?.find(r=>r[0]===i&&r[1]===j)?.[2];
  const note=
    tier===0?'仅记录两点的先后关系，未计为出行。':
    tier===1?'可用于流向统计，未获严格 OD 许可。':
    tier===2?'满足严格 OD，未获常规计时许可。':'满足严格 OD 和常规计时条件。';
  const detail=city.realV12&&tier>0?[(direct===1?'直连':direct===0?'非直连':''),timing===1?'点间计时可用':timing===0?'点间计时不可用':''].filter(Boolean).join(' · '):'';
  return [row.length>8?'引擎直距 '+(row[7]/1000).toFixed(2)+' km · 间隔 '+(row[8]/60).toFixed(2)+' 分钟'+(row[8]>0&&timing===1?' · 点间直线均速 '+(row[7]*3.6/row[8]).toFixed(1)+' km/h':''):values,note,reason||(city.realV12&&tier<=0?'未提供具体原因。':''),detail].filter(Boolean);
}
function metrics(){
  function table(id,rows){
    $(id).replaceChildren(...rows.map(([label,count])=>{
      const p=el('p',label);p.append(el('b',count));return p;
    }));
  }
  const nodes=sample.nodes;
  table('roles',roles.slice(0,city.realV12?6:5).map((v,i)=>[v,nodes.filter(n=>n[4]===i).length]));
  table('places',places.map((v,i)=>[v,nodes.filter(n=>n[5]===i).length]).filter(x=>x[0]&&(x[0]!=='站名已排除'||x[1]))
    .concat([['含场所名',nodes.filter(n=>n[7]).length]]));
  const rows=sample.od;
  const counts=levels.slice(1).map((v,i)=>[v,rows.filter(s=>s[4]>i).length]);
  if(city.realV12)counts.push(['点间计时',rows.filter(s=>s[6]===1).length],
              ['两种计时重合',rows.filter(s=>s[4]===3&&s[6]===1).length]);
  if(city.realV12)counts.unshift(['相邻记录',rows.length],['未计出行',rows.filter(r=>!r[4]).length],['其中基础检查未通过',rows.filter(r=>r[11]===0).length]);
  table('counts',counts);
  table('sources',sources.map((v,i)=>[v,nodes.filter(n=>n[6]===i).length]));
}
function timeline(){
  const line=$('readings'),desc=$('readingNote'),fixes=sample.readings||[];
  line.replaceChildren();line.hidden=desc.hidden=!fixes.length;
  if(fixes.length){
    const cells=new Map();
    for(const [ms,src] of fixes){
      if(ms<0||ms>=86400000)continue;
      const tick=Math.floor(ms/60000);
      if(!cells.has(tick))cells.set(tick,[]);
      cells.get(tick).push([ms,src]);
    }
    for(const [tick,pts] of cells){
      const btn=el('button'),[ms,src]=pts[0];
      btn.style.left=pct(ms/60000);btn.className='source'+src;
      btn.title=time(tick)+' · '+[...new Set(pts.map(v=>sources[v[1]]))].join(' / ')+' · '+pts.length+' 条';
      btn.setAttribute('aria-label',btn.title);
      btn.onclick=()=>{
        pause();
        let nearest=-1,best=Infinity;
        sample.nodes.forEach((n,i)=>{if(n[4]===0||n[4]===3)return;
          const delta=Math.min(Math.abs(n[2]-ms/60000),Math.abs(n[3]-ms/60000));
          if(delta<best){nearest=i;best=delta}});
        if(nearest>=0&&best<1){kind='nodes';buildList();focusItem(nearest,true,tick)}
        else seek(tick);
        $('clock').textContent=btn.title;
      };
      line.append(btn);
    }
    const t=sample.od.filter(r=>r[4]>0).length;
    desc.textContent='当日上报起点 '+fixes.filter(r=>r[0]>=0&&r[0]<86400000).length+' 条，含 GPS '+fixes.filter(r=>r[1]===3&&r[0]>=0&&r[0]<86400000).length+' 条。下方色带表示可覆盖的时段。'+
      (sample.axis.length===1&&sample.axis[0][2]===4?'有观测，但没有可确认的持续时段。':'')+
      (sample.od.length&&!t&&sample.od.every(r=>r[9]===0)?'相邻点距离均不超过 500 米，空间 OD 为 0。':'');
  }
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
      const step=city.realV12?1:15;
      const t=e.detail?Math.max(a,Math.min(b-step,Math.floor((e.clientX-bar.getBoundingClientRect().left)/bar.clientWidth*1440/step)*step)):a;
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
    const j=sample[tab].findIndex(r=>r[2]<=t&&(r[3]>t||r[2]===t));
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
    const caption=isNode?title(i):'节点 '+pad(r[0]+1)+' → '+pad(r[1]+1);
    const note=isNode?[roleName(r),places[r[5]],sources[r[6]]].filter(s=>s&&s!==caption).slice(0,2).join(' · '):legLabel(r);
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
  info.replaceChildren();info.scrollTop=0;
  if(row){
    const list=$('items'), target=list.children[i];
    const d=target.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if(d<0||d+target.offsetHeight>list.clientHeight)list.scrollTop+=d-list.clientHeight/2+target.offsetHeight/2;
    const [a,b,start,end,k]=row;
    if(kind==='nodes'){
      info.append(el('b',pad(i+1)+'　'+title(i)),el('div',[span(start,end),roleName(row),places[row[5]],sources[row[6]]].filter(s=>s&&s!==title(i)).join(' · ')));
      if(city.realV12&&row[4]===2&&row[10])info.append(el('div','短停候选，未证实持续停留。'));
      if(city.realV12&&row.length>10)info.append(el('div','观测 '+row[8]+' 条 · 来源 '+row[9]+' 类'+(row[10]?' · 未确认 GPS 端点':'')));
      if(city.realV12&&(k===0||k===3))info.append(el('div','日界标记，不参与活动建段。'));
      if(city.realV12&&sample.hex?.[i]){
        const zoomTo=el('button','定位网格 · H3 '+city.h3);
        zoomTo.onclick=()=>{center=project(row);zoom=city.h3===10?17:14;hexOn=true;draw()};
        info.append(zoomTo);
      }
      if(k<4&&city.realV12){
        const controls=el('div');controls.className='related';
        sample.od.forEach(([from,to],j)=>{
          if(i!==from&&i!==to)return;
          const btn=el('button',pad(from+1)+' → '+pad(to+1));
          btn.title=legLabel(sample.od[j]);
          btn.onclick=()=>{pause();kind='od';buildList();focusItem(j)};
          controls.append(btn);
        });
        info.append(controls);
      }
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
      info.append(el('b',title(a)+' → '+title(b)),el('div',span(start,end)+' · '+legLabel(row)+' · '+pad(a+1)+' → '+pad(b+1)));
      for(const line of legEvidence(row))info.append(el('div',line));
      const via=sample.nodes.slice(a+1,b).map((n,j)=>n[4]>=4?pad(a+2+j)+' '+(n[7]||roles[n[4]]):null).filter(Boolean);
      if(via.length){
        info.append(el('div','途经观测 '+via.join(' → ')));
        const trail=el('details');trail.append(el('summary','逐点时差与直线距离'));
        for(let j=a;j<b;j++){
          trail.append(el('div',pad(j+1)+' → '+pad(j+2)+' · '+legEvidence([j,j+1,sample.nodes[j][3],sample.nodes[j+1][2],-1])[0]));
        }
        info.append(trail);
      }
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
let hexOn=true;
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
  zoom=Math.max(2,Math.min(18,...bounds.map(([a,b],i)=>Math.log2(Math.max(80,i?canvas.clientHeight-136:canvas.clientWidth-118)/256/(b-a)))));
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
const baseMap=document.getElementById('map-package');
const blocks=baseMap?JSON.parse(baseMap.textContent):[];
let renderEpoch=0, previousView='', paintCache=new Map();
async function getBlock(b){
  if(paintCache.has(b))return paintCache.get(b);
  const data=Uint8Array.from(atob(b[5]),c=>c.charCodeAt(0));
  const promise=new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  paintCache.set(b,promise);
  if(paintCache.size>450)paintCache.delete(paintCache.keys().next().value);
  return promise;
}
async function tileLayer(){
  const root=$('tiles'),W=canvas.clientWidth,H=canvas.clientHeight;
  const snapshot=[center[0],center[1],zoom,W,H,city.id,showTiles].join(',');
  if(snapshot===previousView)return;
  previousView=snapshot;
  const epoch=++renderEpoch;
  const enabled=city.realV12&&blocks.length>0;
  $('tileToggle').hidden=!enabled;
  $('credit').hidden=!(showTiles&&enabled);
  $('tileToggle').textContent=showTiles?'隐藏底图':'灰色底图';
  $('tileToggle').setAttribute('aria-pressed',showTiles);
  if(!showTiles||!enabled){root.replaceChildren();$('tileStatus').textContent=enabled?'底图已隐藏':city.realV12?'成果网格':'上海历史样本 · 未附本地底图';return}
  const D=world(),z=Math.floor(zoom);
  const ll=(x,y)=>[(center[0]+(x-W/2)/D)*360-180,Math.atan(Math.sinh((.5-center[1]-(y-H/2)/D)*2*Math.PI))*180/Math.PI];
  const [west,south]=ll(-40,H+30),[east,north]=ll(W+40,-30);
  const x0=(west-113)*1e5,y0=(south-23)*1e5,x1=(east-113)*1e5,y1=(north-23)*1e5;
  const inBox=(a,b,c,d)=>a<x1&&c>x0&&b<y1&&d>y0;
  const chunks=blocks.filter(([level,a,b,c,d])=>z>=level&&inBox(a,b,c,d));
  try{
    const parts=await Promise.all(chunks.map(getBlock));
    if(epoch!==renderEpoch)return;
    const c=el('canvas'),res=Math.min(2,window.devicePixelRatio||1);
    c.width=W*res;c.height=H*res;c.style.width=W+'px';c.style.height=H+'px';
    const g=c.getContext('2d');g.scale(res,res);g.fillStyle='#eeefef';g.fillRect(0,0,W,H);
    const projectX=x=>((x/1e5+293)/360-center[0])*D+W/2;
    const projectY=y=>((1-Math.asinh(Math.tan((y/1e5+23)*Math.PI/180))/Math.PI)/2-center[1])*D+H/2;
    const groups=Array.from({length:15},()=>[]);
    for (const part of parts)for (const row of part)if(inBox(...row.slice(0,4)))groups[row[4]].push(row);
    const line=(k,col,weight,area=false)=>{
      g.strokeStyle=g.fillStyle=col;g.lineWidth=weight;g.lineJoin='round';g.lineCap='round';
      g.beginPath();
      for(const r of groups[k]){
        g.moveTo(projectX(r[6]),projectY(r[7]));
        for(let i=8;i<r.length;i+=2)g.lineTo(projectX(r[i]),projectY(r[i+1]));
        if(area)g.closePath();
      }
      if(area)g.fill('nonzero');else g.stroke();
    };
    line(10,'#dde0de',1,true);line(9,'#bdc9cd',1,true);line(8,'#b5c5ca',Math.max(1,zoom-13));
    const f=Math.max(.38,Math.min(2.6,2**((zoom-14)/2.8)));
    for(const k of [6,5,4,3,2,1]){
      const w=[0,5,4,3.2,2.4,1.75,1.0][k]*f;
      line(k,k<4?'#b5b8ba':'#d0d2d2',w+1.4);line(k,k===1?'#faf9f6':'#fff',w);
    }
    g.setLineDash([4,3]);line(7,'#9c9fa1',Math.max(1,f*1.2));g.setLineDash([]);
    const boxes=[],seen=new Set();
    for(const k of [11,12,13,14,9,10,1,2,3,4,5,7]){
      for(const r of groups[k]){
        const text=r[5];
        if(!text||text.length>22||seen.has(text))continue;
        let x=projectX((r[0]+r[2])/2),y=projectY((r[1]+r[3])/2);
        const size=k>10?(k===11?16:13):11;
        if(k<11&&Math.hypot(projectX(r[2])-projectX(r[0]),projectY(r[3])-projectY(r[1]))<size*text.length*.85)continue;
        const half=size*text.length/2;
        if(x<half||x>W-half||y<30||y>H-35||boxes.some(([u,v,w])=>Math.abs(u-x)<half+w+16&&Math.abs(v-y)<24))continue;
        boxes.push([x,y,half]);seen.add(text);
        g.font=(k>10?'600 ':'')+size+'px Microsoft YaHei, sans-serif';g.textAlign='center';
        g.strokeStyle='#ffffffee';g.lineWidth=3;g.strokeText(text,x,y);g.fillStyle=k>10?'#535c61':'#747c80';g.fillText(text,x,y);
      }
    }
    root.replaceChildren(c);
    $('tileStatus').textContent=chunks.length?'':'此范围无本地底图';
    c.dataset.features=groups.reduce((n,x)=>n+x.length,0);
  }catch(err){console.error(err);$('tileStatus').textContent='底图解码失败'}
}

function svg(tag,attrs,parent=plot,label){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  if(label!=null)n.textContent=label;
  parent.append(n);return n;
}
function target(label,select,parent=plot){
  const g=svg('g',{role:'button',tabindex:0,'aria-label':label},parent);
  svg('title',{},g,label);
  g.onclick=()=>{if(!ignoreClick)select()};
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}};
  return g;
}
// Search nearest free rectangle, including slots between earlier labels.
// A nearest feasible corner lies on the anchor or an obstacle/viewport edge.
function markerBox(x,y,width,height,w,h,rects){
  const left=3,top=51,right=w-width-3,bottom=h-height-52;
  const ax=Math.max(left,Math.min(right,x-width/2));
  const ay=Math.max(top,Math.min(bottom,y-height/2));
  const box=(u,v)=>({x:u,y:v,right:u+width,bottom:v+height});
  const free=(u,v)=>!rects.some(p=>u<p.right+3&&u+width>p.x-3&&v<p.bottom+3&&v+height>p.y-3);
  if(free(ax,ay))return box(ax,ay);
  const xs=new Set([ax,left,right]), ys=new Set([ay,top,bottom]);
  for(const p of rects){
    xs.add(Math.floor(p.x-width-3)).add(Math.ceil(p.right+3));
    ys.add(Math.floor(p.y-height-3)).add(Math.ceil(p.bottom+3));
  }
  let best,dist=Infinity;
  for(const u of xs){
    if(u<left||u>right||(u-ax)**2>=dist)continue;
    for(const v of ys){
      if(v<top||v>bottom)continue;
      const d=(u-ax)**2+(v-ay)**2;
      if(d<dist&&free(u,v)){dist=d;best=box(u,v)}
    }
  }
  return best||box(ax,ay);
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
    const key=sample.nodes[i].slice(0,2).join(',');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  });
  $('hexToggle').hidden=!sample.hex;
  $('hexToggle').setAttribute('aria-pressed',hexOn);
  $('hexToggle').textContent=(hexOn?'隐藏':'显示')+' H3-'+(city.h3||'');
  if(hexOn&&sample.hex){
    for(const ix of groups.values()){
      const ring=sample.hex[ix[0]];
      if(!ring)continue;
      const on=ix.some(i=>selected.includes(i));
      const shape=svg('polygon',{points:ring.map(p=>xy(p).join(',')).join(' '),stroke:on?'#c56d15':'#09645c',fill:on?'#f39529':'#0a938b','fill-opacity':on?.26:.16,'stroke-width':on?2:1.6,'pointer-events':'none','data-cell':ix[0]});
    }
  }
  const legs=sample.od.map((r,i)=>i).sort((a,b)=>Number(a===index)-Number(b===index));
  for(const i of legs){
    const [a,b,,,tier]=sample.od[i], [x,y]=point[a],[u,v]=point[b];
    const active=kind==='od'&&index===i, dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    const line=active?'#ce5122':tier>0?'#116e78':'#52738b';
    const label='相邻记录 '+(i+1)+' · '+title(a)+' → '+title(b)+' · '+legLabel(sample.od[i]);
    const group=target(label,()=>{pause();kind='od';buildList();focusItem(i)});
    const mx=(x+u)/2,my=(y+v)/2;
    const bend=sample.od.some(r=>point[r[0]][0]===u&&point[r[0]][1]===v&&point[r[1]][0]===x&&point[r[1]][1]===y)?Math.min(35,len*.10):0;
    const cx=mx-dy*bend/(len||1),cy=my+dx*bend/(len||1);
    if(len<1){group.remove();continue}
    const d='M'+x+' '+y+' Q'+cx+' '+cy+' '+u+' '+v;
    svg('path',{d,stroke:'transparent','stroke-width':16,fill:'none'},group);
    svg('path',{d,stroke:'white','stroke-width':active?7:5,fill:'none'},group);
    svg('path',{d,stroke:line,'stroke-width':active?4:2.6,'stroke-dasharray':tier>0?'none':'5 4',fill:'none'},group);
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
  // Group identical stored coordinates, never distinct coordinates rounded at a zoom level.
  // Place repeated visits first. A leader preserves the exact anchor when labels collide.
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const rects=[{x:w-51,y:h/2-66,right:w,bottom:h/2+66}];
  const status=$('tileStatus');
  if(status.textContent)rects.push({x:status.offsetLeft,y:status.offsetTop,
    right:status.offsetLeft+status.offsetWidth,bottom:status.offsetTop+status.offsetHeight});
  const ordered=[...groups.values()].sort((a,b)=>b.length-a.length);
  const compact=w<520;
  const candidates=[];
  for(const ids of ordered){
    const [x,y]=point[ids[0]], count=ids.length;
    if(x<0||x>w||y<0||y>h)continue;
    const step=compact?28:32;
    const cols=Math.min(count,Math.max(1,Math.floor((w-64)/step)));
    const width=step*cols,height=step*Math.ceil(count/cols);
    const box=markerBox(x,y,width,height,w,h,rects);
    rects.push(box);
    candidates.push({ids,box,step,cols,width,height});
    const ax=box.x+width/2,ay=box.y+height/2;
    if(Math.hypot(x-ax,y-ay)>4){
      svg('line',{x1:x,y1:y,x2:ax,y2:ay,stroke:'#44605e','stroke-width':1.5,'pointer-events':'none'});
      svg('circle',{cx:x,cy:y,r:3,fill:'#44605e','pointer-events':'none'});
    }
  }
  const active=c=>c.ids.some(i=>selected.includes(i));
  candidates.sort((a,b)=>Number(active(a))-Number(active(b)));
  for(const entry of candidates){
    const {ids,box,step,cols,width,height}=entry;
    const capsule=ids.length>1;
    const parent=svg('g',{class:capsule?'capsule':'marker',transform:'translate('+box.x+' '+box.y+')'});
    if(capsule)svg('rect',{width,height,rx:step/2,fill:'#163437',stroke:'white','stroke-width':2},parent);
    ids.forEach((i,k)=>{
      const n=sample.nodes[i],role=n[4],on=selected.includes(i);
      const label=pad(i+1)+' '+title(i)+' · '+roles[role]+' · '+span(n[2],n[3]);
      const group=target(label,()=>{
        pause();if(kind!=='nodes'){kind='nodes';buildList()}focusItem(i);
      },parent);
      group.dataset.node=i;
      group.setAttribute('aria-pressed',String(on));
      group.setAttribute('transform','translate('+((k%cols+.5)*step)+' '+((Math.floor(k/cols)+.5)*step)+')');
      const color=on?'#ce5122':role===4?'#5647ab':role===5?'#1769a5':'#006b63';
      const r=step/2-(capsule?2:1);
      svg('rect',{width:step,height:step,x:-step/2,y:-step/2,fill:'transparent'},group);
      if(on&&!capsule)svg('circle',{r:r+5,fill:color,opacity:.18},group);
      const marker={fill:color,stroke:capsule&&!on?'#163437':'white','stroke-width':on?2.5:1.8};
      if(role===4)svg('rect',{x:-r,y:-r,width:2*r,height:2*r,rx:5,...marker},group);
      else if(role===5)svg('path',{d:'M0 -'+(r+1)+' L'+(r+1)+' 0 L0 '+(r+1)+' L-'+(r+1)+' 0 Z',...marker},group);
      else svg('circle',{r,...marker},group);
      svg('text',{y:4,fill:'white','font-size':compact?10:12,'font-weight':700,'text-anchor':'middle'},group,pad(i+1));
    });
    const here=ids.find(i=>selected.includes(i));
    const place=here===undefined?null:sample.nodes[here][7];
    if(place){
      const name=place.length>16?place.slice(0,15)+'…':place;
      const tw=name.length*12+22;
      const tx=Math.max(4,Math.min(w-tw-4,box.x+(width-tw)/2));
      const ty=[box.bottom+6,box.y-31].find(t=>t>=50&&t+25<h-45&&
        !rects.some(p=>p.right+2>tx&&p.x-2<tx+tw&&p.bottom+2>t&&p.y-2<t+25));
      if(ty!==undefined){
        const tag=svg('g',{'pointer-events':'none'});
        svg('rect',{x:tx,y:ty,width:tw,height:25,rx:7,fill:'#163437'},tag);
        svg('text',{x:tx+tw/2,y:ty+17,fill:'white','font-size':12,'text-anchor':'middle'},tag,name);
        rects.push({x:tx,y:ty,right:tx+tw,bottom:ty+25});
      }
    }
  }
}
function zoomBy(change,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const prev=world();
  zoom=Math.min(18,Math.max(2,zoom+change));
  const ratio=1/prev-1/world();
  center=[center[0]+(x-canvas.clientWidth/2)*ratio,center[1]+(y-canvas.clientHeight/2)*ratio];
  draw();
}
$('plus').onclick=()=>zoomBy(1);
$('minus').onclick=()=>zoomBy(-1);
$('fit').onclick=fit;
$('hexToggle').onclick=()=>{hexOn=!hexOn;draw()};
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
