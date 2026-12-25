export const CATEGORY_PALETTE = [
  "#b58a32", "#d94d72", "#31965a", "#596fc0", "#9361b5",
  "#148a98", "#c36c36", "#718096", "#7d8c43", "#b45da1"
];

export function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function displayName(value, fallback = "") {
  const label = String(value ?? "").trim();
  return label ? label.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : fallback;
}

export function sectionBounds(section) {
  const geometry = section?.geometry || {};
  if (Array.isArray(geometry.points) && geometry.points.length >= 3) {
    const xs = geometry.points.map((point) => safeNumber(point.x));
    const ys = geometry.points.map((point) => safeNumber(point.y));
    return {
      minX: Math.min(...xs), maxX: Math.max(...xs),
      minY: Math.min(...ys), maxY: Math.max(...ys)
    };
  }
  const x = safeNumber(geometry.x);
  const y = safeNumber(geometry.y);
  return {
    minX: x, maxX: x + Math.max(1, safeNumber(geometry.width, 1)),
    minY: y, maxY: y + Math.max(1, safeNumber(geometry.height, 1))
  };
}

export function buildBuyerModel(document) {
  if (!document || typeof document !== "object" || !Array.isArray(document.objects)) {
    throw new TypeError("Published chart document is invalid.");
  }
  const sections = Array.isArray(document.sections) ? document.sections : [];
  const floors = Array.isArray(document.floors) ? document.floors : [];
  const zones = Array.isArray(document.zones) ? document.zones : [];
  const objects = document.objects;
  const sectionById = new Map(sections.map((section) => [String(section.id), section]));
  const zoneById = new Map(zones.map((zone) => [String(zone.id), zone]));
  const rows = objects.filter((item) => item.type === "row");
  const rowById = new Map(rows.map((row) => [String(row.id), row]));
  const tables = objects.filter((item) => item.type === "table");
  const sectionSettings = new Map(
    (document.pluginExtensions?.sections3D || []).map((entry) => [String(entry.sectionId), entry])
  );
  const seatAttributes = document.pluginExtensions?.seatAttributes || {};
  const categorySource = Array.isArray(document.categories) ? document.categories : document.metadata?.categories;
  const categoryDefinitions = Array.isArray(categorySource) ? categorySource.filter((category) => category && typeof category.id === "string" && typeof category.name === "string" && category.buyer_visible !== false && category.buyerVisible !== false) : [];
  const categoryById = new Map(categoryDefinitions.map((category) => [String(category.id), category]));
  const visibleSeats = objects.filter((item) => item.type === "seat" && item.visible !== false);
  const categoryOrder = [];
  const categorySeen = new Set();
  categoryDefinitions.forEach((category) => {
    const id = String(category.id);
    if (!categorySeen.has(id)) { categorySeen.add(id); categoryOrder.push(id); }
  });
  const seats = visibleSeats.map((seat) => {
    const row = rowById.get(String(seat.row_id)) || null;
    const table = tables.find(item => String(item.id) === String(seat.table_id) || (item.seat_ids || []).some(id => String(id) === String(seat.id))) || null;
    const section = sectionById.get(String(seat.section_id || row?.section_id || table?.section_id || "")) || null;
    const zone = zoneById.get(String(seat.zone_id || section?.zone_id || row?.zone_id || table?.zone_id || "")) || null;
    const categoryId = String(seat.category_id || row?.category_id || table?.category_id || section?.category_id || zone?.category_id || "general");
    if (!categorySeen.has(categoryId)) { categorySeen.add(categoryId); categoryOrder.push(categoryId); }
    const geometry = seat.geometry || {};
    const x = safeNumber(geometry.x) + safeNumber(geometry.width, 20) / 2;
    const y = safeNumber(geometry.y) + safeNumber(geometry.height, 20) / 2;
    const attributes = seatAttributes[seat.id] || {};
    return {
      id: String(seat.id),
      label: String(seat.label || seat.seat_number || seat.id),
      seatNumber: String(seat.seat_number ?? seat.label ?? ""),
      rowId: seat.row_id ? String(seat.row_id) : "",
      rowLabel: String(row?.label || row?.name || ""),
      sectionId: String(seat.section_id || row?.section_id || table?.section_id || ""),
      sectionName: String(section?.name || ""),
      floorId: String(seat.floor_id || section?.floor_id || row?.floor_id || table?.floor_id || ""),
      zoneId: String(seat.zone_id || section?.zone_id || row?.zone_id || table?.zone_id || ""),
      categoryId,
      categoryName: String(categoryById.get(categoryId)?.name || displayName(categoryId, "General")),
      seatStyle: [seat.seat_style, row?.seat_style, table?.seat_style, section?.seat_style, zone?.seat_style, categoryById.get(categoryId)?.seat_style].find(value => ["standard", "theatre", "dining", "folding", "armchair", "recliner", "stool", "bench", "sofa-two"].includes(value)) || "theatre",
      accessible: Boolean(seat.accessible) || (Array.isArray(attributes.types) && attributes.types.some((type) => type === "wheelchair" || type === "companion" || type === "aisle_transfer")),
      seatTypes: Array.isArray(attributes.types) ? attributes.types.filter((type) => typeof type === "string") : [],
      aisle: Boolean(attributes.aisle),
      x, y,
      width: Math.max(1, safeNumber(geometry.width, 20)),
      height: Math.max(1, safeNumber(geometry.height, 20)),
      rotation: safeNumber(geometry.rotation),
      price: typeof categoryById.get(categoryId)?.buyerPrice === "number" && Number.isFinite(categoryById.get(categoryId).buyerPrice) ? categoryById.get(categoryId).buyerPrice : null,
      currency: String(categoryById.get(categoryId)?.buyerCurrency || document.metadata?.currency || "USD"),
      availability: "not-connected"
    };
  });

  const categoryColors = new Map(categoryOrder.map((id, index) => {
    const configured = String(categoryById.get(id)?.color || "");
    const color = /^#[0-9a-f]{6}$/i.test(configured) ? configured.toUpperCase() : CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
    return [id, color];
  }));
  seats.forEach((seat) => { seat.color = categoryColors.get(seat.categoryId) || CATEGORY_PALETTE[0]; });
  const categories = categoryOrder.map((id, index) => ({
    id,
    name: String(categoryById.get(id)?.name || displayName(id, "General")),
    color: categoryColors.get(id) || CATEGORY_PALETTE[index % CATEGORY_PALETTE.length],
    buyerPrice: typeof categoryById.get(id)?.buyerPrice === "number" ? categoryById.get(id).buyerPrice : null,
    buyerCurrency: String(categoryById.get(id)?.buyerCurrency || document.metadata?.currency || "USD")
  }));

  const buyerTemplate = String(document.metadata?.buyer3DTemplate || "chart");
  const chartWidth = Math.max(1, safeNumber(document.chart?.width, 1600));
  const chartHeight = Math.max(1, safeNumber(document.chart?.height, 1000));
  const focalPoint = document.pluginExtensions?.focalPoint || null;
  const sectionList = sections.map((section) => ({
    ...section,
    label: String(section.name || section.id),
    categoryId: String(section.category_id || zoneById.get(String(section.zone_id))?.category_id || "general"),
    bounds: sectionBounds(section),
    settings3D: sectionSettings.get(String(section.id)) || {},
    radialRows: rows.filter(row => String(row.section_id) === String(section.id)).length,
    radialBack: buyerTemplate === "arena-bowl" && focalPoint && Array.isArray(section.geometry?.points)
      ? Math.max(...section.geometry.points.map(point => Math.hypot((safeNumber(point.x) - focalPoint.x) / chartWidth, (safeNumber(point.y) - focalPoint.y) / chartHeight))) : null,
    radialFront: buyerTemplate === "arena-bowl" && focalPoint && Array.isArray(section.geometry?.points)
      ? Math.min(...section.geometry.points.map(point => Math.hypot(
        (safeNumber(point.x) - focalPoint.x) / chartWidth,
        (safeNumber(point.y) - focalPoint.y) / chartHeight
      ))) : null
  }));
  const stageObjects = objects.filter((item) => ["stage", "shape", "aisle", "entrance", "wayfinding"].includes(item.type));
  return {
    chart: document.chart || { title: "Venue", unit: "px" },
    floors, zones, sections: sectionList, rows, seats, stageObjects,
    categoryColors, categories, focalPoint, zoneById,
    buyerTemplate,
    panoramas: Array.isArray(document.metadata?.buyerPanoramas) ? document.metadata.buyerPanoramas : (Array.isArray(document.metadata?.panoramas) ? document.metadata.panoramas : []),
    rowById, seatById: new Map(seats.map(seat => [seat.id, seat])),
    sectionById: new Map(sectionList.map((section) => [String(section.id), section])),
    floorById: new Map(floors.map((floor) => [String(floor.id), floor]))
  };
}

export function resolveSeatPanorama(model, seat) {
  if (!seat) return null;
  const locations = [["seat",seat.id],["row",seat.rowId],["section",seat.sectionId],["floor",seat.floorId],["venue","venue"]];
  for (const [scope,id] of locations) {
    if (!id) continue;
    const record = (model.panoramas || []).find(item => item.scope === scope && String(item.id) === String(id) && item.viewFromSeatUrl);
    if (record) return record;
  }
  return null;
}

export function formatBuyerPrice(amount, currency = "USD") {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return "Price not configured";
  const code = /^[A-Z]{3}$/.test(currency) ? currency : "USD";
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: code }).format(amount); }
  catch { return amount.toFixed(2) + " " + code; }
}

// Return a contiguous row group for preview. Inventory availability is supplied
// by a future booking integration and is never inferred from chart geometry.
export function findBestSeats(model, count = 2, options = {}) {
  const size = Math.max(1, Math.min(12, Math.floor(Number(count) || 1)));
  const groups = new Map();
  model.seats.forEach(seat => {
    if (options.floorId && seat.floorId !== options.floorId) return;
    if (options.zoneId && seat.zoneId !== options.zoneId) return;
    if (options.categoryId && seat.categoryId !== options.categoryId) return;
    if (options.accessibleOnly && !seat.accessible) return;
    if (!seat.rowId || seat.availability === "sold") return;
    if (!groups.has(seat.rowId)) groups.set(seat.rowId, []);
    groups.get(seat.rowId).push(seat);
  });
  let best = null, score = Infinity;
  groups.forEach(row => {
    const authored = model.rowById?.get(row[0].rowId)?.seat_ids || [];
    const order = new Map(authored.map((id, index) => [String(id), index]));
    row.sort((a,b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    for (let i=0; i+size<=row.length; i++) {
      const run = row.slice(i,i+size);
      if (run.some((seat,j) => j && (order.get(seat.id) - order.get(run[j-1].id) !== 1 || seat.categoryId !== run[0].categoryId))) continue;
      const focus = model.focalPoint || {x: Number(model.chart.width)/2, y: Number(model.chart.height)/2};
      const cost = run.reduce((sum,seat) => sum + Math.hypot(seat.x-focus.x,seat.y-focus.y),0)/size;
      if (cost < score) { score = cost; best = run; }
    }
  });
  return best || [];
}

export function getSeatLabel(seat) {
  return [seat.sectionName, seat.rowLabel ? `Row ${seat.rowLabel}` : "", seat.seatNumber ? `Seat ${seat.seatNumber}` : seat.label]
    .filter(Boolean).join(" · ");
}

// Use the same elevation calculation for seats, section surfaces and labels.
export function sectionRiseAt(section, x, y, model) {
  const settings = section?.settings3D || {};
  const slope = Math.max(0, Math.min(45, safeNumber(settings.slopeDegrees))) * Math.PI / 180;
  const width = Math.max(1, safeNumber(model.chart?.width, 1600));
  const height = Math.max(1, safeNumber(model.chart?.height, 1000));
  const scale = model.chart?.unit === "m" ? 1 : 100 / Math.max(width, height);
  if (section?.radialFront !== null && section?.radialFront !== undefined && model.focalPoint) {
    const radius = Math.hypot((x - model.focalPoint.x) / width, (y - model.focalPoint.y) / height);
    return Math.max(0, radius - section.radialFront) * Math.min(width, height) * scale * Math.tan(slope);
  }
  return Math.max(0, y - (section?.bounds?.minY ?? y)) * scale * Math.tan(slope);
}

// The same row bands drive the seat positions and the visible terrace treads.
export function terraceRadius(section, x, y, model) {
  if (section?.radialFront == null || section?.radialBack == null || !section.radialRows || !model.focalPoint) return null;
  const span = section.radialBack - section.radialFront;
  if (span <= 0) return null;
  const width = Math.max(1, safeNumber(model.chart?.width, 1600));
  const height = Math.max(1, safeNumber(model.chart?.height, 1000));
  const radius = Math.hypot((x - model.focalPoint.x) / width, (y - model.focalPoint.y) / height);
  const index = Math.max(0, Math.min(section.radialRows - 1, Math.floor((radius - section.radialFront) / span * section.radialRows)));
  return section.radialFront + (index + 0.5) * span / section.radialRows;
}

export function terraceRiseAt(section, x, y, model) {
  const radius = terraceRadius(section, x, y, model);
  if (radius === null) return sectionRiseAt(section, x, y, model);
  const width = Math.max(1, safeNumber(model.chart?.width, 1600));
  const height = Math.max(1, safeNumber(model.chart?.height, 1000));
  return sectionRiseAt(section, model.focalPoint.x + radius * width, model.focalPoint.y, model);
}

// Follow the local tangent of an authored row, including curved rows.
// A focal point takes precedence in the viewer when one is supplied.
export function rowSeatRotation(seat, model) {
  const row = model.rowById?.get(String(seat.rowId));
  if (!row || !Array.isArray(row.seat_ids) || row.seat_ids.length < 2) return -seat.rotation * Math.PI / 180;
  const index = row.seat_ids.findIndex(id => String(id) === seat.id);
  if (index < 0) return -seat.rotation * Math.PI / 180;
  const before = model.seatById?.get(String(row.seat_ids[Math.max(0, index - 1)]));
  const after = model.seatById?.get(String(row.seat_ids[Math.min(row.seat_ids.length - 1, index + 1)]));
  if (!before || !after || Math.hypot(after.x-before.x, after.y-before.y) < 0.0001) return -seat.rotation * Math.PI / 180;
  let angle = Math.atan2(after.y-before.y, after.x-before.x);
  // Numbering may run in reverse. Choose the normal closest to the authored facing.
  const authored = -seat.rotation * Math.PI / 180;
  if (Math.cos(angle-authored) < 0) angle += Math.PI;
  return angle;
}

export function seatWorldPoint(seat, model) {
  const width = Math.max(1, safeNumber(model.chart?.width, 1600));
  const height = Math.max(1, safeNumber(model.chart?.height, 1000));
  const scale = model.chart?.unit === "m" ? 1 : 100 / Math.max(width, height);
  const section = model.sectionById?.get(String(seat.sectionId)) || model.sections.find((item) => item.id === seat.sectionId);
  const settings = section?.settings3D || {};
  const tier = Math.max(0, Math.min(3, safeNumber(settings.tier)));
  const floorElevation = safeNumber(model.floorById?.get(String(seat.floorId))?.elevation);
  const elevation = floorElevation + Math.max(0, safeNumber(settings.frontElevationM)) + tier * 1.25 + terraceRiseAt(section, seat.x, seat.y, model);
  return {
    x: (seat.x - width / 2) * scale,
    y: elevation,
    z: -(seat.y - height / 2) * scale,
    scale
  };
}
