(function(root,factory){
'use strict';
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;
if(root)root.SeatCanvasStructure=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null),function(){
'use strict';
const TYPE_LABELS={row:'Row',seat:'Seat',table:'Table',booth:'Booth',general_admission:'General admission',stage:'Stage / fixture',shape:'Shape',aisle:'Aisle',entrance:'Entrance',wayfinding:'Wayfinding',label:'Text label'};
function asId(value){return value===undefined||value===null?'':String(value)}
function typeLabel(type){return TYPE_LABELS[type]||String(type||'Canvas item').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}
function objectLabel(item){
const type=item?.type||'object',raw=String(item?.label||item?.name||'').trim();
if(type==='seat'){const number=item?.seat_number??(raw&&/^\d+$/.test(raw)?raw:'');return number!==''?'Seat '+number:(raw||'Seat')}
return raw||typeLabel(type);
}
function group(label,children,key){return{id:null,kind:'group',key:key||label,label,selectable:false,children:children||[]}}
function buildStructureTree(document){
const doc=document&&typeof document==='object'?document:{};
const floors=Array.isArray(doc.floors)?doc.floors:[],zones=Array.isArray(doc.zones)?doc.zones:[],sections=Array.isArray(doc.sections)?doc.sections:[],objects=Array.isArray(doc.objects)?doc.objects:[];
const floorIds=new Set(floors.map(f=>asId(f.id))),sectionById=new Map(sections.map(s=>[asId(s.id),s])),objectById=new Map(objects.map(o=>[asId(o.id),o])),consumed=new Set(),addedSections=new Set();
function parentOfSeat(seat){
const row=objectById.get(asId(seat?.row_id));if(row?.type==='row')return row;
const table=objectById.get(asId(seat?.table_id));if(table?.type==='table')return table;
return null;
}
function linkedSeats(parent){
const ids=[],seen=new Set(),add=id=>{const key=asId(id),seat=objectById.get(key);if(key&&seat?.type==='seat'&&!seen.has(key)){seen.add(key);ids.push(seat)}};
(Array.isArray(parent?.seat_ids)?parent.seat_ids:[]).forEach(add);
objects.forEach(seat=>{
if(seat?.type!=='seat')return;
if(parent.type==='row'&&asId(seat.row_id)===asId(parent.id))add(seat.id);
if(parent.type==='table'&&asId(seat.table_id)===asId(parent.id))add(seat.id);
});
return ids;
}
function objectNode(item,floorId){
const id=asId(item.id),children=[];if(id)consumed.add(id);
if(item.type==='row'||item.type==='table')linkedSeats(item).forEach(seat=>{
const seatId=asId(seat.id);if(seatId)consumed.add(seatId);
children.push({id:seatId,kind:'object',objectType:'seat',typeLabel:'Seat',label:objectLabel(seat),floorId:floorId||asId(seat.floor_id)||null,selectable:true,children:[]});
});
return{id,kind:'object',objectType:item.type||'object',typeLabel:typeLabel(item.type),label:objectLabel(item),floorId:floorId||asId(item.floor_id)||null,selectable:true,children};
}
function objectNodes(items,floorId){
const nodes=[];items.forEach(item=>{
const id=asId(item.id);if(!id||consumed.has(id))return;
if(item.type==='seat'&&parentOfSeat(item))return;
nodes.push(objectNode(item,floorId));
});return nodes;
}
function sectionNode(section,floorId){
const id=asId(section.id);if(id)addedSections.add(id);
const children=objectNodes(objects.filter(item=>asId(item.section_id)===id),floorId);
return{id,kind:'section',label:String(section.name||section.label||'Untitled section'),floorId:floorId||asId(section.floor_id)||null,selectable:true,children};
}
function zoneNode(zone,floorId){
const id=asId(zone.id),childSections=sections.filter(section=>asId(section.floor_id)===asId(zone.floor_id)&&asId(section.zone_id)===id);
return{id,kind:'zone',label:String(zone.name||'Untitled zone'),floorId:floorId||asId(zone.floor_id)||null,selectable:true,children:childSections.map(section=>sectionNode(section,floorId||asId(zone.floor_id)))};
}
function floorNode(floor){
const id=asId(floor.id),floorZones=zones.filter(zone=>asId(zone.floor_id)===id),children=floorZones.map(zone=>zoneNode(zone,id));
const looseSections=sections.filter(section=>asId(section.floor_id)===id&&!addedSections.has(asId(section.id)));
if(looseSections.length)children.push(group('Sections without a zone',looseSections.map(section=>sectionNode(section,id)),'loose-sections-'+id));
const otherObjects=objectNodes(objects.filter(item=>asId(item.floor_id)===id&&!sectionById.has(asId(item.section_id))),id);
if(otherObjects.length)children.push(group('Other canvas items',otherObjects,'floor-objects-'+id));
return{id,kind:'floor',label:String(floor.name||'Untitled floor'),floorId:id,selectable:true,children};
}
const rootChildren=floors.map(floorNode);
const orphanZoneNodes=zones.filter(zone=>!floorIds.has(asId(zone.floor_id))).map(zone=>{
const id=asId(zone.id),childSections=sections.filter(section=>asId(section.zone_id)===id&&!addedSections.has(asId(section.id)));
return{id,kind:'zone',label:String(zone.name||'Untitled zone'),floorId:null,selectable:true,children:childSections.map(section=>sectionNode(section,null))};
});
const orphanSectionNodes=sections.filter(section=>!addedSections.has(asId(section.id))).map(section=>sectionNode(section,null));
const unassignedObjects=objectNodes(objects.filter(item=>!consumed.has(asId(item.id))),null),unassignedChildren=[];
if(orphanZoneNodes.length)unassignedChildren.push(...orphanZoneNodes);
if(orphanSectionNodes.length)unassignedChildren.push(group('Sections without a zone',orphanSectionNodes,'unassigned-sections'));
if(unassignedObjects.length)unassignedChildren.push(group('Other canvas items',unassignedObjects,'unassigned-objects'));
if(unassignedChildren.length)rootChildren.push({id:'__unassigned-floor__',kind:'floor',label:'Unassigned floor',floorId:null,selectable:false,children:unassignedChildren});
const root={id:'chart-root',kind:'chart',label:String(doc.chart?.title||'Untitled chart'),floorId:null,selectable:false,children:rootChildren};
const metrics={floors:floors.length,zones:zones.length,sections:sections.length,objects:objects.length};
metrics.items=metrics.floors+metrics.zones+metrics.sections+metrics.objects;
return{root,metrics};
}
function structureNodeKey(node,parentKey='',index=0){
const id=asId(node?.id),kind=asId(node?.kind)||'node';
if(id)return kind+':'+id;
const ownKey=asId(node?.key);
return kind+':'+(ownKey||((parentKey||'root')+'-'+index));
}
function indexStructureTree(root){
const byKey=new Map();
function visit(node,parentKey,index){
const key=structureNodeKey(node,parentKey,index);
const entry={key,node,parentKey:parentKey||null,children:[]};
byKey.set(key,entry);
const children=Array.isArray(node?.children)?node.children:[];
entry.children=children.map((child,childIndex)=>visit(child,key,childIndex));
return key;
}
const rootKey=root?visit(root,'',0):null;
return{rootKey,byKey};
}
function getVisibleStructureKeys(root,expandedKeys=[]){
const index=indexStructureTree(root),expanded=new Set(expandedKeys||[]),visible=[];
function visit(key){
const entry=index.byKey.get(key);if(!entry)return;
visible.push(key);
if(key===index.rootKey||expanded.has(key))entry.children.forEach(visit);
}
if(index.rootKey)visit(index.rootKey);
return visible;
}
function getStructureNavigationAction(root,currentKey,command,expandedKeys=[]){
const index=indexStructureTree(root),current=index.byKey.get(String(currentKey||''));
if(!current)return null;
const expanded=new Set(expandedKeys||[]),visible=getVisibleStructureKeys(root,expanded),position=visible.indexOf(current.key);
if(position<0)return null;
if(command==='ArrowDown')return position<visible.length-1?{type:'focus',key:visible[position+1]}:null;
if(command==='ArrowUp')return position>0?{type:'focus',key:visible[position-1]}:null;
if(command==='Home')return{type:'focus',key:visible[0]};
if(command==='End')return{type:'focus',key:visible[visible.length-1]};
if(command==='ArrowRight'){
if(!current.children.length)return null;
if(current.key!==index.rootKey&&!expanded.has(current.key))return{type:'expand',key:current.key};
return{type:'focus',key:current.children[0]};
}
if(command==='ArrowLeft'){
if(current.children.length&&current.key!==index.rootKey&&expanded.has(current.key))return{type:'collapse',key:current.key};
return current.parentKey?{type:'focus',key:current.parentKey}:null;
}
if(command==='Enter'||command===' '||command==='Spacebar')return{type:'activate',key:current.key};
return null;
}
return{buildStructureTree,typeLabel,objectLabel,structureNodeKey,indexStructureTree,getVisibleStructureKeys,getStructureNavigationAction};
});
