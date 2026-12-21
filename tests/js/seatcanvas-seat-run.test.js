const test = require('node:test');
const assert = require('node:assert/strict');
const { derivedSeatKey, virtualSeats, MAX_SEATS_PER_RUN } = require('../../assets/editor/seatcanvas-seat-run.js');

const ROW_ID = '550e8400-e29b-51d4-a716-446655440002';

test('matches the PHP UUIDv5-compatible derived key vectors exactly', () => {
  assert.equal(derivedSeatKey(ROW_ID, 0), '5816d3aa-2bf9-5249-9610-529458e53f1b');
  assert.equal(seatId(ROW_ID, 1), '5d299b8a-cab2-50f9-872f-fc104ffab43e');
  assert.equal(seatId(ROW_ID, 2), 'dc757fbd-3955-5741-bd99-4f87610adf61');
});

test('normalizes uppercase row UUIDs without changing identity', () => {
  assert.equal(seatId(ROW_ID.toUpperCase(), 0), seatId(ROW_ID, 0));
});

test('identity changes only with row UUID or ordinal', () => {
  assert.notEqual(seatId(ROW_ID, 0), seatId(ROW_ID, 1));
  assert.notEqual(seatId(ROW_ID, 0), seatId('550e8400-e29b-51d4-a716-446655440003', 0));
});

test('iterates virtual seats lazily with stable ordinal references', () => {
  const iterator = virtualSeats({ id: ROW_ID, seat_count: 3, label: 'A' });
  assert.deepEqual(iterator.next().value, { id: seatId(ROW_ID, 0), row_id: ROW_ID, ordinal: 0 });
  assert.deepEqual(iterator.next().value, { id: seatId(ROW_ID, 1), row_id: ROW_ID, ordinal: 1 });
  assert.deepEqual(iterator.next().value, { id: seatId(ROW_ID, 2), row_id: ROW_ID, ordinal: 2 });
  assert.equal(iterator.next().done, true);
});

test('count reductions and expansions preserve surviving ordinal IDs', () => {
  const original = Array.from(virtualSeats({ id: ROW_ID, seat_count: 4 }));
  const expanded = Array.from(virtualSeats({ id: ROW_ID, seat_count: 6 }));
  const reduced = Array.from(virtualSeats({ id: ROW_ID, seat_count: 3 }));
  assert.equal(original[0].key, expanded[0].id);
  assert.equal(original[3].id, expanded[3].id);
  assert.equal(original[2].id, reduced[2].id);
});

test('rejects malformed UUIDs, non-integer ordinals and unsupported bounds', () => {
  assert.throws(() => seatId('not-a-uuid', 0), TypeError);
  assert.throws(() => seatId(ROW_ID, -1), RangeError);
  assert.throws(() => seatId(ROW_ID, 1.5), RangeError);
  assert.throws(() => seatId(ROW_ID, MAX_SEATS_PER_RUN), RangeError);
  assert.throws(() => Array.from(virtualSeats({ id: ROW_ID, seat_count: 0 })), TypeError);
  assert.throws(() => Array.from(virtualSeats({ id: ROW_ID, seat_count: MAX_SEATS_PER_RUN + 1 })), TypeError);
});
