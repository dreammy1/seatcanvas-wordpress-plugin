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
  function resizeRow(doc, row, requested, createId, layoutSeats = null, compact = false) {
    const count = Number(requested), objects = doc.objects || [];
    if (!row || row.type !== 'row' || !Number.isInteger(count) || count < 1 || count > 400) return {ok:false,error:'Seat quantity must be a whole number from 1 to 400.'};
    const current = (row.seat_ids || []).map(id => objects.find(item => item.id === id)).filter(item => item?.type === 'seat');
    if (!current.length) return {ok:false,error:'This row has no linked seats to resize.'};
    const geometry = row.geometry || {}, first = current[0];
    const width=Math.max(1,Number(first.geometry?.width)||16),height=Math.max(1,Number(first.geometry?.height)||16);
    const path=(layoutSeats||current).map(seat=>({x:(Number(seat.geometry?.x)||0)+width/2,y:(Number(seat.geometry?.y)||0)+height/2,rotation:Number(seat.geometry?.rotation)||0}));
    const lengths=[0];for(let i=1;i<path.length;i++)lengths[i]=lengths[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);
    const total=lengths[lengths.length-1]||0;
    const sample=distance=>{
      if(path.length<2)return path[0];let segment=1;while(segment<lengths.length-1&&lengths[segment]<distance)segment++;
      const span=lengths[segment]-lengths[segment-1],ratio=span?Math.max(0,Math.min(1,(distance-lengths[segment-1])/span)):0,a=path[segment-1],b=path[segment];
      let delta=((b.rotation-a.rotation+540)%360)-180;
      return{x:a.x+(b.x-a.x)*ratio,y:a.y+(b.y-a.y)*ratio,rotation:a.rotation+delta*ratio};
    };
    const targets=count===1?[sample(total/2)]:compact?Array.from({length:count},(_,index)=>sample(total*(index+0.5)/count)):Array.from({length:count},(_,index)=>sample(total*index/(count-1)));
    const keep = Math.min(current.length, count), seatIds = current.slice(0, keep).map(item => item.id), removed = current.slice(count);
    removed.forEach(seat => { const index = objects.indexOf(seat); if (index >= 0) objects.splice(index, 1); delete doc.pluginExtensions?.seatAttributes?.[seat.id]; });
    for (let index = 0; index < count; index += 1) {
      let seat = current[index];
      if (!seat) {
        seat = {id:createId(),type:'seat',label:String(index+1),seat_number:index+1,row_id:row.id,section_id:row.section_id,floor_id:row.floor_id,zone_id:row.zone_id,geometry:{width:16,height:16,rotation:0},style:{fill:'#536dfe'}};
        if (row.category_id) seat.category_id = row.category_id;
        if (row.seat_style) seat.seat_style = row.seat_style;
        objects.push(seat); seatIds.push(seat.id);
      }
      seat.row_id = row.id;
      const position=targets[index];
      seat.geometry = {...(seat.geometry || {}),x:position.x-width/2,y:position.y-height/2,width,height,rotation:position.rotation};
    }
    row.seat_ids = seatIds;
    return {ok:true,count,added:Math.max(0,count-current.length),removed:removed.length};
  }
  function removeSeatFromRow(doc,row,seatId,createId){
    if(!row||row.type!=='row'||!(row.seat_ids||[]).includes(seatId))return{ok:false,error:'The seat is not linked to this row.'};
    const original=(row.seat_ids||[]).map(id=>(doc.objects||[]).find(item=>item.id===id)).filter(Boolean);
    row.seat_ids=row.seat_ids.filter(id=>id!==seatId);
    if(!row.seat_ids.length){delete doc.pluginExtensions?.seatAttributes?.[seatId];return{ok:true,count:0,removed:1,added:0}}
    const result=resizeRow(doc,row,row.seat_ids.length,createId,original,true);
    if(result.ok){delete doc.pluginExtensions?.seatAttributes?.[seatId];result.removed+=1}
    return result;
  }
  function compactRowsAfterRemoval(doc, removedRow) {
    if(!removedRow?.section_id)return 0;
    const objects=doc.objects||[],siblings=objects.filter(item=>item.type==='row'&&item.section_id===removedRow.section_id),index=siblings.findIndex(item=>item.id===removedRow.id);
    if(index<0)return 0;
    const center=row=>{const seats=(row.seat_ids||[]).map(id=>objects.find(item=>item.id===id)).filter(Boolean);if(seats.length)return{x:seats.reduce((sum,s)=>sum+(Number(s.geometry?.x)||0)+(Number(s.geometry?.width)||16)/2,0)/seats.length,y:seats.reduce((sum,s)=>sum+(Number(s.geometry?.y)||0)+(Number(s.geometry?.height)||16)/2,0)/seats.length};const g=row.geometry||{},angle=(Number(g.rotation)||0)*Math.PI/180;return{x:(Number(g.x)||0)+(Number(g.width)||0)*Math.cos(angle)/2,y:(Number(g.y)||0)+(Number(g.width)||0)*Math.sin(angle)/2}};
    const centers=siblings.map(center);
    for(let i=index+1;i<siblings.length;i++){const current=siblings[i],dx=centers[i-1].x-centers[i].x,dy=centers[i-1].y-centers[i].y;current.geometry=current.geometry||{};current.geometry.x=(Number(current.geometry.x)||0)+dx;current.geometry.y=(Number(current.geometry.y)||0)+dy;(current.seat_ids||[]).forEach(id=>{const seat=objects.find(item=>item.id===id);if(seat?.geometry){seat.geometry.x=(Number(seat.geometry.x)||0)+dx;seat.geometry.y=(Number(seat.geometry.y)||0)+dy}})}
    return Math.max(0,siblings.length-index-1);
  }
  return {findItem, descendantSeats, resolveSeatStyle, resolveSeatCategory, resizeRow, removeSeatFromRow, compactRowsAfterRemoval, SEAT_STYLES};
});
