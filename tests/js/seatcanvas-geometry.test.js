const test = require('node:test');
const assert = require('node:assert/strict');
const { planPolygonFill, containsPoint, seatFootprintsOverlap } = require('../../assets/editor/seatcanvas-geometry.js');

test('fills a rectangular polygon with rows whose seat footprints stay inside the boundary', () => {
  const polygon = [{x:0,y:0},{x:260,y:0},{x:260,y:150},{x:0,y:150}];
  const plan = planPolygonFill(polygon, 3, 5, 24, 32, 16);
  assert.equal(plan.ok, true);
  assert.equal(plan.rows.length, 3);
  assert.equal(plan.seatCount, 15);
  for (const row of plan.rows) {
    for (let seat = 0; seat < 5; seat++) {
      assert.equal(containsPoint(row.firstSeatCenterX + seat * 24, row.centerY, polygon), true);
    }
  }
});

test('rejects a concave polygon row when no continuous safe seat run is available', () => {
  const uShape = [
    {x:0,y:0},{x:200,y:0},{x:200,y:200},{x:130,y:200},
    {x:130,y:70},{x:70,y:70},{x:70,y:200},{x:0,y:200}
  ];
  const plan = planPolygonFill(uShape, 1, 4, 20, 32, 16);
  assert.equal(plan.ok, false);
  assert.match(plan.error, /Row 1 cannot fit/);
});

test('rejects degenerate polygons and invalid dimensions', () => {
  const line = [{x:0,y:0},{x:50,y:50},{x:100,y:100}];
  assert.equal(planPolygonFill(line, 1, 3, 20, 32, 16).ok, false);
  const rectangle = [{x:0,y:0},{x:200,y:0},{x:200,y:100},{x:0,y:100}];
  assert.equal(planPolygonFill(rectangle, 0, 3, 20, 32, 16).ok, false);
});

test('detects diagonal seat overlap and accounts for rotated seat footprints', () => {
  const first = {x:0,y:0,width:16,height:16,rotation:0};
  const diagonal = {x:12,y:12,width:16,height:16,rotation:0};
  assert.equal(seatFootprintsOverlap(first, diagonal), true);

  const rotated = {x:0,y:0,width:16,height:40,rotation:90};
  const nearby = {x:18,y:10,width:16,height:16,rotation:0};
  assert.equal(seatFootprintsOverlap(rotated, nearby), true);

  const justTouching = {x:16,y:0,width:16,height:16,rotation:0};
  assert.equal(seatFootprintsOverlap(first, justTouching), false);
});
