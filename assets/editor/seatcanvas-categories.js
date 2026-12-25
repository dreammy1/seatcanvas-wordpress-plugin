(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SeatCanvasCategories = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';
  const findItem = (doc, id) => [...(doc.objects || []), ...(doc.sections || []), ...(doc.zones || [])].find(item => item.id === id);
  const SEAT_STYLES = Object.freeze(['standard', 'theatre', 'dining', 'folding', 'armchair', 'recliner', 'stool', 'bench', 'sofa-two']);
  function descendantSeats(doc, target) {
    if (!target) return [];
    const objects = doc.objects || [];
    const isZone = (doc.zones || []).some(zone => zone.id === target.id);
    const isSection = (doc.sections || []).some(section => section.id === target.id);
    const sectionIds = new Set(isZone ? (doc.sections || []).filter(s => s.zone_id === target.id).map(s => s.id) : []);
    const linked = new Set(target.seat_ids || []);
    const parents = new Map(objects.map(item => [item.id, item]));
    return objects.filter(seat => {
      if (seat.type !== 'seat' || seat.id === target.id) return false;
      if (linked.has(seat.id) || seat.row_id === target.id || seat.table_id === target.id) return true;
      const parent = parents.get(seat.row_id) || parents.get(seat.table_id);
      const sectionId = seat.section_id || parent?.section_id;
      if (isSection && sectionId === target.id) return true;
      return isZone && (seat.zone_id === target.id || parent?.zone_id === target.id || sectionIds.has(sectionId));
    });
  }
  function resolveSeatStyle(doc, seat) {
    if (!seat) return 'theatre';
    const objects = doc.objects || [], sections = doc.sections || [], zones = doc.zones || [];
    const row = objects.find(item => item.id === seat.row_id) || objects.find(item => item.type === 'row' && (item.seat_ids || []).includes(seat.id));
    const table = objects.find(item => item.id === seat.table_id) || objects.find(item => item.type === 'table' && (item.seat_ids || []).includes(seat.id));
    const section = sections.find(item => item.id === (seat.section_id || row?.section_id || table?.section_id));
    const zone = zones.find(item => item.id === (seat.zone_id || section?.zone_id || row?.zone_id || table?.zone_id));
    const categoryId = seat.category_id || row?.category_id || table?.category_id || section?.category_id || zone?.category_id;
    const category = (doc.metadata?.categories || []).find(item => item.id === categoryId);
    return [seat.seat_style, row?.seat_style, table?.seat_style, section?.seat_style, zone?.seat_style, category?.seat_style]
      .find(style => SEAT_STYLES.includes(style)) || 'theatre';
  }
  function resolveSeatCategory(doc, seat) {
    const objects=doc.objects||[],row=objects.find(item=>item.id===seat?.row_id)||objects.find(item=>item.type==='row'&&(item.seat_ids||[]).includes(seat?.id));
    const table=objects.find(item=>item.id===seat?.table_id)||objects.find(item=>item.type==='table'&&(item.seat_ids||[]).includes(seat?.id));
    const section=(doc.sections||[]).find(item=>item.id===(seat?.section_id||row?.section_id||table?.section_id));
    const zone=(doc.zones||[]).find(item=>item.id===(seat?.zone_id||section?.zone_id||row?.zone_id||table?.zone_id));
    return seat?.category_id||row?.category_id||table?.category_id||section?.category_id||zone?.category_id||'';
  }
  function resizeRow(doc, row, requested, createId) {
    const count = Number(requested), objects = doc.objects || [];
    if (!row || row.type !== 'row' || !Number.isInteger(count) || count < 1 || count > 400) return {ok:false,error:'Seat quantity must be a whole number from 1 to 400.'};
    const current = (row.seat_ids || []).map(id => objects.find(item => item.id === id)).filter(item => item?.type === 'seat');
    if (!current.length) return {ok:false,error:'This row has no linked seats to resize.'};
    const geometry = row.geometry || {}, first = current[0], last = current[current.length - 1];
    const rotation = Number(geometry.rotation) || 0, radians = rotation * Math.PI / 180;
    const start = Number.isFinite(Number(geometry.x)) ? Number(geometry.x) : Number(first.geometry?.x) || 0;
    const y = Number.isFinite(Number(geometry.y)) ? Number(geometry.y) : Number(first.geometry?.y) || 0;
    const span = Math.max(0, Number(geometry.width) || Math.hypot((Number(last.geometry?.x)||0)-(Number(first.geometry?.x)||0),(Number(last.geometry?.y)||0)-(Number(first.geometry?.y)||0)));
    const pitch = count > 1 ? span / (count - 1) : 0;
    const keep = Math.min(current.length, count), seatIds = current.slice(0, keep).map(item => item.id), removed = current.slice(count);
    removed.forEach(seat => { const index = objects.indexOf(seat); if (index >= 0) objects.splice(index, 1); delete doc.pluginExtensions?.seatAttributes?.[seat.id]; });
    for (let index = 0; index < count; index += 1) {
      let seat = current[index];
      if (!seat) {
        seat = {id:createId(),type:'seat',label:String(index+1),seat_number:index+1,row_id:row.id,section_id:row.section_id,floor_id:row.floor_id,zone_id:row.zone_id,geometry:{width:16,height:16,rotation},style:{fill:'#536dfe'}};
        if (row.category_id) seat.category_id = row.category_id;
        if (row.seat_style) seat.seat_style = row.seat_style;
        objects.push(seat); seatIds.push(seat.id);
      }
      seat.row_id = row.id;
      seat.geometry = {...(seat.geometry || {}),x:start + Math.cos(radians) * pitch * index,y:y + Math.sin(radians) * pitch * index,rotation};
    }
    row.seat_ids = seatIds;
    return {ok:true,count,added:Math.max(0,count-current.length),removed:removed.length};
  }
  return {findItem, descendantSeats, resolveSeatStyle, resolveSeatCategory, resizeRow, SEAT_STYLES};
});
