(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SeatCanvasCategories = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';
  const findItem = (doc, id) => [...(doc.objects || []), ...(doc.sections || []), ...(doc.zones || [])].find(item => item.id === id);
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
  return {findItem, descendantSeats};
});
