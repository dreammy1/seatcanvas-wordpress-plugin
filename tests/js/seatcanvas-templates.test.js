const test = require('node:test');
const assert = require('node:assert/strict');
const templates = require('../../assets/editor/seatcanvas-templates.js');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sequentialUuid() {
  let counter = 0;
  return () => {
    counter += 1;
    return '00000000-0000-4000-8000-' + counter.toString(16).padStart(12, '0');
  };
}

function buildWithSequentialIds(id, options) {
  return templates.buildTemplate(id, Object.assign({ uuid: sequentialUuid() }, options || {}));
}

function collectIds(document) {
  const ids = [];
  ['floors', 'zones', 'sections', 'objects'].forEach(group => {
    document[group].forEach(item => ids.push(item.id));
  });
  return ids;
}

test('listTemplates exposes blank, cinema, theatre and standing templates', () => {
  const list = templates.listTemplates();
  assert.equal(list.length, 5);
  assert.deepEqual(list.map(t => t.id), ['arena-bowl', 'blank', 'cinema', 'theatre', 'standing']);
  list.forEach(template => {
    assert.equal(typeof template.name, 'string');
    assert.ok(template.name.length > 0);
    assert.equal(typeof template.description, 'string');
  });
});

test('blank template has one floor and zone but no sections or objects', () => {
  const document = buildWithSequentialIds('blank', { title: 'My venue' });
  assert.equal(document.schema_version, 1);
  assert.equal(document.chart.title, 'My venue');
  assert.equal(document.floors.length, 1);
  assert.equal(document.zones.length, 1);
  assert.equal(document.zones[0].floor_id, document.floors[0].id);
  assert.equal(document.sections.length, 0);
  assert.equal(document.objects.length, 0);
});

test('cinema template generates a standard category and 4x10 linked seats', () => {
  const document = buildWithSequentialIds('cinema');
  assert.equal(document.sections.length, 1);
  assert.equal(document.metadata.categories.length, 1);
  assert.equal(document.metadata.categories[0].price, 12);

  const seats = document.objects.filter(object => object.type === 'seat');
  const rows = document.objects.filter(object => object.type === 'row');
  assert.equal(seats.length, 40);
  assert.equal(rows.length, 4);

  const categoryId = document.metadata.categories[0].id;
  seats.forEach(seat => {
    assert.equal(seat.category_id, categoryId);
    assert.equal(seat.section_id, document.sections[0].id);
  });
  rows.forEach(row => {
    assert.equal(row.seat_ids.length, 10);
    assert.equal(new Set(row.seat_ids).size, 10);
    row.seat_ids.forEach(seatId => {
      assert.ok(seats.some(seat => seat.id === seatId), 'row references an existing seat');
    });
  });
});

test('theatre template places a stage with two empty sections', () => {
  const document = buildWithSequentialIds('theatre');
  const stages = document.objects.filter(object => object.type === 'stage');
  assert.equal(stages.length, 1);
  assert.equal(document.sections.length, 2);
  assert.equal(document.sections.every(section => section.geometry.width > 0 && section.geometry.height > 0), true);
});

test('standing template creates a capacity-limited General Admission object', () => {
  const document = buildWithSequentialIds('standing');
  const areas = document.objects.filter(object => object.type === 'general_admission');
  assert.equal(areas.length, 1);
  assert.equal(areas[0].capacity, 500);
  assert.equal(areas[0].accessible_capacity, 10);
  assert.ok(areas[0].max_per_order <= areas[0].capacity);
});

test('every generated id is a valid, unique UUID', () => {
  ['arena-bowl', 'blank', 'cinema', 'theatre', 'standing'].forEach(id => {
    const document = buildWithSequentialIds(id);
    const ids = collectIds(document);
    ids.forEach(value => assert.match(value, UUID_PATTERN));
    assert.equal(new Set(ids).size, ids.length, id + ' ids are unique');
  });
});

test('unknown template ids fall back to the blank venue', () => {
  const document = buildWithSequentialIds('does-not-exist');
  assert.equal(document.floors.length, 1);
  assert.equal(document.sections.length, 0);
});

test('parseDocument rejects invalid JSON with a helpful message', () => {
  const result = templates.parseDocument('{ not json');
  assert.equal(result.ok, false);
  assert.match(result.error, /not valid JSON/i);
});

test('parseDocument rejects an empty payload', () => {
  assert.equal(templates.parseDocument('').ok, false);
  assert.equal(templates.parseDocument('   ').ok, false);
});

test('parseDocument rejects documents missing required fields', () => {
  const result = templates.parseDocument(JSON.stringify({ schema_version: 1, chart: {} }));
  assert.equal(result.ok, false);
  assert.match(result.error, /missing the required field/i);
});

test('parseDocument rejects unsupported schema versions', () => {
  const document = buildWithSequentialIds('blank');
  document.schema_version = 2;
  const result = templates.parseDocument(JSON.stringify(document));
  assert.equal(result.ok, false);
  assert.match(result.error, /schema version 1/i);
});

test('parseDocument rejects non-positive chart dimensions', () => {
  const document = buildWithSequentialIds('blank');
  document.chart.width = 0;
  const result = templates.parseDocument(JSON.stringify(document));
  assert.equal(result.ok, false);
  assert.match(result.error, /width and height/i);
});

test('parseDocument accepts a generated document and reports a summary', () => {
  const document = buildWithSequentialIds('cinema');
  const result = templates.parseDocument(JSON.stringify(document));
  assert.equal(result.ok, true);
  assert.equal(result.summary.floors, 1);
  assert.equal(result.summary.sections, 1);
  assert.equal(result.summary.objects, 44);
});

test('inspectDocument rejects arrays and non-objects', () => {
  assert.equal(templates.inspectDocument([]).ok, false);
  assert.equal(templates.inspectDocument(null).ok, false);
  assert.equal(templates.inspectDocument('document').ok, false);
});

test('createBlankDocument clamps the title length and normalises units', () => {
  const document = templates.createBlankDocument('x'.repeat(400), { unit: 'yards', width: 'abc' });
  assert.equal(document.chart.title.length, 190);
  assert.equal(document.chart.unit, 'px');
  assert.equal(document.chart.width, 1600);
  assert.equal(document.chart.height, 1000);
});

test('arena bowl creates editable curved tiers, linked seats and a rink', () => {
  const document = buildWithSequentialIds('arena-bowl');
  assert.equal(document.metadata.buyer3DTemplate, 'arena-bowl');
  assert.equal(document.sections.length, 36);
  assert.equal(document.zones.length, 3);
  assert.equal(document.pluginExtensions.sections3D.length, 36);
  assert.ok(document.sections.every(section => section.geometry.points.length >= 6));
  const seats = document.objects.filter(object => object.type === 'seat');
  const rows = document.objects.filter(object => object.type === 'row');
  assert.ok(seats.length > 2000 && document.objects.length < 10000);
  const seatById = new Map(seats.map(seat => [seat.id, seat]));
  rows.forEach(row => row.seat_ids.forEach(id => {
    assert.equal(seatById.get(id).row_id, row.id);
    assert.equal(seatById.get(id).section_id, row.section_id);
  }));
  assert.ok(document.objects.some(object => object.type === 'shape' && object.label === 'Rink'));
  const ids = collectIds(document);
  assert.equal(new Set(ids).size, ids.length);
});
