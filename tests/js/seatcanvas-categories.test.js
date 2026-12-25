const test = require('node:test');
const assert = require('node:assert/strict');
const {findItem, descendantSeats} = require('../../assets/editor/seatcanvas-categories.js');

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
