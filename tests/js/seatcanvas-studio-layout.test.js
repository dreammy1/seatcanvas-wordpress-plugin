const test=require('node:test');
const assert=require('node:assert/strict');
const studio=require('../../assets/editor/seatcanvas-studio-layout.js');
const seating=require('../../assets/editor/seatcanvas-seating.js');
const box=[{x:100,y:100},{x:900,y:100},{x:900,y:600},{x:100,y:600}];
test('snap uses screen tolerance and independent axes with indexed targets',()=>{
  const bounds={x:10,y:20,width:20,height:20}, candidates=[{x:54,y:72,width:20,height:20}];
  const opts={scale:1,objects:true,grid:false};
  const linear=studio.snapMove(bounds,{x:23,y:49},candidates,opts);
  const indexed=studio.snapMove(bounds,{x:23,y:49},[],{...opts,index:studio.guideIndex(candidates)});
  assert.deepEqual(indexed,linear);
  assert.equal(linear.x,24);assert.equal(linear.y,52);
  assert.equal(studio.snapMove(bounds,{x:23,y:49},candidates,{...opts,scale:10}).guides.length,0);
});
test('grid snapping is optional and invalid grid sizes are ignored',()=>{
  const b={x:12,y:13,width:10,height:10};
  assert.equal(studio.snapMove(b,{x:0,y:0},[],{grid:true,gridSize:10}).guides.length,2);
  assert.equal(studio.snapMove(b,{x:0,y:0},[],{grid:true,gridSize:0}).guides.length,0);
});
test('grid snapping anchors the top left even when a centre is closer',()=>{
  const result=studio.snapMove({x:12,y:12,width:16,height:16},{x:0,y:0},[],{grid:true,gridSize:10});
  assert.equal(result.x,-2);assert.equal(result.y,-2);
});
test('bowed rows preserve count and apply symmetric tangent rotations',()=>{
  const inset=studio.bowInset(box,30,30);
  const base=seating.planSeating(box,{target:40,seatSpacing:32,rowSpacing:44,seatSize:16,inset});
  const result=studio.bowRows(base,box,30,16);
  assert.equal(result.ok,true);assert.equal(result.capacity,40);
  assert.ok(result.rows[0].seats.some(s=>Math.abs(s.rotation)>1));
  assert.equal(base.rows[0].seats[0].rotation,undefined);
});
test('bow rejects invalid angles and cutouts intersecting a proposed seat',()=>{
  const base={ok:true,capacity:1,maxCapacity:1,rows:[{y:350,seats:[{x:500,y:350}]}]};
  assert.equal(studio.bowRows(base,box,61,16).ok,false);
  const cutouts=[{type:'rect',x:.4,y:.4,width:.2,height:.2}];
  assert.equal(studio.bowRows(base,box,30,16,{x:100,y:100,width:800,height:500,cutouts}).ok,false);
});
test('bow rejects footprints crossing a concave boundary',()=>{
  const notch=[{x:100,y:100},{x:480,y:100},{x:480,y:420},{x:520,y:420},{x:520,y:100},{x:900,y:100},{x:900,y:600},{x:100,y:600}];
  const base={ok:true,rows:[{y:320,seats:[{x:500,y:320}]}]};
  assert.equal(studio.bowRows(base,notch,30,16).ok,false);
});
test('union ignores invalid bounds',()=>{
  assert.deepEqual(studio.union([{x:0,y:0,width:10,height:10},{x:8,y:5,width:5,height:10}]),{x:0,y:0,width:13,height:15});
});
