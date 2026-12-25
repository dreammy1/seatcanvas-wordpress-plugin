/* Geometry planning only. The editor applies a reviewed plan as one undo step. */
(function (root, factory) {
  const common = typeof module === 'object' && module.exports;
  const api = factory(common ? require('./seatcanvas-interaction.js') : root.SeatCanvasInteraction,
    common ? require('./seatcanvas-geometry.js') : root.SeatCanvasGeometry);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SeatCanvasPrecision = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (interaction, geometry) {
  'use strict';
  const operations = ['left', 'center-x', 'right', 'top', 'center-y', 'bottom', 'space-x', 'space-y', 'grid'];
  const failure = error => ({ ok: false, error });
  const epsilon = 1e-8;
  function itemBounds(item) {
    const g=item?.geometry;
    if (item?.type==='row' && g && !Array.isArray(g.points)) {
      const x=Number(g.x), y=Number(g.y), w=Number(g.width), a=(Number(g.rotation)||0)*Math.PI/180;
      if (![x,y,w,a].every(Number.isFinite) || w<0) return null;
      const ex=x+w*Math.cos(a), ey=y+w*Math.sin(a);
      return {x:Math.min(x,ex),y:Math.min(y,ey),width:Math.abs(ex-x),height:Math.abs(ey-y)};
    }
    return interaction.geometryBounds(g);
  }
  function plan(document, selectedIds, operation, gridSize = 10) {
    if (!interaction || !document || !operations.includes(operation)) return failure('Choose a supported operation.');
    const items = [...(document.sections || []), ...(document.objects || [])];
    const byId = new Map(items.filter(x => x && x.id).map(x => [x.id, x]));
    const ids = [...new Set(selectedIds || [])];
    if (ids.length > 500) return failure('Select at most 500 items for a precision operation.');
    if (!ids.length || ids.some(id => !byId.has(id))) return failure('Select editable canvas items first.');
    const children = new Map();
    const add = (parent, child) => { if (byId.has(parent) && byId.has(child)) { if (!children.has(parent)) children.set(parent, new Set()); children.get(parent).add(child); } };
    for (const item of items) {
      if (item.type && item.section_id) add(item.section_id, item.id);
      if (item.type === 'seat') {
        if (item.row_id) add(item.row_id, item.id);
        if (item.table_id) add(item.table_id, item.id);
      }
      for (const child of item.seat_ids || []) add(item.id, child);
    }
    const descendants = id => {
      const found = new Set([id]), queue = [id];
      for (let i = 0; i < queue.length; i++) for (const child of children.get(queue[i]) || []) {
        if (!found.has(child)) { found.add(child); queue.push(child); }
      }
      return found;
    };
    const trees = new Map(ids.map(id => [id, descendants(id)]));
    const roots = ids.filter(id => !ids.some(other => other !== id && trees.get(other).has(id)));
    if (!roots.length) return failure('The selection contains a cyclic relationship.');
    const minimum = operation.startsWith('space-') ? 3 : operation === 'grid' ? 1 : 2;
    if (roots.length < minimum) return failure(`Select at least ${minimum} independent items.`);
    const floors = new Set(roots.map(id => byId.get(id).floor_id).filter(Boolean));
    if (floors.size > 1) return failure('Select items on the same floor.');
    const occupied = new Set();
    const records = [];
    for (const id of roots) {
      const group = trees.get(id);
      for (const child of group) {
        const item = byId.get(child);
        if (occupied.has(child)) return failure('Selected items share a child.');
        if (item.locked || !itemBounds(item)) return failure('The selection contains locked items or invalid geometry.');
        occupied.add(child);
      }
      const bounds = itemBounds(byId.get(id));
      records.push({ id, bounds, ids: [...group], dx: 0, dy: 0 });
    }
    const b = r => r.bounds;
    const edge = (r, mode) => {
      const v = b(r);
      return ({ left:v.x, 'center-x':v.x+v.width/2, right:v.x+v.width, top:v.y, 'center-y':v.y+v.height/2, bottom:v.y+v.height })[mode];
    };
    if (operation === 'grid') {
      if (!Number.isFinite(gridSize) || gridSize < .01 || gridSize > 10000) return failure('Grid size must be between 0.01 and 10000 chart units.');
      for (const r of records) { r.dx = Math.round(b(r).x/gridSize)*gridSize-b(r).x; r.dy = Math.round(b(r).y/gridSize)*gridSize-b(r).y; }
    } else if (operation.startsWith('space-')) {
      const horizontal = operation === 'space-x', pos = r => horizontal ? b(r).x : b(r).y, size = r => horizontal ? b(r).width : b(r).height;
      const sorted = [...records].sort((a, c) => pos(a)-pos(c));
      const first = sorted[0], last = sorted[sorted.length-1];
      const gap = (pos(last)+size(last)-pos(first)-sorted.reduce((sum,r) => sum+size(r),0))/(sorted.length-1);
      if (gap < -epsilon) return failure('There is insufficient space between the outer items.');
      let cursor = pos(first)+size(first)+Math.max(0,gap);
      for (let i=1;i<sorted.length-1;i++) {
        const r=sorted[i], delta=cursor-pos(r); if (horizontal) r.dx=delta; else r.dy=delta;
        cursor += size(r)+Math.max(0,gap);
      }
    } else {
      const horizontal = ['left','center-x','right'].includes(operation), target=edge(records[0],operation);
      for (const r of records.slice(1)) { const delta=target-edge(r,operation); if (horizontal) r.dx=delta; else r.dy=delta; }
    }
    const width = Number(document.chart?.width), height = Number(document.chart?.height);
    for (const r of records) for (const id of r.ids) {
      const bounds=itemBounds(byId.get(id)), x=bounds.x+r.dx, y=bounds.y+r.dy;
      if (x < -epsilon || y < -epsilon || (width > 0 && x+bounds.width > width+epsilon) || (height > 0 && y+bounds.height > height+epsilon)) {
        return failure('This operation would move an item outside the chart.');
      }
    }
    return { ok:true, moves:records.filter(r => Math.abs(r.dx)+Math.abs(r.dy)>epsilon).map(({id,ids,dx,dy}) => ({id,ids,dx,dy})), count:roots.length };
  }
  function apply(document, result) {
    if (!result?.ok) return false;
    const byId = new Map([...(document.sections || []), ...(document.objects || [])].map(x => [x.id,x]));
    // Check the whole plan before changing anything.
    if (result.moves.some(m => m.ids.some(id => !byId.get(id)?.geometry))) return false;
    for (const move of result.moves) for (const id of move.ids) {
      const g=byId.get(id).geometry; g.x=(Number(g.x)||0)+move.dx; g.y=(Number(g.y)||0)+move.dy;
      if (Array.isArray(g.points)) for (const point of g.points) { point.x=Number(point.x)+move.dx; point.y=Number(point.y)+move.dy; }
    }
    return true;
  }
  // Broad-phase spatial index. Rotated footprints use bounding boxes, so
  // results are candidates for review, including possible false positives.
  function auditSeats(document, floorId) {
    if (!geometry || !floorId || !Array.isArray(document?.objects)) return { pairs:[], complete:false, skipped:0 };
    const cells=new Map(), pairs=[];
    let comparisons=0, skipped=0;
    const size=64, maxComparisons=200000, maxPairs=100;
    for (const seat of document.objects) {
      if (seat.type!=='seat' || seat.floor_id!==floorId) continue;
      const b=geometry.seatFootprintBounds(seat.geometry);
      if (!b || ![b.centerX,b.centerY,b.halfWidth,b.halfHeight].every(Number.isFinite)) { skipped++; continue; }
      const x0=Math.floor((b.centerX-b.halfWidth)/size), x1=Math.floor((b.centerX+b.halfWidth)/size);
      const y0=Math.floor((b.centerY-b.halfHeight)/size), y1=Math.floor((b.centerY+b.halfHeight)/size);
      if (![x0,x1,y0,y1].every(Number.isSafeInteger) || (x1-x0+1)*(y1-y0+1)>256) { skipped++; continue; }
      const keys=[], candidates=new Set();
      for (let x=x0;x<=x1;x++) for (let y=y0;y<=y1;y++) {
        const key=x+','+y; keys.push(key);
        for (const other of cells.get(key)||[]) candidates.add(other);
      }
      for (const other of candidates) {
        if (++comparisons>maxComparisons) return { pairs, complete:false, skipped };
        if (geometry.seatFootprintsOverlap(seat.geometry,other.geometry)) {
          pairs.push([other.id,seat.id]);
          if (pairs.length>=maxPairs) return { pairs, complete:false, skipped };
        }
      }
      for (const key of keys) {
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(seat);
      }
    }
    return { pairs, complete:skipped===0, skipped };
  }
  return { plan, apply, auditSeats, operations };
});
