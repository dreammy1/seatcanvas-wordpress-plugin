(function(){
'use strict';const root=document.getElementById('seatcanvas-editor');if(!root)return;
const cfg=window.SeatCanvasEditorConfig||{},polygonGeometry=window.SeatCanvasGeometry||null,interaction=window.SeatCanvasInteraction||null,structureBuilder=window.SeatCanvasStructure||null,templatesHelper=window.SeatCanvasTemplates||null,seatingHelper=window.SeatCanvasSeating||null,$=id=>document.getElementById(id),canvas=$('sc-canvas'),ctx=canvas.getContext('2d');
const S={id:0,rev:0,doc:null,selected:null,selectedIds:[],tool:'select',floor:null,scale:.5,offset:{x:0,y:0},undo:[],redo:[],dirty:false,saving:false,conflict:false,drag:null,pointerSession:null,polygonPoints:[],vertexIndex:null,cutoutIndex:null,timer:null,activeCategoryId:null,activeSeatType:'wheelchair',activeWayfindingType:'gate',spacePanTool:null,structureOpen:false,structureDirty:true,structureFocusId:null,structureSelectionSignature:'',structureFloorSnapshot:null};
const studioLayout=window.SeatCanvasStudioLayout;
const guideSettings={objects:true,grid:false,gridSize:10};
try{const saved=JSON.parse(localStorage.getItem('seatcanvas-guide-settings')||'{}');
 if(typeof saved.objects==='boolean')guideSettings.objects=saved.objects;
 if(typeof saved.grid==='boolean')guideSettings.grid=saved.grid;
 if(Number.isFinite(saved.gridSize)&&saved.gridSize>=.01&&saved.gridSize<=10000)guideSettings.gridSize=saved.gridSize;
}catch(error){}
function drawSmartGuides(){
 const guides=S.drag?.guides||[];if(!guides.length)return;
 const r=canvas.getBoundingClientRect();ctx.save();ctx.lineWidth=1;ctx.setLineDash([5,4]);
 for(const guide of guides){const p=screen({x:guide.coordinate,y:guide.coordinate});
  ctx.strokeStyle=guide.kind==='grid'?'#d97706':'#db2777';ctx.beginPath();
  if(guide.axis==='x'){ctx.moveTo(p.x,0);ctx.lineTo(p.x,r.height)}else{ctx.moveTo(0,p.y);ctx.lineTo(r.width,p.y)}ctx.stroke();
 }
 ctx.restore();
}
const uuid=()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)}),copy=o=>JSON.parse(JSON.stringify(o));
async function api(path,opts={}){const r=await fetch(cfg.apiRoot+path,{...opts,headers:{'Content-Type':'application/json','X-WP-Nonce':cfg.nonce,...opts.headers}});let d={};try{d=await r.json()}catch(e){}if(!r.ok){const x=new Error(d.message||'Request failed');x.status=r.status;throw x}return d}
function notice(t,bad=false){const n=$('sc-editor-notice');n.textContent=t;n.className='sc-editor-notice is-visible'+(bad?' is-error':'')}
function status(t,k=''){$('sc-save-state').textContent=t;const state=k||(/^(loading|saving)/i.test(String(t))?'loading':'');$('sc-save-state').className='sc-save-state '+(state?'is-'+state:'')}

function validateChart(){
if(!S.doc)return{errors:[],warnings:[]};
const d=S.doc,errors=[],warnings=[];
const add=(list,message)=>list.push(message);
const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const isFiniteNumber=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isFinite(Number(v));
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const groups=['floors','zones','sections','objects'];
if(!isRecord(d))return{errors:['Chart document must be an object.'],warnings:[]};
if(Number(d.schema_version)!==1)errors.push('Only chart schema version 1 is supported.');
['chart','floors','zones','sections','objects','metadata'].forEach(k=>{if(k==='chart'||k==='metadata'){if(!isRecord(d[k]))errors.push('Chart field '+k+' must be an object.')}else if(!Array.isArray(d[k]))errors.push('Chart field '+k+' must be an array.')});
if(errors.some(x=>x.includes('must be an array')||x.includes('must be an object')))return{errors:[...new Set(errors)],warnings:[]};
if(d.floors.length>100)errors.push('A chart cannot contain more than 100 floors.');
if(d.zones.length>1000)errors.push('A chart cannot contain more than 1,000 zones.');
if(d.sections.length>2000)errors.push('A chart cannot contain more than 2,000 sections.');
if(d.objects.length>20000)errors.push('A chart cannot contain more than 20,000 objects.');
if(!d.floors.length)errors.push('Add at least one floor.');
if(!d.sections.length)errors.push('Add at least one section.');
if(d.chart.description!==undefined&&(typeof d.chart.description!=='string'||d.chart.description.length>2000))errors.push('Chart description cannot exceed 2,000 characters.');
['width','height'].forEach(k=>{if(d.chart[k]!==undefined&&(!isFiniteNumber(d.chart[k])||Number(d.chart[k])<=0))errors.push('Chart '+k+' must be a positive finite number.')});
const ids=new Map(),records=new Map();
groups.forEach(group=>d[group].forEach(item=>{
if(!isRecord(item)){errors.push('Every chart element must be an object.');return}
if(typeof item.id!=='string'||!idPattern.test(item.id)){errors.push('Every floor, zone, section and object must have a valid UUID ID.');return}
const key=item.id.toLowerCase();
if(ids.has(key))errors.push('Duplicate element ID: '+item.id);
ids.set(key,group);records.set(key,item);
}));
['floors','zones','sections'].forEach(group=>d[group].forEach(item=>{
if(!isRecord(item))return;
if(typeof item.name!=='string'||!item.name.trim()||item.name.length>190)errors.push('Every floor, zone and section requires a name up to 190 characters.');
if(group==='sections'&&item.curve!==undefined&&(!isFiniteNumber(item.curve)||Number(item.curve)<-100||Number(item.curve)>100))errors.push('Section curve must be a finite number from -100 to 100.');
}));
const floors=new Map(d.floors.filter(isRecord).map(x=>[String(x.id||'').toLowerCase(),x]));
const zones=new Map(d.zones.filter(isRecord).map(x=>[String(x.id||'').toLowerCase(),x]));
const sections=new Map(d.sections.filter(isRecord).map(x=>[String(x.id||'').toLowerCase(),x]));
const categories=new Map((Array.isArray(d.metadata.categories)?d.metadata.categories:[]).filter(isRecord).map(x=>[x.id,x]));
const validTypes=['seat','row','table','booth','general_admission','aisle','stage','shape','label','entrance','wayfinding'];
const checkReference=(item,field,targetGroup,targetMap,required=false)=>{
if(required&&(item[field]===undefined||item[field]===null||item[field]==='')){errors.push('Every '+targetGroup.slice(0,-1)+' record requires '+field+'.');return}
if(item[field]!==undefined&&item[field]!==null&&item[field]!==''&&!targetMap.has(String(item[field]).toLowerCase()))errors.push('The '+field+' reference must point to an existing '+targetGroup+' record.');
};
d.zones.forEach(z=>{if(!isRecord(z))return;checkReference(z,'floor_id','floors',floors,true)});
d.sections.forEach(section=>{
if(!isRecord(section))return;
checkReference(section,'floor_id','floors',floors,true);
if(section.curve!==undefined&&(!isFiniteNumber(section.curve)||Number(section.curve)<-100||Number(section.curve)>100))errors.push('Section curve must be a finite number from -100 to 100.');
const cutouts=section.geometry?.cutouts;
if(cutouts!==undefined){
if(!Array.isArray(cutouts))errors.push('Section cut-outs must be an array.');
else{
if(Array.isArray(section.geometry?.points)||(Number(section.curve)||0)!==0||(Number(section.geometry?.rotation)||0)!==0)errors.push('Cut-outs currently require a straight, unrotated rectangular section.');
const checked=polygonGeometry?.cutoutsValid?polygonGeometry.cutoutsValid(cutouts):{ok:false,error:'Cut-out geometry tools are unavailable.'};
if(!checked.ok)errors.push(checked.error);
cutouts.forEach(cutout=>{
if(!isRecord(cutout)||typeof cutout.id!=='string'||!idPattern.test(cutout.id)){errors.push('Every section cut-out needs a valid UUID.');return}
const key=cutout.id.toLowerCase();
if(ids.has(key))errors.push('Duplicate element ID: '+cutout.id);
ids.set(key,'cutouts');records.set(key,cutout);
});
if(polygonGeometry?.seatFootprintIntersectsCutout){
d.objects.filter(seat=>isRecord(seat)&&seat.type==='seat'&&String(seat.section_id||'').toLowerCase()===String(section.id).toLowerCase()).forEach(seat=>{
if(cutouts.some(cutout=>polygonGeometry.seatFootprintIntersectsCutout(seat.geometry,cutout,section.geometry)))errors.push('A section cut-out cannot cover an existing seat.');
});
}
}
}
if(section.zone_id!==undefined&&section.zone_id!==null&&section.zone_id!==''){
const z=zones.get(String(section.zone_id).toLowerCase());
if(!z)errors.push('Section "'+(section.name||section.id)+'" references a missing zone.');
else if(String(z.floor_id).toLowerCase()!==String(section.floor_id).toLowerCase())errors.push('Section "'+(section.name||section.id)+'" uses a zone from another floor.');
}
const pts=section.geometry?.points;
if(Array.isArray(pts)&&pts.length>=3){let area=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];if(isRecord(p)&&isRecord(q)&&isFiniteNumber(p.x)&&isFiniteNumber(p.y)&&isFiniteNumber(q.x)&&isFiniteNumber(q.y))area+=Number(p.x)*Number(q.y)-Number(q.x)*Number(p.y)});if(Math.abs(area)<.01)errors.push('Section "'+(section.name||section.id)+'" has zero-area geometry.')}
});
const objects=new Map(d.objects.filter(isRecord).map(o=>[String(o.id||'').toLowerCase(),o]));
d.objects.forEach(o=>{
if(!isRecord(o))return;
if(!validTypes.includes(o.type)||!isRecord(o.geometry))errors.push('Each geometry object needs a supported type and geometry.');
const g=o.geometry||{};
if(!isFiniteNumber(g.x)||!isFiniteNumber(g.y))errors.push('Object geometry requires numeric x and y coordinates.');
['x','y','width','height','rotation'].forEach(k=>{if(g[k]!==undefined&&!isFiniteNumber(g[k]))errors.push('Geometry values must be finite numbers.')});
['width','height'].forEach(k=>{if(g[k]!==undefined&&isFiniteNumber(g[k])&&Number(g[k])<0)errors.push('Object width and height cannot be negative.')});
if(o.capacity!==undefined&&(!Number.isInteger(o.capacity)||o.capacity<1))errors.push('Object capacity must be a positive integer.');
checkReference(o,'floor_id','floors',floors);
checkReference(o,'zone_id','zones',zones);
checkReference(o,'section_id','sections',sections);
if(o.row_id!==undefined&&o.row_id!==null&&o.row_id!==''){const row=objects.get(String(o.row_id).toLowerCase());if(!row||row.type!=='row')errors.push('row_id must reference an existing row object.')}
if(o.seat_ids!==undefined){
if(!Array.isArray(o.seat_ids))errors.push('seat_ids must be an array.');
else{
if(new Set(o.seat_ids).size!==o.seat_ids.length)errors.push('seat_ids cannot contain duplicate references.');
o.seat_ids.forEach(seatId=>{const seat=objects.get(String(seatId).toLowerCase());if(!seat||seat.type!=='seat')errors.push('Row/table seat_ids must reference existing seat objects.')});
}
}
if(o.type==='general_admission'){
if(!Number.isInteger(o.capacity)||o.capacity<1)errors.push('General Admission "'+(o.label||o.id)+'" requires a positive whole-number capacity.');
if(o.accessible_capacity!==undefined&&(!Number.isInteger(o.accessible_capacity)||o.accessible_capacity<0||o.accessible_capacity>o.capacity))errors.push('General Admission "'+(o.label||o.id)+'" has invalid accessible capacity.');
if(o.min_per_order!==undefined&&(!Number.isInteger(o.min_per_order)||o.min_per_order<1||o.min_per_order>o.capacity))errors.push('General Admission "'+(o.label||o.id)+'" has an invalid minimum per order.');
if(o.max_per_order!==undefined&&(!Number.isInteger(o.max_per_order)||o.max_per_order<1||o.max_per_order>o.capacity))errors.push('General Admission "'+(o.label||o.id)+'" has an invalid maximum per order.');
const min=o.min_per_order===undefined?1:o.min_per_order,max=o.max_per_order===undefined?o.capacity:o.max_per_order;
if(Number.isInteger(min)&&Number.isInteger(max)&&min>max)errors.push('General Admission "'+(o.label||o.id)+'" has a minimum above its maximum.');
}
if(o.type==='wayfinding'){
const types=['gate','step_free_route','exit','stairs','lift','toilet','other'];
if(!types.includes(o.wayfinding_type))errors.push('Wayfinding objects need a supported wayfinding type.');
if(o.wayfinding_type==='step_free_route'){
const points=g.points;
if(!Array.isArray(points)||points.length<2)errors.push('A step-free route needs at least two coordinate points.');
else if(points.some(p=>!isRecord(p)||!isFiniteNumber(p.x)||!isFiniteNumber(p.y)))errors.push('Step-free route points must have finite x and y coordinates.');
}
}
if(o.entry_label!==undefined&&(typeof o.entry_label!=='string'||o.entry_label.length>80))errors.push('Entry label cannot exceed 80 characters.');
if(o.category_id&&!categories.has(o.category_id))warnings.push('Object "'+(o.label||o.id)+'" uses a category that is not in the chart category list.');
if(o.type==='row'&&Array.isArray(o.seat_ids)){
const rowSeats=o.seat_ids.map(id=>objects.get(String(id).toLowerCase())).filter(Boolean);
if(!o.seat_ids.length)warnings.push('Row "'+(o.label||o.id)+'" has no linked seats.');
const numbers=rowSeats.filter(x=>x.seat_number!==undefined&&x.seat_number!==null&&String(x.seat_number).trim()!=='').map(x=>String(x.seat_number));
if(new Set(numbers).size!==numbers.length)warnings.push('Row "'+(o.label||o.id)+'" has duplicate seat numbers.');
rowSeats.forEach(seat=>{if(seat.row_id&&String(seat.row_id).toLowerCase()!==String(o.id).toLowerCase())errors.push('A seat is linked to a different row than "'+(o.label||o.id)+'".')});
}
if(o.type==='seat'&&o.row_id){const row=objects.get(String(o.row_id).toLowerCase());if(row&&Array.isArray(row.seat_ids)&&!row.seat_ids.some(id=>String(id).toLowerCase()===String(o.id).toLowerCase()))errors.push('Seat "'+(o.label||o.id)+'" is not listed by its parent row.')}
});
if(d.pluginExtensions!==undefined){
const ext=d.pluginExtensions;
if(!isRecord(ext))errors.push('Chart pluginExtensions must be an object.');
else{
if(Object.keys(ext).some(k=>!['focalPoint','seatAttributes','sections3D'].includes(k)))errors.push('Chart pluginExtensions contains an unsupported field.');
const fp=ext.focalPoint;
if(fp!==undefined&&(!isRecord(fp)||Object.keys(fp).some(k=>!['x','y','z'].includes(k))||!['x','y','z'].every(k=>isFiniteNumber(fp[k]))))errors.push('Focal point must contain only finite x, y and z coordinates.');
const validSeatTypes=['standard','wheelchair','companion','aisle_transfer','limited_view','premium'];
if(ext.seatAttributes!==undefined){
if(!isRecord(ext.seatAttributes))errors.push('Seat attributes must be an object keyed by seat UUID.');
else Object.entries(ext.seatAttributes).forEach(([seatId,attributes])=>{
const seat=objects.get(String(seatId).toLowerCase());
if(!idPattern.test(seatId)||!seat||seat.type!=='seat'||!isRecord(attributes)){errors.push('Seat attributes must reference an existing seat object by UUID.');return}
if(Object.keys(attributes).some(k=>!['types','aisle','viewFromSeatUrl'].includes(k)))errors.push('Seat attributes contain an unsupported field.');
if(attributes.types!==undefined){
if(!Array.isArray(attributes.types)||attributes.types.some(v=>typeof v!=='string'||!validSeatTypes.includes(v))||new Set(attributes.types).size!==attributes.types.length)errors.push('Seat types contain an unsupported or duplicate value.');
}
if(attributes.aisle!==undefined&&typeof attributes.aisle!=='boolean')errors.push('The aisle seat attribute must be a boolean.');
if(attributes.viewFromSeatUrl!==undefined&&attributes.viewFromSeatUrl!==null&&(typeof attributes.viewFromSeatUrl!=='string'||attributes.viewFromSeatUrl.length>2048))errors.push('The view-from-seat URL must be null or a string up to 2,048 characters.');
});
}
if(ext.sections3D!==undefined){
if(!Array.isArray(ext.sections3D))errors.push('Section 3D settings must be an array.');
else ext.sections3D.forEach(settings=>{
if(!isRecord(settings)||typeof settings.sectionId!=='string'||!sections.has(settings.sectionId.toLowerCase())){errors.push('Each section 3D settings record must reference an existing section.');return}
if(Object.keys(settings).some(k=>!['sectionId','zoneId','tier','slopePreset','slopeDegrees','frontElevationM','boundaryCutouts','mediaOverride'].includes(k)))errors.push('Section 3D settings contain an unsupported field.');
if(settings.zoneId!==undefined&&(typeof settings.zoneId!=='string'||!zones.has(settings.zoneId.toLowerCase())))errors.push('Section 3D zoneId must reference an existing zone.');
if(settings.boundaryCutouts!==undefined&&!Array.isArray(settings.boundaryCutouts))errors.push('Section boundary cut-outs must be an array.');
if(settings.mediaOverride!==undefined&&settings.mediaOverride!==null&&!isRecord(settings.mediaOverride))errors.push('Section media override must be an object or null.');
if(settings.tier!==undefined&&(!Number.isInteger(settings.tier)||settings.tier<0||settings.tier>3))errors.push('Section tier must be an integer from zero to three.');
if(settings.slopePreset!==undefined&&!['flat','gentle','stadium','steep'].includes(settings.slopePreset))errors.push('Section slope preset is unsupported.');
if(settings.slopeDegrees!==undefined&&(!isFiniteNumber(settings.slopeDegrees)||Number(settings.slopeDegrees)<0||Number(settings.slopeDegrees)>45))errors.push('Section slope must be between zero and 45 degrees.');
if(settings.frontElevationM!==undefined&&(!isFiniteNumber(settings.frontElevationM)||Number(settings.frontElevationM)<0))errors.push('Section front elevation must be a nonnegative finite number.');
});
}
}
}
return{errors:[...new Set(errors)],warnings:[...new Set(warnings)]};
}
function renderValidationDetails(v){
const list=$('sc-validation-list');list.replaceChildren();
const lines=[...v.errors.map(x=>'Error: '+x),...v.warnings.map(x=>'Warning: '+x)];
(lines.length?lines:['No validation issues found.']).forEach(line=>{const li=document.createElement('li');li.textContent=line;list.appendChild(li)});
}
function setValidationPanel(open,returnFocus=false){
const panel=$('sc-validation-panel'),chip=$('sc-validation-chip');
panel.hidden=!open;chip.setAttribute('aria-expanded',String(open));
if(open){renderValidationDetails(validateChart());$('sc-validation-close').focus()}
else if(returnFocus)chip.focus();
}
function updateValidationChip(){
const el=$('sc-validation-chip');if(!el||!S.doc)return;
const v=validateChart(),n=v.errors.length,w=v.warnings.length;
el.textContent=n?n+' issue'+(n===1?'':'s'):w?w+' warning'+(w===1?'':'s'):'Valid';
el.className='button sc-validation-chip '+(n?'is-invalid':w?'is-warning':'is-valid');
el.setAttribute('aria-label',n+' validation issue'+(n===1?'':'s')+' and '+w+' warning'+(w===1?'':'s')+'. Activate for details.');
if(!$('sc-validation-panel').hidden)renderValidationDetails(v);
}
function checkpoint(){S.undo.push(copy(S.doc));if(S.undo.length>50)S.undo.shift();S.redo=[];historyButtons()}
function historyButtons(){$('sc-undo').disabled=!S.undo.length;$('sc-redo').disabled=!S.redo.length}
function dirty(){S.editVersion=(S.editVersion||0)+1;S.dirty=true;S.structureDirty=true;status('Unsaved changes');clearTimeout(S.timer);S.timer=setTimeout(save,1300);render();scheduleStudioPreviewRefresh()}
function selected(){return S.doc?.objects.find(o=>o.id===S.selected)||S.doc?.sections.find(o=>o.id===S.selected)||S.doc?.zones.find(o=>o.id===S.selected)||null}
function floor(){return S.doc?.floors.find(f=>f.id===S.floor)||S.doc?.floors[0]||null}
function objects(){const f=floor();return S.doc.objects.filter(o=>!o.floor_id||!f||o.floor_id===f.id)}
function world(p){return interaction?.toWorld(p,S.scale,S.offset)||{x:(p.x-S.offset.x)/S.scale,y:(p.y-S.offset.y)/S.scale}}function screen(p){return interaction?.toScreen(p,S.scale,S.offset)||{x:p.x*S.scale+S.offset.x,y:p.y*S.scale+S.offset.y}}function pos(e){const r=canvas.getBoundingClientRect();return interaction?.pointFromClient(e,r)||{x:e.clientX-r.left,y:e.clientY-r.top}}
function fit(){const r=canvas.getBoundingClientRect(),w=+S.doc.chart.width||1600,h=+S.doc.chart.height||1000;S.scale=Math.min((r.width-70)/w,(r.height-70)/h);S.offset={x:(r.width-w*S.scale)/2,y:(r.height-h*S.scale)/2};render()}
function sectionBoundaryPoints(section){
const g=section?.geometry||{};
if(Array.isArray(g.points)&&g.points.length>=3)return g.points;
const curve=Number(section?.curve)||0;
if(curve!==0&&polygonGeometry?.curvedSectionPoints)return polygonGeometry.curvedSectionPoints(g.x,g.y,g.width,g.height,curve,24,g.rotation||0);
return null;
}
function cutoutHandlePoints(cutout,geometry){const b=polygonGeometry?.normalizedCutoutBounds(cutout,geometry);if(!b)return[];const x=b.x,y=b.y,w=b.width,h=b.height,mx=x+w/2,my=y+h/2;return[{id:'nw',x,y},{id:'n',x:mx,y},{id:'ne',x:x+w,y},{id:'e',x:x+w,y:my},{id:'se',x:x+w,y:y+h},{id:'s',x:mx,y:y+h},{id:'sw',x,y:y+h},{id:'w',x,y:my}].map(p=>({...p,...screen(p)}))}
function cutoutHandleAt(pointer,cutout,geometry){let found=null,distance=16;cutoutHandlePoints(cutout,geometry).forEach(h=>{const d=Math.hypot(pointer.x-h.x,pointer.y-h.y);if(d<distance){distance=d;found=h.id}});return found}
function resizeCutoutFromPointer(original,geometry,handle,startPointer,currentPointer){const dx=(currentPointer.x-startPointer.x)/Number(geometry.width),dy=(currentPointer.y-startPointer.y)/Number(geometry.height);let left=original.x,top=original.y,right=left+original.width,bottom=top+original.height;const min=.01;if(handle.includes('w'))left=Math.max(0,Math.min(right-min,original.x+dx));if(handle.includes('e'))right=Math.min(1,Math.max(left+min,original.x+original.width+dx));if(handle.includes('n'))top=Math.max(0,Math.min(bottom-min,original.y+dy));if(handle.includes('s'))bottom=Math.min(1,Math.max(top+min,original.y+original.height+dy));return{...original,x:left,y:top,width:right-left,height:bottom-top}}
function drawSection(section){
const g=section.geometry||{},points=sectionBoundaryPoints(section),cutouts=Array.isArray(g.cutouts)?g.cutouts:[];
if(!points&&!cutouts.length){drawBox(g,section.style?.fill||'#eaf0ff',section.style?.stroke||'#8a9ce9');return}
ctx.beginPath();
if(points){
points.forEach((pt,i)=>{const q=screen(pt);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});
ctx.closePath();
}else{
const p=screen({x:Number(g.x)||0,y:Number(g.y)||0});
ctx.rect(p.x,p.y,(Number(g.width)||0)*S.scale,(Number(g.height)||0)*S.scale);
}
cutouts.forEach(cutout=>{
const b=polygonGeometry?.normalizedCutoutBounds(cutout,g);if(!b)return;
const p=screen({x:b.x,y:b.y}),width=b.width*S.scale,height=b.height*S.scale;
if(cutout.type==='round')ctx.ellipse(p.x+width/2,p.y+height/2,width/2,height/2,0,0,Math.PI*2);
else ctx.rect(p.x,p.y,width,height);
});
ctx.fillStyle=section.style?.fill||'#eaf0ff';ctx.strokeStyle=section.style?.stroke||'#8a9ce9';ctx.lineWidth=1.2;
if(cutouts.length)ctx.fill('evenodd');else ctx.fill();
ctx.stroke();
if(section.id===S.selected&&S.cutoutSectionId===section.id&&Number.isInteger(S.cutoutIndex)&&cutouts[S.cutoutIndex]){
const selectedBounds=polygonGeometry?.normalizedCutoutBounds(cutouts[S.cutoutIndex],g);
if(selectedBounds){const q=screen({x:selectedBounds.x,y:selectedBounds.y});ctx.save();ctx.strokeStyle='#f59e0b';ctx.lineWidth=2;ctx.setLineDash([4,3]);if(cutouts[S.cutoutIndex].type==='round'){ctx.beginPath();ctx.ellipse(q.x+selectedBounds.width*S.scale/2,q.y+selectedBounds.height*S.scale/2,selectedBounds.width*S.scale/2,selectedBounds.height*S.scale/2,0,0,Math.PI*2);ctx.stroke()}else ctx.strokeRect(q.x,q.y,selectedBounds.width*S.scale,selectedBounds.height*S.scale);ctx.restore()}
}
if(section.id===S.selected&&Number.isInteger(S.cutoutIndex)&&cutouts[S.cutoutIndex]){cutoutHandlePoints(cutouts[S.cutoutIndex],g).forEach(handle=>{ctx.beginPath();ctx.rect(handle.x-4,handle.y-4,8,8);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#d97706';ctx.lineWidth=1.5;ctx.stroke()})}
if(Array.isArray(g.points)&&section.id===S.selected){g.points.forEach((pt,i)=>{const q=screen(pt);ctx.beginPath();ctx.arc(q.x,q.y,5.5,0,Math.PI*2);ctx.fillStyle=i===S.vertexIndex?'#f59e0b':'#fff';ctx.fill();ctx.strokeStyle='#263ed1';ctx.lineWidth=1.5;ctx.stroke()})}
}
function drawBox(g,fill,stroke){if(Array.isArray(g.points)&&g.points.length>=3){ctx.save();ctx.beginPath();g.points.forEach((pt,i)=>{const p=screen(pt);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.fill();ctx.stroke();ctx.restore();return}const p=screen(g),w=(g.width||0)*S.scale,h=(g.height||0)*S.scale;ctx.save();ctx.translate(p.x+w/2,p.y+h/2);ctx.rotate((Number(g.rotation)||0)*Math.PI/180);ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);ctx.restore()}
function transformTarget(){return S.selectedIds.length===1?S.doc.objects.find(x=>x.id===S.selected)||S.doc.sections.find(x=>x.id===S.selected):null}
function transformBounds(o){const g=o?.geometry||{};if(Array.isArray(g.points)&&g.points.length){const xs=g.points.map(p=>p.x),ys=g.points.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}const x=Number(g.x)||0,y=Number(g.y)||0,w=Number(g.width)||0,h=Number(g.height)||0,a=(Number(g.rotation)||0)*Math.PI/180,cx=x+w/2,cy=y+h/2,pts=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}].map(pt=>rotatePoint(pt,cx,cy,a)),xs=pts.map(pt=>pt.x),ys=pts.map(pt=>pt.y);return{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}
function transformHandles(o){const g=o.geometry||{},b=transformBounds(o);if(o.type==='row'){const angle=(Number(g.rotation)||0)*Math.PI/180,a=screen({x:Number(g.x)||0,y:Number(g.y)||0}),end=screen({x:(Number(g.x)||0)+(Number(g.width)||0)*Math.cos(angle),y:(Number(g.y)||0)+(Number(g.width)||0)*Math.sin(angle)});return[{id:'w',x:a.x,y:a.y},{id:'e',x:end.x,y:end.y}]}const polygon=Array.isArray(g.points)&&g.points.length>2,x=polygon?b.x:(Number(g.x)||0),y=polygon?b.y:(Number(g.y)||0),w=polygon?b.width:(Number(g.width)||0),h=polygon?b.height:(Number(g.height)||0),cx=x+w/2,cy=y+h/2,a=polygon?0:(Number(g.rotation)||0)*Math.PI/180,local=[{id:'nw',x,y},{id:'n',x:cx,y},{id:'ne',x:x+w,y},{id:'e',x:x+w,y:cy},{id:'se',x:x+w,y:y+h},{id:'s',x:cx,y:y+h},{id:'sw',x,y:y+h},{id:'w',x,y:cy}],hs=local.map(pt=>{const q=rotatePoint(pt,cx,cy,a),p=screen(q);return{id:pt.id,x:p.x,y:p.y}}),top=rotatePoint({x:cx,y:y-30/Math.max(.01,S.scale)},cx,cy,a),rp=screen(top);if(!(!o.type&&Array.isArray(g.cutouts)&&g.cutouts.length))hs.push({id:'rotate',x:rp.x,y:rp.y});return hs}
if(window.__SEATCANVAS_E2E__===true){Object.defineProperty(window,'__SEATCANVAS_E2E_API__',{configurable:true,value:Object.freeze({getTransformHandle(id,handleId){const target=S.doc?.objects.find(item=>item.id===id)||S.doc?.sections.find(item=>item.id===id);if(!target)return null;const point=transformHandles(target).find(item=>item.id===handleId);if(!point)return null;const rect=canvas.getBoundingClientRect();return{x:point.x,y:point.y,clientX:rect.left+point.x,clientY:rect.top+point.y,scale:S.scale}},getInteractionState(){const target=S.doc?.objects.find(item=>item.id===S.selected)||S.doc?.sections.find(item=>item.id===S.selected);return{selected:S.selected,selectedIds:[...S.selectedIds],dragMode:S.drag?.mode||null,dragId:S.drag?.id||null,handle:S.drag?.handle||null,pointerId:S.pointerSession?.pointerId??null,scale:S.scale,dirty:S.dirty,geometry:target?.geometry?copy(target.geometry):null}}})})}
function transformHandleAt(p,o){let best=null,dist=24;transformHandles(o).forEach(h=>{const d=Math.hypot(p.x-h.x,p.y-h.y);if(d<dist){dist=d;best=h.id}});return best}
function rotatePoint(pt,cx,cy,a){const x=pt.x-cx,y=pt.y-cy,co=Math.cos(a),si=Math.sin(a);return{x:cx+x*co-y*si,y:cy+x*si+y*co}}
function applyResize(o,start,handle,p){const g=o.geometry,old=start.geometry;if(o.type==='row'){const angle=(Number(old.rotation)||0)*Math.PI/180,ux=Math.cos(angle),uy=Math.sin(angle),origin={x:Number(old.x)||0,y:Number(old.y)||0},end={x:origin.x+(Number(old.width)||0)*ux,y:origin.y+(Number(old.width)||0)*uy},pointer=world(p),fixed=handle==='w'?end:origin,delta={x:pointer.x-fixed.x,y:pointer.y-fixed.y},projected=delta.x*ux+delta.y*uy,length=Math.max(48,Math.abs(projected)),nextStart=handle==='w'?{x:end.x-ux*length,y:end.y-uy*length}:origin;g.x=nextStart.x;g.y=nextStart.y;g.width=length;g.height=0;g.rotation=old.rotation||0;return}const polygon=Array.isArray(old.points),b=polygon?transformBounds({geometry:old}):{x:Number(old.x)||0,y:Number(old.y)||0,width:Number(old.width)||0,height:Number(old.height)||0},cx=b.x+b.width/2,cy=b.y+b.height/2,rotation=polygon?0:(Number(old.rotation)||0)*Math.PI/180,local=rotatePoint(world(p),cx,cy,-rotation),west=handle.includes('w'),east=handle.includes('e'),north=handle.includes('n'),south=handle.includes('s'),right=b.x+b.width,bottom=b.y+b.height;let x=b.x,y=b.y,width=b.width,height=b.height;if(west){x=Math.min(local.x,right-16);width=right-x}else if(east){width=Math.max(16,local.x-b.x)}if(north){y=Math.min(local.y,bottom-16);height=bottom-y}else if(south){height=Math.max(16,local.y-b.y)}if(polygon){const sx=width/Math.max(1,b.width),sy=height/Math.max(1,b.height);g.points=old.points.map(pt=>({x:x+(pt.x-b.x)*sx,y:y+(pt.y-b.y)*sy}));updatePolygonBounds(o)}else{const newCenterLocal={x:x+width/2,y:y+height/2},fixedLocalOld={x:west?right:east?b.x:cx,y:north?bottom:south?b.y:cy},fixedWorld=rotatePoint(fixedLocalOld,cx,cy,rotation),fixedLocalNew={x:west?x+width:east?x:newCenterLocal.x,y:north?y+height:south?y:newCenterLocal.y},vx=fixedLocalNew.x-newCenterLocal.x,vy=fixedLocalNew.y-newCenterLocal.y,cos=Math.cos(rotation),sin=Math.sin(rotation),fixedOffset={x:vx*cos-vy*sin,y:vx*sin+vy*cos},newCenter={x:fixedWorld.x-fixedOffset.x,y:fixedWorld.y-fixedOffset.y};g.x=newCenter.x-width/2;g.y=newCenter.y-height/2;g.width=width;g.height=height}}
function applyRotation(o,start,p){if(!o.type&&Array.isArray(o.geometry?.cutouts)&&o.geometry.cutouts.length){notice('Remove section cut-outs before rotating this section.',true);return}const old=start.geometry,b=transformBounds({geometry:old}),cx=b.x+b.width/2,cy=b.y+b.height/2,center=screen({x:cx,y:cy}),a=Math.atan2(p.y-center.y,p.x-center.x),delta=a-start.pointerAngle,base=(Number(old.rotation)||0)*Math.PI/180;const deg=(base+delta)*180/Math.PI;o.geometry.rotation=deg;if(Array.isArray(old.points)){o.geometry.points=old.points.map(pt=>rotatePoint(pt,cx,cy,delta));updatePolygonBounds(o)}}
function drawTransformHandles(o){if(!o?.geometry)return;const hs=transformHandles(o),north=hs.find(h=>h.id==='n')||hs.find(h=>h.id==='nw'),rotate=hs.find(h=>h.id==='rotate');ctx.save();ctx.strokeStyle='#263ed1';ctx.lineWidth=1.75;ctx.setLineDash([]);if(rotate&&north){ctx.beginPath();ctx.moveTo(north.x,north.y);ctx.lineTo(rotate.x,rotate.y+8);ctx.stroke()}hs.forEach(h=>{const r=h.id==='rotate'?9:8.5;ctx.beginPath();if(h.id==='rotate')ctx.arc(h.x,h.y,r,0,Math.PI*2);else ctx.roundRect(h.x-r,h.y-r,r*2,r*2,3);ctx.fillStyle=h.id==='rotate'?'#f59e0b':'#fff';ctx.fill();ctx.strokeStyle='#263ed1';ctx.stroke()});ctx.restore()}
function drawSeatTag(seat,p){
const types=seatAttributes(seat.id).types||[];
if(!types.length||types.includes('standard')&&types.length===1)return;
const labels={wheelchair:'♿',companion:'C',aisle_transfer:'A',limited_view:'LV',premium:'P'};
const text=types.map(type=>labels[type]).filter(Boolean).join('/');
if(!text)return;
ctx.save();ctx.font='bold 9px sans-serif';const width=ctx.measureText(text).width+8;
ctx.fillStyle='#0f172a';ctx.globalAlpha=.92;ctx.beginPath();ctx.roundRect(p.x+5,p.y-13,width,14,6);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(text,p.x+5+width/2,p.y-3);ctx.restore();
}
function drawWayfinding(item){
const g=item.geometry||{},type=item.wayfinding_type||'other',p=screen({x:Number(g.x)||0,y:Number(g.y)||0});
ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#0f766e';ctx.fillStyle='#ccfbf1';
if(type==='step_free_route'&&Array.isArray(g.points)&&g.points.length>=2){
const a=screen(g.points[0]),b=screen(g.points[g.points.length-1]);ctx.setLineDash([7,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(b.x,b.y,5,0,Math.PI*2);ctx.fill();ctx.stroke();
}else{
const cx=p.x+(Number(g.width)||24)/2*S.scale,cy=p.y+(Number(g.height)||24)/2*S.scale;
ctx.beginPath();ctx.arc(cx,cy,Math.max(8,12*S.scale),0,Math.PI*2);ctx.fill();ctx.stroke();
const glyph={gate:'G',exit:'E',stairs:'S',lift:'L',toilet:'WC',other:'?'};
ctx.fillStyle='#134e4a';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(glyph[type]||'?',cx,cy);
}
ctx.restore();
}
function drawSeatGlyph(seat,point,radius){
 const style=SeatCanvasCategories.resolveSeatStyle(S.doc,seat),category=categoryData().find(item=>item.id===(seat.category_id||'')),fill=seat.style?.fill||category?.color||'#536dfe';
 ctx.save();ctx.translate(point.x,point.y);ctx.rotate((Number(seat.geometry?.rotation)||0)*Math.PI/180);ctx.fillStyle=fill;ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(1,S.scale);
 const w=Math.max(radius*1.25,5),h=Math.max(radius,4),round=Math.min(3,w/3,h/3);
 if(style==='stool'){ctx.beginPath();ctx.arc(0,0,Math.min(w,h),0,Math.PI*2);ctx.fill();ctx.stroke()}
 else{ctx.beginPath();ctx.roundRect(-w,-h,w*2,h*2,round);ctx.fill();ctx.stroke();if(!['bench'].includes(style)){ctx.globalAlpha=.82;ctx.fillRect(-w,-h,w*2,Math.max(1.5,h*.32));ctx.globalAlpha=1}if(['theatre','armchair','recliner'].includes(style)){ctx.beginPath();ctx.moveTo(-w*.9,h*.1);ctx.lineTo(w*.9,h*.1);ctx.stroke()}}
 if(style==='sofa-two'){ctx.beginPath();ctx.moveTo(0,-h);ctx.lineTo(0,h);ctx.stroke()}
 ctx.restore();drawSeatTag(seat,point);
}
function drawFocalPoint(){
const fp=S.doc?.pluginExtensions?.focalPoint;if(!fp||!Number.isFinite(Number(fp.x))||!Number.isFinite(Number(fp.y)))return;
const p=screen(fp);ctx.save();ctx.strokeStyle='#d97706';ctx.fillStyle='rgba(245,158,11,.14)';ctx.lineWidth=2;
ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fill();ctx.stroke();
ctx.beginPath();ctx.moveTo(p.x-20,p.y);ctx.lineTo(p.x+20,p.y);ctx.moveTo(p.x,p.y-20);ctx.lineTo(p.x,p.y+20);ctx.stroke();
ctx.font='bold 10px sans-serif';ctx.fillStyle='#92400e';ctx.textAlign='center';ctx.fillText('FOCAL POINT',p.x,p.y+29);ctx.restore();
}
function render(previewOnly=false){if(!S.doc)return;const r=canvas.getBoundingClientRect();ctx.clearRect(0,0,r.width,r.height);const w=+S.doc.chart.width||1600,h=+S.doc.chart.height||1000,p=screen({x:0,y:0});ctx.fillStyle='#fff';ctx.fillRect(p.x,p.y,w*S.scale,h*S.scale);ctx.strokeStyle='#d9e1eb';ctx.strokeRect(p.x,p.y,w*S.scale,h*S.scale);
S.doc.sections.filter(s=>!floor()||s.floor_id===floor().id).forEach(drawSection);
objects().filter(o=>['stage','shape','booth','aisle','entrance'].includes(o.type)).forEach(o=>drawBox(o.geometry,o.style?.fill||(o.type==='booth'?'#fff1d6':'#dbe5f0'),o.style?.stroke||'#71839a'));
objects().filter(o=>o.type==='wayfinding').forEach(drawWayfinding);
objects().filter(o=>o.type==='general_admission').forEach(o=>{drawBox(o.geometry,o.style?.fill||'#e8f5e9',o.style?.stroke||'#2e7d32');const p=screen(o.geometry);ctx.save();ctx.fillStyle='#1b5e20';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText((o.label||'General Admission')+' · '+o.capacity+' capacity',p.x+(o.geometry.width||0)*S.scale/2,p.y+(o.geometry.height||0)*S.scale/2-(o.entry_label?7:0));if(o.entry_label){ctx.font='11px sans-serif';ctx.fillText('Entry: '+o.entry_label,p.x+(o.geometry.width||0)*S.scale/2,p.y+(o.geometry.height||0)*S.scale/2+11)}ctx.restore()});
drawFocalPoint();
objects().filter(o=>o.type==='table').forEach(o=>{const p=screen(o.geometry),w=(o.geometry.width||80)*S.scale,h=(o.geometry.height||60)*S.scale;ctx.beginPath();ctx.ellipse(p.x+w/2,p.y+h/2,w/2,h/2,0,0,Math.PI*2);ctx.fillStyle=o.style?.fill||'#d9e2ec';ctx.strokeStyle=o.style?.stroke||'#64748b';ctx.fill();ctx.stroke();ctx.fillStyle='#344054';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText(o.label||'Table',p.x+w/2,p.y+h/2+4);ctx.textAlign='start';(o.seat_ids||[]).forEach(id=>{const seat=S.doc.objects.find(x=>x.id===id);if(!seat)return;const q=screen({x:(Number(seat.geometry.x)||0)+(Number(seat.geometry.width)||14)/2,y:(Number(seat.geometry.y)||0)+(Number(seat.geometry.height)||14)/2});drawSeatGlyph(seat,q,Math.max(3,7*S.scale))})});
objects().filter(o=>o.type==='row').forEach(row=>{(row.seat_ids||[]).forEach(id=>{const s=S.doc.objects.find(x=>x.id===id);if(!s)return;const p=screen({x:(Number(s.geometry.x)||0)+(Number(s.geometry.width)||16)/2,y:(Number(s.geometry.y)||0)+(Number(s.geometry.height)||16)/2});drawSeatGlyph(s,p,Math.max(3,8*S.scale))});const p=screen(row.geometry);ctx.fillStyle='#536174';ctx.font='11px sans-serif';ctx.fillText(row.label||'Row',p.x,p.y-8)});
objects().filter(o=>o.type==='seat'&&!o.row_id&&!o.table_id).forEach(s=>{const p=screen({x:(Number(s.geometry.x)||0)+(Number(s.geometry.width)||16)/2,y:(Number(s.geometry.y)||0)+(Number(s.geometry.height)||16)/2});drawSeatGlyph(s,p,Math.max(4,8*S.scale))});
objects().filter(o=>o.type==='label').forEach(o=>{const p=screen(o.geometry);ctx.fillStyle='#243247';ctx.font='600 14px sans-serif';ctx.fillText(o.label||'Label',p.x,p.y)});
const selectedItems=S.selectedIds.length?S.selectedIds:[S.selected];selectedItems.filter(Boolean).forEach(id=>{const o=S.doc.objects.find(x=>x.id===id)||S.doc.sections.find(x=>x.id===id);if(!o?.geometry)return;const b=transformBounds(o),p=screen(b);ctx.save();ctx.strokeStyle='#263ed1';ctx.lineWidth=2;ctx.setLineDash([5,3]);ctx.strokeRect(p.x-4,p.y-4,b.width*S.scale+8,b.height*S.scale+8);ctx.restore();if(selectedItems.length===1){drawTransformHandles(o);if(o.type==='shape'&&S.tool==='edit_points'&&Array.isArray(o.geometry.points)){o.geometry.points.forEach(pt=>{const q=screen(pt);ctx.beginPath();ctx.arc(q.x,q.y,5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#263ed1';ctx.stroke()})}}});if(S.drag?.mode==='marquee'||S.drag?.mode==='brush'){const a=S.drag.start,b=S.drag.last;ctx.save();ctx.fillStyle='rgba(83,109,254,.10)';ctx.strokeStyle='#536dfe';ctx.setLineDash([4,3]);ctx.fillRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));ctx.strokeRect(Math.min(a.x,b.x),Math.min(b.y,a.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));ctx.restore()}
drawSmartGuides();
$('sc-canvas-empty').style.display=S.doc.floors.length?'none':'block';$('sc-zoom-level').textContent=Math.round(S.scale*100)+'%';if(previewOnly)return;updateValidationChip();renderInspector();renderFloors();renderCategories();renderStructure()}
function renderCategories(){
const el=$('sc-category-bar');if(!el)return;el.innerHTML='';
const cats=Array.isArray(S.doc.metadata?.categories)?S.doc.metadata.categories:[];
cats.forEach(c=>{
const b=document.createElement('button');b.type='button';b.className='sc-category-chip'+(S.activeCategoryId===c.id?' is-active':'');b.style.borderColor=c.color||'#64748b';b.textContent=c.name+(c.price!==undefined?' · '+c.price:'');b.title='Choose '+c.name+' as the active paint category; click again to assign to current selection';
b.onclick=()=>{
S.activeCategoryId=c.id;
if(S.tool==='paint_category'){notice('Active paint category: '+c.name);renderCategories();return}
const ids=S.selectedIds.length?S.selectedIds:[S.selected],targets=ids.filter(Boolean).map(id=>SeatCanvasCategories.findItem(S.doc,id)).filter(Boolean);
if(!targets.length){notice('Active paint category: '+c.name+'. Press P and drag to paint.',false);renderCategories();return}
checkpoint();targets.forEach(o=>setInspectorCategory(o,c.id));
notice('Category assigned to '+targets.length+' selected item(s).');dirty();
};el.appendChild(b);
});
const add=document.createElement('button');add.type='button';add.className='button';add.textContent='+ Category';add.onclick=manageCategories;el.appendChild(add);
}
function categoryData(){S.doc.metadata=S.doc.metadata||{};if(!Array.isArray(S.doc.metadata.categories))S.doc.metadata.categories=[];return S.doc.metadata.categories}
let categoryEditingId=null,categoryLastFocus=null,categoryAssignTargetId=null;
function manageCategories(){openCategoryDialog()}
function syncCategorySeatPreview(){const host=$('sc-category-seat-preview'),style=$('sc-category-seat-style')?.value||'theatre',color=$('sc-category-color')?.value||'#d55b78';if(!host)return;const preview=inspectorSeatPreview({type:'seat',seat_style:style,category_id:'',style:{fill:color}});host.replaceChildren(preview)}
function openCategoryDialog(){categoryAssignTargetId=null;if(!S.doc){notice('Choose or create a chart before editing categories.',true);return}const dialog=$('sc-category-dialog');if(!dialog)return;categoryEditingId=null;categoryLastFocus=document.activeElement;const currency=$('sc-category-currency');if(currency)currency.value=S.doc.metadata?.currency||'USD';resetCategoryForm();renderCategoryDialog();dialog.hidden=false;syncCategorySeatPreview();$('sc-category-name')?.focus()}
function closeCategoryDialog(){const dialog=$('sc-category-dialog');if(!dialog||dialog.hidden)return;dialog.hidden=true;categoryEditingId=null;categoryAssignTargetId=null;if(S.doc)renderInspector();if(categoryLastFocus?.isConnected)categoryLastFocus.focus();categoryLastFocus=null}
function resetCategoryForm(){categoryEditingId=null;const name=$('sc-category-name'),color=$('sc-category-color'),price=$('sc-category-price'),seatStyle=$('sc-category-seat-style'),title=$('sc-category-form-title'),submit=$('sc-category-submit'),cancel=$('sc-category-reset');if(name)name.value='';if(color)color.value='#536dfe';if(price)price.value='0';if(seatStyle)seatStyle.value='theatre';if(title)title.textContent='Add category';if(submit)submit.textContent='Add category';if(cancel)cancel.hidden=true}
function renderCategoryDialog(){const list=$('sc-category-list');if(!list)return;const cats=categoryData();list.replaceChildren();if(!cats.length){const empty=document.createElement('p');empty.className='sc-category-empty';empty.textContent='No categories yet. Add one below to label your ticket types.';list.appendChild(empty);return}cats.forEach(c=>{const row=document.createElement('div');row.className='sc-category-row';const swatch=document.createElement('span');swatch.className='sc-category-swatch';swatch.style.background=c.color||'#64748b';const info=document.createElement('div');info.className='sc-category-info';const name=document.createElement('strong');name.textContent=c.name||'Untitled';const meta=document.createElement('small');const amount=Number(c.price);const assignedCount=S.doc.objects.filter(seat=>seat.type==='seat'&&SeatCanvasCategories.resolveSeatCategory(S.doc,seat)===c.id).length;meta.textContent=(Number.isFinite(amount)&&amount>0?'Default price '+amount:'No default price')+' · '+((c.seat_style||'theatre').replace('-', ' '))+' · '+assignedCount.toLocaleString()+' seats';info.append(name,meta);const edit=document.createElement('button');edit.type='button';edit.className='button';edit.textContent='Edit';edit.onclick=()=>startEditCategory(c.id);const del=document.createElement('button');del.type='button';del.className='button sc-category-delete';del.textContent='Delete';del.onclick=()=>deleteCategory(c.id);row.append(swatch,info,edit,del);list.appendChild(row)})}
function startEditCategory(id){const c=categoryData().find(item=>item.id===id);if(!c)return;categoryAssignTargetId=null;categoryEditingId=id;const name=$('sc-category-name'),color=$('sc-category-color'),price=$('sc-category-price'),seatStyle=$('sc-category-seat-style'),title=$('sc-category-form-title'),submit=$('sc-category-submit'),cancel=$('sc-category-reset');if(name)name.value=c.name||'';if(color)color.value=/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#536dfe';if(price)price.value=Number.isFinite(Number(c.price))?String(c.price):'0';if(seatStyle)seatStyle.value=SeatCanvasCategories.SEAT_STYLES.includes(c.seat_style)?c.seat_style:'theatre';if(title)title.textContent='Edit category';if(submit)submit.textContent='Save changes';if(cancel)cancel.hidden=false;syncCategorySeatPreview();name?.focus()}
function deleteCategory(id){const cats=categoryData(),c=cats.find(item=>item.id===id);if(!c)return;if(S.doc.zones.some(item=>item.category_id===id)||S.doc.sections.some(item=>item.category_id===id)||S.doc.objects.some(item=>item.category_id===id)){notice('Category "'+c.name+'" is assigned to chart items. Reassign them before deleting.',true);return}if(!window.confirm('Delete category "'+c.name+'"?'))return;checkpoint();S.doc.metadata.categories=cats.filter(item=>item.id!==id);if(S.activeCategoryId===id)S.activeCategoryId=null;if(categoryEditingId===id)resetCategoryForm();renderCategoryDialog();dirty();notice('Category deleted.')}
function saveCategoryForm(event){
  event.preventDefault();
  const name=$('sc-category-name'),color=$('sc-category-color'),price=$('sc-category-price'),seatStyle=$('sc-category-seat-style');
  if(!name)return;
  const value=(name.value||'').trim().slice(0,80);
  if(!value){notice('Give the category a name before saving.',true);name.focus();return}
  const cats=categoryData();
  if(cats.some(c=>c.id!==categoryEditingId&&String(c.name).toLowerCase()===value.toLowerCase())){
    notice('A category with this name already exists.',true);name.focus();return;
  }
  const hex=/^#[0-9a-f]{6}$/i.test(color?.value||'')?color.value:'#536dfe';
  const raw=Number(price?.value);
  if(!Number.isFinite(raw)||raw<0){notice('Enter a valid nonnegative price.',true);price?.focus();return}
  const safe=Math.round(raw*100)/100;
  checkpoint();S.doc.metadata.currency=$('sc-category-currency')?.value||'USD';
  let savedId=categoryEditingId;
  if(categoryEditingId){const c=cats.find(item=>item.id===categoryEditingId);if(c){c.name=value;c.color=hex;c.price=safe;c.seat_style=SeatCanvasCategories.SEAT_STYLES.includes(seatStyle?.value)?seatStyle.value:'theatre'}}
  else{savedId=uuid();cats.push({id:savedId,name:value,color:hex,price:safe,seat_style:SeatCanvasCategories.SEAT_STYLES.includes(seatStyle?.value)?seatStyle.value:'theatre'})}
  const target=categoryAssignTargetId?SeatCanvasCategories.findItem(S.doc,categoryAssignTargetId):null;
  if(target&&savedId){setInspectorCategory(target,savedId);closeCategoryDialog()}
  else{resetCategoryForm();renderCategoryDialog()}
  dirty();notice(target?'Category saved and assigned.':'Category saved.');
}
let importLastFocus=null;
let venueImportSource='',venueImportPreview=null;
function createChart(){openImportDialog()}
function openImportDialog(){const dialog=$('sc-import-dialog');if(!dialog)return;importLastFocus=document.activeElement;const title=$('sc-import-title-input'),select=$('sc-import-template'),json=$('sc-import-json'),file=$('sc-import-file'),details=$('sc-import-details'),error=$('sc-import-error');if(title)title.value='New venue';if(json)json.value='';if(file)file.value='';if(details)details.open=false;if(error){error.hidden=true;error.textContent=''}renderTemplateOptions();if(select)select.value='cinema';updateTemplateHint();dialog.hidden=false;title?.focus()}
function closeImportDialog(){const dialog=$('sc-import-dialog');if(!dialog||dialog.hidden)return;dialog.hidden=true;if(importLastFocus?.isConnected)importLastFocus.focus();importLastFocus=null}
function renderTemplateOptions(){const select=$('sc-import-template');if(!select||!templatesHelper)return;const previous=select.value;select.replaceChildren();templatesHelper.listTemplates().forEach(t=>{const option=document.createElement('option');option.value=t.id;option.textContent=t.name;select.append(option)});if(previous)select.value=previous}
function updateTemplateHint(){const select=$('sc-import-template'),hint=$('sc-import-template-hint');if(!select||!hint||!templatesHelper)return;const t=templatesHelper.listTemplates().find(item=>item.id===select.value);hint.textContent=t?t.description:''}
function showImportError(message){const error=$('sc-import-error');if(!error)return;error.textContent=message;error.hidden=!message}
async function createChartFromDocument(title,document){const r=await api('charts',{method:'POST',body:JSON.stringify({title,document})});await loadList(r.id);notice('Chart created and opened.')}
async function submitImportDialog(){
const title=($('sc-import-title-input')?.value||'').trim().slice(0,190)||'New venue',json=($('sc-import-json')?.value||'').trim(),submit=$('sc-import-submit');
showImportError('');if(!templatesHelper){showImportError('Templates are unavailable on this screen.');return}
let source;try{source=json?JSON.parse(json):null}catch(e){showImportError('Invalid JSON.');return}
const options=$('sc-venue-import-options');
if(source&&source.version===1&&Array.isArray(source.objects)&&Array.isArray(source.categories)&&!source.schema_version){
  if(venueImportSource!==json){
    venueImportSource=json;venueImportPreview=null;
    const fields=$('sc-venue-floor-fields');fields.replaceChildren();
    const zones=source.zones?.length?source.zones:[{id:'__venue',label:'Venue'}];
    zones.forEach(zone=>{const label=window.document.createElement('label');label.className='sc-field';label.textContent=String(zone.label||zone.id)+' → floor ';
      const input=window.document.createElement('input');input.type='text';input.maxLength=190;input.value=String(zone.label||'Ground floor');input.dataset.zone=String(zone.id);label.append(input);fields.append(label)});
    $('sc-venue-approximate').checked=false;$('sc-venue-omit-decor').checked=false;$('sc-venue-import-report').textContent='';
    options.hidden=false;submit.textContent='Preview conversion';return;
  }
  options.hidden=false;
  const floor_mapping={};options.querySelectorAll('[data-zone]').forEach(input=>{floor_mapping[input.dataset.zone]=input.value.trim()});
  const payload={source,floor_mapping,approximate_curves:$('sc-venue-approximate').checked,omit_decor:$('sc-venue-omit-decor').checked,title};
  const key=JSON.stringify(payload);
  submit.disabled=true;
  try{
    if(venueImportPreview?.key!==key){
      const result=await api('imports/venue/preview',{method:'POST',body:JSON.stringify(payload)});
      venueImportPreview={key,signature:result.preview_signature};
      const r=result.report,losses=Object.entries(r.fields_not_imported||{}).map(([field,count])=>field+' ('+count+')');
      $('sc-venue-import-report').textContent=r.seats+' seats, '+r.sections+' sections, '+r.curved_rows+' approximate curved rows. '+r.warnings.join(' ')+(losses.length?' Fields not imported: '+losses.join(', '):'');
      submit.textContent='Create imported draft';
    }else{
      const result=await api('imports/venue/commit',{method:'POST',body:JSON.stringify({...payload,preview_signature:venueImportPreview.signature})});
      await loadList(result.id);notice('Imported draft created. Review its geometry before publishing.');closeImportDialog();
    }
  }catch(e){venueImportPreview=null;submit.textContent='Preview conversion';showImportError(e.message)}
  finally{submit.disabled=false}
  return;
}
options.hidden=true;venueImportSource='';venueImportPreview=null;submit.textContent='Create chart';
let document;
if(json){const result=templatesHelper.parseDocument(json);if(!result.ok){showImportError(result.error);return}document=result.document}
else document=templatesHelper.buildTemplate($('sc-import-template')?.value||'blank',{title,uuid:uuid});
submit.disabled=true;
try{await createChartFromDocument(title,document);closeImportDialog()}
catch(e){showImportError(e.message)}
finally{submit.disabled=false}
}
function readImportFile(file){if(!file)return;if(file.size>8388608){showImportError('Venue JSON must be 8 MB or smaller.');return}const reader=new FileReader();reader.onload=()=>{const json=$('sc-import-json');if(json)json.value=String(reader.result||'');showImportError('')};reader.onerror=()=>showImportError('That file could not be read.');reader.readAsText(file)}
function renderFloors(){const el=$('sc-floor-tabs');el.innerHTML='';S.doc.floors.forEach(f=>{const b=document.createElement('button');b.className='sc-floor-tab'+(f.id===S.floor?' is-active':'');b.textContent=f.name;b.onclick=()=>{S.floor=f.id;S.selected=null;S.selectedIds=[];S.structureFocusId=f.id;render()};el.appendChild(b)})}
function structureTreeItemIsVisible(item,tree){
let li=item?.closest('li.sc-structure-node');
while(li){
const list=li.parentElement;
if(list?.getAttribute('role')==='group'&&list.hidden)return false;
li=list?.closest('li.sc-structure-node')||null;
}
return !!tree?.contains(item);
}
function structureTreeItems(tree,visibleOnly=true){
const all=Array.from(tree?.querySelectorAll('[role="treeitem"][data-structure-key]')||[]);
return visibleOnly?all.filter(item=>structureTreeItemIsVisible(item,tree)):all;
}
function syncStructureRovingTabIndex(tree,preferredKey=null,moveFocus=false){
if(!tree)return null;
const all=structureTreeItems(tree,false),visible=all.filter(item=>structureTreeItemIsVisible(item,tree));
let active=preferredKey?visible.find(item=>item.dataset.structureKey===preferredKey):null;
if(!active&&visible.includes(document.activeElement))active=document.activeElement;
if(!active){
const preferredId=S.selected||(S.selectedIds||[])[0]||S.structureFocusId||'';
active=visible.find(item=>item.dataset.structureId===String(preferredId))||visible[0]||null;
}
all.forEach(item=>{item.tabIndex=item===active?0:-1});
if(moveFocus&&active){active.focus();active.scrollIntoView?.({block:'nearest'})}
return active;
}
function structureChildList(item){
return item?.closest('li.sc-structure-node')?.querySelector(':scope > ul[role="group"]')||null;
}
function setStructureNodeExpanded(item,expanded){
const list=structureChildList(item);if(!list)return false;
const next=!!expanded;list.hidden=!next;item.setAttribute('aria-expanded',String(next));
const li=item.closest('li.sc-structure-node');
const disclosure=li?.querySelector(':scope > .sc-structure-row [data-structure-toggle]');
if(disclosure){
disclosure.setAttribute('aria-expanded',String(next));
disclosure.textContent=next?'▾':'▸';
disclosure.setAttribute('aria-label',(next?'Collapse ':'Expand ')+(item.__seatCanvasStructureNode?.label||item.textContent.trim()));
}
if(!next){
const focused=document.activeElement;
if(focused!==item&&li?.contains(focused))item.focus();
}
syncStructureRovingTabIndex(item.closest('#sc-structure-tree'));
return true;
}
function structureItemByKey(tree,key){
return structureTreeItems(tree,false).find(item=>item.dataset.structureKey===key)||null;
}
function handleStructureTreeKeydown(event){
const tree=$('sc-structure-tree'),item=event.target?.closest?.('[role="treeitem"][data-structure-key]');
if(!tree||!item||!tree.contains(item))return;
const commands=['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End','Enter',' '];
if(!commands.includes(event.key)||event.altKey||event.ctrlKey||event.metaKey)return;
event.preventDefault();event.stopPropagation();
const expandedKeys=Array.from(tree.querySelectorAll('[role="treeitem"][aria-expanded="true"][data-structure-key]')).map(node=>node.dataset.structureKey);
const action=structureBuilder?.getStructureNavigationAction(S.structureTreeRoot,item.dataset.structureKey,event.key,expandedKeys);
if(!action)return;
if(action.type==='focus'){
syncStructureRovingTabIndex(tree,action.key,true);
return;
}
if(action.type==='expand'||action.type==='collapse'){
setStructureNodeExpanded(item,action.type==='expand');
syncStructureRovingTabIndex(tree,item.dataset.structureKey,true);
return;
}
if(action.type==='activate'){
const node=item.__seatCanvasStructureNode;
if(node?.selectable){selectStructureNode(node);return}
const list=structureChildList(item);
if(list)setStructureNodeExpanded(item,list.hidden);
syncStructureRovingTabIndex(tree,item.dataset.structureKey,true);
}
}
function createStructureNode(node,level,parentKey='',index=0){
const key=structureBuilder?.structureNodeKey(node,parentKey,index)||((node.kind||'node')+':'+String(node.id||node.key||index));
const li=document.createElement('li');li.className='sc-structure-node';li.dataset.structureNodeKey=key;li.setAttribute('role','none');
const row=document.createElement('div');row.className='sc-structure-row';row.style.paddingLeft=((level-1)*11)+'px';
const children=Array.isArray(node.children)?node.children:[];let toggle=null;
const expanded=node.kind==='chart'||node.kind==='floor'||node.kind==='zone'||node.kind==='group';
if(children.length){
toggle=document.createElement('button');toggle.type='button';toggle.className='sc-structure-toggle';toggle.dataset.structureToggle='true';toggle.tabIndex=-1;
toggle.textContent=expanded?'▾':'▸';toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',(expanded?'Collapse ':'Expand ')+node.label);row.append(toggle);
}else{const spacer=document.createElement('span');spacer.className='sc-structure-toggle-spacer';spacer.setAttribute('aria-hidden','true');row.append(spacer)}
const button=document.createElement('button');button.type='button';button.className='sc-structure-item'+(!node.selectable?' sc-structure-nonselectable-item':'');
button.setAttribute('role','treeitem');button.setAttribute('aria-level',String(level));button.setAttribute('aria-selected','false');button.tabIndex=-1;
button.dataset.structureKey=key;button.dataset.structureKind=node.kind||'object';button.__seatCanvasStructureNode=node;
if(children.length)button.setAttribute('aria-expanded',String(expanded));
if(node.selectable&&node.id){
button.dataset.structureId=String(node.id);button.dataset.floorId=node.floorId||'';button.title=String(node.id);
}else if(node.id){button.dataset.structureNodeId=String(node.id)}
const label=document.createElement('span');label.className='sc-structure-item-label';label.textContent=node.label||'Untitled item';
const meta=document.createElement('small');meta.className='sc-structure-item-type';meta.textContent=node.typeLabel||(node.kind==='floor'?'Floor':node.kind==='zone'?'Zone':node.kind==='section'?'Section':'');
button.append(label,meta);
button.addEventListener('click',()=>{
if(node.selectable&&node.id){selectStructureNode(node);return}
const list=structureChildList(button);if(list)setStructureNodeExpanded(button,list.hidden);
syncStructureRovingTabIndex($('sc-structure-tree'),key,true);
});
row.append(button);li.append(row);
if(children.length){
const list=document.createElement('ul');list.className='sc-structure-children';list.setAttribute('role','group');list.hidden=!expanded;
children.forEach((child,childIndex)=>list.append(createStructureNode(child,level+1,key,childIndex)));li.append(list);
toggle.addEventListener('click',()=>setStructureNodeExpanded(button,list.hidden));
}
return li;
}
function renderStructure(force=false){
if(!S.structureOpen||!S.doc)return;
const tree=$('sc-structure-tree'),summary=$('sc-structure-summary');if(!tree)return;
const selectionIds=[...(S.selectedIds||[])];if(S.selected&&!selectionIds.includes(S.selected))selectionIds.push(S.selected);
const signature=selectionIds.slice().sort().join('|')+'::'+(S.structureFocusId||'')+'::'+(S.floor||''),rebuild=S.structureDirty||force;
if(!rebuild&&signature===S.structureSelectionSignature&&S.structureFloorSnapshot===S.floor){syncStructureRovingTabIndex(tree);return}
if(rebuild){
const result=structureBuilder?.buildStructureTree(S.doc),rootNode=result?.root;tree.replaceChildren();S.structureTreeRoot=rootNode||null;
if(rootNode){const list=document.createElement('ul');list.className='sc-structure-tree-list';list.setAttribute('role','tree');list.setAttribute('aria-label','Canonical chart structure');list.append(createStructureNode(rootNode,1));tree.append(list);
const metrics=result.metrics||{};summary.textContent=(metrics.items||0)+' items · '+(metrics.floors||0)+' floors · '+(metrics.zones||0)+' zones';
}else{const empty=document.createElement('p');empty.className='sc-structure-empty';empty.textContent='Structure view is unavailable.';tree.append(empty);summary.textContent=''}
S.structureDirty=false;
}
const selectedSet=new Set(selectionIds),items=tree.querySelectorAll('[data-structure-id]');
items.forEach(button=>{const id=button.dataset.structureId,kind=button.dataset.structureKind,selected=selectedSet.has(id)||(!selectedSet.size&&S.structureFocusId===id),current=kind==='floor'&&id===S.floor;
button.classList.toggle('is-selected',selected);button.classList.toggle('is-current-floor',current);button.setAttribute('aria-selected',String(selected));
if(current)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current')});
if(selectedSet.size)for(const id of selectedSet){
const button=Array.from(items).find(item=>item.dataset.structureId===id);if(!button)continue;
let item=button.closest('li.sc-structure-node');
while(item){
const parentGroup=item.parentElement;if(!parentGroup||parentGroup.getAttribute('role')!=='group')break;
parentGroup.hidden=false;
const parentItem=parentGroup.parentElement;
const parentToggle=parentItem?.querySelector(':scope > .sc-structure-row [data-structure-toggle]');
const parentTreeItem=parentItem?.querySelector(':scope > .sc-structure-row [role="treeitem"]');
if(parentToggle){parentToggle.setAttribute('aria-expanded','true');parentToggle.textContent='▾'}
if(parentTreeItem)parentTreeItem.setAttribute('aria-expanded','true');
item=parentItem;
}
}
S.structureSelectionSignature=signature;S.structureFloorSnapshot=S.floor;
syncStructureRovingTabIndex(tree);
}
function selectStructureNode(node){
if(!node?.selectable||!node.id)return;
if(node.kind==='floor'){S.floor=node.id;S.selected=null;S.selectedIds=[];S.structureFocusId=node.id}
else if(node.kind==='zone'){if(node.floorId)S.floor=node.floorId;S.selected=node.id;S.selectedIds=[node.id];S.structureFocusId=node.id}
else{if(node.floorId)S.floor=node.floorId;S.selected=node.id;S.selectedIds=[node.id];S.structureFocusId=node.id;S.vertexIndex=null}
tool('select');render();
const tree=$('sc-structure-tree'),button=Array.from(tree?.querySelectorAll('[data-structure-id]')||[]).find(item=>item.dataset.structureId===String(node.id));
if(button){syncStructureRovingTabIndex(tree,button.dataset.structureKey,true);button.scrollIntoView?.({block:'nearest'})}
}
function setStructureOpen(open){
S.structureOpen=!!open;const panel=$('sc-structure-panel'),button=$('sc-structure-toggle'),workspace=root.querySelector('.sc-workspace');if(!panel||!button||!workspace)return;
panel.hidden=!S.structureOpen;workspace.classList.toggle('has-structure',S.structureOpen);button.setAttribute('aria-expanded',String(S.structureOpen));button.classList.toggle('is-active',S.structureOpen);
if(S.structureOpen){
renderStructure(true);
const tree=$('sc-structure-tree');
if(tree&&!tree.dataset.keyboardNavigation){tree.addEventListener('keydown',handleStructureTreeKeydown);tree.dataset.keyboardNavigation='true'}
const selectedId=S.selected||(S.selectedIds||[])[0]||S.structureFocusId||'';
const selectedItem=Array.from(tree?.querySelectorAll('[role="treeitem"][data-structure-key]')||[]).find(item=>item.dataset.structureId===String(selectedId));
syncStructureRovingTabIndex(tree,selectedItem?.dataset.structureKey||null,true);
}else button.focus();
}


function field(label,key,value,kind='text'){const w=document.createElement('div');w.className='sc-field';const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.type=kind;i.value=value??'';if(kind==='number'){i.step='any';i.min='0'}i.addEventListener('change',()=>{const o=selected();if(!o)return;const n=Number(i.value);if(kind==='number'&&!Number.isFinite(n)){notice('Enter a valid number.',true);i.value=value??0;return}checkpoint();if(key==='name')o.name=i.value;else if(key==='label')o.label=i.value;else{o.geometry=o.geometry||{};const g=o.geometry,old=Number(g[key])||0;
if(Array.isArray(g.points)&&['x','y','width','height','rotation'].includes(key)){
 if(key==='x'||key==='y')g.points.forEach(p=>p[key]+=n-old);
 else if(key==='width'||key==='height'){const axis=key==='width'?'x':'y',origin=Number(g[axis])||0;if(old>0)g.points.forEach(p=>p[axis]=origin+(p[axis]-origin)*n/old)}
 else{const cx=g.x+g.width/2,cy=g.y+g.height/2;g.points=g.points.map(p=>rotatePoint(p,cx,cy,(n-old)*Math.PI/180))}
}g[key]=kind==='number'?n:i.value}dirty()});w.append(l,i);return w}
function propertyField(label,key,value,kind='text',opts={}){const w=document.createElement('div');w.className='sc-field';const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.type=kind;i.value=value??'';if(kind==='number'){i.step='1';if(opts.min!==undefined)i.min=opts.min;if(opts.max!==undefined)i.max=opts.max}if(opts.maxLength)i.maxLength=opts.maxLength;i.addEventListener('change',()=>{const o=selected();if(!o)return;let v=i.value;if(kind==='number'){v=Number(v);if(!Number.isFinite(v)||(opts.min!==undefined&&v<opts.min)||(opts.max!==undefined&&v>opts.max)){notice(label+' is outside the allowed range.',true);i.value=value??'';return}}checkpoint();if(opts.apply)opts.apply(o,v);else o[key]=v;dirty()});w.append(l,i);return w}
function selectField(label,key,value,options,apply){const w=document.createElement('div');w.className='sc-field';const l=document.createElement('label');l.textContent=label;const i=document.createElement('select');options.forEach(o=>{const op=document.createElement('option');op.value=o.value;op.textContent=o.label;i.appendChild(op)});i.value=value??'';i.addEventListener('change',()=>{const o=selected();if(!o)return;checkpoint();if(apply)apply(o,i.value);else o[key]=i.value;dirty()});w.append(l,i);return w}
function setInspectorCategory(target,id){
  target.category_id=id||null;
}
function inheritedCategoryId(target){
  if(target.category_id)return target.category_id;
  const objects=S.doc.objects||[],sections=S.doc.sections||[],zones=S.doc.zones||[];
  const row=objects.find(item=>item.id===target.row_id)||objects.find(item=>item.type==='row'&&(item.seat_ids||[]).includes(target.id));
  const table=objects.find(item=>item.id===target.table_id)||objects.find(item=>item.type==='table'&&(item.seat_ids||[]).includes(target.id));
  const section=sections.find(item=>item.id===(target.section_id||row?.section_id||table?.section_id));
  const zone=zones.find(item=>item.id===(target.zone_id||section?.zone_id||row?.zone_id||table?.zone_id));
  return row?.category_id||table?.category_id||section?.category_id||zone?.category_id||'';
}
function categoryControl(o){
  const cats=Array.isArray(S.doc.metadata?.categories)?S.doc.metadata.categories:[];
  const group=document.createElement('div');group.className='sc-inspector-category';
  const inherited=o.category_id?'':inheritedCategoryId(o);
  const placeholder=inherited?('Inherited: '+(cats.find(c=>c.id===inherited)?.name||'Unknown category')):'Inherit / unassigned';
  const control=selectField('Seat category','category_id',o.category_id||'',[{value:'',label:placeholder},...cats.map(c=>({value:c.id,label:c.name+' · '+(S.doc.metadata.currency||'USD')+' '+(Number(c.price)||0).toFixed(2)}))],setInspectorCategory);
  const add=document.createElement('button');add.type='button';add.className='button';add.textContent='+ Add category…';
  add.onclick=()=>{openCategoryDialog();categoryAssignTargetId=o.id};
  const edit=document.createElement('button');edit.type='button';edit.className='button';edit.textContent='Edit categories…';edit.onclick=()=>{openCategoryDialog();const id=o.category_id||inheritedCategoryId(o);if(id)startEditCategory(id)};
  group.append(control,add,edit);
  const children=SeatCanvasCategories.descendantSeats(S.doc,o);
  if(children.length){
    const apply=document.createElement('button');apply.type='button';apply.className='button';apply.textContent='Apply to '+children.length+' seats';
    apply.disabled=!o.category_id;
    apply.onclick=()=>{const target=selected();if(!target?.category_id)return;const seats=SeatCanvasCategories.descendantSeats(S.doc,target);
      if(!window.confirm('Replace the category on all '+seats.length+' seats in this selection?'))return;
      checkpoint();seats.forEach(seat=>{seat.category_id=target.category_id});dirty();notice('Category applied to '+seats.length+' seats.');};
    group.append(apply);
  }
  return group;
}
let inspectorSeatPreviewNode=null,inspectorSeatPreviewRenderer=null,inspectorSeatPreviewPromise=null,inspectorSeatPreviewKey='',inspectorSeatPreviewRequest=null;
function inspectorSeatPreview(o){
  if(!inspectorSeatPreviewNode){inspectorSeatPreviewNode=document.createElement('div');inspectorSeatPreviewNode.className='sc-seat-design-preview';const heading=document.createElement('strong');heading.className='sc-seat-design-preview-title';const viewport=document.createElement('div');viewport.className='sc-seat-design-preview-viewport';inspectorSeatPreviewNode.append(heading,viewport);inspectorSeatPreviewNode.viewport=viewport}
  const sample=o.type==='seat'?o:SeatCanvasCategories.descendantSeats(S.doc,o)[0];
  const categoryId=sample?SeatCanvasCategories.resolveSeatCategory(S.doc,sample):(o.category_id||'');
  const category=categoryData().find(item=>item.id===categoryId);
  const style=SeatCanvasCategories.SEAT_STYLES.includes(o.seat_style)?o.seat_style:(sample?SeatCanvasCategories.resolveSeatStyle(S.doc,sample):category?.seat_style||'theatre');
  const color=category?.color||sample?.style?.fill||'#d55b78',title=style==='sofa-two'?'Sofa for two':style.charAt(0).toUpperCase()+style.slice(1),key=style+'|'+color;
  inspectorSeatPreviewRequest={style,color};
  inspectorSeatPreviewNode.querySelector('.sc-seat-design-preview-title').textContent=title+' · Live 3D';
  if(inspectorSeatPreviewRenderer&&key!==inspectorSeatPreviewKey){inspectorSeatPreviewKey=key;inspectorSeatPreviewRenderer.setStyle(style,color)}
  if(!inspectorSeatPreviewRenderer&&!inspectorSeatPreviewPromise){
    const base=String(cfg.buyerAssetsUrl||'');
    if(!base){inspectorSeatPreviewNode.viewport.textContent='3D seat previews are unavailable.'}
    else{inspectorSeatPreviewNode.viewport.textContent='Loading 3D seat preview…';inspectorSeatPreviewPromise=import(base+'seatcanvas-buyer-3d.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19')).then(module=>{
      if(!inspectorSeatPreviewNode?.viewport?.isConnected)return;
      const latest=inspectorSeatPreviewRequest||{style,color};inspectorSeatPreviewNode.viewport.replaceChildren();inspectorSeatPreviewRenderer=module.createSeatStylePreview(inspectorSeatPreviewNode.viewport,latest.style,latest.color);inspectorSeatPreviewKey=latest.style+'|'+latest.color;
    }).catch(()=>{if(inspectorSeatPreviewNode?.viewport)inspectorSeatPreviewNode.viewport.textContent='3D seat preview could not load.'}).finally(()=>{inspectorSeatPreviewPromise=null})}
  }
  return inspectorSeatPreviewNode;
}
function seatStyleControl(o){
  const wrap=document.createElement('div');wrap.className='sc-seat-style-control';
  const options=[{value:'',label:'Use inherited design'},...SeatCanvasCategories.SEAT_STYLES.map(value=>({value,label:value==='sofa-two'?'Sofa for two':value.charAt(0).toUpperCase()+value.slice(1)}))];
  wrap.append(selectField('Seat design','seat_style',o.seat_style||'',options,(target,value)=>{target.seat_style=value||null}));
  wrap.append(inspectorSeatPreview(o));return wrap;
}
function seatQuantityControl(o){
  const wrap=document.createElement('div');wrap.className='sc-seat-quantity';
  if(o.type==='seat'){const label=document.createElement('label');label.textContent='Ticket quantity';const value=document.createElement('input');value.type='number';value.value='1';value.disabled=true;value.setAttribute('aria-label','One ticket per physical seat');const note=document.createElement('small');note.textContent='One physical seat represents one ticket.';wrap.append(label,value,note);return wrap}
  if(o.type==='row'){const label=document.createElement('label');label.textContent='Seat quantity';const value=document.createElement('input');value.type='number';value.min='1';value.max='400';value.step='1';value.value=String((o.seat_ids||[]).length);value.addEventListener('change',()=>{const requested=Number(value.value),old=(o.seat_ids||[]).length;if(!Number.isInteger(requested)||requested<1||requested>400){notice('Seat quantity must be a whole number from 1 to 400.',true);value.value=String(old);return}if(requested<old&&!window.confirm('Remove '+(old-requested)+' seats from this row? Their stable IDs and seat-specific tags will be removed.')){value.value=String(old);return}checkpoint();const result=SeatCanvasCategories.resizeRow(S.doc,o,requested,uuid);if(!result.ok){notice(result.error,true);value.value=String(old);return}applyRowNumbering(o);S.structureDirty=true;dirty();notice('Row now has '+requested+' seats.')});const note=document.createElement('small');note.textContent='Existing seat IDs are kept when possible.';wrap.append(label,value,note);return wrap}
  const seats=SeatCanvasCategories.descendantSeats(S.doc,o).length;const label=document.createElement('span');label.className='sc-seat-quantity-count';label.textContent='Seats in scope';const count=document.createElement('strong');count.textContent=seats.toLocaleString();wrap.append(label,count);if(!o.type){const button=document.createElement('button');button.type='button';button.className='button';button.textContent='Plan seat quantity…';button.onclick=openFillDialog;wrap.append(button)}return wrap;
}
function zoneControl(section){const zones=S.doc.zones.filter(z=>z.floor_id===section.floor_id);return selectField('Zone','zone_id',section.zone_id||'',zones.map(z=>({value:z.id,label:z.name})),(target,v)=>{target.zone_id=v})}
function splitSelectedRow(){const row=selected();if(!row||row.type!=='row')return;const ids=(row.seat_ids||[]).slice(),seats=ids.map(id=>S.doc.objects.find(x=>x.id===id)).filter(Boolean);if(seats.length<4){notice('A row needs at least four linked seats to split.',true);return}const cut=Math.floor(seats.length/2),firstSeats=seats.slice(0,cut),secondSeats=seats.slice(cut);checkpoint();const next=copy(row);next.id=uuid();next.label=(row.label||'Row')+' B';row.label=(row.label||'Row')+' A';row.seat_ids=firstSeats.map(x=>x.id);next.seat_ids=secondSeats.map(x=>x.id);const setGeometry=(target,items)=>{const xs=items.map(x=>Number(x.geometry.x)||0),ys=items.map(x=>Number(x.geometry.y)||0);target.geometry={...target.geometry,x:Math.min(...xs),y:ys.reduce((a,b)=>a+b,0)/ys.length,width:Math.max(16,Math.max(...xs)-Math.min(...xs)),height:0}};setGeometry(row,firstSeats);setGeometry(next,secondSeats);firstSeats.forEach(seat=>{seat.row_id=row.id});secondSeats.forEach(seat=>{seat.row_id=next.id});row.start_seat_number=Math.min(...firstSeats.map(x=>Number(x.seat_number)||1));next.start_seat_number=Math.min(...secondSeats.map(x=>Number(x.seat_number)||1));S.doc.objects.push(next);S.selected=next.id;S.selectedIds=[next.id];notice('Row split into two linked rows.');dirty()}
function mirrorSelectedRow(){const row=selected();if(!row||row.type!=='row')return;const seats=(row.seat_ids||[]).map(id=>S.doc.objects.find(x=>x.id===id)).filter(Boolean);if(seats.length<2){notice('This row needs at least two linked seats to mirror.',true);return}checkpoint();const center=(Number(row.geometry?.x)||0)+(Number(row.geometry?.width)||0)/2;seats.forEach(seat=>{seat.geometry.x=2*center-Number(seat.geometry.x||0);seat.geometry.rotation=-(Number(seat.geometry.rotation)||0)});seats.sort((a,b)=>a.geometry.x-b.geometry.x);const existingNumbers=seats.map(seat=>Number(seat.seat_number)).filter(Number.isFinite),first=Math.max(1,Number(row.start_seat_number)|| (existingNumbers.length?Math.min(...existingNumbers):1));row.seat_ids=seats.map((seat,index)=>{seat.seat_number=first+index;seat.label=String(first+index);return seat.id});row.numbering_direction='left-to-right';notice('Row mirrored; seat numbering remains left-to-right.');dirty()}
function repeatSelectedRow(){const source=selected();if(!source||source.type!=='row')return;const rawCount=prompt('How many additional copies?','2');if(rawCount===null)return;const count=Math.max(1,Math.min(20,Math.floor(Number(rawCount)||0)));if(!count){notice('Enter a copy count from 1 to 20.',true);return}const rawGap=prompt('Vertical spacing between row centers (px)?','60');if(rawGap===null)return;const gap=Math.max(20,Math.min(500,Number(rawGap)||60));checkpoint();for(let copyIndex=1;copyIndex<=count;copyIndex++){const row=copy(source),newId=uuid(),seatIds=[];row.id=newId;row.label=(source.label||'Row')+' copy '+copyIndex;row.geometry={...row.geometry,y:(Number(source.geometry?.y)||0)+gap*copyIndex};(source.seat_ids||[]).forEach(oldId=>{const original=S.doc.objects.find(x=>x.id===oldId);if(!original)return;const seat=copy(original);seat.id=uuid();seat.row_id=newId;seat.geometry={...seat.geometry,y:(Number(seat.geometry?.y)||0)+gap*copyIndex};seatIds.push(seat.id);S.doc.objects.push(seat)});row.seat_ids=seatIds;S.doc.objects.push(row)}notice(count+' row copy/copies added.');dirty()}
function renderSectionCutoutControls(section){
const g=section.geometry||{},cutouts=Array.isArray(g.cutouts)?g.cutouts:[],wrap=document.createElement('div');
wrap.className='sc-section-cutout-tools';
const heading=document.createElement('strong');heading.textContent='Cut-outs / empty spaces';
const supported=!Array.isArray(g.points)&&!(Number(section.curve)||0)&&!(Number(g.rotation)||0)&&Number(g.width)>0&&Number(g.height)>0;
const addButton=(type,label)=>{
const button=document.createElement('button');button.type='button';button.className='button';button.textContent=label;
button.disabled=!supported||cutouts.length>=50;
button.onclick=()=>{
const slots=[[.06,.06],[.74,.06],[.06,.74],[.74,.74],[.40,.40]];
const size=.2;
const candidateSlot=slots.find(([x,y])=>{
if(cutouts.some(c=>x<c.x+c.width&&x+size>c.x&&y<c.y+c.height&&y+size>c.y))return false;
const candidateGeometry={x:g.x+x*g.width,y:g.y+y*g.height,width:size*g.width,height:size*g.height,rotation:0};
return !S.doc.objects.some(o=>o.type==='seat'&&o.section_id===section.id&&polygonGeometry?.seatFootprintsOverlap(candidateGeometry,o.geometry));
});
if(!candidateSlot){notice('No clear default cut-out position remains. Existing seats or cut-outs occupy the suggested locations.',true);return}
const candidate={id:uuid(),type,x:candidateSlot[0],y:candidateSlot[1],width:size,height:size};
const checked=polygonGeometry?.cutoutsValid?.([...cutouts,candidate])||{ok:false,error:'Cut-out geometry validation is unavailable.'};
if(!checked.ok){notice(checked.error,true);return}
const overlappingSeat=S.doc.objects.find(o=>o.type==='seat'&&o.section_id===section.id&&polygonGeometry?.seatFootprintIntersectsCutout(o.geometry,candidate,g));
if(overlappingSeat){notice('This empty space would cover an existing seat. Move or delete that seat before adding the cut-out.',true);return}
checkpoint();g.cutouts=[...cutouts,candidate];dirty();
};
return button;
};
wrap.append(heading,addButton('rect','＋ Add rectangle'),addButton('round','＋ Add round'));
if(!supported){
const hint=document.createElement('p');hint.className='description';hint.textContent='Cut-outs currently require a straight, unrotated rectangular section. Polygon, curved and rotated section cut-outs are not enabled yet.';wrap.append(hint);
}
if(cutouts.length){
const list=document.createElement('div');list.className='sc-section-cutout-list';
cutouts.forEach((cutout,index)=>{
const item=document.createElement('div');item.className='sc-section-cutout-item';
const label=document.createElement('strong');label.textContent=(index+1)+'. '+(cutout.type==='round'?'Round':'Rectangle')+' empty space';
const controls=document.createElement('div');controls.className='sc-section-cutout-fields';
['x','y','width','height'].forEach(key=>{
const fieldWrap=document.createElement('label');fieldWrap.textContent=key.toUpperCase();
const input=document.createElement('input');input.type='number';input.min=key==='width'||key==='height'?'0.01':'0';input.max='1';input.step='0.01';input.value=String(cutout[key]);input.setAttribute('aria-label','Cut-out '+(index+1)+' '+key);
input.addEventListener('change',()=>{
const candidate={...cutout,[key]:Number(input.value)};
const next=cutouts.map(existing=>existing.id===cutout.id?candidate:existing);
const checked=polygonGeometry?.cutoutsValid?.(next)||{ok:false,error:'Cut-out geometry validation is unavailable.'};
if(!checked.ok){notice(checked.error,true);input.value=String(cutout[key]);return}
const overlappingSeat=S.doc.objects.find(o=>o.type==='seat'&&o.section_id===section.id&&polygonGeometry?.seatFootprintIntersectsCutout(o.geometry,candidate,g));
if(overlappingSeat){notice('This cut-out would cover an existing seat. Move or delete that seat first.',true);input.value=String(cutout[key]);return}
checkpoint();Object.assign(cutout,candidate);dirty();render();
});
fieldWrap.append(input);controls.append(fieldWrap);
});
const remove=document.createElement('button');remove.type='button';remove.className='button-link-delete';remove.textContent='Remove';remove.onclick=()=>{
checkpoint();g.cutouts=cutouts.filter(c=>c.id!==cutout.id);if(!g.cutouts.length)delete g.cutouts;dirty();
};
item.append(label,controls,remove);list.append(item);
});
wrap.append(list);
}
return wrap;
}
function sectionCurveControl(section){
const wrap=document.createElement('div');wrap.className='sc-field sc-section-curve';
const label=document.createElement('label');label.textContent='Boundary curve (-100 to 100)';
const range=document.createElement('input');range.type='range';range.min='-100';range.max='100';range.step='1';range.value=String(Number(section.curve)||0);range.disabled=Array.isArray(section.geometry?.points)||(Array.isArray(section.geometry?.cutouts)&&section.geometry.cutouts.length>0);if(range.disabled)range.title=Array.isArray(section.geometry?.points)?'Custom polygon outlines use Edit points; the curve slider is for rectangular sections.':'Remove section cut-outs before curving the boundary.';
const value=document.createElement('output');value.className='sc-range-value';value.textContent=range.disabled?(Array.isArray(section.geometry?.points)?'Custom polygon':'Cut-outs active'):String(Number(section.curve)||0);
let checkpointed=false;
range.addEventListener('input',()=>{
if(!checkpointed){checkpoint();checkpointed=true}
section.curve=Number(range.value);value.textContent=String(section.curve);render(true);
});
range.addEventListener('change',()=>{
if(checkpointed){checkpointed=false;dirty()}
});
wrap.append(label,range,value);return wrap;
}
function section3DRecord(section,create=false){
const list=S.doc.pluginExtensions?.sections3D;
const found=Array.isArray(list)?list.find(x=>x.sectionId===section.id):null;
if(found||!create)return found||{sectionId:section.id,tier:0,slopePreset:'flat',slopeDegrees:0};
S.doc.pluginExtensions=S.doc.pluginExtensions||{};S.doc.pluginExtensions.sections3D=Array.isArray(S.doc.pluginExtensions.sections3D)?S.doc.pluginExtensions.sections3D:[];
const record={sectionId:section.id,tier:0,slopePreset:'flat',slopeDegrees:0};S.doc.pluginExtensions.sections3D.push(record);return record;
}
function section3DField(label,section,key,value,kind='number',opts={}){
const wrap=document.createElement('div');wrap.className='sc-field';const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type=kind;input.value=value??'';
if(kind==='number'){input.step='any';if(opts.min!==undefined)input.min=opts.min;if(opts.max!==undefined)input.max=opts.max}
input.addEventListener('change',()=>{const n=Number(input.value);if(kind==='number'&&(!Number.isFinite(n)||(opts.min!==undefined&&n<opts.min)||(opts.max!==undefined&&n>opts.max))){notice(label+' is outside the allowed range.',true);input.value=value??0;return}checkpoint();const rec=section3DRecord(section,true);rec[key]=kind==='number'?n:input.value;dirty()});wrap.append(l,input);return wrap;
}
function section3DPresetField(section,record){
const options=[{value:'flat',label:'Flat (0°)'},{value:'gentle',label:'Gentle (8°)'},{value:'stadium',label:'Stadium (22°)'},{value:'steep',label:'Steep (30°)'}];
const wrap=selectField('Slope preset','slopePreset',record.slopePreset||'flat',options,(target,value)=>{
const rec=section3DRecord(target,true),degrees={flat:0,gentle:8,stadium:22,steep:30};rec.slopePreset=value;rec.slopeDegrees=degrees[value];
});
return wrap;
}
function renderInspector(){const o=selected(),el=$('sc-inspector-fields');el.innerHTML='';const count=(S.selectedIds.length|| (o?1:0));$('sc-selection-type').textContent=count>1?count+' items selected':o?(o.type||'Section'):'Nothing selected';$('sc-duplicate').disabled=!o||count>1;$('sc-delete').disabled=!o||count>1;if(count>1){el.textContent='Multiple items selected. Drag any selected item to move the group; select one item to edit its properties.';return}if(!o){el.textContent='Select an object on the canvas to edit its properties.';return}
const selectedZone=S.doc.zones.some(z=>z.id===o.id);
if(selectedZone){
  $('sc-selection-type').textContent='Zone';$('sc-duplicate').disabled=true;$('sc-delete').disabled=true;
  el.append(field('Zone name','name',o.name),categoryControl(o),seatStyleControl(o),seatQuantityControl(o));
  const hint=document.createElement('p');hint.className='description';hint.textContent='Zone categories are inherited by seats without a more specific category. Use Apply to seats to replace existing seat overrides.';el.append(hint);return;
}

if(!o.type){
el.append(field('Section name','name',o.name),zoneControl(o),categoryControl(o),seatStyleControl(o),seatQuantityControl(o));el.append(sectionCurveControl(o),renderSectionCutoutControls(o));
const spatial=document.createElement('div');spatial.className='sc-inspector-group';const spatialTitle=document.createElement('strong');spatialTitle.textContent='3D height & seating slope';spatial.append(spatialTitle);
const settings=section3DRecord(o,false);
spatial.append(section3DPresetField(o,settings),section3DField('Seating slope (°)',o,'slopeDegrees',settings.slopeDegrees??0,'number',{min:0,max:45}),selectField('Tier','tier',String(settings.tier??0),[{value:'0',label:'Floor level'},{value:'1',label:'1 tier'},{value:'2',label:'2 tiers'},{value:'3',label:'3 tiers'}],(target,value)=>{section3DRecord(target,true).tier=Number(value)}),section3DField('Front elevation (m)',o,'frontElevationM',settings.frontElevationM??'','number',{min:0}));
const automatic=document.createElement('button');automatic.type='button';automatic.className='button';automatic.textContent='Use automatic height';automatic.title='Clear the explicit elevation so the 3D builder can derive it from tier and slope';automatic.onclick=()=>{checkpoint();const rec=section3DRecord(o,true);delete rec.frontElevationM;dirty()};spatial.append(automatic);el.append(spatial);
const geometry=document.createElement('div');geometry.className='sc-field-grid';['x','y','width','height','rotation'].forEach(k=>{const control=field(k.toUpperCase(),k,o.geometry?.[k]??0,'number');if(k==='rotation'&&Array.isArray(o.geometry?.cutouts)&&o.geometry.cutouts.length){const input=control.querySelector('input');if(input)input.disabled=true;control.title='Remove section cut-outs before rotating this section.'}geometry.append(control)});el.append(geometry);const fill=document.createElement('button');fill.type='button';fill.className='button';fill.textContent='Fill / plan seats…';fill.onclick=openFillDialog;const divide=document.createElement('button');divide.type='button';divide.className='button';divide.textContent='Divide with aisles…';divide.title='Split this rectangular section into 2–60 sections separated by aisles';divide.onclick=divideSectionWithAisles;const fillRow=document.createElement('div');fillRow.className='sc-polygon-edit-tools';fillRow.append(fill,divide);el.append(fillRow);if(Array.isArray(o.geometry?.points)){const tools=document.createElement('div');tools.className='sc-polygon-edit-tools';const add=document.createElement('button');add.type='button';add.className='button';add.textContent='＋ Insert vertex';add.onclick=insertPolygonVertex;const del=document.createElement('button');del.type='button';del.className='button';del.textContent='− Delete vertex';del.disabled=o.geometry.points.length<=3;del.onclick=deletePolygonVertex;const hint=document.createElement('p');hint.className='description';hint.textContent='Drag a vertex handle to reshape this section. Select a vertex, then delete it; insert adds a point at the midpoint of the longest edge.';tools.append(add,del,hint);el.append(tools)}return}
el.append(field('Label','label',o.label));
if(!['row','seat','table','general_admission','booth'].includes(o.type))el.append(categoryControl(o));
if(o.type==='row'){const seats=(o.seat_ids||[]).map(id=>S.doc.objects.find(x=>x.id===id)).filter(Boolean);el.append(categoryControl(o),seatStyleControl(o),seatQuantityControl(o),propertyField('Row prefix','number_prefix',o.number_prefix||'','text',{maxLength:12,apply:(target,v)=>{target.number_prefix=v;applyRowNumbering(target)}}),propertyField('First seat number','start_seat_number',o.start_seat_number??(Number(seats[0]?.seat_number)||1),'number',{min:1,apply:(target,v)=>{target.start_seat_number=v;applyRowNumbering(target)}}),selectField('Seat sequence','seat_sequence',o.seat_sequence||'sequential',[{value:'sequential',label:'1, 2, 3…'},{value:'odd',label:'Odd numbers'},{value:'even',label:'Even numbers'},{value:'roman',label:'Roman numerals'},{value:'letters',label:'Letters'}],(target,v)=>{target.seat_sequence=v;applyRowNumbering(target)}),selectField('Numbering direction','numbering_direction',o.numbering_direction||'left-to-right',[{value:'left-to-right',label:'Left to right'},{value:'right-to-left',label:'Right to left'}],(target,v)=>{target.numbering_direction=v;applyRowNumbering(target)}));const rowTools=document.createElement('div');rowTools.className='sc-polygon-edit-tools';const repeat=document.createElement('button');repeat.type='button';repeat.className='button';repeat.textContent='Repeat row…';repeat.onclick=repeatSelectedRow;const mirror=document.createElement('button');mirror.type='button';mirror.className='button';mirror.textContent='Mirror row';mirror.onclick=mirrorSelectedRow;const split=document.createElement('button');split.type='button';split.className='button';split.textContent='Split row';split.onclick=splitSelectedRow;rowTools.append(repeat,mirror,split);el.append(rowTools);const note=document.createElement('p');note.className='description';note.textContent=seats.length+' linked seats. Category and numbering changes are applied to the linked seats.';el.append(note)}
else if(o.type==='seat'){el.append(categoryControl(o),seatStyleControl(o),seatQuantityControl(o),propertyField('Seat number','seat_number',o.seat_number??o.label??1,'number',{min:1,apply:(target,v)=>{target.seat_number=v;target.label=String(v)}}),propertyField('Accessibility tag','accessibility_tag',o.accessibility_tag||'','text',{maxLength:80}))}
else if(o.type==='table'){el.append(categoryControl(o),selectField('Booking mode','booking_mode',o.booking_mode||'whole-table',[{value:'whole-table',label:'Whole table'},{value:'individual-chairs',label:'Individual chairs'},{value:'flexible-party',label:'Flexible party'}]),selectField('Entrance side','entrance_side',o.entrance_side||'front',[{value:'front',label:'Front'},{value:'left',label:'Left'},{value:'right',label:'Right'},{value:'back',label:'Back'}]),propertyField('Buyer note','buyer_note',o.buyer_note||'','text',{maxLength:160}))}
else if(o.type==='general_admission'){el.append(categoryControl(o),propertyField('Total capacity','capacity',o.capacity??100,'number',{min:1,apply:(target,v)=>{target.capacity=v;target.accessible_capacity=Math.min(Number(target.accessible_capacity)||0,v);target.max_per_order=Math.min(Number(target.max_per_order)||v,v);target.min_per_order=Math.min(Number(target.min_per_order)||1,target.max_per_order)}}),propertyField('Accessible capacity','accessible_capacity',o.accessible_capacity??0,'number',{min:0,max:o.capacity??100}),propertyField('Minimum party size','min_per_order',o.min_per_order??1,'number',{min:1,max:o.capacity??100}),propertyField('Maximum party size','max_per_order',o.max_per_order??o.capacity??100,'number',{min:1,max:o.capacity??100}),propertyField('Entry label','entry_label',o.entry_label||'','text',{maxLength:80}),(()=>{const note=document.createElement('p');note.className='description';note.textContent='Capacity is the design-time limit. Live availability and temporary holds belong to the inventory service.';return note})())}
else if(o.type==='booth'){el.append(categoryControl(o),selectField('Booth layout','booth_layout',o.booth_layout||'inline',[{value:'inline',label:'Inline'},{value:'corner',label:'Corner'},{value:'peninsula',label:'Peninsula'},{value:'island',label:'Island'}]),propertyField('Open sides','open_sides',o.open_sides??1,'number',{min:1,max:4}),selectField('Name visibility','name_visibility',o.name_visibility||'buyer',[{value:'buyer',label:'Buyer and editor'},{value:'editor',label:'Editor only'}]),propertyField('Buyer note','buyer_note',o.buyer_note||'','text',{maxLength:160}))}
else if(o.type==='aisle'){el.append(propertyField('Aisle width (px)','aisle_width',o.aisle_width??o.geometry?.height??20,'number',{min:1,apply:(target,v)=>{target.aisle_width=v;target.geometry.height=v}}))}
else if(o.type==='stage'||o.type==='shape'){o.style=o.style||{};if(o.type==='shape')el.append(propertyField('3D height (m)','heightM',o.style.heightM||0.3,'number',{min:0.02,max:20,apply:(target,v)=>{target.style=target.style||{};target.style.heightM=v}}));el.append(propertyField('Fill color','fill',o.style.fill||'#dbe5f0','color',{apply:(target,v)=>{target.style=target.style||{};target.style.fill=v}}),propertyField('Outline color','stroke',o.style.stroke||'#71839a','color',{apply:(target,v)=>{target.style=target.style||{};target.style.stroke=v}}))}
else if(o.type==='label'){el.append(propertyField('Text','label',o.label||'','text',{maxLength:190}))}
else if(o.type==='entrance'){el.append(selectField('Entrance type','entrance_type',o.entrance_type||'gate',[{value:'gate',label:'Gate'},{value:'door',label:'Door'},{value:'accessible',label:'Accessible entrance'}]),propertyField('Public label','public_label',o.public_label||'','text',{maxLength:80}))}
if(o.type==='wayfinding'){el.append(selectField('Wayfinding type','wayfinding_type',o.wayfinding_type||'gate',[{value:'gate',label:'Gate'},{value:'step_free_route',label:'Step-free route'},{value:'exit',label:'Exit'},{value:'stairs',label:'Stairs'},{value:'lift',label:'Lift'},{value:'toilet',label:'Toilet'},{value:'other',label:'Other'}],(target,value)=>{target.wayfinding_type=value}),propertyField('Map label','label',o.label||'Wayfinding','text',{maxLength:80}))}
if(o.geometry){const grid=document.createElement('div');grid.className='sc-field-grid';['x','y','width','height','rotation'].forEach(k=>grid.append(field(k.toUpperCase(),k,o.geometry[k]??0,'number')));el.append(grid)}
}function tool(t){
if(t==='select_similar'){selectSimilar();return}
if(t==='paint_category'&&!S.activeCategoryId){
const cats=Array.isArray(S.doc?.metadata?.categories)?S.doc.metadata.categories:[];
if(!cats.length){notice('Create a category first, then activate Paint category.',true);manageCategories();return}
const n=Number(prompt('Choose category to paint:\n'+cats.map((c,i)=>(i+1)+'. '+c.name).join('\\n'),'1'))-1;
if(!cats[n])return;S.activeCategoryId=cats[n].id;
}
if(t==='paint_seat_type'){
const choices=[['wheelchair','Wheelchair space'],['companion','Companion seat'],['aisle_transfer','Aisle transfer'],['limited_view','Limited view'],['premium','Premium'],['standard','Standard']];
const answer=prompt('Seat type to paint:\n'+choices.map((c,i)=>(i+1)+'. '+c[1]).join('\\n'),'1');
if(answer===null)return;
const n=Number(answer)-1;if(!choices[n]){notice('Choose a valid seat type number.',true);return}
S.activeSeatType=choices[n][0];
}
if(t==='wayfinding'){
const choices=[['gate','Gate'],['step_free_route','Step-free route'],['exit','Exit'],['stairs','Stairs'],['lift','Lift'],['toilet','Toilet'],['other','Other sign']];
const answer=prompt('Wayfinding marker type:\n'+choices.map((c,i)=>(i+1)+'. '+c[1]).join('\\n'),'1');
if(answer===null)return;const n=Number(answer)-1;if(!choices[n]){notice('Choose a valid wayfinding type number.',true);return}
S.activeWayfindingType=choices[n][0];
}
S.tool=t;
document.querySelectorAll('.sc-tool').forEach(b=>{const on=b.dataset.tool===t;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on))});
$('sc-tool-hint').textContent=({
select:'Select, move, resize and rotate items. Drag empty canvas to marquee-select; Shift-click adds or removes items.',
seat_select:'Click an individual seat or table chair without selecting its parent row or table.',
select_similar:'Select all items matching the selected item type and, when present, its ticket category.',
brush_select:'Drag a rectangle across the canvas to brush-select overlapping objects and seats.',
pan:'Drag to pan the canvas.',
section:'Drag to draw a rectangular section.',
polygon:'Click points; double-click to finish a polygon section.',
edit_points:'Select a polygon section, then drag its vertex handles. Use the inspector to insert or delete vertices.',
row:'Drag to draw a row; drag length controls the number of linked seats.',
seat:'Click to place a single seat.',
table:'Drag to size a table and place its linked chairs.',
booth:'Drag to size a bookable booth area.',
general_admission:'Drag to size a capacity-limited General Admission area.',
aisle:'Drag to size an aisle; adjust its dimensions in the inspector.',
entrance:'Drag to size an entrance marker.',
wayfinding:S.activeWayfindingType==='step_free_route'?'Drag to draw a step-free route.':'Click to place a '+(S.activeWayfindingType||'wayfinding')+' marker.',
focal_point:'Click the chart to set the shared 2D/3D focal point.',
paint_category:'Drag across seats, rows, tables, sections or GA areas to apply the selected ticket category.',
paint_seat_type:'Drag across seats or linked rows/tables to apply the selected accessibility/view tag.',
stage:'Drag to draw a stage or fixture.',
label:'Click to place a text label.'
})[t]||''
}
function seatAttributeMap(){S.doc.pluginExtensions=S.doc.pluginExtensions||{};S.doc.pluginExtensions.seatAttributes=S.doc.pluginExtensions.seatAttributes||{};return S.doc.pluginExtensions.seatAttributes}
function seatAttributes(id){return S.doc?.pluginExtensions?.seatAttributes?.[id]||{}}
function selectSimilar(source=selected()){
if(!source){notice('Select an item first, then use Select similar (M).',true);tool('select');return}
const kind=source.type||'section',category=source.category_id||null;
const all=[...S.doc.sections,...objects()];
const matches=all.filter(item=>(item.type||'section')===kind&&(!category||item.category_id===category));
S.selectedIds=matches.map(item=>item.id);S.selected=matches[matches.length-1]?.id||null;
tool('select');notice('Selected '+matches.length+' matching '+kind+(category?' item(s) in the same category.':' item(s).'));render();
}
function hitSeat(p){
const q=world(p),list=objects().filter(o=>o.type==='seat').slice().reverse();
for(const seat of list){const g=seat.geometry||{},w=Number(g.width)||16,h=Number(g.height)||16,cx=(Number(g.x)||0)+w/2,cy=(Number(g.y)||0)+h/2,a=-(Number(g.rotation)||0)*Math.PI/180,l=rotatePoint(q,cx,cy,a);if(l.x>=Number(g.x)&&l.x<=Number(g.x)+w&&l.y>=Number(g.y)&&l.y<=Number(g.y)+h)return seat}
return null;
}
function selectionRectHits(item,rect){
const b=transformBounds(item);return b.x<=rect.x2&&b.x+b.width>=rect.x1&&b.y<=rect.y2&&b.y+b.height>=rect.y1;
}
function selectBrushRect(start,end){
const a=world(start),b=world(end),rect={x1:Math.min(a.x,b.x),x2:Math.max(a.x,b.x),y1:Math.min(a.y,b.y),y2:Math.max(a.y,b.y)};
const selectedItems=[...S.doc.sections,...objects()].filter(item=>selectionRectHits(item,{...rect}));
S.selectedIds=selectedItems.map(item=>item.id);S.selected=selectedItems[selectedItems.length-1]?.id||null;tool('select');notice('Brush-selected '+selectedItems.length+' item(s).');render();
}
function seatIdsForTarget(target){
if(!target)return[];
if(target.type==='seat')return[target.id];
if(target.type==='row'||target.type==='table')return(target.seat_ids||[]).filter(id=>S.doc.objects.some(o=>o.id===id&&o.type==='seat'));
if(!target.type){return S.doc.objects.filter(o=>o.type==='seat'&&o.section_id===target.id).map(o=>o.id)}
return[];
}
function paintCategoryAt(p,drag){
const target=hit(p);if(!target||!S.activeCategoryId)return false;
const targets=[target];
if(target.type==='row'||target.type==='table')(target.seat_ids||[]).forEach(id=>{const seat=S.doc.objects.find(o=>o.id===id);if(seat)targets.push(seat)});
if(!target.type){S.doc.objects.filter(o=>o.type==='seat'&&o.section_id===target.id).forEach(seat=>targets.push(seat))}
const changed=targets.filter(item=>item.category_id!==S.activeCategoryId&&!drag.changed.has(item.id));
if(!changed.length)return false;
if(!drag.checkpointed){checkpoint();drag.checkpointed=true}
changed.forEach(item=>{item.category_id=S.activeCategoryId;drag.changed.add(item.id)});
S.dirty=true;return true;
}
function paintSeatTypeAt(p,drag){
const target=hitSeat(p)||hit(p);if(!target)return false;
const ids=seatIdsForTarget(target);if(!ids.length)return false;
const attributes=S.doc.pluginExtensions?.seatAttributes||{},changed=[];
ids.forEach(id=>{
if(drag.changed.has(id))return;
const current=attributes[id]||{types:['standard'],aisle:false,viewFromSeatUrl:null};
const types=Array.isArray(current.types)?current.types.slice():['standard'];
const has=types.includes(S.activeSeatType),next=has?types.filter(v=>v!==S.activeSeatType):[...types.filter(v=>v!=='standard'),S.activeSeatType];
if(!next.length)next.push('standard');
if(JSON.stringify(next)===JSON.stringify(types))return;
changed.push({id,types:next,aisle:S.activeSeatType==='aisle_transfer'?true:!!current.aisle,viewFromSeatUrl:current.viewFromSeatUrl??null});
});
if(!changed.length)return false;
if(!drag.checkpointed){checkpoint();drag.checkpointed=true}
const writableAttributes=seatAttributeMap();
changed.forEach(entry=>{
writableAttributes[entry.id]={types:entry.types,aisle:entry.aisle,viewFromSeatUrl:entry.viewFromSeatUrl};
const seat=S.doc.objects.find(o=>o.id===entry.id);if(seat)seat.accessible=entry.types.some(v=>['wheelchair','companion','aisle_transfer'].includes(v));
drag.changed.add(entry.id);
});
S.dirty=true;return true;
}
function setFocalPoint(p){
const f=world(p);checkpoint();S.doc.pluginExtensions=S.doc.pluginExtensions||{};
S.doc.pluginExtensions.focalPoint={x:f.x,y:f.y,z:0};tool('select');notice('Focal point updated. Seating and the future 3D renderer can use this shared anchor.');dirty();
}
function createWayfinding(start,end=null){
const f=floor();if(!f){notice('Add a floor before placing wayfinding.',true);return}
let a=world(start),b=end?world(end):{x:a.x+36,y:a.y+36};if(!end){const slot=findOpenCanvasPosition(a,{width:36,height:36},16);a={x:slot.x,y:slot.y};b={x:a.x+36,y:a.y+36}}const isRoute=S.activeWayfindingType==='step_free_route';
const minX=Math.min(a.x,b.x),minY=Math.min(a.y,b.y),width=Math.max(1,Math.abs(b.x-a.x)),height=Math.max(1,Math.abs(b.y-a.y));
const labels={gate:'Gate',step_free_route:'Step-free route',exit:'Exit',stairs:'Stairs',lift:'Lift',toilet:'Toilet',other:'Wayfinding'};
checkpoint();const object={id:uuid(),type:'wayfinding',wayfinding_type:S.activeWayfindingType,label:labels[S.activeWayfindingType]||'Wayfinding',floor_id:f.id,geometry:{x:minX,y:minY,width,height,rotation:0}};
if(isRoute)object.geometry.points=[a,b];
S.doc.objects.push(object);S.selected=object.id;S.selectedIds=[object.id];tool('select');dirty();
}

function addFloor(){checkpoint();const id=uuid();S.doc.floors.push({id,name:'Floor '+(S.doc.floors.length+1)});S.doc.zones.push({id:uuid(),name:'Main zone',floor_id:id});S.floor=id;dirty()}
function manageFloorZone(){
const f=floor();if(!f){notice('Create a floor first.',true);return}
const action=prompt('Manage current floor: type rename-floor, add-zone, rename-zone, delete-zone, or delete-floor','rename-floor');if(!action)return;
if(action==='rename-floor'){const name=prompt('Floor name',f.name);if(name&&name.trim()){checkpoint();f.name=name.trim().slice(0,190);dirty();}}
else if(action==='add-zone'){const name=prompt('New zone name','New zone');if(name&&name.trim()){checkpoint();S.doc.zones.push({id:uuid(),name:name.trim().slice(0,190),floor_id:f.id});dirty();}}
else if(action==='rename-zone'||action==='delete-zone'){
const zones=S.doc.zones.filter(z=>z.floor_id===f.id);if(!zones.length){notice('This floor has no zones.',true);return}
const choices=zones.map((z,i)=>(i+1)+'. '+z.name).join('\n');const index=Number(prompt('Enter zone number:\n'+choices,'1'))-1;const z=zones[index];if(!z)return;
if(action==='rename-zone'){const name=prompt('Zone name',z.name);if(name&&name.trim()){checkpoint();z.name=name.trim().slice(0,190);dirty();}}
else{if(S.doc.sections.some(s=>s.zone_id===z.id)){notice('This zone contains sections. Reassign or remove those sections before deleting it.',true);return}if(!confirm('Delete zone "'+z.name+'"?'))return;checkpoint();S.doc.zones=S.doc.zones.filter(x=>x.id!==z.id);dirty();}
}
else if(action==='delete-floor'){
const hasContent=S.doc.sections.some(x=>x.floor_id===f.id)||S.doc.objects.some(x=>x.floor_id===f.id);const zones=S.doc.zones.filter(x=>x.floor_id===f.id);
if(hasContent){notice('This floor contains sections or objects. Move or delete them before deleting the floor.',true);return}
if(S.doc.floors.length<2){notice('A chart must keep at least one floor.',true);return}
if(!confirm('Delete floor "'+f.name+'" and its '+zones.length+' zone(s)?'))return;
checkpoint();S.doc.floors=S.doc.floors.filter(x=>x.id!==f.id);S.doc.zones=S.doc.zones.filter(x=>x.floor_id!==f.id);S.floor=S.doc.floors[0].id;S.selected=null;dirty();
}else{notice('Unknown action. Use rename-floor, add-zone, rename-zone, delete-zone, or delete-floor.',true)}
}
function hit(p){
const q=world(p),insideBox=g=>{const cx=(Number(g.x)||0)+(Number(g.width)||0)/2,cy=(Number(g.y)||0)+(Number(g.height)||0)/2,a=-(Number(g.rotation)||0)*Math.PI/180,l=rotatePoint(q,cx,cy,a);return l.x>=(Number(g.x)||0)&&l.x<=(Number(g.x)||0)+(Number(g.width)||0)&&l.y>=(Number(g.y)||0)&&l.y<=(Number(g.y)||0)+(Number(g.height)||0)};
for(const o of objects().slice().reverse()){
const g=o.geometry||{};
if(o.type==='row'){
const angle=(Number(g.rotation)||0)*Math.PI/180,a={x:Number(g.x)||0,y:Number(g.y)||0},b={x:a.x+(Number(g.width)||0)*Math.cos(angle),y:a.y+(Number(g.width)||0)*Math.sin(angle)},dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy,t=length?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/length)):0;
if(Math.hypot(q.x-(a.x+t*dx),q.y-(a.y+t*dy))<18)return o;
for(const id of o.seat_ids||[]){const seat=S.doc.objects.find(x=>x.id===id);if(seat&&Math.hypot(q.x-(Number(seat.geometry.x)+Number(seat.geometry.width||16)/2),q.y-(Number(seat.geometry.y)+Number(seat.geometry.height||16)/2))<16)return seat}
continue;
}
if(g.width&&insideBox(g))return o;
}
for(const section of S.doc.sections.slice().reverse()){
const g=section.geometry||{};if(section.floor_id!==floor()?.id)continue;
if(Array.isArray(g.cutouts)&&g.cutouts.some(c=>polygonGeometry?.pointInSectionCutout(q.x,q.y,c,g)))continue;
const boundary=sectionBoundaryPoints(section);
if(boundary&&polygonGeometry?.containsPoint){if(polygonGeometry.containsPoint(q.x,q.y,boundary))return section}
else if(Array.isArray(g.points)&&g.points.length>=3){let inside=false;for(let i=0,j=g.points.length-1;i<g.points.length;j=i++){const a=g.points[i],b=g.points[j];if(((a.y>q.y)!==(b.y>q.y))&&(q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x))inside=!inside}if(inside)return section}
else if(g.width&&insideBox(g))return section;
}
return null;
}

function selectedPolygon(){const o=selected();return o&&(!o.type||o.type==='shape')&&Array.isArray(o.geometry?.points)?o:null}
function polygonVertexAt(p){const o=selectedPolygon();if(!o)return -1;let best=-1,dist=12; o.geometry.points.forEach((pt,i)=>{const q=screen(pt),d=Math.hypot(q.x-p.x,q.y-p.y);if(d<dist){dist=d;best=i}});return best}
function updatePolygonBounds(o){const pts=o.geometry.points,xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);o.geometry.x=Math.min(...xs);o.geometry.y=Math.min(...ys);o.geometry.width=Math.max(...xs)-o.geometry.x;o.geometry.height=Math.max(...ys)-o.geometry.y}
function insertPolygonVertex(){const o=selectedPolygon();if(!o)return;const pts=o.geometry.points;if(pts.length<3)return;let best=0,longest=-1;pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length],d=Math.hypot(b.x-a.x,b.y-a.y);if(d>longest){longest=d;best=i}});const a=pts[best],b=pts[(best+1)%pts.length];checkpoint();pts.splice(best+1,0,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});S.vertexIndex=best+1;updatePolygonBounds(o);dirty()}
function deletePolygonVertex(){const o=selectedPolygon();if(!o)return;if(o.geometry.points.length<=3){notice('A polygon section must keep at least three vertices.',true);return}const i=Number.isInteger(S.vertexIndex)?S.vertexIndex:o.geometry.points.length-1;checkpoint();o.geometry.points.splice(i,1);S.vertexIndex=null;updatePolygonBounds(o);dirty()}
function finishPolygon(){if(S.polygonPoints.length<3){notice('A polygon section needs at least three points.',true);S.polygonPoints=[];return}const f=floor(),points=S.polygonPoints.map(p=>world(p));const xs=points.map(p=>p.x),ys=points.map(p=>p.y);const z=S.doc.zones.find(x=>x.floor_id===f.id);checkpoint();const s={id:uuid(),name:'Section '+(S.doc.sections.length+1),floor_id:f.id,zone_id:z?.id,geometry:{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys),rotation:0,points}};S.doc.sections.push(s);S.selected=s.id;S.selectedIds=[s.id];S.polygonPoints=[];dirty()}
function drawRow(start,end){
const f=floor();if(!f){notice('Add a floor before drawing a row.',true);return}
let a=world(start),b=world(end);if(Math.hypot(end.x-start.x,end.y-start.y)<3){const arranged=findOpenCanvasPosition({x:a.x-12,y:a.y-12},{width:240,height:24},32);a={x:arranged.x+12,y:arranged.y+12};b={x:a.x+224,y:a.y}}const layout=interaction?.rowLayout(a,b,32,80);
if(!layout?.ok){notice('Could not create a row from this drag.',true);return}
const section=S.doc.sections.find(x=>x.id===S.selected&&x.floor_id===f.id)||S.doc.sections.find(x=>x.floor_id===f.id),rowId=uuid(),seatIds=[];
checkpoint();
layout.seats.forEach((geometry,index)=>{const id=uuid();seatIds.push(id);const seat={id,type:'seat',label:String(index+1),seat_number:index+1,row_id:rowId,section_id:section?.id,floor_id:f.id,geometry,style:{fill:'#536dfe'}};if(section?.category_id)seat.category_id=section.category_id;S.doc.objects.push(seat)});
const row={id:rowId,type:'row',label:'Row '+(S.doc.objects.filter(x=>x.type==='row').length+1),seat_ids:seatIds,section_id:section?.id,floor_id:f.id,numbering_direction:'left-to-right',start_seat_number:1,geometry:{x:layout.start.x,y:layout.start.y,width:layout.length,height:0,rotation:layout.angle*180/Math.PI}};
if(section?.category_id)row.category_id=section.category_id;S.doc.objects.push(row);S.selected=rowId;S.selectedIds=[rowId];dirty();
}
function sectionBoundaryWorld(section){
const g=section.geometry||{};
let boundary=sectionBoundaryPoints(section);
if(!boundary||boundary.length<3){
const x=Number(g.x)||0,y=Number(g.y)||0,w=Math.max(1,Number(g.width)||1),h=Math.max(1,Number(g.height)||1),cx=x+w/2,cy=y+h/2,angle=(Number(g.rotation)||0)*Math.PI/180;
boundary=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}].map(point=>rotatePoint(point,cx,cy,angle));
}
const points=boundary.filter(point=>Number.isFinite(Number(point.x))&&Number.isFinite(Number(point.y))).map(point=>({x:Number(point.x),y:Number(point.y)}));
return points.length>=3?points:null;
}
function centreOrder(c){const out=[];if(!c)return out;let lo=Math.floor((c-1)/2),hi=lo+1;out.push(lo);while(out.length<c){if(hi<c)out.push(hi);hi++;if(out.length<c&&lo>0)out.push(--lo)}return out.slice(0,c)}
function fillOptions(){return{seatSize:16,target:Math.max(0,Math.floor(Number($('sc-fill-target')?.value)||0)),rowMode:$('sc-fill-rowmode')?.value==='exact'?'exact':'auto',rows:Math.max(1,Math.floor(Number($('sc-fill-rows')?.value)||1)),seatSpacing:Math.max(16,Math.min(120,Number($('sc-fill-seatpitch')?.value)||32)),rowSpacing:Math.max(24,Math.min(200,Number($('sc-fill-rowpitch')?.value)||44)),rowLabelMode:$('sc-fill-rowlabelmode')?.value||'letters',sequence:$('sc-fill-seqt')?.value||'sequential',direction:$('sc-fill-dir')?.value||'left-to-right',skipIO:!!$('sc-fill-skipio')?.checked,layout:$('sc-fill-layout')?.value||'straight',bow:Number($('sc-fill-bow')?.value)}}
function planSectionLayout(points,options,section){
 if(!seatingHelper||!studioLayout)return {ok:false,error:'The seating planner is unavailable.'};
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);
 if(!Number.isFinite(width*height)||(width/options.seatSpacing+1)*(height/options.rowSpacing+1)>40000)
  return {ok:false,error:'This section is too large for the interactive planner. Divide it into smaller sections.'};
 const bow=options.layout==='bowed'?options.bow:0,baseInset=Math.min(30,Math.max(12,height*.15));
 if(bow&&options.seatSpacing<24)return {ok:false,error:'Bowed rows need a seat pitch of at least 24 chart units.'};
 const plan=seatingHelper.planSeating(points,{target:options.target,rowMode:options.rowMode,rows:options.rows,seatSpacing:options.seatSpacing,rowSpacing:options.rowSpacing,seatSize:options.seatSize,
  ...(bow?{inset:studioLayout.bowInset(points,bow,baseInset)}:{})});
 if(!plan.ok)return plan;
 if(!bow&&Array.isArray(section.geometry?.cutouts)&&plan.rows.some(row=>row.seats.some(seat=>
  section.geometry.cutouts.some(hole=>polygonGeometry?.seatFootprintIntersectsCutout(
   {x:seat.x-options.seatSize/2,y:seat.y-options.seatSize/2,width:options.seatSize,height:options.seatSize},hole,section.geometry)))))
  return {ok:false,error:'The layout crosses a cut-out. Adjust the pitch or section before filling.'};
 const result=bow?studioLayout.bowRows(plan,points,bow,options.seatSize,section.geometry):plan;
 if(result.ok&&S.doc.objects.length+result.capacity+result.rows.length>20000)
  return {ok:false,error:'This layout would exceed the chart limit of 20,000 objects.'};
 return result;
}
function generateSectionSeats(section,options){
const f=floor();
if(!section||!f)return{ok:false,error:'Select a section on the active floor first.'};
if((S.doc.objects||[]).some(o=>o.type==='row'&&o.section_id===section.id))return{ok:false,error:'This section already contains generated rows. Remove them before filling it again.'};
if((S.doc.objects||[]).some(o=>o.type==='seat'&&o.section_id===section.id))return{ok:false,error:'This section already contains seats. Review them before generating a new layout.'};
if(!seatingHelper)return{ok:false,error:'The seating planner is unavailable on this screen.'};
const points=sectionBoundaryWorld(section);
if(!points)return{ok:false,error:'This section does not have a usable boundary.'};
const result=planSectionLayout(points,options,section);
if(!result.ok)return result;
if(!result.rows.length)return{ok:false,error:'No rows fit inside this section.'};
if(options.target&&!result.fits)return{ok:false,error:result.message};
if(S.doc.objects.length+result.capacity+result.rows.length>20000)return{ok:false,error:'This layout would exceed the chart limit of 20,000 objects.'};
const labels=seatingHelper.rowLabels({count:result.rows.length,mode:options.rowLabelMode||'letters',start:1,skipIO:!!options.skipIO});
checkpoint();
const startIndex=S.doc.objects.filter(o=>o.type==='row').length+1;
let seatTotal=0;
result.rows.forEach((row,rowIndex)=>{
const rowId=uuid(),seatIds=[],seats=options.direction==='snake'&&rowIndex%2?[...row.seats].reverse():row.seats;
const seatNums=seatingHelper.seatLabels({count:seats.length,sequence:options.sequence||'sequential',start:1,prefix:options.prefix||'',fromEnd:options.direction==='right-to-left'});
const order=options.direction==='centre-out'?centreOrder(seats.length):null;
seats.forEach((center,seatIndex)=>{
const id=uuid();seatIds.push(id);
const label=order?seatNums[order[seatIndex]]:seatNums[seatIndex];
const numeric=Number(label);
const seat={id,type:'seat',label,seat_number:Number.isFinite(numeric)?numeric:seatIndex+1,row_id:rowId,section_id:section.id,floor_id:section.floor_id||f.id,zone_id:section.zone_id,geometry:{x:center.x-8,y:center.y-8,width:16,height:16,rotation:center.rotation||0},style:{fill:'#536dfe'}};
if(section.category_id)seat.category_id=section.category_id;
S.doc.objects.push(seat);seatTotal++;
});
const minX=Math.min(...seats.map(seat=>seat.x)),maxX=Math.max(...seats.map(seat=>seat.x));
const rowObject={id:rowId,type:'row',label:labels[rowIndex]||('Row '+(startIndex+rowIndex)),seat_ids:seatIds,section_id:section.id,floor_id:section.floor_id||f.id,zone_id:section.zone_id,numbering_direction:options.direction==='right-to-left'?'right-to-left':'left-to-right',seat_sequence:options.sequence||'sequential',start_seat_number:1,geometry:{x:minX,y:row.y,width:Math.max(16,maxX-minX),height:0,rotation:0}};
if(options.layout==='bowed'&&seats.length>1){
 const first=seats[0],last=seats[seats.length-1],dx=last.x-first.x,dy=last.y-first.y;
 rowObject.geometry={x:first.x,y:first.y,width:Math.max(1,Math.hypot(dx,dy)),height:0,rotation:Math.atan2(dy,dx)*180/Math.PI};
}
if(section.category_id)rowObject.category_id=section.category_id;
S.doc.objects.push(rowObject);
});
const firstRow=S.doc.objects.find(o=>o.type==='row'&&o.section_id===section.id);
S.selected=firstRow?.id||section.id;S.selectedIds=[S.selected];S.structureDirty=true;dirty();
return{ok:true,rows:result.rows.length,seats:seatTotal,capacity:result.capacity,maxCapacity:result.maxCapacity,message:result.message};
}
let fillLastFocus=null,fillSectionId=null;
function openFillDialog(){const section=S.doc?.sections.find(item=>item.id===S.selected);if(!section){notice('Select a section before planning seats.',true);return}if(!seatingHelper){notice('The seating planner is unavailable on this screen.',true);return}fillSectionId=section.id;fillLastFocus=document.activeElement;const dialog=$('sc-fill-dialog');if(!dialog)return;const subtitle=$('sc-fill-subtitle');if(subtitle)subtitle.textContent='Fill '+(section.name||'the selected section')+' with rows and seats.';const error=$('sc-fill-error');if(error){error.hidden=true;error.textContent=''}updateFillPreview();dialog.hidden=false;$('sc-fill-target')?.focus()}
function closeFillDialog(){const dialog=$('sc-fill-dialog');if(!dialog||dialog.hidden)return;if(fillSectionId){const s=S.doc?.sections.find(item=>item.id===fillSectionId);if(s&&S.selected!==s.id)render()}dialog.hidden=true;if(fillLastFocus?.isConnected)fillLastFocus.focus();fillLastFocus=null;fillSectionId=null}
function currentFillPlan(){const section=S.doc?.sections.find(item=>item.id===fillSectionId);if(!section||!seatingHelper)return null;const points=sectionBoundaryWorld(section);if(!points)return null;const options=fillOptions();
 const occupied=S.doc.objects.some(o=>['seat','row'].includes(o.type)&&o.section_id===section.id);
 const result=occupied?{ok:false,error:'This section already contains seats or rows. Review them before generating a new layout.'}:planSectionLayout(points,options,section);
 return{section,options,result}}
function drawFillPreview(result){
 const box=$('sc-fill-preview');
 if(!box)return;
 if(!result?.ok||!result.rows.length){box.hidden=true;box.replaceChildren();return}
 const seats=result.rows.flatMap(row=>row.seats);
 if(!seats.length){box.hidden=true;box.replaceChildren();return}
 const minX=Math.min(...seats.map(s=>s.x)),maxX=Math.max(...seats.map(s=>s.x));
 const minY=Math.min(...seats.map(s=>s.y)),maxY=Math.max(...seats.map(s=>s.y));
 const pad=16,w=maxX-minX+pad*2,h=maxY-minY+pad*2,parts=[];
 const stride=Math.max(1,Math.ceil(seats.length/3000));
 seats.forEach((seat,index)=>{
  if(index%stride)return;
  const x=seat.x-minX+pad,y=seat.y-minY+pad,a=Number(seat.rotation)||0;
  parts.push('<rect x="-7" y="-6" width="14" height="12" rx="3" transform="translate('+x.toFixed(2)+' '+y.toFixed(2)+') rotate('+a.toFixed(2)+')"/>');
 });
 box.hidden=false;
 box.innerHTML='<svg viewBox="0 0 '+w.toFixed(2)+' '+h.toFixed(2)+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Planned seat layout preview">'+parts.join('')+'</svg>';
}
function updateFillPreview(){const bowed=$('sc-fill-layout').value==='bowed';$('sc-fill-bow').disabled=!bowed;$('sc-fill-grow').disabled=bowed;$('sc-fill-grow').title=bowed?'Grow is available for straight layouts.':'';const exact=$('sc-fill-rowmode')?.value==='exact';const rowsInput=$('sc-fill-rows');if(rowsInput)rowsInput.disabled=!exact;const error=$('sc-fill-error');if(error){error.hidden=true;error.textContent=''}const summary=$('sc-fill-summary'),submit=$('sc-fill-submit'),contextInfo=currentFillPlan();if(!contextInfo){if(summary)summary.textContent='Select a section with a usable boundary.';if(submit)submit.disabled=true;drawFillPreview(null);return}const result=contextInfo.result;if(!result.ok){if(summary)summary.textContent=result.error||'No seats fit in this section.';if(submit)submit.disabled=true;drawFillPreview(null);return}const fits=result.target?result.fits:true;if(summary)summary.textContent=(fits?'':'⚠ Not enough room. ')+result.message+(result.maxCapacity>result.capacity?' Maximum in this section: '+result.maxCapacity+'.':'');if(submit){submit.disabled=!fits||!result.rows.length;submit.textContent=fits?'Fill section':'Does not fit'}drawFillPreview(result)}
function submitFillDialog(){const contextInfo=currentFillPlan();const error=$('sc-fill-error');if(!contextInfo||!contextInfo.result.ok){if(error){error.textContent=contextInfo&&contextInfo.result.error?contextInfo.result.error:'Nothing to fill.';error.hidden=false}return}const{section,options,result}=contextInfo;if(options.target&&!result.fits){if(error){error.textContent=result.message;error.hidden=false}return}const fill=generateSectionSeats(section,options);if(!fill.ok){if(error){error.textContent=fill.error;error.hidden=false}return}closeFillDialog();notice('Generated '+fill.rows+' row(s) and '+fill.seats+' seat(s) in '+(section.name||'the section')+'.')}
function growSectionToFit(){const contextInfo=currentFillPlan();if(!contextInfo||!contextInfo.result.ok)return;const{section,options,result}=contextInfo;if(!section.geometry||Array.isArray(section.geometry.points)){notice('Growing is only available for rectangular sections. Edit the polygon points instead.',true);return}checkpoint();const target=options.target||result.maxCapacity;let attempts=0;while(attempts<60){const points=sectionBoundaryWorld(section);const probe=seatingHelper.planSeating(points,{target,rowMode:options.rowMode,rows:options.rows,seatSpacing:options.seatSpacing,rowSpacing:options.rowSpacing,seatSize:options.seatSize});if(probe.ok&&probe.fits)break;section.geometry.height=(Number(section.geometry.height)||0)+(options.rowSpacing||44);attempts++}S.structureDirty=true;dirty();updateFillPreview();notice('Grown the section to fit '+target+' seat(s).')}
function applyRowNumbering(row){if(!row||row.type!=='row'||!seatingHelper)return;const children=(row.seat_ids||[]).map(id=>S.doc.objects.find(x=>x.id===id)).filter(Boolean);if(row.numbering_direction==='right-to-left')children.reverse();const labels=seatingHelper.seatLabels({count:children.length,sequence:row.seat_sequence||'sequential',start:Math.max(1,Number(row.start_seat_number)||1),prefix:row.number_prefix||'',fromEnd:false});children.forEach((seat,index)=>{seat.label=labels[index];const numeric=Number(labels[index]);seat.seat_number=Number.isFinite(numeric)?numeric:index+1})}
function divideSectionWithAisles(){const section=S.doc?.sections.find(item=>item.id===S.selected);if(!section){notice('Select a section to divide.',true);return}const g=section.geometry||{};if(Array.isArray(g.points)){notice('Divide works on rectangular sections. Simplify the outline first.',true);return}if((Number(g.rotation)||0)!==0){notice('Straighten the section (rotation 0) before dividing it with aisles.',true);return}if((S.doc.objects||[]).some(o=>o.type==='row'&&o.section_id===section.id)){notice('Remove the section rows before dividing it with aisles.',true);return}if(!seatingHelper){notice('The seating planner is unavailable on this screen.',true);return}const rawCount=prompt('How many sections? (2–60)','3');if(rawCount===null)return;const count=Math.floor(Number(rawCount)||0);const rawAisle=prompt('Aisle width in px?','30');if(rawAisle===null)return;const aisleWidth=Math.max(0,Math.floor(Number(rawAisle)||0));const result=seatingHelper.divideWithAisles({x:Number(g.x)||0,y:Number(g.y)||0,width:Number(g.width)||0,height:Number(g.height)||0},{count,aisleWidth,direction:'vertical'});if(!result.ok){notice(result.error,true);return}const f=floor(),pieces=result.sections;checkpoint();const baseName=section.name||'Section';Object.assign(section.geometry,{x:pieces[0].x,y:pieces[0].y,width:pieces[0].width,height:pieces[0].height});for(let i=1;i<pieces.length;i++){const previous=pieces[i-1],piece=pieces[i];S.doc.sections.push({id:uuid(),name:baseName+' '+(i+1),floor_id:section.floor_id,zone_id:section.zone_id,geometry:{x:piece.x,y:piece.y,width:piece.width,height:piece.height,rotation:0}});if(aisleWidth>0){S.doc.objects.push({id:uuid(),type:'aisle',label:'Aisle '+(S.doc.objects.filter(o=>o.type==='aisle').length+1),floor_id:section.floor_id||f?.id,aisle_width:aisleWidth,geometry:{x:previous.x+previous.width,y:piece.y,width:aisleWidth,height:piece.height,rotation:0},style:{fill:'#e2e8f0',stroke:'#94a3b8'}})}}S.structureDirty=true;dirty();notice('Divided into '+pieces.length+' sections'+(aisleWidth>0?' with aisles':'')+'.')}
function draw(start,end,toolName=S.tool){
const f=floor();if(!f){notice('Add a floor before drawing.',true);return}
if(toolName==='row'){drawRow(start,end);return}
const a=world(start),b=world(end),defaults={section:{width:360,height:220},stage:{width:280,height:110},table:{width:140,height:105},booth:{width:200,height:140},general_admission:{width:320,height:200},aisle:{width:180,height:32},entrance:{width:84,height:38}},fallback=defaults[toolName]||{width:160,height:110};
const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),width=dx<24?fallback.width:dx,height=dy<24?fallback.height:dy;let g={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width,height,rotation:0};if(dx<24&&dy<24){const arranged=findOpenCanvasPosition({x:g.x,y:g.y},{width,height},toolName==='section'?32:18,toolName==='section');g.x=arranged.x;g.y=arranged.y}
checkpoint();
if(toolName==='section'){const z=S.doc.zones.find(x=>x.floor_id===f.id),id=uuid();S.doc.sections.push({id,name:'Section '+(S.doc.sections.length+1),floor_id:f.id,zone_id:z?.id,geometry:g});S.selected=id;S.selectedIds=[id]}
else{
const id=uuid(),styles={stage:{fill:'#dbe5f0',stroke:'#71839a'},table:{fill:'#d9e2ec',stroke:'#64748b'},booth:{fill:'#fff1d6',stroke:'#b7791f'},general_admission:{fill:'#e8f5e9',stroke:'#2e7d32'},aisle:{fill:'#e2e8f0',stroke:'#94a3b8'},entrance:{fill:'#dbeafe',stroke:'#2563eb'}},labels={stage:'STAGE',table:'Table',booth:'Booth',general_admission:'General Admission',aisle:'Aisle',entrance:'Entrance'},object={id,type:toolName,label:(labels[toolName]||'Object')+(toolName==='stage'?'':' '+(S.doc.objects.filter(x=>x.type===toolName).length+1)),floor_id:f.id,geometry:g,style:styles[toolName]||{fill:'#dbe5f0',stroke:'#71839a'}};
if(toolName==='table'){const seats=[],count=8,rx=g.width/2+14,ry=g.height/2+14;for(let i=0;i<count;i++){const angle=2*Math.PI*i/count-Math.PI/2,sid=uuid(),cx=g.x+g.width/2+Math.cos(angle)*rx,cy=g.y+g.height/2+Math.sin(angle)*ry;seats.push(sid);S.doc.objects.push({id:sid,type:'seat',label:String(i+1),seat_number:i+1,table_id:id,floor_id:f.id,geometry:{x:cx-10,y:cy-10,width:20,height:20,rotation:angle*180/Math.PI},style:{fill:'#536dfe'}})}object.seat_ids=seats;object.booking_mode='whole-table'}
if(toolName==='general_admission'){object.capacity=100;object.accessible_capacity=0;object.min_per_order=1;object.max_per_order=100}
if(toolName==='entrance'){object.entrance_type='gate';object.public_label=''}
if(toolName==='booth'){object.booth_layout='inline';object.open_sides=1}
S.doc.objects.push(object);S.selected=id;S.selectedIds=[id]}
dirty();
}
function placeSeat(p){const f=floor();if(!f){notice('Add a floor before placing a seat.',true);return}const at=world(p);checkpoint();const id=uuid();S.doc.objects.push({id,type:'seat',label:'Seat '+(S.doc.objects.filter(x=>x.type==='seat').length+1),floor_id:f.id,geometry:(()=>{const slot=findOpenCanvasPosition({x:at.x-12,y:at.y-12},{width:24,height:24},12);return{x:slot.x,y:slot.y,width:24,height:24,rotation:0}})()});S.selected=id;S.selectedIds=[id];dirty()}
function placeTable(p){const f=floor();if(!f){notice('Add a floor before placing a table.',true);return}const at=world(p),w=140,h=105,slot=findOpenCanvasPosition(at,{width:w,height:h},18),count=Math.max(2,Math.min(20,Number(prompt('Chairs around this table?','6'))||6)),rx=w/2+20,ry=h/2+20;checkpoint();const id=uuid(),seatIds=[];for(let i=0;i<count;i++){const a=(Math.PI*2*i/count)-Math.PI/2,sid=uuid();seatIds.push(sid);S.doc.objects.push({id:sid,type:'seat',label:String(i+1),seat_number:i+1,table_id:id,geometry:{x:slot.x+w/2+Math.cos(a)*rx-10,y:slot.y+h/2+Math.sin(a)*ry-10,width:20,height:20,rotation:a*180/Math.PI},floor_id:f.id,style:{fill:'#536dfe'}})}S.doc.objects.push({id,type:'table',label:'Table '+(S.doc.objects.filter(x=>x.type==='table').length+1),seat_ids:seatIds,floor_id:f.id,geometry:{x:slot.x,y:slot.y,width:w,height:h,rotation:0},style:{fill:'#d9e2ec',stroke:'#64748b'}});S.selected=id;S.selectedIds=[id];dirty()}
function placeBooth(p){const f=floor();if(!f){notice('Add a floor before placing a booth.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:200,height:140},18);checkpoint();const id=uuid();S.doc.objects.push({id,type:'booth',label:'Booth '+(S.doc.objects.filter(x=>x.type==='booth').length+1),floor_id:f.id,booth_layout:'inline',open_sides:1,geometry:{x:slot.x,y:slot.y,width:200,height:140,rotation:0},style:{fill:'#fff1d6',stroke:'#b7791f'}});S.selected=id;S.selectedIds=[id];dirty()}
function placeGeneralAdmission(p){const f=floor();if(!f){notice('Add a floor before placing a General Admission area.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:320,height:200},18),id=uuid(),count=S.doc.objects.filter(x=>x.type==='general_admission').length+1;checkpoint();S.doc.objects.push({id,type:'general_admission',label:'General Admission '+count,floor_id:f.id,capacity:100,accessible_capacity:0,min_per_order:1,max_per_order:100,entry_label:'',geometry:{x:slot.x,y:slot.y,width:320,height:200,rotation:0},style:{fill:'#e8f5e9',stroke:'#2e7d32'}});S.selected=id;S.selectedIds=[id];dirty()}
function placeAisle(p){const f=floor();if(!f){notice('Add a floor before placing an aisle.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:180,height:32},18),id=uuid();checkpoint();S.doc.objects.push({id,type:'aisle',label:'Aisle '+(S.doc.objects.filter(x=>x.type==='aisle').length+1),floor_id:f.id,aisle_width:20,geometry:{x:slot.x,y:slot.y,width:180,height:32,rotation:0},style:{fill:'#e2e8f0',stroke:'#94a3b8'}});S.selected=id;S.selectedIds=[id];dirty()}
function placeEntrance(p){const f=floor();if(!f){notice('Add a floor before placing an entrance.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:84,height:38},12),id=uuid();checkpoint();S.doc.objects.push({id,type:'entrance',label:'Entrance '+(S.doc.objects.filter(x=>x.type==='entrance').length+1),floor_id:f.id,entrance_type:'gate',public_label:'',geometry:{x:slot.x,y:slot.y,width:84,height:38,rotation:0},style:{fill:'#dbeafe',stroke:'#2563eb'}});S.selected=id;S.selectedIds=[id];dirty()}
function findOpenCanvasPosition(anchor,size,gap=20,includeSections=false){const obstacles=[...(includeSections?(S.doc?.sections||[]):[]),...objects().filter(item=>item.type!=='seat'||(!item.row_id&&!item.table_id))];if(!S.doc)return{x:anchor.x,y:anchor.y};const result=interaction?.findOpenPlacement(anchor,size,obstacles,S.doc.chart||{width:1600,height:1000},gap);return result?{x:result.x,y:result.y}:{x:Math.max(0,Math.min((Number(S.doc.chart?.width)||1600)-size.width,anchor.x)),y:Math.max(0,Math.min((Number(S.doc.chart?.height)||1000)-size.height,anchor.y))}}
function createToolAtDrop(type,p){
if(type==='seat'){placeSeat(p);return}
if(type==='label'){const f=floor();if(!f){notice('Add a floor before placing a label.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:160,height:48},16),id=uuid();checkpoint();S.doc.objects.push({id,type:'label',label:'New label',floor_id:f.id,geometry:{...slot,width:160,height:48,rotation:0}});S.selected=id;S.selectedIds=[id];dirty();return}
if(type==='wayfinding'){createWayfinding(p);return}
if(type==='focal_point'){setFocalPoint(p);return}
const sizes={section:[360,220],row:[224,24],stage:[280,110],table:[140,105],booth:[200,140],general_admission:[320,200],aisle:[180,32],entrance:[84,38]},size=sizes[type];if(!size)return;const anchor=world(p),slot=findOpenCanvasPosition(anchor,{width:size[0],height:size[1]},type==='section'?32:18,type==='section'),start=screen(slot);draw(start,{x:start.x+size[0]*S.scale,y:start.y+size[1]*S.scale},type);
}
function setupPaletteDragDrop(){
const allowed=new Set(['section','row','seat','table','booth','general_admission','stage','aisle','entrance','wayfinding','label','focal_point']);
root.querySelectorAll('.sc-tool[data-tool]').forEach(button=>{const type=button.dataset.tool;if(!allowed.has(type))return;button.draggable=true;button.addEventListener('dragstart',event=>{if(!event.dataTransfer)return;event.dataTransfer.setData('application/x-seatcanvas-tool',type);event.dataTransfer.setData('text/plain',type);event.dataTransfer.effectAllowed='copy'})});
canvas.addEventListener('dragover',event=>{const types=Array.from(event.dataTransfer?.types||[]);if(types.includes('application/x-seatcanvas-tool')){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='copy'}});
canvas.addEventListener('drop',event=>{const type=event.dataTransfer?.getData('application/x-seatcanvas-tool')||'';if(!allowed.has(type))return;event.preventDefault();createToolAtDrop(type,pos(event))});
}
function checkpointGesture(g){if(!g.checkpointed){checkpoint();g.checkpointed=true}}
function cancelCanvasGesture(){if(pointerMoveFrame)cancelAnimationFrame(pointerMoveFrame);pointerMoveFrame=0;if(pendingPointerMove&&S.pointerSession)processCanvasPointer(pendingPointerMove);pendingPointerMove=null;const g=S.drag;S.drag=null;S.pointerSession=null;if(g?.changed&&!['pan','marquee','brush'].includes(g.mode))dirty();render()}
function finishCanvasPointer(e,cancelled=false){
const session=S.pointerSession;if(!session||session.pointerId!==e.pointerId)return;
const g=S.drag,end=pos(e);S.drag=null;
if(g){
if(!cancelled&&g.mode==='draw'){if(g.tool==='wayfinding')createWayfinding(g.start,end);else draw(g.start,end,g.tool)}
else if(!cancelled&&g.mode==='brush')selectBrushRect(g.start,end);
else if(!cancelled&&g.mode==='marquee'){
if(session.moved){
const a=world(g.start),b=world(end),rect=interaction?.normalizeRect(a,b,0)||{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)},ids=[];
[...S.doc.sections,...objects()].forEach(item=>{const bounds=interaction?.geometryBounds(item.geometry||{});if(bounds&&interaction?.intersectsRect(rect,bounds))ids.push(item.id)});
S.selectedIds=ids;S.selected=ids[ids.length-1]||null;
}else{S.selected=null;S.selectedIds=[]}render();
}
else if((g.mode==='paint_category'||g.mode==='paint_seat_type')&&g.changed?.size)dirty();
else if(g.changed&&!['pan','marquee','brush'].includes(g.mode))dirty();
if(g.guides?.length&&!g.changed)render(true);
}
S.pointerSession=null;try{if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId)}catch(error){}
if(cancelled&&g?.mode==='draw')notice('Drawing was cancelled.');
}
canvas.addEventListener('pointerdown',e=>{
if((e.button!==0&&e.button!==1)||e.isPrimary===false||S.pointerSession)return;
const p=pos(e);S.structureFocusId=null;S.pointerSession=interaction?.beginPointerSession(e.pointerId,p)||{pointerId:e.pointerId,start:p,last:p,moved:false};
try{canvas.setPointerCapture?.(e.pointerId)}catch(error){}if(e.cancelable)e.preventDefault();
if(e.button===1||S.tool==='pan'){S.drag={mode:'pan',last:p,changed:false};return}
if(S.tool==='brush_select'){S.drag={mode:'brush',start:p,last:p};return}
if(S.tool==='seat_select'){const seat=hitSeat(p);if(!seat){notice('Tap directly on a seat or chair to select it.',true);return}S.selected=seat.id;S.selectedIds=[seat.id];tool('select');render();return}
if(S.tool==='paint_category'){if(!S.activeCategoryId){notice('Choose a ticket category in the bottom bar first.',true);return}S.drag={mode:'paint_category',start:p,last:p,changed:new Set(),checkpointed:false};paintCategoryAt(p,S.drag);return}
if(S.tool==='paint_seat_type'){S.drag={mode:'paint_seat_type',start:p,last:p,changed:new Set(),checkpointed:false};paintSeatTypeAt(p,S.drag);return}
if(S.tool==='focal_point'){setFocalPoint(p);return}
if(S.tool==='wayfinding'){if(S.activeWayfindingType==='step_free_route'){S.drag={mode:'draw',tool:'wayfinding',start:p,last:p,changed:false};return}createWayfinding(p);return}
if(S.tool==='select'){
const section=S.doc.sections.find(x=>x.id===S.selected);
if(section&&Array.isArray(section.geometry?.cutouts)){
const g=section.geometry,wp=world(p);
if(S.cutoutSectionId===section.id&&Number.isInteger(S.cutoutIndex)&&g.cutouts[S.cutoutIndex]){const cut=g.cutouts[S.cutoutIndex],handle=cutoutHandleAt(p,cut,g);if(handle){S.drag={mode:'cutout-resize',sectionId:section.id,index:S.cutoutIndex,handle,start:wp,original:copy(cut),checkpointed:false,changed:false};return}}
const index=g.cutouts.findIndex(c=>polygonGeometry?.pointInSectionCutout(wp.x,wp.y,c,g));if(index>=0){S.cutoutIndex=index;S.cutoutSectionId=section.id;S.drag={mode:'cutout-move',sectionId:section.id,index,start:wp,original:copy(g.cutouts[index]),checkpointed:false,changed:false};return}
}
const target=transformTarget();
if(target){const handle=transformHandleAt(p,target);if(handle){const geometry=copy(target.geometry),bounds=transformBounds(target),center=screen({x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}),linked=target.type==='row'||target.type==='table'?(target.seat_ids||[]).map(id=>{const seat=S.doc.objects.find(x=>x.id===id);return seat?{id,geometry:copy(seat.geometry)}:null}).filter(Boolean):[];S.drag={mode:handle==='rotate'?'rotate':'resize',id:target.id,handle,start:{geometry,pointerAngle:Math.atan2(p.y-center.y,p.x-center.x)},startBounds:bounds,linkedSeats:linked,checkpointed:false,changed:false};return}}
}
if(['select','edit_points'].includes(S.tool)&&selectedPolygon()){const vi=polygonVertexAt(p);if(vi>=0){S.vertexIndex=vi;S.drag={mode:'vertex',index:vi,checkpointed:false,changed:false};render();return}}
if(S.tool==='edit_points'){const item=hit(p);if(item&&!item.type&&Array.isArray(item.geometry?.points)){S.selected=item.id;S.selectedIds=[item.id];S.vertexIndex=null;render();notice('Polygon selected. Drag a vertex handle or insert/delete a vertex in the inspector.');return}notice('Select a polygon section to edit its vertices.',true);return}
if(S.tool==='polygon'){if(e.detail>1){finishPolygon();return}S.polygonPoints.push(p);render();return}
if(['section','stage','row','table','booth','general_admission','aisle','entrance'].includes(S.tool)){S.drag={mode:'draw',tool:S.tool,start:p,last:p,changed:false};return}
if(S.tool==='seat'){placeSeat(p);return}
if(S.tool==='label'){const f=floor();if(!f){notice('Add a floor before placing a label.',true);return}const at=world(p),slot=findOpenCanvasPosition(at,{width:160,height:48},16);checkpoint();const id=uuid();S.doc.objects.push({id,type:'label',label:'New label',floor_id:f.id,geometry:{...slot,width:160,height:48,rotation:0}});S.selected=id;S.selectedIds=[id];dirty();return}
const object=hit(p);
if(e.shiftKey&&object){const ids=S.selectedIds.slice(),index=ids.indexOf(object.id);if(index>=0)ids.splice(index,1);else ids.push(object.id);S.selectedIds=ids;S.selected=ids[ids.length-1]||null;render();return}
if(object&&S.selectedIds.includes(object.id)&&S.selectedIds.length>1){S.selected=object.id;S.drag={mode:'move-group',last:world(p),ids:S.selectedIds.slice(),checkpointed:false,changed:false}}
else if(object){S.selected=object.id;S.selectedIds=[object.id];S.vertexIndex=null;S.drag={mode:'move',last:world(p),id:object.id,checkpointed:false,changed:false}}
else{S.selected=null;S.selectedIds=[];S.drag={mode:'marquee',start:p,last:p}}
render();
});
function processCanvasPointer(e){
const p=pos(e),next=interaction?.updatePointerSession(S.pointerSession,e.pointerId,p);if(!next)return;S.pointerSession=next;
const g=S.drag;if(!g)return;
if(g.mode==='cutout-move'||g.mode==='cutout-resize'){
const section=S.doc.sections.find(x=>x.id===g.sectionId),cut=section?.geometry?.cutouts?.[g.index];
if(section&&cut&&next.moved){const q=world(p),dx=(q.x-g.start.x)/Number(section.geometry.width),dy=(q.y-g.start.y)/Number(section.geometry.height),candidate=g.mode==='cutout-resize'?resizeCutoutFromPointer(g.original,section.geometry,g.handle,g.start,q):{...g.original,x:Math.max(0,Math.min(1-g.original.width,g.original.x+dx)),y:Math.max(0,Math.min(1-g.original.height,g.original.y+dy))},holes=section.geometry.cutouts.map((item,i)=>i===g.index?candidate:item),valid=polygonGeometry?.cutoutsValid?.(holes),seats=S.doc.objects.filter(o=>o.type==='seat'&&String(o.section_id||'').toLowerCase()===String(section.id).toLowerCase()),clear=!seats.some(seat=>polygonGeometry?.seatFootprintIntersectsCutout?.(seat.geometry,candidate,section.geometry));if(valid?.ok&&clear&&JSON.stringify(candidate)!==JSON.stringify(cut)){checkpointGesture(g);Object.assign(cut,candidate);g.changed=true;S.dirty=true;render()}}
}else if(g.mode==='resize'||g.mode==='rotate'){
if(!next.moved)return;const o=S.doc.objects.find(x=>x.id===g.id)||S.doc.sections.find(x=>x.id===g.id);if(o){checkpointGesture(g);if(g.mode==='resize'){applyResize(o,{geometry:g.start.geometry},g.handle,p);if(g.linkedSeats.length){const newBounds=transformBounds(o);g.linkedSeats.forEach(entry=>{const seat=S.doc.objects.find(x=>x.id===entry.id);if(seat){const resized=interaction?.resizeLinkedGeometry(entry.geometry,g.startBounds,newBounds);if(resized)seat.geometry=resized}})}}else applyRotation(o,{geometry:g.start.geometry,pointerAngle:g.start.pointerAngle},p);g.changed=true;S.dirty=true;render()}
}else if(g.mode==='vertex'){
if(!next.moved)return;const o=selectedPolygon();if(o){const point=world(p),old=o.geometry.points[g.index];if(old.x!==point.x||old.y!==point.y){checkpointGesture(g);o.geometry.points[g.index]=point;S.vertexIndex=g.index;updatePolygonBounds(o);g.changed=true;S.dirty=true;render()}}
}else if(g.mode==='pan'){if(!next.moved)return;S.offset.x+=p.x-g.last.x;S.offset.y+=p.y-g.last.y;g.last=p;g.changed=true;render()}
else if(g.mode==='draw'){g.last=p;if(next.moved){render();ctx.save();ctx.strokeStyle='#536dfe';ctx.setLineDash([5,3]);if(g.tool==='row'){ctx.beginPath();ctx.moveTo(g.start.x,g.start.y);ctx.lineTo(p.x,p.y);ctx.stroke()}else ctx.strokeRect(Math.min(g.start.x,p.x),Math.min(g.start.y,p.y),Math.abs(p.x-g.start.x),Math.abs(p.y-g.start.y));ctx.restore()}}
else if(g.mode==='marquee'||g.mode==='brush'){g.last=p;render()}
else if(g.mode==='paint_category'){paintCategoryAt(p,g);g.last=p;render()}
else if(g.mode==='paint_seat_type'){paintSeatTypeAt(p,g);g.last=p;render()}
else if(g.mode==='move'||g.mode==='move-group'){
if(!next.moved)return;
if(!g.snapState){
 const roots=g.mode==='move-group'?g.ids:[g.id],moving=new Set(roots);
 const all=[...S.doc.sections,...S.doc.objects],byId=new Map(all.map(item=>[item.id,item]));
 roots.forEach(id=>{const base=byId.get(id);if(base?.type==='row'||base?.type==='table')(base.seat_ids||[]).forEach(s=>moving.add(s));
  if(base&&!base.type)all.filter(child=>child.section_id===id).forEach(child=>{moving.add(child.id);(child.seat_ids||[]).forEach(s=>moving.add(s))})});
 const bounds=studioLayout?.union(roots.map(id=>byId.get(id)).filter(Boolean).map(transformBounds));
 const candidates=[...S.doc.sections,...objects()].filter(item=>!moving.has(item.id)&&(!item.floor_id||item.floor_id===S.floor)).map(item=>transformBounds(item));
 g.snapState={origin:g.last,applied:{x:0,y:0},moving:[...moving].map(id=>byId.get(id)).filter(Boolean),bounds,index:studioLayout?.guideIndex(candidates)};
}
const state=g.snapState,q=world(p),raw={x:q.x-state.origin.x,y:q.y-state.origin.y};
const snap=studioLayout&&state.bounds&&!e.altKey?studioLayout.snapMove(state.bounds,raw,[],{...guideSettings,scale:S.scale,index:state.index}):{...raw,guides:[]};
g.guides=snap.guides;
const dx=snap.x-state.applied.x,dy=snap.y-state.applied.y;
if(Math.abs(dx)+Math.abs(dy)<.0001){render(true);return}
checkpointGesture(g);
state.moving.forEach(item=>{if(item.geometry){item.geometry.x=(Number(item.geometry.x)||0)+dx;item.geometry.y=(Number(item.geometry.y)||0)+dy;if(Array.isArray(item.geometry.points))item.geometry.points.forEach(point=>{point.x+=dx;point.y+=dy})}});
state.applied={x:snap.x,y:snap.y};g.last=q;g.changed=true;S.dirty=true;render();
}
}
let pointerMoveFrame=0,pendingPointerMove=null;
function scheduleCanvasPointer(e){pendingPointerMove={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,altKey:e.altKey};if(pointerMoveFrame)return;pointerMoveFrame=requestAnimationFrame(()=>{pointerMoveFrame=0;const pending=pendingPointerMove;pendingPointerMove=null;if(pending)processCanvasPointer(pending)})}
function flushCanvasPointer(e){if(pointerMoveFrame)cancelAnimationFrame(pointerMoveFrame);pointerMoveFrame=0;pendingPointerMove=null;processCanvasPointer(e)}
canvas.addEventListener('pointermove',scheduleCanvasPointer);
canvas.addEventListener('pointerup',e=>{flushCanvasPointer(e);finishCanvasPointer(e,false)});
canvas.addEventListener('pointercancel',e=>{flushCanvasPointer(e);finishCanvasPointer(e,true)});
canvas.addEventListener('lostpointercapture',e=>{if(S.pointerSession){flushCanvasPointer(e);finishCanvasPointer(e,true)}});

canvas.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e),before=world(p);S.scale=Math.max(.12,Math.min(3,S.scale*(e.deltaY<0?1.1:.9)));S.offset={x:p.x-before.x*S.scale,y:p.y-before.y*S.scale};render()},{passive:false});
canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;const o=selected();if(!o?.geometry)return;e.preventDefault();checkpoint();const n=e.shiftKey?10:1;o.geometry.x+=e.key==='ArrowLeft'?-n:e.key==='ArrowRight'?n:0;o.geometry.y+=e.key==='ArrowUp'?-n:e.key==='ArrowDown'?n:0;dirty()});
async function save(){
 if(!S.dirty||S.saving||!S.id||S.conflict)return;
 const chartId=S.id,documentRef=S.doc,version=S.editVersion||0;
 const body=JSON.stringify({title:$('sc-chart-title').value,document:S.doc,expected_draft_revision_id:S.rev});
 S.saving=true;status('Saving…');
 try{
  const r=await api('charts/'+chartId+'/draft',{method:'POST',body});
  if(S.id!==chartId||S.doc!==documentRef)return;
  S.rev=r.revision_id;
  if((S.editVersion||0)===version){S.dirty=false;status('All changes saved','saved')}
  else{S.dirty=true;status('Unsaved changes')}
 }catch(e){
  if(S.id!==chartId||S.doc!==documentRef)return;
  if(e.status===409){S.conflict=true;status('Save conflict','error');notice(cfg.strings?.conflict||'Reload the latest draft.',true)}
  else{status('Save failed','error');notice(e.message,true)}
 }finally{
  S.saving=false;
  if(S.dirty&&!S.conflict&&(S.doc!==documentRef||(S.editVersion||0)!==version)){
   clearTimeout(S.timer);S.timer=setTimeout(save,300);
  }
 }
}
let loadRequest=0,listRequest=0;
async function load(id){if(!id)return;const request=++loadRequest;try{status('Loading…');const d=await api('charts/'+id);if(request!==loadRequest)return;S.id=+id;S.rev=+(d.draft?.revision_id||0);S.doc=copy(d.draft?.document||d.published?.document||{schema_version:1,chart:{title:d.chart.title,unit:'px',width:1600,height:1000},floors:[],zones:[],sections:[],objects:[],metadata:{}});S.floor=S.doc.floors[0]?.id||null;S.selected=null;S.selectedIds=[];S.structureFocusId=S.floor;S.structureDirty=true;S.structureSelectionSignature='';S.structureFloorSnapshot=null;S.undo=[];S.redo=[];S.dirty=false;S.conflict=false;$('sc-chart-title').value=d.chart.title;status('Draft loaded','saved');fit();historyButtons()}catch(e){status('Load failed','error');notice(e.message,true)}}
async function loadList(preferredId=0){const request=++listRequest;try{const a=await api('charts');if(request!==listRequest)return;const sel=$('sc-chart-select');sel.innerHTML='';a.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.title+' ('+c.status+')';sel.append(o)});const q=new URLSearchParams(location.search).get('chart_id'),id=preferredId||(q&&a.some(x=>String(x.id)===q)?q:(a[0]?.id||''));if(id){sel.value=id;await load(id)}else{const o=document.createElement('option');o.value='';o.textContent='No charts yet';sel.append(o);status('Create a chart to begin')}}catch(e){notice(e.message,true)}}

async function publish(){if(S.dirty)await save();if(S.dirty||S.conflict)return;const validation=validateChart(),issues=validation.errors;if(issues.length){notice(issues.slice(0,6).join(' ')+(issues.length>6?' And '+(issues.length-6)+' more issue(s).':''),true);return}if(validation.warnings.length&&!confirm(validation.warnings.length+' warning(s) remain. Publish anyway?'))return;if(!confirm('Publish this chart as an immutable revision?'))return;try{await api('charts/'+S.id+'/publish',{method:'POST',body:'{}'});status('Published','saved');notice('Published revision created.')}catch(e){notice(e.message,true)}}
function undo(){if(!S.undo.length)return;S.redo.push(copy(S.doc));S.doc=S.undo.pop();S.selected=null;S.selectedIds=[];historyButtons();dirty()}function redo(){if(!S.redo.length)return;S.undo.push(copy(S.doc));S.doc=S.redo.pop();S.selected=null;S.selectedIds=[];historyButtons();dirty()}

const shortcutRows=[
{key:'V',name:'Select',ready:true,detail:'Select, move, resize and rotate items.'},
{key:'C',name:'Seat select',ready:true,detail:'Select one seat or table chair without selecting its parent.'},
{key:'M',name:'Select similar',ready:true,detail:'Select matching item types and the same category when assigned.'},
{key:'A',name:'Brush select',ready:true,detail:'Drag a rectangle to select overlapping canvas items.'},
{key:'H / Space',name:'Pan',ready:true,detail:'Pan with H or hold Space temporarily.'},
{key:'O',name:'Section',ready:true,detail:'Draw a rectangular section. Polygon is available as a separate sub-tool.'},
{key:'K',name:'Trace from my plan',ready:false,detail:'Pending secure private PDF/image reference-plan upload and tracing.'},
{key:'R',name:'Row',ready:true,detail:'Place a parametric row of linked seats.'},
{key:'T',name:'Round table',ready:true,detail:'Place a round table with linked chairs.'},
{key:'B',name:'Booth',ready:true,detail:'Place a bookable booth.'},
{key:'G',name:'Standing area',ready:true,detail:'Place a capacity-limited General Admission area.'},
{key:'F',name:'Focal point',ready:true,detail:'Set the shared chart focal-point anchor.'},
{key:'X',name:'Text',ready:true,detail:'Place a chart annotation.'},
{key:'W',name:'Wayfinding',ready:true,detail:'Place a gate, step-free route, exit, stairs, lift, toilet or other sign.'},
{key:'P',name:'Paint category',ready:true,detail:'Paint the active ticket category onto chart items.'},
{key:'Y',name:'Seat types',ready:true,detail:'Paint wheelchair, companion, aisle-transfer, limited-view or premium tags.'},
{key:'N',name:'Edit points',ready:true,detail:'Edit polygon section vertices.'},
{key:'?',name:'Help & shortcuts',ready:true,detail:'Open this shortcut reference.'},
{key:'Ctrl+K',name:'Quick search',ready:true,detail:'Search tools and editor actions.'}
];
function commandDefinitions(){
return[
{label:'Select',shortcut:'V',description:'Activate the primary selection tool.',run:()=>tool('select')},
{label:'Seat select',shortcut:'C',description:'Select an individual seat or chair.',run:()=>tool('seat_select')},
{label:'Select similar',shortcut:'M',description:'Select matching item type/category.',run:()=>selectSimilar()},
{label:'Brush select',shortcut:'A',description:'Drag-select items inside a rectangle.',run:()=>tool('brush_select')},
{label:'Pan',shortcut:'H / Space',description:'Pan the canvas.',run:()=>tool('pan')},
{label:'Section',shortcut:'O',description:'Draw a rectangular section.',run:()=>tool('section')},
{label:'Trace from my plan',shortcut:'K',description:'Not available yet: secure reference-plan upload is still required.',disabled:true},
{label:'Row',shortcut:'R',description:'Place a linked row of seats.',run:()=>tool('row')},
{label:'Round table',shortcut:'T',description:'Place a table and chairs.',run:()=>tool('table')},
{label:'Booth',shortcut:'B',description:'Place a bookable booth.',run:()=>tool('booth')},
{label:'Standing area',shortcut:'G',description:'Place a General Admission area.',run:()=>tool('general_admission')},
{label:'Focal point',shortcut:'F',description:'Set the shared venue focal point.',run:()=>tool('focal_point')},
{label:'Text',shortcut:'X',description:'Place a map label.',run:()=>tool('label')},
{label:'Wayfinding',shortcut:'W',description:'Place wayfinding markers or a step-free route.',run:()=>tool('wayfinding')},
{label:'Paint category',shortcut:'P',description:'Paint the active ticket category.',run:()=>tool('paint_category')},
{label:'Seat types',shortcut:'Y',description:'Paint accessibility/view tags onto seats.',run:()=>tool('paint_seat_type')},
{label:'Edit points',shortcut:'N',description:'Edit polygon vertices.',run:()=>tool('edit_points')},
{label:'Save draft',shortcut:'',description:'Save the current draft now.',run:()=>save()},
{label:'Undo',shortcut:'Ctrl+Z',description:'Undo the last chart operation.',run:()=>undo()},
{label:'Redo',shortcut:'Ctrl+Shift+Z',description:'Redo the last undone operation.',run:()=>redo()},
{label:'Fit canvas',shortcut:'',description:'Fit the chart to the available canvas.',run:()=>S.doc&&fit()},
{label:'Precision layout',shortcut:'',description:'Preview alignment, equal spacing and grid snapping for selected items.',run:openPrecision},
{label:'Smart guides',shortcut:'',description:'Configure live object alignment and grid snapping.',run:openSmartGuides},
{label:'Review seat overlaps',shortcut:'',description:'Find possible seat overlaps on the active floor and select a pair for inspection.',run:openSpacingReview},
{label:'Add floor and zone',shortcut:'',description:'Add a floor with its first zone.',run:()=>S.doc&&addFloor()},
{label:'Manage floor / zone',shortcut:'',description:'Rename or manage the active floor and zones.',run:()=>S.doc&&manageFloorZone()},
{label:'New ticket category',shortcut:'',description:'Create, rename or delete categories.',run:()=>S.doc&&manageCategories()},
{label:'New chart from template',shortcut:'',description:'Create a chart from a built-in seating template.',run:()=>openImportDialog()},
{label:'Import chart JSON',shortcut:'',description:'Create a chart from a SeatCanvas JSON document.',run:()=>openImportDialog()},
{label:'Fill / plan seats',shortcut:'',description:'Plan and generate rows and seats inside the selected section.',run:()=>S.doc&&openFillDialog()},
{label:'Publish chart',shortcut:'',description:'Validate and publish an immutable revision.',run:()=>S.doc&&publish()}
];
}
function ensureCommandDialog(){
let overlay=$('sc-command-dialog');if(overlay)return overlay;
overlay=document.createElement('div');overlay.id='sc-command-dialog';overlay.className='sc-command-overlay';overlay.hidden=true;
const panel=document.createElement('section');panel.className='sc-command-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','sc-command-title');
const header=document.createElement('header');header.className='sc-command-header';
const title=document.createElement('strong');title.id='sc-command-title';title.textContent='Editor help';
const close=document.createElement('button');close.type='button';close.className='button';close.textContent='Close';close.setAttribute('aria-label','Close editor help');close.onclick=closeCommandDialog;
header.append(title,close);
const input=document.createElement('input');input.id='sc-command-input';input.type='search';input.placeholder='Search tools and actions…';input.autocomplete='off';input.className='sc-command-search';input.addEventListener('input',e=>renderCommandList(e.target.value));
const list=document.createElement('div');list.id='sc-command-list';list.className='sc-command-list';
const footer=document.createElement('p');footer.className='sc-command-footer';footer.textContent='Esc to close · Ctrl+K to search · ? for shortcuts';
panel.append(header,input,list,footer);overlay.append(panel);
overlay.addEventListener('click',e=>{if(e.target===overlay)closeCommandDialog()});
document.body.append(overlay);return overlay;
}
function closeCommandDialog(){const overlay=$('sc-command-dialog');if(!overlay)return;overlay.hidden=true;canvas.focus()}
function renderShortcutHelp(){
const list=$('sc-command-list');if(!list)return;list.innerHTML='';
shortcutRows.forEach(item=>{
const row=document.createElement('div');row.className='sc-shortcut-row'+(item.ready?'':' is-pending');
const key=document.createElement('kbd');key.textContent=item.key;
const copy=document.createElement('span');copy.className='sc-shortcut-copy';
const name=document.createElement('strong');name.textContent=item.name;
const detail=document.createElement('small');detail.textContent=item.detail;copy.append(name,detail);
const status=document.createElement('span');status.className='sc-shortcut-status';status.textContent=item.ready?'Available':'Pending';
row.append(key,copy,status);list.append(row);
});
}
function renderCommandList(query=''){
const list=$('sc-command-list');if(!list)return;list.innerHTML='';
const q=String(query||'').trim().toLowerCase();
const defs=commandDefinitions().filter(item=>!q||(item.label+' '+item.shortcut+' '+item.description).toLowerCase().includes(q));
if(!defs.length){const empty=document.createElement('p');empty.className='sc-command-empty';empty.textContent='No matching editor actions.';list.append(empty);return}
defs.forEach(item=>{
const button=document.createElement('button');button.type='button';button.className='sc-command-item';button.disabled=!!item.disabled;
const copy=document.createElement('span');copy.className='sc-command-copy';
const label=document.createElement('strong');label.textContent=item.label;
const desc=document.createElement('small');desc.textContent=item.description;copy.append(label,desc);
const key=document.createElement('kbd');key.textContent=item.shortcut||'Open';
button.append(copy,key);if(item.disabled)button.title=item.description;
button.onclick=()=>{if(item.disabled)return;closeCommandDialog();if(item.run)item.run()};
list.append(button);
});
}
function openCommandDialog(mode='help'){
const overlay=ensureCommandDialog(),panel=overlay.querySelector('.sc-command-panel'),title=$('sc-command-title'),input=$('sc-command-input'),footer=panel.querySelector('.sc-command-footer');
title.textContent=mode==='search'?'Quick search':'Help & keyboard shortcuts';
input.hidden=mode!=='search';input.value='';footer.textContent=mode==='search'?'Type to filter editor tools and actions · Esc to close':'Disabled items are shown with the dependency that is still missing · Esc to close';
if(mode==='search')renderCommandList('');else renderShortcutHelp();overlay.hidden=false;
if(mode==='search')input.focus();else panel.querySelector('button').focus();
}
function openHelp(){openCommandDialog('help')}
function openCommandSearch(){openCommandDialog('search')}

let studioViewer=null,studioOpen=false,studioRequest=0,studioRefreshTimer=null,studioRuntimePromise=null;
function closeStudioView(){
if(!studioOpen)return;
studioOpen=false;studioRequest++;clearTimeout(studioRefreshTimer);
if(studioViewer){studioViewer.destroy();studioViewer=null}
$('sc-studio-badges').replaceChildren();
const workspace=document.querySelector('#seatcanvas-editor .sc-workspace');
workspace.classList.remove('is-3d-studio');
$('sc-studio-view').hidden=true;$('sc-studio-inspector').hidden=true;
$('sc-preview-2d-launch').setAttribute('aria-pressed','true');
$('sc-preview-3d-launch').setAttribute('aria-pressed','false');
if(S.doc)requestAnimationFrame(()=>fit());
}
async function openStudioView(){
if(!S.doc){notice('Choose or create a chart before opening 3D.',true);return}
if(studioOpen)return;
studioOpen=true;const request=++studioRequest;
document.querySelector('#seatcanvas-editor .sc-workspace').classList.add('is-3d-studio');
$('sc-studio-view').hidden=false;$('sc-studio-inspector').hidden=false;
$('sc-preview-2d-launch').setAttribute('aria-pressed','false');
$('sc-preview-3d-launch').setAttribute('aria-pressed','true');
await mountStudioView(request);
}
async function mountStudioView(request){
 try{
  const base=String(cfg.buyerAssetsUrl||'');if(!base)throw new Error('3D assets are unavailable.');
  if(!studioRuntimePromise){const version=encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19');studioRuntimePromise=Promise.all([import(base+'seatcanvas-buyer-core.js?v='+version),import(base+'seatcanvas-buyer-3d.js?v='+version)])}
  const[core,renderer]=await studioRuntimePromise;if(!studioOpen||request!==studioRequest||!S.doc)return;
  const snapshot=copy(S.doc);snapshot.categories=Array.isArray(snapshot.metadata?.categories)?snapshot.metadata.categories:[];
  $('sc-studio-seats').textContent=snapshot.objects.filter(o=>o.type==='seat').length.toLocaleString();$('sc-studio-sections').textContent=snapshot.sections.length.toLocaleString();$('sc-studio-floors').textContent=snapshot.floors.length.toLocaleString();
  studioViewer=renderer.createBuyer3DViewer($('sc-studio-canvas'),$('sc-studio-badges'),core.buildBuyerModel(snapshot),{onContextLost:()=>{closeStudioView();notice('3D became unavailable. Returned to 2D editing.',true)}});
  studioViewer.setFloor(S.floor||'');
 }catch(error){if(request===studioRequest&&studioOpen){closeStudioView();notice('3D is unavailable. '+String(error?.message||''),true)}}
}
function scheduleStudioPreviewRefresh(){
 if(!studioOpen)return;clearTimeout(studioRefreshTimer);studioRefreshTimer=setTimeout(()=>{
  if(!studioOpen)return;const camera=studioViewer?.getViewState?.();studioViewer?.destroy();studioViewer=null;$('sc-studio-badges').replaceChildren();const request=++studioRequest;
  mountStudioView(request).then(()=>{if(camera&&studioOpen)studioViewer?.restoreViewState?.(camera)});
 },320);
}
$('sc-studio-return').onclick=closeStudioView;
$('sc-studio-detail').onclick=()=>studioViewer?.showRowDetail();
$('sc-studio-reset').onclick=()=>studioViewer?.resetView();
$('sc-studio-in').onclick=()=>studioViewer?.zoomIn();
$('sc-studio-out').onclick=()=>studioViewer?.zoomOut();

let panoramaFocus=null,panoramaFrame=null;
function panoramaRecords(){S.doc.metadata=S.doc.metadata||{};if(!Array.isArray(S.doc.metadata.panoramas))S.doc.metadata.panoramas=[];return S.doc.metadata.panoramas}
function panoramaScope(){return $('sc-panorama-scope').value}
function renderPanoramaStatus(){
  const [scope,id]=panoramaScope().split(':');
  const record=panoramaRecords().find(p=>p.scope===scope&&p.id===id);
  $('sc-panorama-current').textContent=record?'Image assigned · Media #'+record.attachmentId:'No image assigned. The buyer will use the next available location or live 3D.';
  $('sc-panorama-remove').disabled=!record;
}
$('sc-panorama-open').onclick=()=>{
  if(!S.doc){notice('Open a chart first.',true);return}
  panoramaFocus=document.activeElement;
  const select=$('sc-panorama-scope');select.replaceChildren(new Option('Venue','venue:venue'));
  const add=(scope,id,label)=>{if(id&&!Array.from(select.options).some(o=>o.value===scope+':'+id))select.add(new Option(label,scope+':'+id))};
  (S.doc.floors||[]).forEach(f=>add('floor',f.id,'Floor · '+(f.name||f.id)));
  const item=selected();
  if(item){
    const section=S.doc.sections.find(s=>s.id===(item.section_id||item.id));
    if(section)add('section',section.id,'Section · '+(section.name||section.id));
    const row=S.doc.objects.find(o=>o.type==='row'&&o.id===(item.row_id||item.id));
    if(row)add('row',row.id,'Row · '+(row.label||row.id));
    if(item.type==='seat')add('seat',item.id,'Seat · '+(item.label||item.id));
  }
  select.value=select.options[select.options.length-1].value;
  renderPanoramaStatus();$('sc-panorama-dialog').hidden=false;select.focus();
};
$('sc-panorama-scope').onchange=renderPanoramaStatus;
$('sc-panorama-choose').onclick=()=>{
  if(!window.wp?.media){notice('The WordPress Media Library is unavailable.',true);return}
  const scopeValue=panoramaScope();
  panoramaFrame=wp.media({title:'Choose a 360° panorama',library:{type:'image'},multiple:false,button:{text:'Use panorama'}});
  panoramaFrame.on('select',()=>{
    const image=panoramaFrame.state().get('selection').first().toJSON();
    const [scope,id]=scopeValue.split(':');
    checkpoint();const records=panoramaRecords();
    S.doc.metadata.panoramas=records.filter(p=>p.scope!==scope||p.id!==id);
    S.doc.metadata.panoramas.push({scope,id,attachmentId:image.id,previewUrl:image.sizes?.medium_large?.url||image.sizes?.large?.url||image.url,viewFromSeatUrl:image.url});
    dirty();renderPanoramaStatus();
  });panoramaFrame.open();
};
$('sc-panorama-remove').onclick=()=>{
  const [scope,id]=panoramaScope().split(':');checkpoint();
  S.doc.metadata.panoramas=panoramaRecords().filter(p=>p.scope!==scope||p.id!==id);
  dirty();renderPanoramaStatus();
};
function closePanoramaDialog(){$('sc-panorama-dialog').hidden=true;panoramaFocus?.focus()}
$('sc-panorama-close').onclick=closePanoramaDialog;
$('sc-panorama-dialog').onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();closePanoramaDialog()}};
let previewViewer=null,previewMapRenderer=null,previewDocument=null,previewLastFocus=null,previewMode='2d';
let previewCard=null,previewModel=null,previewSelection=new Set(),previewPanorama=null,previewPanoRequest=0;
function closePreviewPanorama(){previewPanoRequest++;previewPanorama?.destroy();previewPanorama=null}
async function openPreviewSeatView(id){
  if(previewMode!=='3d')await switchAdminBuyerPreview('3d');
  closePreviewPanorama();const request=previewPanoRequest;
  const seat=previewModel?.seatById.get(id);
  if(!seat||!previewViewer)return;
  const base=String(cfg.buyerAssetsUrl||'');
  const core=await import(base+'seatcanvas-buyer-core.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19'));
  const media=core.resolveSeatPanorama(previewModel,seat);
  if(media){
    try{
      const module=await import(base+'seatcanvas-panorama.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19'));
      if(request!==previewPanoRequest)return;
      previewPanorama=module.createPanorama($('sc-preview-3d-panel'),media,()=>{closePreviewPanorama();previewViewer?.viewFromSeat(id)});
      $('sc-preview-status').textContent='Seat panorama';return;
    }catch(error){}
  }
  previewViewer?.viewFromSeat(id);
}
async function ensurePreviewCard(){
  if(previewCard)return previewCard;
  const base=String(cfg.buyerAssetsUrl||'');
  const module=await import(base+'seatcanvas-buyer-card.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19'));
  if(!previewDocument||$('sc-preview-dialog').hidden)return null;
  if(previewCard)return previewCard;
  previewCard=module.mountDraftBuyerCard($('sc-preview-buyer-hud'),previewModel,{
    focus:id=>previewViewer?.setFocusedSeat(id),
    selection:ids=>{previewSelection.clear();ids.forEach(id=>previewSelection.add(id));previewMapRenderer?.render();previewViewer?.setSelectedSeatIds(ids)},
    view:id=>openPreviewSeatView(id),
    back:()=>{closePreviewPanorama();previewViewer?.resetView()}
  });
  return previewCard;
}
async function renderAdminBuyerPreview2D(){
  const existing=$('sc-preview-canvas');if(!existing||!previewDocument)return;
  previewMapRenderer?.destroy();previewMapRenderer=null;
  const canvas=document.createElement('canvas');canvas.id='sc-preview-canvas';canvas.className=existing.className;canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Interactive 2D buyer preview. Choose a seat to inspect it.');existing.replaceWith(canvas);
  $('sc-preview-status').textContent='Rendering buyer 2D map…';
  try{
    const base=String(cfg.buyerAssetsUrl||'');
    const [core,buyer]=await Promise.all([import(base+'seatcanvas-buyer-core.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19')),import(base+'seatcanvas-buyer.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19'))]);
    if($('sc-preview-dialog').hidden||previewMode!=='2d'||!previewDocument)return;
    previewModel=core.buildBuyerModel(previewDocument);
    await ensurePreviewCard();
    previewMapRenderer=buyer.createBuyerMapPreview(canvas,previewModel,id=>previewCard?.open(id),previewSelection);
    previewMapRenderer.setFloor(S.floor||'');previewMapRenderer.setZone('');
    $('sc-preview-status').textContent='2D buyer map · '+previewModel.seats.length+' seats · Select a seat to inspect it';
  }catch(error){$('sc-preview-status').textContent='The buyer map could not load: '+String(error?.message||'Unknown error')}
}
function closeAdminBuyerPreview(){
  const overlay=$('sc-preview-dialog');if(!overlay||overlay.hidden)return;overlay.hidden=true;
  closePreviewPanorama();previewViewer?.destroy();previewViewer=null;previewMapRenderer?.destroy();previewMapRenderer=null;
  previewCard?.destroy();previewCard=null;previewModel=null;previewSelection.clear();
  delete window.__SEATCANVAS_PREVIEW_TEST__;
  $('sc-preview-3d-badges').replaceChildren();previewDocument=null;
  if(previewLastFocus?.isConnected)previewLastFocus.focus();previewLastFocus=null;
}
async function switchAdminBuyerPreview(mode){
  if($('sc-preview-dialog').hidden)return;
  previewMode=mode==='3d'?'3d':'2d';
  const two=$('sc-preview-mode-2d'),three=$('sc-preview-mode-3d');
  for(const [button,active] of [[two,previewMode==='2d'],[three,previewMode==='3d']]){
    button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
  }
  $('sc-preview-2d-panel').hidden=previewMode!=='2d';$('sc-preview-3d-panel').hidden=previewMode!=='3d';
  closePreviewPanorama();previewCard?.close(false);
  if(previewMode==='2d'){
    previewViewer?.destroy();previewViewer=null;await renderAdminBuyerPreview2D();return;
  }
  previewMapRenderer?.destroy();previewMapRenderer=null;if(previewViewer)return;
  $('sc-preview-status').textContent='Loading interactive 3D venue…';
  try{
    const base=String(cfg.buyerAssetsUrl||'');
    const [core,renderer]=await Promise.all([import(base+'seatcanvas-buyer-core.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19')),import(base+'seatcanvas-buyer-3d.js?v='+encodeURIComponent(cfg.buyerAssetsVersion||'0.1.19'))]);
    if($('sc-preview-dialog').hidden||previewMode!=='3d'||!previewDocument)return;
    previewModel=core.buildBuyerModel(previewDocument);await ensurePreviewCard();
    previewViewer=renderer.createBuyer3DViewer($('sc-preview-3d-canvas'),$('sc-preview-3d-badges'),previewModel,{
      onSeatPick:(id,options)=>{if(options?.needsZoom){const seat=previewModel.seatById.get(id);previewViewer?.focusSection(seat?.sectionId);return}previewCard?.open(id)},
      onViewMode:view=>{$('sc-preview-status').textContent=view==='seat'?'Procedural live 3D seat view':view==='section'?'3D section view':'3D venue · Select a seat to inspect it'}
    });
    previewViewer.setFloor(S.floor||'');previewViewer.setSelectedSeatIds([...previewSelection]);
    if(window.__SEATCANVAS_E2E__===true){
      window.__SEATCANVAS_PREVIEW_TEST__={
        focusFirstSeat(){const id=previewModel.seats[0]?.id;previewViewer?.focusSeatDetail(id)},
        firstSeatPoint(){return previewViewer?.getSeatScreenPoint(previewModel.seats[0]?.id)}
      };
    }
    $('sc-preview-status').textContent='3D venue · Select a seat to inspect it';
  }catch(error){
    previewViewer?.destroy();previewViewer=null;
    await switchAdminBuyerPreview('2d');
    $('sc-preview-status').textContent='3D preview unavailable. Showing the 2D map.';
  }
}
function openAdminBuyerPreview(mode='2d'){if(!S.doc){notice('Choose or create a chart before opening Preview.',true);return}const overlay=$('sc-preview-dialog');previewLastFocus=document.activeElement;previewDocument=copy(S.doc);previewDocument.categories=Array.isArray(previewDocument.categories)?previewDocument.categories:(Array.isArray(previewDocument.metadata?.categories)?previewDocument.metadata.categories:[]);previewDocument.categories=previewDocument.categories.map(c=>({...c,buyerPrice:typeof c.price==='number'?c.price:null,buyerCurrency:previewDocument.metadata?.currency||'USD'}));overlay.hidden=false;$('sc-preview-close').focus();switchAdminBuyerPreview(mode)}

$('sc-preview-reset').onclick=()=>{closePreviewPanorama();previewViewer?.resetView()};
$('sc-preview-zoom-in').onclick=()=>previewPanorama?previewPanorama.zoomIn():previewViewer?.zoomIn();
$('sc-preview-zoom-out').onclick=()=>previewPanorama?previewPanorama.zoomOut():previewViewer?.zoomOut();
$('sc-preview-open').addEventListener('click',()=>openAdminBuyerPreview('2d'));$('sc-preview-2d-launch').addEventListener('click',closeStudioView);$('sc-preview-3d-launch').addEventListener('click',openStudioView);$('sc-preview-mode-2d').addEventListener('click',()=>switchAdminBuyerPreview('2d'));$('sc-preview-mode-3d').addEventListener('click',()=>switchAdminBuyerPreview('3d'));$('sc-preview-close').addEventListener('click',closeAdminBuyerPreview);$('sc-structure-toggle').onclick=()=>setStructureOpen(!S.structureOpen);$('sc-structure-close').onclick=()=>setStructureOpen(false);$('sc-validation-chip').onclick=()=>setValidationPanel($('sc-validation-panel').hidden);
$('sc-validation-close').onclick=()=>setValidationPanel(false,true);
$('sc-validation-panel').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();setValidationPanel(false,true)}});
$('sc-manage-floor').onclick=manageFloorZone;$('sc-undo').onclick=undo;$('sc-redo').onclick=redo;$('sc-save').onclick=save;$('sc-publish').onclick=publish;$('sc-new-chart').onclick=createChart;$('sc-add-floor').onclick=addFloor;$('sc-fit').onclick=()=>S.doc&&fit();$('sc-zoom-in').onclick=()=>{S.scale=Math.min(3,S.scale*1.2);render()};$('sc-zoom-out').onclick=()=>{S.scale=Math.max(.12,S.scale/1.2);render()};$('sc-chart-select').onchange=e=>load(e.target.value);
function duplicateSelection(){const o=selected();if(o&&S.doc.zones.some(z=>z.id===o.id)){notice('Duplicate zones using the structure tools.',true);return}if(!o||!S.doc){notice('Select one object before duplicating.',true);return}if(S.selectedIds.length>1){notice('Duplicate one selected item at a time.',true);return}const isSection=!o.type,parents=isSection?S.doc.objects.filter(item=>item.section_id===o.id&&item.type!=='seat'):['row','table'].includes(o.type)?[o]:[],linkedSeatIds=new Set(parents.flatMap(item=>item.seat_ids||[])),groupObjects=isSection?S.doc.objects.filter(item=>item.section_id===o.id||linkedSeatIds.has(item.id)):['row','table'].includes(o.type)?[o,...S.doc.objects.filter(item=>(o.seat_ids||[]).includes(item.id))]:[o],bounds=transformBounds(o),size={width:Math.max(24,bounds.width),height:Math.max(24,bounds.height)},obstacles=isSection?[...S.doc.sections.filter(item=>item.id!==o.id),...S.doc.objects.filter(item=>!groupObjects.some(child=>child.id===item.id)&&!(item.type==='seat'&&(item.row_id||item.table_id)))]:S.doc.objects.filter(item=>!groupObjects.some(child=>child.id===item.id)),placement=interaction?.findOpenPlacement({x:bounds.x+30,y:bounds.y},size,obstacles,S.doc.chart||{width:1600,height:1000},20)||{x:bounds.x+30,y:bounds.y},dx=placement.x-bounds.x,dy=placement.y-bounds.y,idMap=new Map([[o.id,uuid()]]);groupObjects.forEach(item=>idMap.set(item.id,uuid()));checkpoint();const shiftGeometry=geometry=>{if(!geometry)return;geometry.x=(Number(geometry.x)||0)+dx;geometry.y=(Number(geometry.y)||0)+dy;if(Array.isArray(geometry.points))geometry.points.forEach(point=>{point.x+=dx;point.y+=dy})};const copies=groupObjects.map(item=>{const clone=copy(item);clone.id=idMap.get(item.id);if(clone.section_id&&idMap.has(clone.section_id))clone.section_id=idMap.get(clone.section_id);if(clone.row_id&&idMap.has(clone.row_id))clone.row_id=idMap.get(clone.row_id);if(clone.table_id&&idMap.has(clone.table_id))clone.table_id=idMap.get(clone.table_id);if(Array.isArray(clone.seat_ids))clone.seat_ids=clone.seat_ids.map(id=>idMap.get(id)||id);shiftGeometry(clone.geometry);return clone});if(isSection){const sectionCopy=copy(o);sectionCopy.id=idMap.get(o.id);shiftGeometry(sectionCopy.geometry);S.doc.sections.push(sectionCopy);if(Array.isArray(S.doc.pluginExtensions?.sections3D)){const record=S.doc.pluginExtensions.sections3D.find(item=>item.sectionId===o.id);if(record)S.doc.pluginExtensions.sections3D.push({...copy(record),sectionId:sectionCopy.id})}}else{const rootCopy=copies.find(item=>item.id===idMap.get(o.id));if(rootCopy&&o.type==='seat'){const parent=S.doc.objects.find(item=>(item.seat_ids||[]).includes(o.id));if(parent)parent.seat_ids=[...(parent.seat_ids||[]),rootCopy.id]} }copies.forEach(clone=>S.doc.objects.push(clone));const attributes=S.doc.pluginExtensions?.seatAttributes;if(attributes){groupObjects.filter(item=>item.type==='seat'&&attributes[item.id]).forEach(item=>{attributes[idMap.get(item.id)]=copy(attributes[item.id])})}S.selected=idMap.get(o.id);S.selectedIds=[S.selected];S.structureDirty=true;dirty();notice('Duplicate created beside the original.')}
function removeSeatAndReflow(seat){const row=S.doc.objects.find(item=>item.type==='row'&&(item.seat_ids||[]).includes(seat.id));if(!row)return;const result=SeatCanvasCategories.removeSeatFromRow(S.doc,row,seat.id,uuid);if(result.ok&&row.seat_ids.length)applyRowNumbering(row)}
function deleteSelection(){const o=selected();if(o&&S.doc.zones.some(z=>z.id===o.id)){notice('Manage zones using the floor and zone tools.',true);return}if(!o||!S.doc){notice('Select one object before deleting.',true);return}if(S.selectedIds.length>1){notice('Delete one selected item at a time.',true);return}const linked=o.type==='row'||o.type==='table'?(o.seat_ids||[]).length:0,confirmText=linked?'Delete this '+o.type+' and its '+linked+' linked seat(s)? This cannot be undone except with Undo.':'Delete selected item? This cannot be undone except with Undo.';if(!window.confirm(confirmText))return;checkpoint();if(o.type==='row')SeatCanvasCategories.compactRowsAfterRemoval(S.doc,o);if(o.type==='seat')removeSeatAndReflow(o);const removed=new Set([o.id]);if(!o.type){const children=S.doc.objects.filter(item=>item.section_id===o.id);children.forEach(item=>{removed.add(item.id);(item.seat_ids||[]).forEach(id=>removed.add(id))});S.doc.sections=S.doc.sections.filter(item=>item.id!==o.id);if(Array.isArray(S.doc.pluginExtensions?.sections3D))S.doc.pluginExtensions.sections3D=S.doc.pluginExtensions.sections3D.filter(item=>item.sectionId!==o.id)}else if(o.type==='row'||o.type==='table'){(o.seat_ids||[]).forEach(id=>removed.add(id))}else if(o.type==='seat'){S.doc.objects.forEach(parent=>{if(Array.isArray(parent.seat_ids))parent.seat_ids=parent.seat_ids.filter(id=>id!==o.id)})}S.doc.objects=S.doc.objects.filter(item=>!removed.has(item.id));const attrs=S.doc.pluginExtensions?.seatAttributes;if(attrs){removed.forEach(id=>{delete attrs[id]})}const contextId=!o.type?(o.floor_id||null):o.type==='seat'?(o.row_id||o.table_id||o.section_id||o.floor_id||null):(S.doc.objects.find(item=>item.section_id===o.section_id&&item.id!==o.id&&item.type!=='seat')?.id||o.section_id||o.floor_id||null);const contextExists=!!contextId&&(S.doc.sections.some(item=>item.id===contextId)||S.doc.objects.some(item=>item.id===contextId));S.selected=contextExists?contextId:null;S.selectedIds=S.selected?[S.selected]:[];S.cutoutIndex=null;S.cutoutSectionId=null;S.structureFocusId=contextId;S.structureDirty=true;dirty();notice(o.type==='seat'?'Seat removed and the row layout compacted.':o.type==='row'?'Row removed and the remaining rows compacted.':'Selected item deleted.');}
$('sc-duplicate').addEventListener('click',event=>{event.preventDefault();duplicateSelection()});
$('sc-delete').addEventListener('click',event=>{event.preventDefault();deleteSelection()});
$('sc-chart-title').onchange=()=>{if(S.doc){checkpoint();S.doc.chart.title=$('sc-chart-title').value;dirty()}};document.querySelectorAll('.sc-tool').forEach(b=>b.onclick=()=>tool(b.dataset.tool));$('sc-help-shortcuts').onclick=openHelp;$('sc-quick-search').onclick=openCommandSearch;
(function(){const workspace=root.querySelector('.sc-workspace'),rail=$('sc-toggle-rail'),inspector=$('sc-toggle-inspector');if(rail&&workspace)rail.addEventListener('click',()=>{const collapsed=workspace.classList.toggle('is-rail-collapsed');rail.setAttribute('aria-pressed',String(collapsed));rail.title=collapsed?'Show the tools panel':'Hide the tools panel'});if(inspector&&workspace)inspector.addEventListener('click',()=>{const collapsed=workspace.classList.toggle('is-inspector-collapsed');inspector.setAttribute('aria-pressed',String(collapsed));inspector.title=collapsed?'Show the properties panel':'Hide the properties panel'});const overflow=$('sc-overflow'),overflowToggle=$('sc-overflow-toggle'),overflowMenu=$('sc-overflow-menu');if(overflowToggle&&overflowMenu){const closeOverflow=()=>{overflowMenu.hidden=true;overflowToggle.setAttribute('aria-expanded','false')};overflowToggle.addEventListener('click',event=>{event.stopPropagation();const willOpen=overflowMenu.hidden;overflowMenu.hidden=!willOpen;overflowToggle.setAttribute('aria-expanded',String(willOpen))});document.addEventListener('click',event=>{if(overflow&&!overflow.contains(event.target))closeOverflow()});document.addEventListener('keydown',event=>{if(event.key==='Escape')closeOverflow()});overflowMenu.addEventListener('click',closeOverflow)}const topSearch=$('sc-top-search');if(topSearch)topSearch.addEventListener('click',openCommandSearch);const overflowSearch=$('sc-overflow-search');if(overflowSearch)overflowSearch.addEventListener('click',openCommandSearch);const overflowShortcuts=$('sc-overflow-shortcuts');if(overflowShortcuts)overflowShortcuts.addEventListener('click',openHelp);window.SeatCanvasEditorShell={toggleRail:()=>rail&&rail.click(),toggleInspector:()=>inspector&&inspector.click()};})();
(function(){const dialog=$('sc-category-dialog');if(!dialog)return;const close=$('sc-category-close');if(close)close.addEventListener('click',closeCategoryDialog);const form=$('sc-category-form');if(form)form.addEventListener('submit',saveCategoryForm);const reset=$('sc-category-reset');if(reset)reset.addEventListener('click',()=>resetCategoryForm());$('sc-category-seat-style')?.addEventListener('change',syncCategorySeatPreview);$('sc-category-color')?.addEventListener('input',syncCategorySeatPreview);dialog.addEventListener('mousedown',event=>{if(event.target===dialog)closeCategoryDialog()})})();
(function(){const overflowNew=$('sc-overflow-new');if(overflowNew)overflowNew.addEventListener('click',openImportDialog);const overflowImport=$('sc-overflow-import');if(overflowImport)overflowImport.addEventListener('click',openImportDialog);const dialog=$('sc-import-dialog');if(!dialog)return;const close=$('sc-import-close');if(close)close.addEventListener('click',closeImportDialog);const cancel=$('sc-import-cancel');if(cancel)cancel.addEventListener('click',closeImportDialog);const submit=$('sc-import-submit');if(submit)submit.addEventListener('click',submitImportDialog);const select=$('sc-import-template');if(select)select.addEventListener('change',updateTemplateHint);const file=$('sc-import-file');if(file)file.addEventListener('change',event=>readImportFile(event.target.files&&event.target.files[0]));dialog.addEventListener('mousedown',event=>{if(event.target===dialog)closeImportDialog()})})();
(function(){const dialog=$('sc-fill-dialog');if(!dialog)return;const close=$('sc-fill-close');if(close)close.addEventListener('click',closeFillDialog);const cancel=$('sc-fill-cancel');if(cancel)cancel.addEventListener('click',closeFillDialog);const submit=$('sc-fill-submit');if(submit)submit.addEventListener('click',submitFillDialog);const grow=$('sc-fill-grow');if(grow)grow.addEventListener('click',growSectionToFit);['sc-fill-target','sc-fill-rowmode','sc-fill-rows','sc-fill-seatpitch','sc-fill-rowpitch','sc-fill-rowlabelmode','sc-fill-seqt','sc-fill-dir','sc-fill-skipio','sc-fill-layout','sc-fill-bow'].forEach(id=>{const input=$(id);if(input){input.addEventListener('input',updateFillPreview);input.addEventListener('change',updateFillPreview)}});dialog.addEventListener('mousedown',event=>{if(event.target===dialog)closeFillDialog()})})();
document.addEventListener('keydown',e=>{
const preview=$('sc-preview-dialog');if(e.key==='Escape'&&preview&&!preview.hidden){e.preventDefault();closeAdminBuyerPreview();return}if(preview&&!preview.hidden&&e.key==='Tab'){const focusable=[...preview.querySelectorAll('button:not([disabled])')].filter(el=>el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}const categoryDialog=$('sc-category-dialog');
if(e.key==='Escape'&&categoryDialog&&!categoryDialog.hidden){e.preventDefault();closeCategoryDialog();return}
if(categoryDialog&&!categoryDialog.hidden&&e.key==='Tab'){const focusable=[...categoryDialog.querySelectorAll('button:not([disabled]),input:not([hidden]),[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}
const importDialog=$('sc-import-dialog');
if(e.key==='Escape'&&importDialog&&!importDialog.hidden){e.preventDefault();closeImportDialog();return}
if(importDialog&&!importDialog.hidden&&e.key==='Tab'){const focusable=[...importDialog.querySelectorAll('button:not([disabled]),input:not([hidden]),textarea:not([hidden]),select:not([hidden]),summary,[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}
const fillDialog=$('sc-fill-dialog');
if(e.key==='Escape'&&fillDialog&&!fillDialog.hidden){e.preventDefault();closeFillDialog();return}
if(fillDialog&&!fillDialog.hidden&&e.key==='Tab'){const focusable=[...fillDialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}
const dialog=$('sc-command-dialog');
if(e.key==='Escape'&&dialog&&!dialog.hidden){e.preventDefault();closeCommandDialog();return}if(e.key==='Escape'&&S.structureOpen){e.preventDefault();setStructureOpen(false);return}
if(dialog&&!dialog.hidden){
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCommandSearch();return}
if(e.key==='Tab'){
const focusable=[...dialog.querySelectorAll('button:not([disabled]),input:not([hidden]),[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null);
if(focusable.length){
const first=focusable[0],last=focusable[focusable.length-1];
if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
}
}
return;
}
const typing=e.target.matches('input,textarea,select,[contenteditable="true"]');
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCommandSearch();return}
if(typing)return;
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
if(e.key==='?'){e.preventDefault();openHelp();return}
if(e.code==='Space'&&!e.repeat){e.preventDefault();if(S.spacePanTool===null){S.spacePanTool=S.tool;tool('pan')}return}
const k={v:'select',c:'seat_select',m:'select_similar',a:'brush_select',h:'pan',o:'section',r:'row',t:'table',b:'booth',g:'general_admission',f:'focal_point',x:'label',w:'wayfinding',p:'paint_category',y:'paint_seat_type',n:'edit_points'};
if(k[e.key.toLowerCase()]){e.preventDefault();tool(k[e.key.toLowerCase()]);return}
if(e.key.toLowerCase()==='k'){e.preventDefault();notice('Trace from my plan requires the secure reference-plan uploader, which is still pending.',true)}
});
document.addEventListener('keyup',e=>{if(e.code==='Space'&&S.spacePanTool!==null){const previous=S.spacePanTool;S.spacePanTool=null;tool(previous)}});
window.addEventListener('blur',()=>{if(S.spacePanTool!==null){const previous=S.spacePanTool;S.spacePanTool=null;tool(previous)}});

// Component catalog and shared library.
(function(){
const library=window.SeatCanvasLibrary,dialog=$('sc-library-dialog'),launch=$('sc-library-open');
if(!library||!dialog||!launch)return;
const catalog=$('sc-library-catalog'),search=$('sc-library-search'),message=$('sc-library-status');
let stored=[],lastFocus=null,loaded=false,busy=false;
const builtins=library.list();
function statusText(text){message.textContent=text}
function all(){const map=new Map(builtins.map(t=>[t.id,{...t,builtin:true}]));stored.forEach(t=>map.set(t.id,{...t,builtin:false}));return [...map.values()]}
function documentFor(t){return t.builtin?library.build(t.id):t.document}
function thumbnail(doc){
 const c=document.createElement('canvas');c.width=240;c.height=135;c.className='sc-library-thumb';c.setAttribute('aria-hidden','true');
 const x=c.getContext('2d'),w=Number(doc.chart.width)||600,h=Number(doc.chart.height)||360;
 x.fillStyle='#192333';x.fillRect(0,0,240,135);
 const scale=Math.min(205/(w+h*.3),106/h),ox=(240-(w+h*.3)*scale)/2,oy=(135-h*scale*.72)/2;
 const project=p=>({x:ox+(p.x+p.y*.3)*scale,y:oy+p.y*scale*.72});
 function face(points,fill,stroke){x.beginPath();points.forEach((q,i)=>{i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y)});x.closePath();x.fillStyle=fill;x.fill();if(stroke){x.strokeStyle=stroke;x.lineWidth=.7;x.stroke()}}
 function poly(points,fill,stroke,height=0){const pts=points.map(project);
   if(height){for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];face([a,b,{x:b.x,y:b.y+height},{x:a.x,y:a.y+height}],'#263449',stroke)}}
   face(pts,fill,stroke);
 }
 function box(g){return [{x:g.x,y:g.y},{x:g.x+g.width,y:g.y},{x:g.x+g.width,y:g.y+g.height},{x:g.x,y:g.y+g.height}]}
 poly(box({x:0,y:0,width:w,height:h}),'#344256','#536478');
 doc.sections.forEach(s=>poly(s.geometry.points||box(s.geometry),'#526786','#7187a2'));
 doc.objects.filter(o=>o.type!=='seat'&&o.type!=='row').forEach(o=>{const g=o.geometry;if(g&&g.width&&g.height)poly(g.points||box(g),o.style?.fill||'#758aad',o.style?.stroke||'#a1b1c4',Math.min(7,Number(o.style?.heightM||0)*4))});
 doc.objects.filter(o=>o.type==='seat').forEach(o=>{const g=o.geometry,q=project({x:g.x+(g.width||0)/2,y:g.y+(g.height||0)/2});x.fillStyle='#a0b4f5';x.fillRect(q.x-1.5,q.y-1.5,3,2.5)});
 return c;
}
function renderCatalog(){
 catalog.replaceChildren();const query=search.value.trim().toLowerCase(),entries=all().filter(t=>(t.name+' '+t.category+' '+(t.description||'')).toLowerCase().includes(query));
 const groups=[...new Set([...library.groups,...entries.map(t=>t.category)])];
 groups.forEach(group=>{const items=entries.filter(t=>t.category===group);if(!items.length)return;
 const section=document.createElement('section'),heading=document.createElement('h3'),grid=document.createElement('div');heading.textContent=group;grid.className='sc-library-grid';section.append(heading,grid);
 items.forEach(t=>{const card=document.createElement('article');card.className='sc-library-card';const title=document.createElement('strong'),desc=document.createElement('small'),apply=document.createElement('button');title.textContent=t.name;desc.textContent=t.description||'Saved component';apply.type='button';apply.className='button';apply.textContent='Apply';apply.setAttribute('aria-label','Apply '+t.name);apply.onclick=()=>applyTemplate(t);card.append(thumbnail(documentFor(t)),title,desc,apply);grid.append(card)});catalog.append(section)});
 if(!entries.length)catalog.textContent='No templates match your search.';
}
function close(){dialog.hidden=true;const form=$('sc-library-save-form');if(form)form.hidden=true;if(lastFocus?.isConnected)lastFocus.focus();lastFocus=null}
async function open(){lastFocus=document.activeElement;dialog.hidden=false;search.value='';renderCatalog();search.focus();
 if(loaded||busy)return;busy=true;statusText('Loading shared library…');
 try{const result=await api('template-library');stored=result.templates||[];loaded=true;renderCatalog();statusText('')}catch(e){statusText('Shared library could not load. '+e.message)}finally{busy=false}}
function applyTemplate(t){
 if(!S.doc){statusText('Create or select a chart first.');return}
 if(studioOpen)closeStudioView();
 let f=floor(),z=S.doc.zones.find(x=>x.floor_id===f?.id);const doc=documentFor(t);
 if(S.doc.objects.length+doc.objects.length>20000){statusText('This insertion would exceed the chart limit of 20,000 objects.');return}
 checkpoint();
 if(!f||(t.id==='floor')){f={id:uuid(),name:t.id==='floor'?'Venue floor':'Ground floor'};S.doc.floors.push(f);z=null;S.floor=f.id}
 if(!z||(t.id==='zone')){z={id:uuid(),name:t.id==='zone'?'Seated zone':'Main zone',floor_id:f.id};S.doc.zones.push(z)}
 const center=world({x:canvas.clientWidth/2,y:canvas.clientHeight/2}),scale=(S.doc.chart.unit==='m')===(doc.chart.unit==='m')?1:(S.doc.chart.unit==='m'?0.1:10);
 const x=Math.max(0,Math.min(Number(S.doc.chart.width),center.x)),y=Math.max(0,Math.min(Number(S.doc.chart.height),center.y));
 const ids=library.insert(S.doc,doc,{floorId:f.id,zoneId:z.id,x,y,scale,preserveStructure:doc.zones.length>1||doc.floors.length>1},uuid);
 S.floor=f.id;S.selected=ids[0]||null;S.selectedIds=S.selected?[S.selected]:[];tool('select');close();dirty();notice(t.name+' inserted. Select any component to edit it.');
}
async function saveTemplates(templates){
 const result=await api('template-library',{method:'POST',body:JSON.stringify({templates})});stored=result.templates||[];loaded=true;renderCatalog();
}
launch.onclick=open;$('sc-library-close').onclick=close;search.oninput=renderCatalog;
dialog.addEventListener('mousedown',e=>{if(e.target===dialog)close()});
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}else if(e.key==='Tab'){
 const focus=[...dialog.querySelectorAll('button:not([disabled]),input:not([hidden])')].filter(el=>el.getClientRects().length);
 if(e.shiftKey&&document.activeElement===focus[0]){e.preventDefault();focus.at(-1)?.focus()}
 else if(!e.shiftKey&&document.activeElement===focus.at(-1)){e.preventDefault();focus[0]?.focus()}
}});
const saveForm=$('sc-library-save-form'),saveName=$('sc-library-save-name');
$('sc-library-save-selection').onclick=()=>{
 if(!S.doc||!(S.selectedIds.length||S.selected)){statusText('Select a component on the canvas first, then open the library.');return}
 saveForm.hidden=false;saveName.value='My component';saveName.focus();statusText('');
};
$('sc-library-save-cancel').onclick=()=>{saveForm.hidden=true;launch.focus();$('sc-library-save-selection').focus()};
saveForm.onsubmit=async e=>{
 e.preventDefault();const name=saveName.value.trim().slice(0,100);if(!name){saveName.focus();return}
 try{const doc=library.extract(S.doc,S.selectedIds.length?S.selectedIds:[S.selected],name,uuid);
 const item={id:'custom-'+uuid(),name,category:'My templates',description:'Saved from the editor',document:doc};
 statusText('Saving component…');await saveTemplates([item]);saveForm.hidden=true;statusText('Saved '+name+'.');
 }catch(error){statusText(error.message)}
};
$('sc-library-import').onclick=()=>$('sc-library-file').click();
$('sc-library-file').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 try{if(file.size>8388608)throw Error('Library files must be 8 MB or smaller.');
 const data=library.inspectLibrary(JSON.parse(await file.text()));statusText('Importing library…');await saveTemplates(data.templates);statusText('Imported '+data.templates.length+' templates.');
 }catch(error){statusText('Import failed. '+error.message)}
};
$('sc-library-export').onclick=()=>{
 try{const templates=all().map(t=>({id:t.id,name:t.name,category:t.category,description:t.description||'',document:documentFor(t)}));
 const blob=new Blob([JSON.stringify({format:'seatcanvas-template-library',version:1,templates},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='seatcanvas-template-library.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);statusText('Exported '+templates.length+' templates.');
 }catch(e){statusText('Export failed. '+e.message)}
};
})();

// Precision layout is a deliberate, previewed operation. It never changes the
// document until Apply is pressed and uses the normal undo/autosave pipeline.
let precisionIds=[],precisionFocus=null;
let guideFocus=null;
function openSmartGuides(){
 const dialog=$('sc-guides-dialog');if(!dialog?.showModal)return;
 guideFocus=document.activeElement;
 $('sc-guide-objects').checked=guideSettings.objects;
 $('sc-guide-grid').checked=guideSettings.grid;
 $('sc-guide-size').value=String(guideSettings.gridSize);
 dialog.showModal();
}
const guidesDialog=$('sc-guides-dialog');
if(guidesDialog){
 $('sc-guides-open').onclick=openSmartGuides;
 $('sc-guide-close').onclick=()=>guidesDialog.close();
 guidesDialog.addEventListener('keydown',event=>event.stopPropagation());
 const updateGuides=()=>{
  guideSettings.objects=$('sc-guide-objects').checked;guideSettings.grid=$('sc-guide-grid').checked;
  const size=Number($('sc-guide-size').value);
  if(Number.isFinite(size)&&size>=.01&&size<=10000)guideSettings.gridSize=size;
  try{localStorage.setItem('seatcanvas-guide-settings',JSON.stringify(guideSettings))}catch(error){}
 };
 ['sc-guide-objects','sc-guide-grid','sc-guide-size'].forEach(id=>$(id).addEventListener('change',updateGuides));
 guidesDialog.addEventListener('close',()=>{$('sc-guide-size').value=String(guideSettings.gridSize);if(guideFocus?.isConnected)guideFocus.focus();guideFocus=null});
}
function openPrecision(){
 if(!S.doc||!window.SeatCanvasPrecision){notice('Load a chart first.',true);return}
 const ids=S.selectedIds.length?[...S.selectedIds]:S.selected?[S.selected]:[];
 if(!ids.length){notice('Select canvas items before opening Precision layout.',true);return}
 const dialog=$('sc-precision-dialog');
 if(!dialog||typeof dialog.showModal!=='function'){notice('Precision layout requires browser dialog support.',true);return}
 precisionIds=ids;precisionFocus=document.activeElement;
 $('sc-precision-operation').value=ids.length===1?'grid':'left';
 refreshPrecision();dialog.showModal();$('sc-precision-operation').focus();
}
function precisionPlan(){
 return window.SeatCanvasPrecision.plan(S.doc,precisionIds,$('sc-precision-operation').value,Number($('sc-precision-grid').value));
}
function refreshPrecision(){
 const op=$('sc-precision-operation').value,summary=$('sc-precision-summary'),list=$('sc-precision-moves');
 $('sc-precision-grid-label').hidden=op!=='grid';list.replaceChildren();
 const result=precisionPlan();
 $('sc-precision-apply').disabled=!result.ok||!result.moves.length;
 if(!result.ok){summary.textContent=result.error;return}
 summary.textContent=result.moves.length
  ?result.moves.length+' group(s) will move. Review the offsets and check overlaps before publishing.'
  :'The selected items already match this layout.';
 const items=new Map([...(S.doc.sections||[]),...(S.doc.objects||[])].map(item=>[item.id,item]));
 const format=n=>Number(n.toFixed(3)).toString();
 result.moves.slice(0,20).forEach(move=>{
  const li=document.createElement('li'),item=items.get(move.id);
  li.textContent=(item?.label||item?.name||item?.type||move.id)+' · Δx '+format(move.dx)+' · Δy '+format(move.dy);
  list.appendChild(li);
 });
 if(result.moves.length>20){const li=document.createElement('li');li.textContent='And '+(result.moves.length-20)+' more';list.appendChild(li)}
}
const precisionDialog=$('sc-precision-dialog');
let spacingFocus=null;
function openSpacingReview(){
 if(!S.doc||!S.floor||!window.SeatCanvasPrecision){notice('Open a chart and select a floor first.',true);return}
 const dialog=$('sc-spacing-dialog');
 if(!dialog||typeof dialog.showModal!=='function'){notice('Seat overlap review requires browser dialog support.',true);return}
 spacingFocus=document.activeElement;
 const result=window.SeatCanvasPrecision.auditSeats(S.doc,S.floor);
 const list=$('sc-spacing-results'),summary=$('sc-spacing-summary');list.replaceChildren();
 summary.textContent=result.pairs.length+' possible overlap pair(s). '+
  (result.complete?'Floor scan completed.':'Scan incomplete. Some seats or pairs may have been skipped.');
 const items=new Map(S.doc.objects.map(item=>[item.id,item]));
 result.pairs.forEach(pair=>{
  const li=document.createElement('li'),button=document.createElement('button');
  button.type='button';button.className='button';
  const name=id=>items.get(id)?.label||id;
  button.textContent='Select '+name(pair[0])+' and '+name(pair[1]);
  button.onclick=()=>{S.selectedIds=[...pair];S.selected=pair[1];S.structureFocusId=pair[1];dialog.close();render();notice('Possible overlap selected for inspection.')};
  li.appendChild(button);list.appendChild(li);
 });
 dialog.showModal();$('sc-spacing-close').focus();
}
const spacingDialog=$('sc-spacing-dialog');
if(spacingDialog){
 $('sc-spacing-open').onclick=openSpacingReview;
 $('sc-spacing-close').onclick=()=>spacingDialog.close();
 spacingDialog.addEventListener('keydown',event=>event.stopPropagation());
 spacingDialog.addEventListener('close',()=>{if(spacingFocus?.isConnected)spacingFocus.focus();spacingFocus=null});
}
if(precisionDialog){
 $('sc-precision-open').onclick=openPrecision;
 $('sc-precision-operation').onchange=refreshPrecision;
 $('sc-precision-grid').oninput=refreshPrecision;
 $('sc-precision-close').onclick=()=>precisionDialog.close();
 precisionDialog.addEventListener('close',()=>{precisionIds=[];if(precisionFocus?.isConnected)precisionFocus.focus();precisionFocus=null});
 precisionDialog.addEventListener('keydown',event=>event.stopPropagation());
 $('sc-precision-apply').onclick=()=>{
  const result=precisionPlan();
  if(!result.ok||!result.moves.length){refreshPrecision();return}
  checkpoint();
  if(!window.SeatCanvasPrecision.apply(S.doc,result)){S.undo.pop();notice('Layout changed. Reopen the tool and try again.',true);return}
  precisionDialog.close();dirty();notice('Precision layout applied. Use Undo to revert.');
 };
}
function resize(){const r=canvas.getBoundingClientRect(),d=Math.max(1,Math.min(2,devicePixelRatio||1)),width=Math.max(1,Math.round(r.width*d)),height=Math.max(1,Math.round(r.height*d));if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;ctx.setTransform(d,0,0,d,0,0);if(S.doc)fit();else render()}let resizeFrame=0;if(typeof ResizeObserver!=='undefined'&&canvas.parentElement){const canvasResizeObserver=new ResizeObserver(()=>{if(resizeFrame)cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})});canvasResizeObserver.observe(canvas.parentElement)}window.addEventListener('resize',resize);window.addEventListener('resize',()=>{if(!$('sc-preview-dialog').hidden&&previewMode==='2d')requestAnimationFrame(renderAdminBuyerPreview2D)});window.addEventListener('blur',cancelCanvasGesture);resize();setupPaletteDragDrop();loadList();
})();
