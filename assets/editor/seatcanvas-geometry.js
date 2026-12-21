(function(root,factory){
'use strict';
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;
if(root)root.SeatCanvasGeometry=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
'use strict';
function normalizePoints(points){
if(!Array.isArray(points)||points.length<3)return null;
const clean=points.map(p=>({x:Number(p&&p.x),y:Number(p&&p.y)}));
return clean.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))?clean:null;
}
function getBounds(points){
return{minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
}
function areaOf(points){
let area=0;
for(let i=0;i<points.length;i++){
const a=points[i],b=points[(i+1)%points.length];
area+=a.x*b.y-b.x*a.y;
}
return Math.abs(area)/2;
}
function containsPoint(x,y,points){
let inside=false;
for(let i=0,j=points.length-1;i<points.length;j=i++){
const a=points[i],b=points[j];
if((a.y>y)!==(b.y>y)){
const crossing=(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x;
if(x<crossing)inside=!inside;
}
}
return inside;
}
function distanceToSegment(x,y,a,b){
const dx=b.x-a.x,dy=b.y-a.y;
const length=dx*dx+dy*dy;
if(!length)return Math.hypot(x-a.x,y-a.y);
const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length));
return Math.hypot(x-(a.x+t*dx),y-(a.y+t*dy));
}
function safeSeatCenter(x,y,points,clearance){
if(!containsPoint(x,y,points))return false;
for(let i=0;i<points.length;i++){
if(distanceToSegment(x,y,points[i],points[(i+1)%points.length])<clearance)return false;
}
return true;
}
function rowStart(points,bounds,y,seats,spacing,clearance){
const span=(seats-1)*spacing;
const low=bounds.minX+clearance,high=bounds.maxX-clearance-span;
if(high<low)return null;
const ideal=Math.max(low,Math.min(high,(bounds.minX+bounds.maxX)/2-span/2));
const range=Math.max(ideal-low,high-ideal);
const step=Math.max(1,(high-low)/2048);
const maxSteps=Math.ceil(range/step);
const fits=start=>{
for(let i=0;i<seats;i++){
if(!safeSeatCenter(start+i*spacing,y,points,clearance))return false;
}
return true;
};
for(let n=0;n<=maxSteps;n++){
const delta=n*step;
const right=ideal+delta;
if(right<=high+0.0001&&fits(right))return right;
if(n){
const left=ideal-delta;
if(left>=low-0.0001&&fits(left))return left;
}
}
return null;
}
function curvedSectionPoints(x,y,width,height,curve,segments,rotation){
const left=Number(x),top=Number(y),w=Number(width),h=Number(height),amount=Number(curve),degrees=rotation===undefined?0:Number(rotation);
if(![left,top,w,h,amount,degrees].every(Number.isFinite)||w<=0||h<=0||amount<-100||amount>100)return null;
const steps=Math.max(4,Math.min(64,Math.floor(segments||24)));
const amplitude=(amount/100)*Math.min(h*.42,w*.12),points=[];
for(let i=0;i<=steps;i++){
const t=i/steps;
points.push({x:left+w*t,y:top-amplitude*Math.sin(Math.PI*t)});
}
for(let i=steps;i>=0;i--){
const t=i/steps;
points.push({x:left+w*t,y:top+h+amplitude*Math.sin(Math.PI*t)});
}
if(degrees!==0){
const angle=degrees*Math.PI/180,cx=left+w/2,cy=top+h/2,cos=Math.cos(angle),sin=Math.sin(angle);
return points.map(point=>{const dx=point.x-cx,dy=point.y-cy;return{x:cx+dx*cos-dy*sin,y:cy+dx*sin+dy*cos}});
}
return points;
}
function normalizedCutoutBounds(cutout,sectionGeometry){
if(!cutout||!sectionGeometry)return null;
const x=Number(cutout.x),y=Number(cutout.y),width=Number(cutout.width),height=Number(cutout.height);
const sx=Number(sectionGeometry.x),sy=Number(sectionGeometry.y),sw=Number(sectionGeometry.width),sh=Number(sectionGeometry.height);
if(![x,y,width,height,sx,sy,sw,sh].every(Number.isFinite)||width<=0||height<=0||x<0||y<0||x+width>1||y+height>1||sw<=0||sh<=0)return null;
if(!['rect','round'].includes(cutout.type))return null;
return{x:sx+x*sw,y:sy+y*sh,width:width*sw,height:height*sh,type:cutout.type};
}
function pointInSectionCutout(px,py,cutout,sectionGeometry){
const b=normalizedCutoutBounds(cutout,sectionGeometry);if(!b)return false;
if(b.type==='rect')return px>=b.x&&px<=b.x+b.width&&py>=b.y&&py<=b.y+b.height;
const rx=b.width/2,ry=b.height/2,cx=b.x+rx,cy=b.y+ry;
return((px-cx)*(px-cx))/(rx*rx)+((py-cy)*(py-cy))/(ry*ry)<=1;
}
function seatFootprintIntersectsCutout(seatGeometry,cutout,sectionGeometry){
const seat=seatFootprintBounds(seatGeometry),hole=normalizedCutoutBounds(cutout,sectionGeometry);
if(!seat||!hole)return false;
if(hole.type==='rect')return seat.centerX+seat.halfWidth>hole.x&&seat.centerX-seat.halfWidth<hole.x+hole.width&&seat.centerY+seat.halfHeight>hole.y&&seat.centerY-seat.halfHeight<hole.y+hole.height;
const rx=hole.width/2,ry=hole.height/2,cx=hole.x+rx,cy=hole.y+ry;
const nearestX=Math.max(seat.centerX-seat.halfWidth,Math.min(cx,seat.centerX+seat.halfWidth));
const nearestY=Math.max(seat.centerY-seat.halfHeight,Math.min(cy,seat.centerY+seat.halfHeight));
return((nearestX-cx)*(nearestX-cx))/(rx*rx)+((nearestY-cy)*(nearestY-cy))/(ry*ry)<=1;
}
function cutoutsValid(cutouts){
if(cutouts===undefined)return{ok:true};
if(!Array.isArray(cutouts))return{ok:false,error:'Section cut-outs must be an array.'};
if(cutouts.length>50)return{ok:false,error:'A section can contain at most 50 cut-outs.'};
const ids=new Set(),boxes=[];
for(const hole of cutouts){
if(!hole||typeof hole!=='object'||Array.isArray(hole)||typeof hole.id!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(hole.id))return{ok:false,error:'Each cut-out needs a valid UUID.'};
if(Object.keys(hole).some(key=>!['id','type','x','y','width','height'].includes(key)))return{ok:false,error:'Cut-outs contain an unsupported field.'};
if(ids.has(hole.id.toLowerCase()))return{ok:false,error:'Cut-out IDs must be unique within a section.'};
ids.add(hole.id.toLowerCase());
if(!['rect','round'].includes(hole.type))return{ok:false,error:'Cut-outs must be rectangular or round.'};
const x=Number(hole.x),y=Number(hole.y),width=Number(hole.width),height=Number(hole.height);
if(![x,y,width,height].every(Number.isFinite)||width<=0||height<=0||x<0||y<0||x+width>1||y+height>1)return{ok:false,error:'Cut-outs must have positive dimensions and remain inside their section.'};
for(const b of boxes){
if(x<b.x+b.width&&x+width>b.x&&y<b.y+b.height&&y+height>b.y)return{ok:false,error:'Section cut-outs cannot overlap.'};
}
boxes.push({x,y,width,height});
}
return{ok:true};
}
function planPolygonFill(points,rows,seats,spacing,rowSpacing,seatSize){
const clean=normalizePoints(points);
if(!clean)return{ok:false,error:'The polygon needs at least three finite vertices.'};
if(areaOf(clean)<0.01)return{ok:false,error:'The polygon has no usable area.'};
if(!Number.isInteger(rows)||rows<1||rows>30||!Number.isInteger(seats)||seats<2||seats>80||!Number.isFinite(spacing)||spacing<16||spacing>100||!Number.isFinite(rowSpacing)||rowSpacing<24||rowSpacing>160)return{ok:false,error:'Use 1–30 rows, 2–80 seats per row, 16–100 px seat spacing and 24–160 px row spacing.'};
const bounds=getBounds(clean),centerY=(bounds.minY+bounds.maxY)/2;
const seatRadius=(Number.isFinite(seatSize)&&seatSize>0?seatSize:16)/2;
const clearance=seatRadius*Math.SQRT2+0.25;
const layouts=[];
for(let r=0;r<rows;r++){
const y=centerY+(r-(rows-1)/2)*rowSpacing;
const firstSeatCenterX=rowStart(clean,bounds,y,seats,spacing,clearance);
if(firstSeatCenterX===null)return{ok:false,error:'Row '+(r+1)+' cannot fit inside the polygon with the requested seat count and spacing. Reduce the row size or spacing, or reshape the section.'};
layouts.push({centerY:y,firstSeatCenterX});
}
return{ok:true,bounds,rows:layouts,seatCount:rows*seats,clearance};
}
function seatFootprintBounds(geometry){
if(!geometry||typeof geometry!=='object')return null;
const x=Number(geometry.x),y=Number(geometry.y);
if(!Number.isFinite(x)||!Number.isFinite(y))return null;
const width=Number(geometry.width)>0?Number(geometry.width):16;
const height=Number(geometry.height)>0?Number(geometry.height):16;
const rotation=(Number(geometry.rotation)||0)*Math.PI/180;
const cosine=Math.abs(Math.cos(rotation)),sine=Math.abs(Math.sin(rotation));
const halfWidth=(cosine*width+sine*height)/2,halfHeight=(sine*width+cosine*height)/2;
return{centerX:x+width/2,centerY:y+height/2,halfWidth,halfHeight};
}
function seatFootprintsOverlap(first,second){
const a=seatFootprintBounds(first),b=seatFootprintBounds(second);
return!!(a&&b&&Math.abs(a.centerX-b.centerX)<a.halfWidth+b.halfWidth-0.001&&Math.abs(a.centerY-b.centerY)<a.halfHeight+b.halfHeight-0.001);
}
return{normalizePoints,getBounds,containsPoint,distanceToSegment,curvedSectionPoints,planPolygonFill,seatFootprintBounds,seatFootprintsOverlap,normalizedCutoutBounds,pointInSectionCutout,seatFootprintIntersectsCutout,cutoutsValid};
});
