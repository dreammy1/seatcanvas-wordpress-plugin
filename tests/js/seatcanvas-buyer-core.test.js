const test = require("node:test");
const assert = require("node:assert/strict");

const fixture = {
  schema_version: 1,
  chart: { title: "Test Arena", unit: "px", width: 100, height: 100 },
  floors: [{ id: "floor-1", name: "Ground" }],
  zones: [{ id: "zone-1", name: "North", floor_id: "floor-1" }],
  categories: [{ id: "upper", name: "Upper Tier", color: "#248a5d", price: 75 }],
  sections: [
    {
      id: "section-1", name: "North Stand", floor_id: "floor-1",
      zone_id: "zone-1", category_id: "upper",
      geometry: { x: 10, y: 20, width: 80, height: 60 }
    }
  ],
  objects: [
    { id: "row-1", type: "row", label: "A", section_id: "section-1", geometry: { x: 10, y: 20, width: 80, height: 8 } },
    { id: "seat-uuid-1", type: "seat", label: "A-01", seat_number: "01", row_id: "row-1", section_id: "section-1", floor_id: "floor-1", zone_id: "zone-1", category_id: "upper", accessible: false, geometry: { x: 20, y: 48, width: 8, height: 8 } },
    { id: "seat-uuid-2", type: "seat", label: "A-02", seat_number: "02", row_id: "row-1", section_id: "section-1", floor_id: "floor-1", zone_id: "zone-1", category_id: "upper", geometry: { x: 32, y: 48, width: 8, height: 8 } },
    { id: "seat-hidden", type: "seat", label: "A-03", row_id: "row-1", section_id: "section-1", visible: false, geometry: { x: 44, y: 48, width: 8, height: 8 } }
  ],
  pluginExtensions: {
    sections3D: [{ sectionId: "section-1", tier: 2, slopeDegrees: 45, frontElevationM: 1 }],
    seatAttributes: {
      "seat-uuid-1": { types: ["wheelchair", "companion"], aisle: true }
    }
  }
};

test("buyer model preserves canonical seat IDs and ignores hidden seats", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const model = core.buildBuyerModel(fixture);
  assert.deepEqual(model.seats.map((seat) => seat.id), ["seat-uuid-1", "seat-uuid-2"]);
  assert.equal(model.seats[0].rowLabel, "A");
  assert.equal(model.seats[0].sectionName, "North Stand");
  assert.equal(model.seats[0].accessible, true);
  assert.equal(model.seats[0].aisle, true);
  assert.equal(model.seats[0].price, null, "buyer must not invent a ticket price");
  assert.equal(model.seats[0].availability, "not-connected");
});

test("buyer labels and category colors are deterministic for one chart", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const model = core.buildBuyerModel(fixture);
  assert.equal(core.getSeatLabel(model.seats[0]), "North Stand · Row A · Seat 01");
  assert.equal(model.seats[0].color, model.seats[1].color);
  assert.match(model.seats[0].color, /^#[0-9a-f]{6}$/i);
});

test("section bounds support rectangle and polygon geometry", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  assert.deepEqual(core.sectionBounds({ geometry: { x: 2, y: 4, width: 8, height: 10 } }), {
    minX: 2, maxX: 10, minY: 4, maxY: 14
  });
  assert.deepEqual(core.sectionBounds({ geometry: { points: [{ x: 4, y: 9 }, { x: 1, y: 5 }, { x: 7, y: 2 }] } }), {
    minX: 1, maxX: 7, minY: 2, maxY: 9
  });
});

test("3D position applies tier, front elevation and section slope without changing seat ID", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const model = core.buildBuyerModel(fixture);
  const point = core.seatWorldPoint(model.seats[0], model);
  assert.equal(point.x, -26);
  assert.equal(point.z, -2);
  assert.equal(point.y, 35.5);
  assert.equal(model.seats[0].id, "seat-uuid-1");
});

test("buyer model indexes enriched sections and floor elevations", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const document = structuredClone(fixture);
  document.floors[0].elevation = 2.5;
  const model = core.buildBuyerModel(document);
  const section = model.sectionById.get("section-1");
  assert.deepEqual(section.bounds, { minX: 10, maxX: 90, minY: 20, maxY: 80 });
  assert.equal(model.floorById.get("floor-1").elevation, 2.5);
  assert.equal(core.seatWorldPoint(model.seats[0], model).y, 38);
});

test("buyer category legend uses safe names and colors without exposing base prices", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const model = core.buildBuyerModel(fixture);
  assert.equal(model.categories[0].name, "Upper Tier");
  assert.equal(model.categories[0].color, "#248A5D");
  assert.equal(model.seats[0].categoryName, "Upper Tier");
  assert.equal(model.seats[0].color, "#248A5D");
  assert.equal(Object.hasOwn(model.categories[0], "price"), false);
});

test("zone category is inherited by seats and sections without overrides", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const doc = structuredClone(fixture);
  doc.categories.push({id:"standard",name:"Standard",color:"#1d8257"});
  doc.zones[0].category_id="standard";
  doc.categories.find(category=>category.id==="standard").seat_style="recliner";
  doc.sections[0].category_id="";
  doc.objects[0].category_id="";
  doc.objects[1].category_id="";
  doc.objects[2].category_id="";
  const model = core.buildBuyerModel(doc);
  assert.equal(model.seats[0].categoryId,"standard");
  assert.equal(model.seats[0].categoryName,"Standard");
  assert.equal(model.seats[0].color,"#1D8257");
  assert.equal(model.sections[0].categoryId,"standard");
  assert.equal(model.seats[0].seatStyle,"recliner");
  doc.objects[0].seat_style="folding";
  assert.equal(core.buildBuyerModel(doc).seats[0].seatStyle,"folding");
});

test("arena section elevation rises radially and agrees with seat elevation", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const doc = {
    chart: { width: 1600, height: 1000, unit: "px" },
    metadata: { buyer3DTemplate: "arena-bowl" },
    floors: [{ id: "f" }], zones: [],
    sections: [{ id: "s", floor_id: "f", geometry: { points: [
      { x: 960, y: 500 }, { x: 1120, y: 500 }, { x: 800, y: 700 }, { x: 800, y: 600 }
    ] } }],
    objects: [{ id: "seat", type: "seat", section_id: "s", floor_id: "f", geometry: { x: 1115, y: 495, width: 10, height: 10 } }],
    pluginExtensions: { focalPoint: { x: 800, y: 500, z: 0 }, sections3D: [{ sectionId: "s", slopeDegrees: 20 }] }
  };
  const model = core.buildBuyerModel(doc);
  const section = model.sections[0];
  const rise = core.sectionRiseAt(section, 1120, 500, model);
  assert.ok(rise > 0);
  assert.equal(rise, core.sectionRiseAt(section, 480, 500, model));
  assert.equal(core.seatWorldPoint(model.seats[0], model).y, rise);
});


test("curved rows share stepped elevations and follow their local tangent", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const doc = {
    chart: {width:1000,height:1000,unit:"px"},
    metadata:{buyer3DTemplate:"arena-bowl"}, floors:[{id:"f"}], zones:[],
    sections:[{id:"s",geometry:{points:[{x:700,y:500},{x:800,y:500},{x:500,y:800},{x:500,y:700}]}}],
    objects:[
      {id:"r1",type:"row",section_id:"s",seat_ids:["a","b"]},
      {id:"r2",type:"row",section_id:"s",seat_ids:[]},
      {id:"a",type:"seat",section_id:"s",row_id:"r1",geometry:{x:755,y:495,width:10,height:10}},
      {id:"b",type:"seat",section_id:"s",row_id:"r1",geometry:{x:748,y:555,width:10,height:10}}
    ],
    pluginExtensions:{focalPoint:{x:500,y:500},sections3D:[{sectionId:"s",slopeDegrees:20}]}
  };
  const model=core.buildBuyerModel(doc), section=model.sections[0];
  assert.equal(core.terraceRadius(section,760,500,model),core.terraceRadius(section,753,560,model));
  assert.equal(core.seatWorldPoint(model.seats[0],model).y,core.seatWorldPoint(model.seats[1],model).y);
  assert.ok(Math.abs(core.rowSeatRotation(model.seats[0],model)) > 1);
});


test("published buyer prices and contiguous suggestions use explicit buyer data", async () => {
  const core = await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const doc=structuredClone(fixture);
  doc.categories[0].buyerPrice=95;
  doc.categories[0].buyerCurrency="USD";
  doc.objects[0].seat_ids=["seat-uuid-1","seat-uuid-2"];
  const model=core.buildBuyerModel(doc);
  assert.equal(model.seats[0].price,95);
  assert.match(core.formatBuyerPrice(95,"USD"),/95/);
  assert.equal(core.formatBuyerPrice(null),"Price not configured");
  assert.deepEqual(core.findBestSeats(model,2).map(s=>s.id),["seat-uuid-1","seat-uuid-2"]);
  assert.deepEqual(core.findBestSeats(model,2,{accessibleOnly:true}),[]);
});


test("seat panorama resolution prefers the closest authored location", async () => {
  const core=await import("../../assets/buyer/seatcanvas-buyer-core.js");
  const doc=structuredClone(fixture);
  doc.metadata={panoramas:[
    {scope:"venue",id:"venue",viewFromSeatUrl:"venue.jpg"},
    {scope:"floor",id:"floor-1",viewFromSeatUrl:"floor.jpg"},
    {scope:"section",id:"section-1",viewFromSeatUrl:"section.jpg"},
    {scope:"row",id:"row-1",viewFromSeatUrl:"row.jpg"},
    {scope:"seat",id:"seat-uuid-1",viewFromSeatUrl:"seat.jpg"}
  ]};
  const model=core.buildBuyerModel(doc);
  assert.equal(core.resolveSeatPanorama(model,model.seats[0]).viewFromSeatUrl,"seat.jpg");
  assert.equal(core.resolveSeatPanorama(model,model.seats[1]).viewFromSeatUrl,"row.jpg");
  model.panoramas=model.panoramas.filter(p=>p.scope!=="row"&&p.scope!=="section");
  assert.equal(core.resolveSeatPanorama(model,model.seats[1]).viewFromSeatUrl,"floor.jpg");
  assert.equal(core.resolveSeatPanorama(model,{id:"other"}).viewFromSeatUrl,"venue.jpg");
});
