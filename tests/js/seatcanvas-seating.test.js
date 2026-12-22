const test = require('node:test');
const assert = require('node:assert/strict');
const seating = require('../../assets/editor/seatcanvas-seating.js');

function rect(x, y, width, height) {
  return [
    { x: x, y: y },
    { x: x + width, y: y },
    { x: x + width, y: y + height },
    { x: x, y: y + height }
  ];
}

test('toRoman converts common values and ignores out-of-range numbers', () => {
  assert.equal(seating.toRoman(1), 'I');
  assert.equal(seating.toRoman(4), 'IV');
  assert.equal(seating.toRoman(9), 'IX');
  assert.equal(seating.toRoman(14), 'XIV');
  assert.equal(seating.toRoman(1990), 'MCMXC');
  assert.equal(seating.toRoman(4000), '4000');
});

test('letterLabel produces spreadsheet-style letters', () => {
  assert.equal(seating.letterLabel(1), 'A');
  assert.equal(seating.letterLabel(26), 'Z');
  assert.equal(seating.letterLabel(27), 'AA');
  assert.equal(seating.letterLabel(52), 'AZ');
  assert.equal(seating.letterLabel(0), '');
});

test('rowLabels generates letter rows with a prefix', () => {
  assert.deepEqual(seating.rowLabels({ count: 4, mode: 'letters', prefix: 'Row ' }), ['Row A', 'Row B', 'Row C', 'Row D']);
});

test('rowLabels supports numbers, a start offset, reverse and skip I/O', () => {
  assert.deepEqual(seating.rowLabels({ count: 3, mode: 'numbers', start: 5 }), ['5', '6', '7']);
  assert.deepEqual(seating.rowLabels({ count: 3, mode: 'letters', reverse: true }), ['C', 'B', 'A']);
  assert.deepEqual(seating.rowLabels({ count: 4, mode: 'letters', skipIO: true }), ['A', 'B', 'C', 'D']);
  // H is skipped? No: only I and O are skipped, so H is present.
  assert.deepEqual(seating.rowLabels({ count: 6, mode: 'letters', skipIO: true }), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(seating.rowLabels({ count: 9, mode: 'letters', skipIO: false }), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
});

test('rowLabels skip I and O when asked', () => {
  const labels = seating.rowLabels({ count: 26, mode: 'letters', skipIO: true });
  assert.ok(!labels.includes('I'));
  assert.ok(!labels.includes('O'));
  assert.equal(labels.length, 26);
});

test('seatLabels sequential numbering with a prefix', () => {
  assert.deepEqual(seating.seatLabels({ count: 3, prefix: 'S' }), ['S1', 'S2', 'S3']);
});

test('seatLabels supports odd, even, roman and letter sequences', () => {
  assert.deepEqual(seating.seatLabels({ count: 4, sequence: 'odd', start: 1 }), ['1', '3', '5', '7']);
  assert.deepEqual(seating.seatLabels({ count: 3, sequence: 'even', start: 2 }), ['2', '4', '6']);
  assert.deepEqual(seating.seatLabels({ count: 3, sequence: 'roman' }), ['I', 'II', 'III']);
  assert.deepEqual(seating.seatLabels({ count: 3, sequence: 'letters', start: 1 }), ['A', 'B', 'C']);
});

test('seatLabels numbers from the last seat when fromEnd is set', () => {
  assert.deepEqual(seating.seatLabels({ count: 4, fromEnd: true }), ['4', '3', '2', '1']);
});

test('rowBands finds rows across a simple rectangle', () => {
  const result = seating.rowBands(rect(0, 0, 400, 200), { rowSpacing: 44, seatSize: 16 });
  assert.ok(result.rows.length >= 3);
  result.rows.forEach(row => {
    assert.equal(row.spans.length, 1);
    assert.ok(row.spans[0].endX > row.spans[0].startX);
  });
});

test('rowBands returns nothing for a degenerate boundary', () => {
  const result = seating.rowBands([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], {});
  assert.equal(result.rows.length, 0);
});

test('seatsInSpan lays out seats at the requested spacing', () => {
  const centers = seating.seatsInSpan({ startX: 10, endX: 138, width: 128 }, 32, 16);
  assert.deepEqual(centers, [18, 50, 82, 114]);
});

test('seatsInSpan returns nothing when the span is narrower than a seat', () => {
  assert.deepEqual(seating.seatsInSpan({ startX: 0, endX: 10 }, 32, 16), []);
});

test('planSeating auto mode hits the requested target', () => {
  const plan = seating.planSeating(rect(0, 0, 600, 400), { target: 20, seatSpacing: 32, rowSpacing: 44 });
  assert.equal(plan.ok, true);
  assert.equal(plan.capacity, 20);
  assert.equal(plan.fits, true);
  assert.equal(plan.rows.reduce((sum, row) => sum + row.seats.length, 0), 20);
});

test('planSeating exact-row mode uses the requested number of rows', () => {
  const plan = seating.planSeating(rect(0, 0, 600, 400), { rowMode: 'exact', rows: 3, seatSpacing: 32, rowSpacing: 44 });
  assert.equal(plan.ok, true);
  assert.equal(plan.rows.length, 3);
});

test('planSeating reports a fit failure with the maximum capacity', () => {
  const plan = seating.planSeating(rect(0, 0, 200, 120), { target: 500, seatSpacing: 32, rowSpacing: 44 });
  assert.equal(plan.ok, true);
  assert.equal(plan.fits, false);
  assert.ok(plan.maxCapacity < 500);
  assert.match(plan.message, /Only/);
});

test('planSeating fails clearly when nothing fits', () => {
  const plan = seating.planSeating(rect(0, 0, 20, 20), { target: 4, seatSpacing: 32, rowSpacing: 44 });
  assert.equal(plan.ok, false);
  assert.equal(plan.capacity, 0);
  assert.equal(typeof plan.error, 'string');
});

test('divideWithAisles splits a rectangle into equal columns', () => {
  const result = seating.divideWithAisles({ x: 0, y: 0, width: 660, height: 200 }, { count: 3, aisleWidth: 30, direction: 'vertical' });
  assert.equal(result.ok, true);
  assert.equal(result.sections.length, 3);
  // available = 660 - 2*30 = 600; piece = 200
  result.sections.forEach(section => {
    assert.equal(section.width, 200);
    assert.equal(section.height, 200);
  });
  assert.equal(result.sections[0].x, 0);
  assert.equal(result.sections[1].x, 230);
  assert.equal(result.sections[2].x, 460);
});

test('divideWithAisles supports horizontal splits', () => {
  const result = seating.divideWithAisles({ x: 0, y: 0, width: 200, height: 460 }, { count: 2, aisleWidth: 60, direction: 'horizontal' });
  assert.equal(result.ok, true);
  assert.equal(result.sections[0].height, 200);
  assert.equal(result.sections[1].y, 260);
});

test('divideWithAisles rejects counts outside 2-60', () => {
  assert.equal(seating.divideWithAisles({ x: 0, y: 0, width: 100, height: 100 }, { count: 1 }).ok, false);
  assert.equal(seating.divideWithAisles({ x: 0, y: 0, width: 100, height: 100 }, { count: 61 }).ok, false);
});

test('divideWithAisles rejects an aisle width that leaves no room', () => {
  const result = seating.divideWithAisles({ x: 0, y: 0, width: 100, height: 100 }, { count: 5, aisleWidth: 40 });
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
});
