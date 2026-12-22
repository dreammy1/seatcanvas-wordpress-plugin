const test=require('node:test');
const assert=require('node:assert/strict');
const {buildStructureTree,structureNodeKey,getVisibleStructureKeys,getStructureNavigationAction}=require('../../assets/editor/seatcanvas-structure.js');
function find(node,id){if(String(node?.id||'')===String(id))return node;for(const child of node?.children||[]){const match=find(child,id);if(match)return match}return null}
function ids(node,out=[]){if(node?.kind==='object'&&node.id)out.push(node.id);for(const child of node?.children||[])ids(child,out);return out}
function sample(){return{
 chart:{title:'Arena'},floors:[{id:'floor-a',name:'Ground floor'},{id:'floor-b',name:'Balcony'}],
 zones:[{id:'zone-a',name:'Lower bowl',floor_id:'floor-a'},{id:'zone-b',name:'Upper bowl',floor_id:'floor-b'}],
 sections:[{id:'section-a',name:'Section A',floor_id:'floor-a',zone_id:'zone-a'},{id:'section-b',name:'Section B',floor_id:'floor-b',zone_id:'zone-b'}],
 objects:[
  {id:'row-a',type:'row',label:'Row A',floor_id:'floor-a',section_id:'section-a',seat_ids:['seat-1','seat-2']},
  {id:'seat-1',type:'seat',seat_number:1,row_id:'row-a',floor_id:'floor-a',geometry:{x:0,y:0}},
  {id:'seat-2',type:'seat',seat_number:2,row_id:'row-a',floor_id:'floor-a',geometry:{x:20,y:0}},
  {id:'table-a',type:'table',label:'VIP table',floor_id:'floor-a',seat_ids:['chair-1']},
  {id:'chair-1',type:'seat',seat_number:1,table_id:'table-a',floor_id:'floor-a'},
  {id:'ga-a',type:'general_admission',label:'Standing area',floor_id:'floor-a',section_id:'section-a'},
  {id:'stage-a',type:'stage',label:'Main stage',floor_id:'floor-a'}
 ],metadata:{}
}}
test('builds canonical floor, zone, section and object hierarchy',()=>{
const {root,metrics}=buildStructureTree(sample());
assert.equal(root.label,'Arena');assert.equal(find(root,'floor-a').label,'Ground floor');assert.equal(find(root,'zone-a').label,'Lower bowl');
assert.equal(find(root,'section-a').label,'Section A');assert.equal(find(root,'row-a').label,'Row A');assert.equal(find(root,'ga-a').label,'Standing area');assert.equal(find(root,'stage-a').label,'Main stage');
assert.deepEqual(metrics,{floors:2,zones:2,sections:2,objects:7,items:13});
});
test('nests canonical row and table seat references under their parent exactly once',()=>{
const {root}=buildStructureTree(sample());assert.equal(find(root,'row-a').children.length,2);assert.equal(find(root,'table-a').children.length,1);
const all=ids(root);assert.equal(all.length,7);assert.equal(new Set(all).size,7);assert.equal(find(root,'seat-1').children.length,0);
});
test('reflects newly added, renamed and deleted canonical items on the next build',()=>{
const doc=sample();doc.objects.push({id:'aisle-a',type:'aisle',label:'West aisle',floor_id:'floor-a'});
assert.equal(find(buildStructureTree(doc).root,'aisle-a').label,'West aisle');
doc.objects.find(item=>item.id==='aisle-a').label='North aisle';assert.equal(find(buildStructureTree(doc).root,'aisle-a').label,'North aisle');
doc.objects=doc.objects.filter(item=>item.id!=='aisle-a');assert.equal(find(buildStructureTree(doc).root,'aisle-a'),null);
});
test('retains sections, zones and objects with missing or unknown floor references',()=>{
const doc=sample();doc.zones.push({id:'orphan-zone',name:'Temporary zone',floor_id:'missing-floor'});
doc.sections.push({id:'orphan-section',name:'Unplaced section',floor_id:'missing-floor',zone_id:'missing-zone'});
doc.objects.push({id:'orphan-object',type:'entrance',label:'East gate',floor_id:'missing-floor'});
const tree=buildStructureTree(doc).root;assert.ok(find(tree,'orphan-zone'));assert.ok(find(tree,'orphan-section'));assert.ok(find(tree,'orphan-object'));
assert.equal(find(tree,'__unassigned-floor__').label,'Unassigned floor');
});
test('includes unzoned sections beneath their floor without inventing a zone',()=>{
const doc=sample();doc.sections.push({id:'section-c',name:'Unzoned section',floor_id:'floor-a'});
const tree=buildStructureTree(doc).root;assert.equal(find(tree,'section-c').label,'Unzoned section');assert.equal(find(tree,'section-c').floorId,'floor-a');
assert.equal(find(tree,'zone-a').children.some(child=>child.id==='section-c'),false);
});

function navigationKeys(root){
const keys=[];
function walk(node,parent,index){const key=structureNodeKey(node,parent,index);keys.push(key);(node.children||[]).forEach((child,i)=>walk(child,key,i))}
walk(root,'',0);return keys;
}
test('lists only visible tree nodes in canonical pre-order',()=>{
const root=buildStructureTree(sample()).root;
const all=navigationKeys(root),expanded=new Set(all.filter(key=>!key.startsWith('section:')&&!key.startsWith('object:')));
const visible=getVisibleStructureKeys(root,expanded);
assert.equal(visible[0],structureNodeKey(root,'',0));
assert.ok(visible.includes('floor:floor-a'));
assert.ok(visible.includes('zone:zone-a'));
assert.ok(visible.includes('section:section-a'));
assert.equal(visible.includes('object:row-a'),false);
});
test('supports next, previous, Home and End navigation across visible nodes',()=>{
const root=buildStructureTree(sample()).root,expanded=navigationKeys(root);
const visible=getVisibleStructureKeys(root,expanded),first=visible[0],last=visible[visible.length-1];
assert.deepEqual(getStructureNavigationAction(root,visible[1],'ArrowDown',expanded),{type:'focus',key:visible[2]});
assert.deepEqual(getStructureNavigationAction(root,visible[2],'ArrowUp',expanded),{type:'focus',key:visible[1]});
assert.deepEqual(getStructureNavigationAction(root,'object:row-a','Home',expanded),{type:'focus',key:first});
assert.deepEqual(getStructureNavigationAction(root,'floor:floor-a','End',expanded),{type:'focus',key:last});
assert.equal(getStructureNavigationAction(root,last,'ArrowDown',expanded),null);
assert.equal(getStructureNavigationAction(root,first,'ArrowUp',expanded),null);
});
test('ArrowRight expands a collapsed node and then moves to its first child',()=>{
const root=buildStructureTree(sample()).root,expanded=new Set(['chart:chart-root','floor:floor-a','zone:zone-a']);
assert.deepEqual(getStructureNavigationAction(root,'section:section-a','ArrowRight',expanded),{type:'expand',key:'section:section-a'});
expanded.add('section:section-a');
assert.deepEqual(getStructureNavigationAction(root,'section:section-a','ArrowRight',expanded),{type:'focus',key:'object:row-a'});
});
test('ArrowLeft collapses expanded nodes and otherwise focuses the nearest parent',()=>{
const root=buildStructureTree(sample()).root,expanded=new Set(['chart:chart-root','floor:floor-a','zone:zone-a','section:section-a','object:row-a']);
assert.deepEqual(getStructureNavigationAction(root,'object:row-a','ArrowLeft',expanded),{type:'collapse',key:'object:row-a'});
expanded.delete('object:row-a');
assert.deepEqual(getStructureNavigationAction(root,'object:row-a','ArrowLeft',expanded),{type:'focus',key:'section:section-a'});
assert.deepEqual(getStructureNavigationAction(root,'section:section-a','ArrowLeft',expanded),{type:'collapse',key:'section:section-a'});
});
test('Enter and Space activate the focused item without changing canonical identity',()=>{
const root=buildStructureTree(sample()).root,expanded=navigationKeys(root);
assert.deepEqual(getStructureNavigationAction(root,'object:row-a','Enter',expanded),{type:'activate',key:'object:row-a'});
assert.deepEqual(getStructureNavigationAction(root,'object:row-a',' ',expanded),{type:'activate',key:'object:row-a'});
});
