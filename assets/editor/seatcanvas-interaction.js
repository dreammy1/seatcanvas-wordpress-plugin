(function(root,factory){
'use strict';
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;
if(root)root.SeatCanvasInteraction=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
'use strict';
function finitePoint(p){return!!p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))}
function pointFromClient(e,r){if(!e||!r)return null;const x=Number(e.clientX)-Number(r.left),y=Number(e.clientY)-Number(r.top);return Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null}
function toWorld(p,scale,offset){const k=Number(scale);if(!finitePoint(p)||!Number.isFinite(k)||k<=0||!finitePoint(offset))return null;return{x:(Number(p.x)-Number(offset.x))/k,y:(Number(p.y)-Number(offset.y))/k}}
function toScreen(p,scale,offset){const k=Number(scale);if(!finitePoint(p)||!Number.isFinite(k)||k<=0||!finitePoint(offset))return null;return{x:Number(p.x)*k+Number(offset.x),y:Number(p.y)*k+Number(offset.y)}}
function beginPointerSession(pointerId,p){if(pointerId===undefined||pointerId===null||!finitePoint(p))return null;return{pointerId,start:{x:Number(p.x),y:Number(p.y)},last:{x:Number(p.x),y:Number(p.y)},moved:false}}
function pointerMatches(session,pointerId){return!!session&&session.pointerId===pointerId}
function updatePointerSession(session,pointerId,p,threshold=3){if(!pointerMatches(session,pointerId)||!finitePoint(p))return null;const last={x:Number(p.x),y:Number(p.y)},distance=Math.hypot(last.x-session.start.x,last.y-session.start.y);return{...session,last,moved:!!session.moved||distance>=Math.max(0,Number(threshold)||0)}}
function normalizeRect(a,b,min=0){if(!finitePoint(a)||!finitePoint(b))return null;const n=Math.max(0,Number(min)||0);return{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.max(n,Math.abs(a.x-b.x)),height:Math.max(n,Math.abs(a.y-b.y))}}
function geometryBounds(g){if(!g||typeof g!=='object')return null;if(Array.isArray(g.points)&&g.points.length){const p=g.points.filter(finitePoint);if(p.length!==g.points.length)return null;const xs=p.map(v=>Number(v.x)),ys=p.map(v=>Number(v.y));return{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}const x=Number(g.x),y=Number(g.y),w=Number(g.width)||0,h=Number(g.height)||0;if(![x,y,w,h].every(Number.isFinite))return null;const a=(Number(g.rotation)||0)*Math.PI/180,cx=x+w/2,cy=y+h/2,c=Math.cos(a),s=Math.sin(a),p=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}].map(v=>{const dx=v.x-cx,dy=v.y-cy;return{x:cx+dx*c-dy*s,y:cy+dx*s+dy*c}}),xs=p.map(v=>v.x),ys=p.map(v=>v.y);return{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}
function intersectsRect(a,b){return!!(a&&b&&a.x<=b.x+b.width&&a.x+a.width>=b.x&&a.y<=b.y+b.height&&a.y+a.height>=b.y)}
function rowLayout(start,end,spacing=32,maxSeats=80){if(!finitePoint(start)||!finitePoint(end))return{ok:false,error:'Row endpoints must be finite coordinates.'};const gap=Math.max(16,Math.min(100,Number(spacing)||25));let dx=Number(end.x)-Number(start.x),dy=Number(end.y)-Number(start.y),length=Math.hypot(dx,dy);if(length<1){length=7*gap;dx=length;dy=0}const limit=Math.max(2,Math.floor(Number(maxSeats)||80)),count=Math.max(2,Math.min(limit,Math.floor(length/gap)+1)),step=length/(count-1),angle=Math.atan2(dy,dx),ux=Math.cos(angle),uy=Math.sin(angle),seats=Array.from({length:count},(_,i)=>({x:Number(start.x)+ux*step*i-10,y:Number(start.y)+uy*step*i-10,width:20,height:20,rotation:angle*180/Math.PI}));return{ok:true,count,length,spacing:step,angle,seats,start:{x:Number(start.x),y:Number(start.y)},end:{x:Number(start.x)+ux*length,y:Number(start.y)+uy*length}}}
function resizeLinkedGeometry(g,from,to){if(!g||!from||!to)return null;const fw=Math.max(1,Number(from.width)||0),fh=Math.max(1,Number(from.height)||0),tw=Math.max(1,Number(to.width)||0),th=Math.max(1,Number(to.height)||0),w=Math.max(4,(Number(g.width)||16)*tw/fw),h=Math.max(4,(Number(g.height)||16)*th/fh),cx=(Number(g.x)||0)+(Number(g.width)||16)/2,cy=(Number(g.y)||0)+(Number(g.height)||16)/2,nx=Number(to.x)+(cx-Number(from.x))/fw*tw,ny=Number(to.y)+(cy-Number(from.y))/fh*th;return{...g,x:nx-w/2,y:ny-h/2,width:w,height:h}}
function findOpenPlacement(anchor,size,obstacles,chart,gap=24){
if(!finitePoint(anchor)||!size||!Number.isFinite(Number(size.width))||!Number.isFinite(Number(size.height))||Number(size.width)<=0||Number(size.height)<=0||!chart)return null;
const width=Math.max(1,Number(size.width)),height=Math.max(1,Number(size.height)),chartWidth=Math.max(width,Number(chart.width)||1600),chartHeight=Math.max(height,Number(chart.height)||1000),padding=Math.max(0,Number(gap)||0),stepX=width+padding,stepY=height+padding;
const bounds=(obstacles||[]).map(item=>{const geometry=item?.geometry||item;return geometryBounds(geometry)}).filter(Boolean);
const clamp=(value,max)=>Math.max(0,Math.min(max,value));
const collides=(x,y)=>bounds.some(b=>x-padding/2<b.x+b.width&&x+width+padding/2>b.x&&y-padding/2<b.y+b.height&&y+height+padding/2>b.y);
const start={x:clamp(Number(anchor.x),chartWidth-width),y:clamp(Number(anchor.y),chartHeight-height)};
if(!collides(start.x,start.y))return{...start,overlapResolved:false};
const maxRing=Math.ceil(chartWidth/Math.max(1,stepX))+Math.ceil(chartHeight/Math.max(1,stepY))+4,seen=new Set();
for(let ring=1;ring<=maxRing;ring++){
const candidates=[[ring,0],[-ring,0],[0,ring],[0,-ring]];
for(let distance=1;distance<ring;distance++){const other=ring-distance;candidates.push([distance,other],[-distance,other],[distance,-other],[-distance,-other],[other,distance],[-other,distance],[other,-distance],[-other,-distance])}
for(const [dx,dy] of candidates){const x=clamp(start.x+dx*stepX,chartWidth-width),y=clamp(start.y+dy*stepY,chartHeight-height),key=x.toFixed(2)+':'+y.toFixed(2);if(seen.has(key))continue;seen.add(key);if(!collides(x,y))return{x,y,overlapResolved:true}}
}
for(let y=0;y<=chartHeight-height;y+=Math.max(24,Math.min(stepY,64))){for(let x=0;x<=chartWidth-width;x+=Math.max(24,Math.min(stepX,64))){if(!collides(x,y))return{x,y,overlapResolved:true}}}
return null;
}
return{finitePoint,pointFromClient,toWorld,toScreen,beginPointerSession,pointerMatches,updatePointerSession,normalizeRect,geometryBounds,intersectsRect,rowLayout,resizeLinkedGeometry,findOpenPlacement};
});
