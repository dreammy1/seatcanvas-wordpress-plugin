const test = require('node:test');
const assert = require('node:assert/strict');
const precision = require('../../assets/editor/seatcanvas-precision.js');
const rect = (id,x,y,w=10,h=10,extra={}) => ({id,floor_id:'f',geometry:{x,y,width:w,height:h,rotation:0},...extra});
const chart = (objects=[],sections=[]) => ({chart:{width:500,height:500},objects,sections});
test('alignment previews without mutation and moves linked section content once', () => {
  const section=rect('s',50,50,80,80);
  const row=rect('r',60,70,40,0,{type:'row',section_id:'s',seat_ids:['a']});
  const seat=rect('a',60,65,10,10,{type:'seat',section_id:'s',row_id:'r'});
  const other=rect('b',100,150,30,30,{type:'booth'});
  const doc=chart([row,seat,other],[section]), before=JSON.stringify(doc);
  const plan=precision.plan(doc,['b','s','r'],'left');
  assert.equal(plan.ok,true);
  assert.equal(JSON.stringify(doc),before);
  assert.deepEqual(plan.moves[0].ids.sort(),['a','r','s']);
  assert.equal(precision.apply(doc,plan),true);
  assert.equal(section.geometry.x,100);
  assert.equal(row.geometry.x,110);
  assert.equal(seat.geometry.x,110);
});
test('distributes equal edge gaps while preserving endpoints', () => {
  const a=rect('a',10,20,10), b=rect('b',25,20,20), c=rect('c',90,20,10);
  const doc=chart([a,b,c]), plan=precision.plan(doc,['c','b','a'],'space-x');
  assert.equal(plan.ok,true); precision.apply(doc,plan);
  assert.equal(a.geometry.x,10); assert.equal(b.geometry.x,45); assert.equal(c.geometry.x,90);
});
test('grid snap translates polygon vertices and retains normalized cutouts', () => {
  const s=rect('s',13,17,20,20);
  s.geometry.points=[{x:13,y:17},{x:33,y:17},{x:33,y:37}];
  s.geometry.cutouts=[{x:.1,y:.1,width:.2,height:.2,type:'rect'}];
  const doc=chart([],[s]), plan=precision.plan(doc,['s'],'grid',10);
  assert.equal(plan.ok,true); precision.apply(doc,plan);
  assert.deepEqual(s.geometry.points[0],{x:10,y:20});
  assert.equal(s.geometry.cutouts[0].x,.1);
});
test('rotated bounds are used for alignment', () => {
  const a=rect('a',40,40,40,10),b=rect('b',100,40,40,10);
  b.geometry.rotation=90;
  const doc=chart([a,b]),plan=precision.plan(doc,['a','b'],'left');
  assert.equal(plan.ok,true); assert.equal(plan.moves[0].dx,-75);
});
test('rejects invalid, locked, cross-floor and out-of-bounds operations', () => {
  const a=rect('a',0,0),b=rect('b',490,10,10,10,{floor_id:'g'});
  assert.equal(precision.plan(chart([a,b]),['a','b'],'left').ok,false);
  b.floor_id='f'; b.locked=true;
  assert.equal(precision.plan(chart([a,b]),['a','b'],'left').ok,false);
  b.locked=false; b.geometry.width=20;
  assert.equal(precision.plan(chart([a,b]),['b'],'grid',10).ok,false);
  assert.equal(precision.plan(chart([a]),['missing'],'grid',10).ok,false);
  assert.equal(precision.plan(chart([a]),['a'],'grid',NaN).ok,false);
});
test('rejects impossible spacing and leaves document intact on stale plan', () => {
  const doc=chart([rect('a',10,10,30),rect('b',20,10,30),rect('c',35,10,30)]);
  assert.equal(precision.plan(doc,['a','b','c'],'space-x').ok,false);
  const plan=precision.plan(doc,['a','b'],'top');
  const stale={ok:true,moves:[{ids:['a','missing'],dx:10,dy:0}]};
  assert.equal(precision.apply(doc,stale),false);
  assert.equal(doc.objects[0].geometry.x,10);
  assert.equal(plan.ok,true);
});

test('overlap review is floor-specific, deduplicates grid candidates and flags bounded scans', () => {
  const a=rect('a',60,60,20,20,{type:'seat'}), b=rect('b',65,65,20,20,{type:'seat'}),
    c=rect('c',60,60,20,20,{type:'seat',floor_id:'other'});
  const result=precision.auditSeats(chart([a,b,c]),'f');
  assert.equal(result.complete,true);
  assert.deepEqual(result.pairs,[['a','b']]);
  const crowded=Array.from({length:20},(_,i)=>rect(String(i),10,10,20,20,{type:'seat'}));
  const bounded=precision.auditSeats(chart(crowded),'f');
  assert.equal(bounded.pairs.length,100); assert.equal(bounded.complete,false);
});
test('overlap review marks invalid and oversized footprints as incomplete', () => {
  const bad=rect('bad',0,0,10,10,{type:'seat'}); bad.geometry.x=NaN;
  const huge=rect('huge',0,0,100000,100000,{type:'seat'});
  const result=precision.auditSeats(chart([bad,huge]),'f');
  assert.equal(result.complete,false); assert.equal(result.skipped,2);
});
