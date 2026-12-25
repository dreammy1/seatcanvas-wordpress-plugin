const test = require('node:test');
const assert = require('node:assert/strict');
const {findItem, descendantSeats, resolveSeatStyle, resizeRow} = require('../../assets/editor/seatcanvas-categories.js');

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
