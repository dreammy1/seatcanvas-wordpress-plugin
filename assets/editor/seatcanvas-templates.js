(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SeatCanvasTemplates = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SEAT_SIZE = 24;
  const SEAT_GAP_X = 6;
  const SEAT_GAP_Y = 8;
  const DEFAULT_FILL = '#536dfe';

  function defaultUuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (character) {
      const random = Math.random() * 16 | 0;
      return (character === 'x' ? random : (random & 3 | 8)).toString(16);
    });
  }

  function toFinite(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function createBlankDocument(title, options) {
    const settings = options || {};
    return {
      schema_version: 1,
      chart: {
        title: String(title || 'New venue').slice(0, 190),
        unit: settings.unit === 'm' ? 'm' : 'px',
        width: toFinite(settings.width, 1600),
        height: toFinite(settings.height, 1000)
      },
      floors: [],
      zones: [],
      sections: [],
      objects: [],
      metadata: {}
    };
  }

  function addBaseFloor(document, uuid, name) {
    const floorId = uuid();
    document.floors.push({ id: floorId, name: String(name || 'Ground floor').slice(0, 190) });
    const zoneId = uuid();
    document.zones.push({ id: zoneId, name: 'Main zone', floor_id: floorId });
    return { floorId: floorId, zoneId: zoneId };
  }

  function addSeatedSection(document, uuid, base, options) {
    const settings = options || {};
    const rows = Math.max(1, Math.floor(toFinite(settings.rows, 4)));
    const columns = Math.max(1, Math.floor(toFinite(settings.columns, 10)));
    const originX = toFinite(settings.x, 120);
    const originY = toFinite(settings.y, 160);
    const sectionId = uuid();
    const width = columns * (SEAT_SIZE + SEAT_GAP_X);
    const height = rows * (SEAT_SIZE + SEAT_GAP_Y);
    document.sections.push({
      id: sectionId,
      name: String(settings.name || 'Section 1').slice(0, 190),
      floor_id: base.floorId,
      zone_id: base.zoneId,
      geometry: { x: originX, y: originY, width: width, height: height }
    });
    for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
      const rowId = uuid();
      const seatIds = [];
      const rowY = originY + rowIndex * (SEAT_SIZE + SEAT_GAP_Y);
      for (let columnIndex = 0; columnIndex < columns; columnIndex += 1) {
        const seatId = uuid();
        seatIds.push(seatId);
        const seat = {
          id: seatId,
          type: 'seat',
          label: String(columnIndex + 1),
          seat_number: columnIndex + 1,
          row_id: rowId,
          section_id: sectionId,
          floor_id: base.floorId,
          zone_id: base.zoneId,
          geometry: {
            x: originX + columnIndex * (SEAT_SIZE + SEAT_GAP_X),
            y: rowY,
            width: SEAT_SIZE,
            height: SEAT_SIZE,
            rotation: 0
          },
          style: { fill: settings.fill || DEFAULT_FILL }
        };
        if (settings.categoryId) seat.category_id = settings.categoryId;
        document.objects.push(seat);
      }
      const row = {
        id: rowId,
        type: 'row',
        label: 'Row ' + (rowIndex + 1),
        seat_ids: seatIds,
        section_id: sectionId,
        floor_id: base.floorId,
        zone_id: base.zoneId,
        numbering_direction: 'left-to-right',
        start_seat_number: 1,
        geometry: { x: originX, y: rowY, width: width, height: 0, rotation: 0 }
      };
      if (settings.categoryId) row.category_id = settings.categoryId;
      document.objects.push(row);
    }
    return sectionId;
  }

  const BUILDERS = {
    blank: function (document, uuid) {
      addBaseFloor(document, uuid, 'Ground floor');
      return document;
    },
    cinema: function (document, uuid) {
      const base = addBaseFloor(document, uuid, 'Ground floor');
      const categoryId = uuid();
      document.metadata.categories = [{ id: categoryId, name: 'Standard', color: '#536dfe', price: 12 }];
      addSeatedSection(document, uuid, base, {
        name: 'Stalls', rows: 4, columns: 10, x: 160, y: 220, categoryId: categoryId
      });
      return document;
    },
    theatre: function (document, uuid) {
      const base = addBaseFloor(document, uuid, 'Ground floor');
      document.objects.push({
        id: uuid(),
        type: 'stage',
        label: 'Stage',
        floor_id: base.floorId,
        zone_id: base.zoneId,
        geometry: { x: 320, y: 60, width: 960, height: 140, rotation: 0 }
      });
      document.sections.push({
        id: uuid(),
        name: 'Stalls', floor_id: base.floorId, zone_id: base.zoneId,
        geometry: { x: 200, y: 320, width: 520, height: 300 }
      });
      document.sections.push({
        id: uuid(),
        name: 'Balcony', floor_id: base.floorId, zone_id: base.zoneId,
        geometry: { x: 880, y: 320, width: 520, height: 300 }
      });
      return document;
    },
    standing: function (document, uuid) {
      const base = addBaseFloor(document, uuid, 'Ground floor');
      document.objects.push({
        id: uuid(),
        type: 'general_admission',
        label: 'Standing area',
        floor_id: base.floorId,
        zone_id: base.zoneId,
        capacity: 500,
        accessible_capacity: 10,
        min_per_order: 1,
        max_per_order: 10,
        geometry: { x: 200, y: 200, width: 900, height: 600, rotation: 0 }
      });
      return document;
    }
  };

  const TEMPLATES = [
    { id: 'blank', name: 'Blank venue', description: 'One floor and zone, ready for you to draw.' },
    { id: 'cinema', name: 'Small cinema', description: 'A 4 x 10 seated section with a Standard category.' },
    { id: 'theatre', name: 'Theatre stage', description: 'A stage with empty stalls and balcony sections to fill.' },
    { id: 'standing', name: 'Standing area', description: 'A capacity-limited General Admission area.' }
  ];

  function listTemplates() {
    return TEMPLATES.map(function (template) { return { id: template.id, name: template.name, description: template.description }; });
  }

  function buildTemplate(id, options) {
    const settings = options || {};
    const builder = BUILDERS[id] || BUILDERS.blank;
    const document = createBlankDocument(settings.title, settings);
    const uuid = typeof settings.uuid === 'function' ? settings.uuid : defaultUuid;
    builder(document, uuid);
    return document;
  }

  function inspectDocument(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'Chart data must be a JSON object.' };
    }
    const required = ['schema_version', 'chart', 'floors', 'zones', 'sections', 'objects', 'metadata'];
    for (let index = 0; index < required.length; index += 1) {
      if (!Object.prototype.hasOwnProperty.call(raw, required[index])) {
        return { ok: false, error: 'Chart data is missing the required field: ' + required[index] + '.' };
      }
    }
    if (Number(raw.schema_version) !== 1) {
      return { ok: false, error: 'Only chart schema version 1 is supported.' };
    }
    if (!raw.chart || typeof raw.chart !== 'object' || Array.isArray(raw.chart)) {
      return { ok: false, error: 'Chart settings must be an object.' };
    }
    if (!Array.isArray(raw.floors) || !Array.isArray(raw.zones) || !Array.isArray(raw.sections) || !Array.isArray(raw.objects)) {
      return { ok: false, error: 'Floors, zones, sections and objects must be arrays.' };
    }
    if (toFinite(raw.chart.width, 0) <= 0 || toFinite(raw.chart.height, 0) <= 0) {
      return { ok: false, error: 'Chart width and height must be positive numbers.' };
    }
    return {
      ok: true,
      document: raw,
      summary: {
        floors: raw.floors.length,
        zones: raw.zones.length,
        sections: raw.sections.length,
        objects: raw.objects.length
      }
    };
  }

  function parseDocument(text) {
    if (typeof text !== 'string' || !text.trim()) {
      return { ok: false, error: 'Paste or choose a chart JSON file first.' };
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: 'That is not valid JSON: ' + error.message };
    }
    return inspectDocument(parsed);
  }

  return {
    listTemplates: listTemplates,
    buildTemplate: buildTemplate,
    createBlankDocument: createBlankDocument,
    inspectDocument: inspectDocument,
    parseDocument: parseDocument,
    TEMPLATES: TEMPLATES
  };
});
