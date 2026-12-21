const test = require('node:test');
const assert = require('node:assert/strict');
const { planPolygonFill, containsPoint, seatFootprintsOverlap, curvedSectionPoints, normalizedCutoutBounds, pointInSectionCutout, seatFootprintIntersectsCutout, cutoutsValid } = require('../../assets/editor/seatcanvas-geometry.js');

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

test('curved section boundaries bow outward and inward within the curve range', () => {
  const outward = curvedSectionPoints(0, 0, 300, 120, 100, 24);
  const inward = curvedSectionPoints(0, 0, 300, 120, -100, 24);
  assert.ok(outward[12].y < 0);
  assert.ok(outward[37].y > 120);
  assert.ok(inward[12].y > 0);
  assert.ok(inward[37].y < 120);
  assert.equal(containsPoint(150, 60, outward), true);
  assert.equal(containsPoint(150, 60, inward), true);
  assert.equal(curvedSectionPoints(0, 0, 0, 120, 20, 24), null);
  assert.equal(curvedSectionPoints(0, 0, 300, 120, 101, 24), null);
});

test('bulk fill uses curved section boundary points for inward and outward bends', () => {
  const curved = curvedSectionPoints(0, 0, 360, 150, 55, 24);
  const plan = planPolygonFill(curved, 3, 6, 24, 32, 16);
  assert.equal(plan.ok, true);
  assert.equal(plan.seatCount, 18);
  for (const row of plan.rows) {
    for (let seat = 0; seat < 6; seat++) {
      assert.equal(containsPoint(row.firstSeatCenterX + seat * 24, row.centerY, curved), true);
    }
  }
});

test('rotates curved section boundaries around their center', () => {
  const unrotated = curvedSectionPoints(0, 0, 300, 120, 75, 24, 0);
  const rotated = curvedSectionPoints(0, 0, 300, 120, 75, 24, 90);
  assert.equal(rotated.length, unrotated.length);
  const center = {x:150,y:60};
  const original = unrotated[12];
  const actual = rotated[12];
  const dx = original.x-center.x, dy=original.y-center.y;
  assert.ok(Math.abs(actual.x-(center.x-dy))<0.001);
  assert.ok(Math.abs(actual.y-(center.y+dx))<0.001);
});

const cutoutSection = {x:100,y:50,width:400,height:200,rotation:0};
const validRectCutout = {id:'550e8400-e29b-41d4-a716-446655440105',type:'rect',x:.1,y:.1,width:.2,height:.2};
const validRoundCutout = {id:'550e8400-e29b-41d4-a716-446655440106',type:'round',x:.7,y:.7,width:.2,height:.2};

test('maps normalized rectangular and round cut-outs into parent section coordinates', () => {
  const rect = normalizedCutoutBounds(validRectCutout, cutoutSection);
  assert.deepEqual(rect,{x:140,y:70,width:80,height:40,type:'rect'});
  assert.equal(pointInSectionCutout(150,80,validRectCutout,cutoutSection),true);
  assert.equal(pointInSectionCutout(250,150,validRectCutout,cutoutSection),false);
  assert.equal(pointInSectionCutout(460,210,validRoundCutout,cutoutSection),true);
  assert.equal(pointInSectionCutout(379,210,validRoundCutout,cutoutSection),false);
});

test('rejects seat footprints that intersect rectangular or round cut-outs', () => {
  const rectSeat = {x:145,y:75,width:16,height:16,rotation:0};
  const safeSeat = {x:250,y:100,width:16,height:16,rotation:0};
  const roundSeat = {x:414,y:194,width:16,height:16,rotation:0};
  assert.equal(seatFootprintIntersectsCutout(rectSeat,validRectCutout,cutoutSection),true);
  assert.equal(seatFootprintIntersectsCutout(safeSeat,validRectCutout,cutoutSection),false);
  assert.equal(seatFootprintIntersectsCutout(roundSeat,validRoundCutout,cutoutSection),true);
});

test('validates cut-out UUIDs, bounds, types and non-overlap', () => {
  assert.equal(cutoutsValid([validRectCutout,validRoundCutout]).ok,true);
  assert.equal(cutoutsValid([{...validRectCutout,x:.9,width:.2}]).ok,false);
  assert.equal(cutoutsValid([{...validRectCutout},{...validRoundCutout,x:.2,y:.2,width:.2,height:.2}]).ok,false);
  assert.equal(cutoutsValid([{...validRectCutout,id:'not-a-uuid'}]).ok,false);
  assert.equal(cutoutsValid([{...validRectCutout,type:'ellipse'}]).ok,false);
  assert.equal(cutoutsValid([{...validRectCutout,unexpected:true}]).ok,false);
});
