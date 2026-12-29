'use strict';
// Daily H3 map. Tile requests stay on the same origin, with no device identifier.
const track=(()=>{
 let map,canvas,overlay,keys,stamp=0,geo=[],vis=[],via=[],a,code='',grid=true,showVia=true,follow='',needsFit=true;
 const local=new Map(),purple='#7f48ae',accent='#e6651f';
 function loadTile(id){
  if(!local.has(id)){
   const work=(async()=>{
    const str=window.packed?window.packed.tiles[id]:await fetch('./basemap/'+id+'.json',{credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{if(!r.ok)throw Error('底图加载失败');return r.json()});
    const gzip=Uint8Array.from(atob(str),x=>x.charCodeAt(0));
    const raw=new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'));
    let list;
    try{const reader=raw.getReader(), decoder=new TextDecoder();let text='';for(;;){const part=await reader.read();if(part.done)break;text+=decoder.decode(part.value,{stream:true})}list=JSON.parse(text+decoder.decode());}
    catch(err){throw Error('Map '+id+' '+gzip.byteLength+' '+String(err))}
    for(const row of list){
     const p=row[2];let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
     for(let j=0;j<p.length;j+=2){l=Math.min(l,p[j]);r=Math.max(r,p[j]);t=Math.min(t,p[j+1]);b=Math.max(b,p[j+1])}
     row.push(l,t,r,b);
    }
    return list;
   })();
   local.set(id,work);work.catch(()=>local.delete(id));
   if(local.size>16)local.delete(local.keys().next().value);
  }
  return local.get(id);
 }
 function frame(el,size){
  L.DomUtil.setPosition(el,map.containerPointToLayerPoint([0,0]));
  el.style.width=size.x+'px';el.style.height=size.y+'px';
 }
 async function backdrop(){
  const token=stamp;
  const {x:w,y:h}=map.getSize(),zoom=map.getZoom();
  if(!w||!h)return;
  const z=zoom<11?8:10,scale=2**(zoom-17),step=256*2**(zoom-z);
  const corner=map.project(map.containerPointToLatLng([0,0]),zoom);
  const wanted=[];
  for(let i=Math.floor(corner.x/step);i<=Math.floor((corner.x+w)/step);i++){
   for(let j=Math.floor(corner.y/step);j<=Math.floor((corner.y+h)/step);j++){
    const file=[z,i,j].join('-');
    if(keys.has(file))wanted.push([file,step*i-corner.x,step*j-corner.y]);
   }
  }
  canvas.dataset.ready='0';canvas.style.visibility='hidden';$('coverage').textContent='正在加载道路…';
  const list=await Promise.all(wanted.map(async([file,x,y])=>[await loadTile(file),x,y]));
  if(stamp!==token)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  frame(canvas,map.getSize());canvas.width=w*ratio;canvas.height=h*ratio;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  ctx.fillStyle='#f0f3f3';ctx.fillRect(0,0,w,h);
  const paths={},labels=[],used=new Set();
  const styles={11:['#c2dfe9',0],10:['#b5dae6',zoom>14?2.3:1.1],0:['#b5bdc3',1.2],7:['#b8c2ca',1.3],
   6:['#ffffff',zoom>=15?2.6:1.1],5:['#fbfdfd',zoom>=14?3:1.3],4:['#d9dfe2',zoom>=14?2.8:1.3],
   3:['#c8d2d6',zoom>=14?3.1:1.8],2:['#bbc7cf',zoom>=13?3:1.8],1:['#b9c4ca',zoom>=13?3.5:2]};
  for(const [rows,u,v] of list){
   for(const [t,name,p,l,top,r,b] of rows){
    if(l*scale+u>w+4||r*scale+u<-4||top*scale+v>h+4||b*scale+v<-4)continue;
    if(t===6&&zoom<12||t===5&&zoom<11.5||t===4&&zoom<9.75||t===3&&zoom<8.5||t===7&&zoom<10)continue;
    const group=paths[t]||(paths[t]=[]);
    if(!group.length||group[group.length-1].n>1200)group.push({n:0,path:new Path2D()});
    const batch=group[group.length-1],path=batch.path;batch.n+=p.length;
    const x=u+p[0]*scale,y=v+p[1]*scale;
    if(p.length===4&&Math.abs((p[2]-p[0])*scale)+Math.abs((p[3]-p[1])*scale)<.5)continue;
    path.moveTo(x,y);
    for(let k=2;k<p.length;k+=2)path.lineTo(u+p[k]*scale,v+p[k+1]*scale);
    if(t===11)path.closePath();
    if(name&&zoom>=9.5&&t<=6){
     const k=Math.floor(p.length/4)*2,cx=u+p[k]*scale,cy=v+p[k+1]*scale;
     if(cx>55&&cx<w-60&&cy>30&&cy<h-28)labels.push([t,name,cx,cy]);
    }
   }
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const t of [11,10,6,5,4,3,2,1,0,7]){
   if(!paths[t])continue;
   const [color,lw]=styles[t];ctx.setLineDash([]);
   if(!lw){ctx.fillStyle=color;for(const b of paths[t])ctx.fill(b.path,'evenodd');continue}
   if(t===7||t===0)ctx.setLineDash([5,4]);
   if(t>=1&&t<=4){ctx.lineWidth=lw+1.6;ctx.strokeStyle='#ffffff';for(const b of paths[t])ctx.stroke(b.path)}
   ctx.strokeStyle=color;ctx.lineWidth=lw;for(const b of paths[t])ctx.stroke(b.path);
  }
  ctx.font='12px Microsoft YaHei, sans-serif';ctx.textAlign='center';ctx.setLineDash([]);ctx.lineWidth=3;ctx.strokeStyle='#f7fafa';ctx.fillStyle='#74858e';
  const placed=[],block=[...vis,...via].map(p=>map.latLngToContainerPoint(p[1]));
  for(const [t,name,x,y] of labels.sort((a,b)=>a[0]-b[0])){
   if(used.has(name)||block.some(p=>Math.abs(p.x-x)<78&&Math.abs(p.y-y)<39)||placed.some(p=>Math.abs(p[0]-x)<145&&Math.abs(p[1]-y)<60))continue;
   ctx.strokeText(name,x,y);ctx.fillText(name,x,y);placed.push([x,y]);used.add(name);
   if(placed.length>=Math.ceil(w*h/30000))break;
  }
  canvas.dataset.ready='1';canvas.style.visibility='visible';
  $('coverage').textContent=list.length?'':'当前范围无道路底图';
 }
 let redrawBase;
 function refresh(){
  ++stamp;clearTimeout(redrawBase);
  redrawBase=setTimeout(()=>backdrop().catch(err=>{console.error(err.stack);$('coverage').textContent='底图加载未完成，请重试'}),40);
 }
 let showRaw=true,showPath=true,mask=15,rawByGrid=new Map();
 const enabled=k=>showRaw&&!!(mask&(1<<k));
 function bucket(){
  rawByGrid=new Map();
  const counts=[0,0,0,0];
  rec.o.forEach(([minute,k,v,w,kept,n,g],i)=>{
   counts[k]+=n;
   if(!enabled(k))return;
   if(!rawByGrid.has(g))rawByGrid.set(g,{totals:[0,0,0,0],kept:0,n:0,lo:minute,hi:minute,idx:[]});
   const r=rawByGrid.get(g);r.idx.push(i);r.totals[k]+=n;r.kept+=kept*n;r.n+=n;
   r.lo=Math.min(r.lo,minute);r.hi=Math.max(r.hi,minute);
  });
  $('rawToggle').setAttribute('aria-pressed',showRaw);
  $('pathToggle').setAttribute('aria-pressed',showPath);
  $('wayToggle').disabled=!showPath;
  for(const b of all('[data-layer]'))b.disabled=!showPath;
  for(const b of all('[data-source]')){
   const k=+b.dataset.source;
   b.setAttribute('aria-pressed',enabled(k));b.querySelector('b').textContent=num(counts[k]);b.disabled=counts[k]===0;
  }
  const reports=tally([...rawByGrid.values()],r=>r.n),deleted=tally([...rawByGrid.values()],r=>r.n-r.kept);
  $('rawStats').textContent=showRaw?num(reports)+' 条原报 · '+rawByGrid.size+' 格 · 已过滤 '+num(deleted)+' 条':'原报已隐藏';
  $('reportTip').hidden=true;
 }
 function toggle(){
  if(!rec)return;
  if(sel&&sel[0]==='g')sel=null;
  bucket();redraw();
 }
 function rawControls(){
  $('sourceControls').innerHTML=src.map((s,k)=>'<button data-source="'+k+'" title="显示或隐藏 '+s+'" style="--source:'+colors[k]+'"><i></i>'+s+' <b>0</b></button>').join('');
  $('rawToggle').onclick=()=>{showRaw=!showRaw;if(showRaw)mask=15;else showPath=true;toggle()};
  $('pathToggle').onclick=()=>{showPath=!showPath;if(!showPath&&!showRaw){showRaw=true;mask=15}toggle()};
  for(const b of all('[data-source]'))b.onclick=()=>{
   const bit=1<<+b.dataset.source;
   mask=showRaw?mask^bit:bit;showRaw=!!mask;
   if(!showRaw)showPath=true;
   toggle();
  };
  const tip=$('reportTip');
  const leave=()=>{tip.hidden=true};
  function explain(e){
   const node=e.target.closest('[data-g]');
   if(!node||!rawByGrid.has(+node.dataset.g)){leave();return}
   const g=+node.dataset.g,r=rawByGrid.get(g);
   tip.innerHTML='<b>格 '+g+' · '+num(r.n)+' 条原报</b>　'+(r.lo===r.hi?time(r.lo):period(r.lo,r.hi))+
    '<div>'+src.map((s,i)=>r.totals[i]?'<span>'+dot(colors[i])+s+' '+num(r.totals[i])+'</span>':'').join('')+'</div>'+
    '<small>保留 '+num(r.kept)+' 条　过滤 '+num(r.n-r.kept)+' 条</small>';
   const b=node.getBoundingClientRect(),area=$('map').getBoundingClientRect();
   tip.hidden=false;
   tip.style.left=Math.max(5,Math.min(b.left-area.left+18,area.width-tip.offsetWidth-6))+'px';
   tip.style.top=Math.max(5,b.top-area.top>tip.offsetHeight+13?b.top-area.top-tip.offsetHeight-8:b.bottom-area.top+9)+'px';
  }
  overlay.addEventListener('pointerover',explain);overlay.addEventListener('focusin',explain);
  overlay.addEventListener('pointerout',leave);overlay.addEventListener('focusout',leave);
  map.on('movestart',leave);
 }
 function scatter(proj,inView,used){
  if(!showRaw)return '';
  const normal=[],chosen=[];
  for(const [g,r] of rawByGrid){
   const p=proj(geo[g-1]);if(!inView(p))continue;
   const on=r.idx.some(i=>a.o.has(i));
   const kinds=[0,1,2,3].filter(k=>r.totals[k]);
   const radius=(kinds.length===1?4.5:6.8)+(on?1.6:0);
   const desc='格 '+g+'　'+kinds.map(k=>src[k]+' '+r.totals[k]+' 条').join('，')+'　已过滤 '+(r.n-r.kept)+' 条';
   used.push([p.x,p.y,radius,radius]);
   let svg='<g class="report'+(on?' selected':'')+'" data-g="'+g+'" data-n="'+r.n+'" transform="translate('+p.x+' '+p.y+')" tabindex="0" role="button" aria-label="'+desc+'" opacity="'+(sel&&!on?.27:1)+'">';
   svg+='<circle r="'+(radius+1.3)+'" fill="#fff" stroke="'+(on?'#ffae24':'#1a3a5033')+'" stroke-width="'+(on?2.8:1)+'"/>';
   if(kinds.length===1)svg+='<circle class="sector" data-k="'+kinds[0]+'" r="'+radius+'" fill="'+colors[kinds[0]]+'"/>';
   else for(const [j,k] of kinds.entries()){
    const point=i=>{const theta=i*2*Math.PI/kinds.length-Math.PI/2;return (radius*Math.cos(theta)).toFixed(2)+' '+(radius*Math.sin(theta)).toFixed(2)};
    svg+='<path class="sector" data-k="'+k+'" d="M0 0 L'+point(j)+' A'+radius+' '+radius+' 0 0 1 '+point(j+1)+' Z" stroke="white" stroke-width=".45" fill="'+colors[k]+'"/>';
   }
   if(!r.kept)svg+='<circle r="'+(radius*.57)+'" fill="white"/>';
   svg+='</g>';
   (on?chosen:normal).push(svg);
  }
  return normal.concat(chosen).join('');
 }
 function init(){
  if(map)return;
  map=L.map('mapView',{zoomControl:false,attributionControl:false,minZoom:4,maxZoom:18,zoomSnap:.25,zoomDelta:.75,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,scrollWheelZoom:false,keyboard:false,boxZoom:false});
  L.control.scale({imperial:false,maxWidth:95,position:'bottomleft'}).addTo(map);
  canvas=L.DomUtil.create('canvas','carto',map.getPane('tilePane'));
  overlay=L.DomUtil.create('div','paths',map.getPane('overlayPane'));
  rawControls();
  map.on('moveend resize',()=>{if(!a||!map.getCenter())return;draw();refresh()});
  for(const [id,cb] of Object.entries({plus:()=>map.zoomIn(1),minus:()=>map.zoomOut(1),fit:()=>fit(),fitTrack:()=>fit([...vis,...via]),grid:()=>{grid=!grid;$('grid').setAttribute('aria-pressed',grid);draw()},wayToggle:()=>{showVia=!showVia;$('wayToggle').setAttribute('aria-pressed',showVia);draw()}}))$(id).onclick=cb;
  $('fullMap').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else if($('mapBox').requestFullscreen)await $('mapBox').requestFullscreen()};
  if(!document.fullscreenEnabled)$('fullMap').hidden=true;
  document.addEventListener('fullscreenchange',()=>{$('fullMap').textContent=document.fullscreenElement?'退出全屏':'全屏';setTimeout(()=>{map.invalidateSize();fit()},60)});
 }
 function prepare(registry,points){
  keys=new Set(registry);init();geo=points;
  vis=rec.v.map(v=>geo[v[6]-1]);via=rec.w.map(w=>geo[w[7]-1]);
  needsFit=true;code=label(ix);follow='';bucket();
 }
 function fit(arr=geo,maxZoom=16){
  if(!geo.length||!map)return;
  const pad=map.getSize().x<500?35:58;
  const bounds=L.latLngBounds(arr.map(p=>p[1]));
  map.fitBounds(bounds,{paddingTopLeft:[pad,51],paddingBottomRight:[pad+33,map.getSize().x<500?74:58],maxZoom,animate:false});
  draw();
 }
 function highlight(set){
  a=set;
  if(needsFit){
   needsFit=false;map.invalidateSize({pan:false});fit();refresh();
  }else if(follow!==String(sel||'')){
   const pts=[...[...a.v].map(i=>vis[i-1]),...[...a.w].map(i=>via[i-1])];
   if(showRaw)for(const i of a.o)if(enabled(rec.o[i][1]))pts.push(geo[rec.o[i][6]-1]);
   if(showRaw&&sel&&sel[0]==='g'){pts.length=0;pts.push(geo[sel[1]-1])}
   if(showRaw&&sel&&sel[0]==='o'&&enabled(rec.o[sel[1]][1])){pts.length=0;pts.push(geo[rec.o[sel[1]][6]-1])}
   if(pts.length)fit(pts,16.5);else fit();
  }else draw();
  follow=String(sel||'');
 }
 function draw(){
  if(!a||!map||!rec||!map.getSize().x)return;
  const size=map.getSize(),W=size.x,H=size.y;
  frame(overlay,size);
  const xy=p=>map.latLngToContainerPoint(p);
  const proj=g=>xy(g[1]),inView=p=>p.x>=-20&&p.x<W+20&&p.y>=-20&&p.y<H+20;
  let gridSvg='',lines='',badges='',labels='';
  const marks=[],used=[],highlighted=new Set([...a.v].map(i=>vis[i-1]).concat([...a.w].map(i=>via[i-1])));
  $('reportTip').hidden=true;
  const rawSvg=scatter(proj,inView,used);
  for(const i of a.o)if(enabled(rec.o[i][1]))highlighted.add(geo[rec.o[i][6]-1]);
  const focus=sel&&highlighted.size;
  const visibleCells=new Set([...rawByGrid.keys()].map(i=>geo[i-1]));
  if(showPath){for(const h of vis)visibleCells.add(h);if(showVia)for(const h of via)visibleCells.add(h)}
  const path=p=>p.map(q=>q.x+','+q.y).join(' ');
  if(grid){
   for(const cell of visibleCells){
    const on=highlighted.has(cell);
    const ring=cell[2].map(xy),color=on?accent:'#108978';
    gridSvg+='<polygon points="'+path(ring)+'" fill="'+color+'" fill-opacity="'+(on?.16:.085)+'" stroke="'+color+'" stroke-width="'+(on?2:1.1)+'" stroke-opacity=".7"/>';
   }
  }
  const segs=rec.s.map(([u,v,t],j)=>({u,v,t,j,sel:a.s.has(j+1)})).filter(b=>edgeStyle(b.t)>=0).sort((x,y)=>Number(x.sel)-Number(y.sel));
  if(showPath)for(const {u,v,t,j,sel:on} of segs){
   const wpIds=rec.w.map((w,i)=>[w,i]).filter(([w])=>w[3]===j+1).sort((p,q)=>p[0][6]-q[0][6]);
   const track=[vis[u-1],...wpIds.map(p=>via[p[1]]),vis[v-1]].map(proj);
   const style=edgeStyle(t),color=on?accent:paint[style],width=on?4.7:style===2?4:style?2.7:2.3;
   const d=path(track);
   lines+='<g class="edge" data-s="'+(j+1)+'" opacity="'+(focus&&!on&&!a.v.has(u)&&!a.v.has(v)?.3:1)+'"><title>'+u+' → '+v+' · '+levels[t]+' · '+meters[rec.s[j][3]]+'</title><polyline points="'+d+'" stroke="transparent" stroke-width="14"/><polyline points="'+d+'" stroke="#fff" stroke-width="'+(width+2.1)+'"/><polyline points="'+d+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-dasharray="'+(style===2?'none':style?'7 5':'3 5')+'"/>';
   for(let i=1;i<track.length;i++){
    const p=track[i-1],q=track[i],u=q.x-p.x,v=q.y-p.y;
    if(Math.hypot(u,v)<44)continue;
    lines+='<path transform="translate('+(p.x+u*.56)+' '+(p.y+v*.56)+') rotate('+(Math.atan2(v,u)*180/Math.PI)+')" d="M-5 -5 L2 0 -5 5" stroke="'+color+'" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>';
   }
   lines+='</g>';
  }
  const entries=[];
  if(showPath)for(const kind of ['v','w']){
   for(const [i,h] of (kind==='v'?vis:via).entries()){
    const p=proj(h),r=rec[kind][i],visit=kind==='v',id=i+1,on=a[kind].has(id);
    if(!inView(p)||(!visit&&!showVia&&!on))continue;
    entries.push({kind,id,h,p,r,visit,on,c:visit?ink[r[2]]:purple});
   }
  }
  const free=(x,y,w,h)=>x>w+4&&y>h+4&&x<W-w-4&&y<H-h-4&&!(x>W-w-57&&y<163+h)&&!(y>H-38-h&&(x<W*.22+w||x>W-192-w))&&!used.some(t=>Math.abs(t[0]-x)<t[2]+w+3&&Math.abs(t[1]-y)<t[3]+h+3);
  entries.sort((u,v)=>Number(v.on)-Number(u.on)||Number(v.visit)-Number(u.visit));
  for(const m of entries){
   const {id,r,p,visit,kind,c,on,h}=m,R=visit?14:8;
   let x=p.x,y=p.y,ok=false;
   for(const dist of [0,visit?33:25,48,66,83]){
    for(const theta of [0,Math.PI,-Math.PI/2,Math.PI/2,.78,-.78,2.36,-2.36]){
     const i=p.x+dist*Math.cos(theta),j=p.y+dist*Math.sin(theta);
     if(free(i,j,R,R)){x=i;y=j;ok=true;break}
    }
    if(ok)break;
   }
   if(!ok){gridSvg+='<circle cx="'+p.x+'" cy="'+p.y+'" r="3" fill="'+c+'"/>';continue}
   if(x!==p.x||y!==p.y)gridSvg+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+x+'" y2="'+y+'" stroke="'+c+'" stroke-width="1.3" stroke-dasharray="2 2"/><circle cx="'+p.x+'" cy="'+p.y+'" r="3" fill="'+c+'"/>';
   used.push([x,y,R,R]);
   const typ=visit?role[r[2]]:wp[r[2]],name=r[8]||'',text=(visit?'到访 '+id+' · ':'途经 '+id+' · ')+typ+' · '+time(r[0])+' '+escaped(name);
   const attr=' data-'+kind+'="'+id+'" tabindex="0" role="button" aria-label="'+text+'"';
   badges+='<g class="pin" transform="translate('+x+' '+y+')"'+attr+' opacity="'+(focus&&!on?.54:1)+'"><title>'+text+' · '+h[0]+'</title>';
   if(on)badges+='<circle r="'+(R+4)+'" stroke="#ec8b2d" fill="#ffcb74" stroke-width="2"/>';
   if(visit)badges+='<circle r="14" stroke="white" stroke-width="2.5" fill="'+c+'"/><text text-anchor="middle" y="4.4" fill="#fff" font-weight="700" font-size="13">'+id+'</text>';
   else badges+='<rect x="-6.6" y="-6.6" width="13.2" height="13.2" fill="'+c+'" stroke="white" stroke-width="2" rx="2" transform="rotate(45)"/>';
   badges+='</g>';
   marks.push({...m,x,y});
  }
  const poiLabels=new Set();
  for(const m of marks){
   let {r,x,y,visit,c,on}=m;
   const poi=r[8].replace(/^.*?地铁[（(](.*?)[）)]$/,'$1');
   if(!visit&&poiLabels.has(poi))continue;
   const short=visit?((r[4]===3?'日首末':r[4]===1?'日首':r[4]===2?'日末':r[2]===1?'长停':r[2]===2?'短停':'GPS')+' '+time(r[0])):poi;
   const txt=visit&&poi&&W>680?poi+' · '+short:short;
   if(!txt||txt.length>24||focus&&!on)continue;
   const w=Math.ceil(Array.from(txt).reduce((n,v)=>n+(v.charCodeAt(0)<128?7:12),0)/2)+6;
   for(const [u,v] of [[x,y-visit*8-22],[x,y+visit*8+22],[x+w+18,y],[x-w-18,y],[x+w*.65,y-33],[x-w*.65,y+33]]){
    if(!free(u,v,w,10))continue;
    used.push([u,v,w,10]);if(poi)poiLabels.add(poi);
    labels+='<g transform="translate('+u+' '+v+')" pointer-events="none"><rect x="-'+w+'" y="-10" width="'+(w*2)+'" height="20" fill="white" fill-opacity=".94" rx="5" stroke="#d6dfe1"/><text text-anchor="middle" y="4.2" font-size="12" font-weight="650" fill="'+c+'">'+escaped(txt)+'</text></g>';break;
   }
  }
  overlay.innerHTML='<svg width="'+W+'" height="'+H+'" aria-label="设备日内轨迹 '+code+'">'+gridSvg+lines+rawSvg+badges+labels+'</svg>';
  $('mapTip').textContent=highlighted.size===1?'H3-10 · '+[...highlighted][0][0]:showPath?vis.length+' 次到访 · '+via.length+' 个途经点':'仅原报 · '+rawByGrid.size+' 个十级格';
  $('mapTip').title=code;
  $('mapView').dataset.sample=code;
 }
 return {enabled,prepare,highlight,fit:()=>{if(map&&a){map.invalidateSize();fit()}},resize:()=>{if(map&&a){map.invalidateSize();draw()}}};
})();
