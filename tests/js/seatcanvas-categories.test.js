const test = require('node:test');
const assert = require('node:assert/strict');
const {findItem, descendantSeats, resolveSeatStyle, resizeRow, removeSeatFromRow, compactRowsAfterRemoval} = require('../../assets/editor/seatcanvas-categories.js');

const doc = {
  zones: [{id: 'zone-a'}, {id: 'zone-b'}],
  sections: [{id: 'section-a', zone_id: 'zone-a'}, {id: 'section-b', zone_id: 'zone-b'}],
  objects: [
    {id: 'row-a', type: 'row', section_id: 'section-a', seat_ids: ['seat-a', 'seat-b']},
    {id: 'seat-a', type: 'seat', row_id: 'row-a', section_id: 'section-a'},
    {id: 'seat-b', type: 'seat', row_id: 'row-a', section_id: 'section-a'},
    {id: 'row-b', type: 'row', section_id: 'section-b', seat_ids: ['seat-c']},
    {id: 'seat-c', type: 'seat', row_id: 'row-b', section_id: 'section-b'},
    {id: 'shape-a', type: 'shape', section_id: 'section-a'}
  ]
};
test('zone, section and row categories can identify all seats beneath them', () => {
  assert.deepEqual(descendantSeats(doc, findItem(doc, 'zone-a')).map(s => s.id), ['seat-a', 'seat-b']);
  assert.deepEqual(descendantSeats(doc, findItem(doc, 'section-a')).map(s => s.id), ['seat-a', 'seat-b']);
  assert.deepEqual(descendantSeats(doc, findItem(doc, 'row-a')).map(s => s.id), ['seat-a', 'seat-b']);
  assert.deepEqual(descendantSeats(doc, findItem(doc, 'seat-a')), []);
});
test('zone assignment does not cross into another zone', () => {
  assert.deepEqual(descendantSeats(doc, findItem(doc, 'zone-b')).map(s => s.id), ['seat-c']);
});
test('seat design resolves from the nearest override through category defaults', () => {
  const styled = structuredClone(doc);
  styled.metadata = {categories:[{id:'vip',seat_style:'recliner'}]};
  styled.zones[0].seat_style = 'bench';
  styled.sections[0].category_id = 'vip';
  styled.objects[0].seat_style = 'folding';
  assert.equal(resolveSeatStyle(styled, styled.objects[1]), 'folding');
  delete styled.objects[0].seat_style;
  assert.equal(resolveSeatStyle(styled, styled.objects[1]), 'bench');
  delete styled.zones[0].seat_style;
  assert.equal(resolveSeatStyle(styled, styled.objects[1]), 'recliner');
  styled.objects[1].seat_style = 'dining';
  assert.equal(resolveSeatStyle(styled, styled.objects[1]), 'dining');
});
test('row seat quantity keeps retained IDs and removes deleted seat attributes', () => {
  const chart = structuredClone(doc);
  chart.pluginExtensions = {seatAttributes:{'seat-b':{types:['wheelchair']}}};
  const row = findItem(chart,'row-a');
  const added = resizeRow(chart,row,3,()=>'seat-new');
  assert.equal(added.ok,true);
  assert.deepEqual(row.seat_ids,['seat-a','seat-b','seat-new']);
  assert.equal(findItem(chart,'seat-new').row_id,'row-a');
  const removed = resizeRow(chart,row,1,()=>assert.fail('does not create seats while shrinking'));
  assert.equal(removed.removed,2);
  assert.deepEqual(row.seat_ids,['seat-a']);
  assert.equal(findItem(chart,'seat-b'),undefined);
  assert.equal(chart.pluginExtensions.seatAttributes['seat-b'],undefined);
});
test('row resizing follows an existing curved seat path and keeps its layout', () => {
  const chart={objects:[
    {id:'row',type:'row',seat_ids:['a','b','c'],section_id:'section',seat_style:'theatre',geometry:{x:0,y:0,width:20,rotation:0}},
    {id:'a',type:'seat',row_id:'row',geometry:{x:0,y:0,width:4,height:4,rotation:20}},
    {id:'b',type:'seat',row_id:'row',geometry:{x:8,y:8,width:4,height:4,rotation:0}},
    {id:'c',type:'seat',row_id:'row',geometry:{x:16,y:0,width:4,height:4,rotation:-20}}
  ]};
  const result=resizeRow(chart,chart.objects[0],5,()=>`new-${chart.objects.length}`);
  assert.equal(result.ok,true);
  assert.deepEqual(chart.objects[0].seat_ids.slice(0,3),['a','b','c']);
  assert.ok(chart.objects.find(item=>item.id==='new-4').geometry.y>0);
  assert.equal(chart.objects.find(item=>item.id==='new-5').geometry.y,0);
  assert.equal(chart.objects.find(item=>item.id==='new-4').seat_style,'theatre');
});
test('deleting a row closes its gap along a curved section row path', () => {
  const chart={objects:[
    {id:'r1',type:'row',section_id:'section',seat_ids:['a'],geometry:{x:0,y:0,width:4}},
    {id:'r2',type:'row',section_id:'section',seat_ids:['b'],geometry:{x:10,y:8,width:4}},
    {id:'r3',type:'row',section_id:'section',seat_ids:['c'],geometry:{x:22,y:18,width:4}},
    {id:'a',type:'seat',row_id:'r1',geometry:{x:0,y:0,width:4,height:4}},
    {id:'b',type:'seat',row_id:'r2',geometry:{x:10,y:8,width:4,height:4}},
    {id:'c',type:'seat',row_id:'r3',geometry:{x:22,y:18,width:4,height:4}}
  ]};
  assert.equal(compactRowsAfterRemoval(chart,chart.objects[1]),1);
  assert.deepEqual([chart.objects[2].geometry.x,chart.objects[2].geometry.y],[10,8]);
  assert.deepEqual([chart.objects[5].geometry.x,chart.objects[5].geometry.y],[10,8]);
});
test('deleting a seat compacts remaining IDs along the original curved row path', () => {
  const chart={pluginExtensions:{seatAttributes:{b:{accessible:true}}},objects:[
    {id:'row',type:'row',seat_ids:['a','b','c'],section_id:'section'},
    {id:'a',type:'seat',row_id:'row',geometry:{x:0,y:0,width:4,height:4,rotation:20}},
    {id:'b',type:'seat',row_id:'row',geometry:{x:8,y:8,width:4,height:4,rotation:0}},
    {id:'c',type:'seat',row_id:'row',geometry:{x:16,y:0,width:4,height:4,rotation:-20}}
  ]};
  const row=chart.objects[0],result=removeSeatFromRow(chart,row,'b',()=>assert.fail('deletion should not add a seat'));
  assert.equal(result.ok,true);
  assert.deepEqual(row.seat_ids,['a','c']);
  assert.ok(chart.objects.find(item=>item.id==='a').geometry.x>0);
  assert.ok(chart.objects.find(item=>item.id==='c').geometry.x<16);
  assert.ok(chart.objects.find(item=>item.id==='a').geometry.y>0);
  assert.ok(chart.objects.find(item=>item.id==='c').geometry.y>0);
  assert.equal(chart.pluginExtensions.seatAttributes.b,undefined);
});
