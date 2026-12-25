const test=require('node:test');
const assert=require('node:assert/strict');
const lib=require('../../assets/editor/seatcanvas-library.js');
const templates=require('../../assets/editor/seatcanvas-templates.js');
const pattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function ids(){let n=0;return()=> '00000000-0000-4000-8000-'+(++n).toString(16).padStart(12,'0')}
test('catalog includes every category and builds independent canonical fragments',()=>{
 const list=lib.list();assert.equal(list.length,46);assert.equal(new Set(list.map(t=>t.id)).size,46);
 lib.groups.forEach(g=>assert.ok(list.some(t=>t.category===g)));
 list.forEach(t=>{
   const d=lib.build(t.id,ids()),all=[...d.floors,...d.zones,...d.sections,...d.objects];
   assert.ok(all.every(x=>pattern.test(x.id)),t.id);assert.equal(new Set(all.map(x=>x.id)).size,all.length,t.id);
   const objects=new Map(d.objects.map(x=>[x.id,x]));
   d.objects.filter(x=>x.seat_ids).forEach(x=>x.seat_ids.forEach(id=>assert.equal(objects.get(id)?.type,'seat',t.id)));
   assert.ok(d.objects.length||d.sections.length,t.id);
 });
});
test('inserting twice remaps all references and shifts polygons and seats',()=>{
 const id=ids(),target=templates.buildTemplate('blank',{uuid:id}),source=lib.build('curved');
 const placement={floorId:target.floors[0].id,zoneId:target.zones[0].id,x:800,y:500};
 lib.insert(target,source,placement,id);const first=JSON.stringify(target);
 lib.insert(target,source,{...placement,x:1000},id);
 assert.notEqual(JSON.stringify(target),first);
 const all=[...target.floors,...target.zones,...target.sections,...target.objects],map=new Map(all.map(x=>[x.id,x]));
 assert.equal(map.size,all.length);
 target.objects.filter(o=>o.type==='row').forEach(row=>row.seat_ids.forEach(s=>{assert.equal(map.get(s).row_id,row.id);assert.equal(map.get(s).section_id,row.section_id)}));
 assert.equal(target.pluginExtensions.sections3D.length,4);
 assert.ok(target.pluginExtensions.sections3D.every(s=>map.has(s.sectionId)));
 assert.equal(source.sections[0].geometry.x,35);
});
test('saved section retains its seats, settings and can be inserted again',()=>{
 const id=ids(),source=lib.build('accessible',id),saved=lib.extract(source,[source.sections[0].id],'Accessible',id);
 assert.equal(saved.sections.length,1);assert.equal(saved.objects.filter(x=>x.type==='seat').length,72);
 assert.equal(Object.keys(saved.pluginExtensions.seatAttributes).length,72);
 const target=templates.buildTemplate('blank',{uuid:id});
 lib.insert(target,saved,{floorId:target.floors[0].id,zoneId:target.zones[0].id,x:800,y:500},id);
 assert.equal(Object.keys(target.pluginExtensions.seatAttributes).length,72);
});
test('library exchange rejects malformed versions and duplicate IDs',()=>{
 const t={id:'rows',name:'Rows',category:'Seating blocks',document:lib.build('rows')};
 assert.ok(lib.inspectLibrary({format:'seatcanvas-template-library',version:1,templates:[t]}));
 assert.throws(()=>lib.inspectLibrary({format:'other',version:1,templates:[t]}));
 assert.throws(()=>lib.inspectLibrary({format:'seatcanvas-template-library',version:1,templates:[t,t]}));
});

test('venue components retain distinct zones and linked rows',()=>{
 const id=ids(),source=lib.build('venue-football',id),target=templates.buildTemplate('blank',{uuid:id});
 assert.ok(source.zones.length>=3);
 lib.insert(target,source,{floorId:target.floors[0].id,zoneId:target.zones[0].id,x:800,y:500,preserveStructure:true},id);
 assert.equal(target.zones.length,source.zones.length);
 const zones=new Set(target.zones.map(z=>z.id)),sections=new Set(target.sections.map(s=>s.id));
 assert.ok(target.sections.every(s=>zones.has(s.zone_id)));
 assert.ok(target.pluginExtensions.sections3D.every(s=>sections.has(s.sectionId)&&zones.has(s.zoneId)));
});
