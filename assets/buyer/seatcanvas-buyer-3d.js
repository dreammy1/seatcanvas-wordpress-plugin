
import * as THREE from "./vendor/three.module.js";
import { seatWorldPoint, sectionRiseAt, terraceRiseAt, rowSeatRotation } from "./seatcanvas-buyer-core.js?v=0.1.19";

const SELECTED_COLOR = "#ffc247";
const SEAT_DARK = "#343c4c";

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function sectionPolygon(section, scale, centerX, centerY, footprintScale = 1) {
  const geometry = section.geometry || {};
  let points = Array.isArray(geometry.points) && geometry.points.length >= 3
    ? geometry.points.map((point) => ({ x: Number(point.x), y: Number(point.y) }))
    : null;
  if (!points) {
    const x = Number(geometry.x || 0);
    const y = Number(geometry.y || 0);
    const width = Math.max(1, Number(geometry.width || 1));
    const height = Math.max(1, Number(geometry.height || 1));
    points = [
      { x, y }, { x: x + width, y },
      { x: x + width, y: y + height }, { x, y: y + height }
    ];
    const angle = Number(geometry.rotation || 0) * Math.PI / 180;
    if (angle) {
      const cx = x + width / 2;
      const cy = y + height / 2;
      points = points.map((point) => {
        const dx = point.x - cx;
        const dy = point.y - cy;
        return {
          x: cx + dx * Math.cos(angle) - dy * Math.sin(angle),
          y: cy + dx * Math.sin(angle) + dy * Math.cos(angle)
        };
      });
    }
  }
  // Scale around this section's own centroid, not the venue origin. This
  // lets the Arena Bowl build nested structural risers without shifting seats.
  const centroid = points.reduce((sum, point) => ({
    x: sum.x + point.x / points.length,
    y: sum.y + point.y / points.length
  }), { x: 0, y: 0 });
  const shape = new THREE.Shape();
  points.forEach((point, index) => {
    const x = (centroid.x + (point.x - centroid.x) * footprintScale - centerX) * scale;
    const y = (centroid.y + (point.y - centroid.y) * footprintScale - centerY) * scale;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

export function createBuyer3DViewer(container, badgeLayer, model, callbacks = {}) {
  if (!container || !model) throw new TypeError("A canvas container and buyer chart model are required.");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x101522, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = "scb-webgl-canvas";
  renderer.domElement.setAttribute("aria-label", "Interactive 3D venue. Use arrow keys to look around, plus and minus to zoom, Home to reset the view, and Escape to return to the venue overview. The keyboard seat list is also available.");
  renderer.domElement.tabIndex = 0;
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  // The canvas is transparent so the responsive studio backdrop remains visible.
  scene.background = null;
  scene.fog = new THREE.Fog("#111827", 90, 260);
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 500);
  const ambient = new THREE.HemisphereLight(0xcbd5e1, 0x24202a, 1.55);
  scene.add(ambient);
  const keyLight = new THREE.DirectionalLight(0xffe1b0, 2.5);
  keyLight.position.set(-35, 60, 45);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x8da8ff, 1.0);
  rimLight.position.set(30, 22, -45);
  scene.add(rimLight);



  const width = Math.max(1, Number(model.chart?.width || 1600));
  const height = Math.max(1, Number(model.chart?.height || 1000));
  const scale = model.chart?.unit === "m" ? 1 : 100 / Math.max(width, height);
  const centerX = width / 2;
  const centerY = height / 2;
  const worldWidth = width * scale;
  const worldDepth = height * scale;

  const ceilingGroup = new THREE.Group();
  const ceilingRadius = Math.max(32, Math.max(worldWidth, worldDepth) * 0.72);
  const ceiling = new THREE.Mesh(
    new THREE.SphereGeometry(ceilingRadius, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#080b12", roughness: 1, side: THREE.BackSide })
  );
  ceilingGroup.add(ceiling);
  const lampGeometry = new THREE.SphereGeometry(0.34, 10, 8);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: "#ffe2a0" });
  [0, 0.22, 0.43, 0.62].forEach((fraction, ringIndex) => {
    const ringRadius = ceilingRadius * fraction;
    const count = ringIndex === 0 ? 1 : 8 + ringIndex * 4;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 + (ringIndex % 2) * 0.18;
      const x = Math.cos(angle) * ringRadius;
      const z = Math.sin(angle) * ringRadius;
      const y = Math.sqrt(Math.max(0, ceilingRadius * ceilingRadius - ringRadius * ringRadius)) - 0.3;
      const lamp = new THREE.Mesh(lampGeometry, lampMaterial);
      lamp.position.set(x, y, z);
      ceilingGroup.add(lamp);
    }
  });
  ceilingGroup.visible = false;
  scene.add(ceilingGroup);
  const isArena = model.buyerTemplate === "arena-bowl" && Boolean(model.focalPoint);
  const maxDimension = Math.max(worldWidth, worldDepth);
  const target = new THREE.Vector3(0, 0, 0);
  const homeYaw = isArena ? 0 : Math.PI * 0.22;
  const homeDistance = isArena ? maxDimension * 0.68 + 6 : maxDimension * 1.38 + 16;
  let yaw = homeYaw;
  let pitch = 0.78;
  let distance = homeDistance;
  let viewSeatId = null;
  const seatEyeHeight = 1.15;
  let seatViewLookDistance = 20;
  let activeFloorId = null;
  let activeZoneId = null;
  let activeCategoryId = null;
  let accessibleOnly = false;
  let animationFrame = 0;
  let cameraAnimationToken = 0;
  let disposed = false;
  let sceneDirty = true;
  const lastCameraPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastCameraRotation = new THREE.Quaternion();
  const seatWorld = new Map();
  const seatById = new Map(model.seats.map((seat) => [seat.id, seat]));
  const seatMeshGroups = new Map();
  const sectionMeshes = [];
  const badgeElements = [];
  const pointerPositions = new Map();
  const selected = new Set();
  let focusedSeatId = null;
  const seatPin = badgeLayer ? document.createElement("span") : null;
  if (seatPin) {
    seatPin.className = "scb-seat-pin";
    seatPin.hidden = true;
    badgeLayer.appendChild(seatPin);
  }
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

  function sectionElevation(section) {
    const settings = section?.settings3D || {};
    const floorElevation = Number(model.floorById?.get(String(section?.floor_id || ""))?.elevation || 0);
    return floorElevation + Math.max(0, Number(settings.frontElevationM || 0)) + clamp(Number(settings.tier || 0), 0, 3) * 1.25;
  }

  function sectionSurfaceRise(section, worldZ, worldX = 0) {
    return sectionRiseAt(section, worldX / scale + centerX, -worldZ / scale + centerY, model);
  }

  function slopeSectionGeometry(geometry, section) {
    if (!Number(section?.settings3D?.slopeDegrees)) return;
    const positions = geometry.getAttribute("position");
    for (let index = 0; index < positions.count; index += 1) {
      positions.setY(index, positions.getY(index) + sectionSurfaceRise(section, positions.getZ(index), positions.getX(index)));
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }

  const floorMaterial = new THREE.MeshStandardMaterial({ color: isArena ? "#51483e" : "#292a31", roughness: 0.95, metalness: 0.02 });
  const baseWidth = isArena ? worldWidth * 0.88 : worldWidth + 12;
  const baseDepth = isArena ? worldDepth * 0.88 : worldDepth + 12;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(baseWidth, baseDepth), floorMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.9;
  scene.add(ground);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(baseWidth, 1.15, baseDepth),
    new THREE.MeshStandardMaterial({ color: "#3b342e", roughness: 0.88 })
  );
  plinth.position.y = -1.55;
  scene.add(plinth);

  // Built-in "Arena Bowl" buyer template, inspired by the supplied SeatCanvas
  // reference composition. Chart seat IDs and section geometry remain canonical.
  const buyerTemplate = String(model.buyerTemplate || "chart");
  if (buyerTemplate === "arena-bowl" && model.focalPoint && model.sections.length) {
    const shellMaterial = new THREE.MeshStandardMaterial({ color: "#343b49", roughness: 0.76, metalness: 0.22, side: THREE.DoubleSide });
    const trimMaterial = new THREE.MeshStandardMaterial({ color: "#8b91a1", roughness: 0.48, metalness: 0.45 });
    const fx = (model.focalPoint.x - centerX) * scale;
    const fz = -(model.focalPoint.y - centerY) * scale;
    let rx = 0, rz = 0;
    model.sections.forEach(section => (section.geometry?.points || []).forEach(point => {
      rx = Math.max(rx, Math.abs((point.x - model.focalPoint.x) * scale));
      rz = Math.max(rz, Math.abs((point.y - model.focalPoint.y) * scale));
    }));
    if (rx > 0 && rz > 0) {
      const top = Math.max(...model.sections.map(section => sectionElevation(section) + Math.max(0,
        ...(section.geometry?.points || []).map(point => sectionRiseAt(section, point.x, point.y, model))
      ))) + 1.1;
      const ring = (y, radius, material) => {
        const points = Array.from({ length: 96 }, (_, index) => {
          const a = index / 96 * Math.PI * 2;
          return new THREE.Vector3(fx + Math.cos(a) * rx, y, fz + Math.sin(a) * rz);
        });
        const curve = new THREE.CatmullRomCurve3(points, true);
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 192, radius, 6, true), material));
      };
      [-0.55, top * 0.25, top * 0.55, top * 0.82, top].forEach(y => ring(y, 0.13, trimMaterial));
      const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, top + 0.6, 0.28), shellMaterial, 96);
      const matrix = new THREE.Object3D();
      for (let index = 0; index < 96; index += 1) {
        const a = index / 96 * Math.PI * 2;
        matrix.position.set(fx + Math.cos(a) * rx, (top - 0.6) / 2, fz + Math.sin(a) * rz);
        matrix.rotation.y = -a;
        matrix.updateMatrix();
        ribs.setMatrixAt(index, matrix.matrix);
      }
      scene.add(ribs);
    }
  }

  const stageMaterial = new THREE.MeshStandardMaterial({ color: "#4a4039", roughness: 0.72 });
  const aisleMaterial = new THREE.MeshStandardMaterial({ color: "#262d39", roughness: 0.92 });
  const entranceMaterial = new THREE.MeshStandardMaterial({ color: "#9a8058", roughness: 0.76, metalness: 0.12 });
  const tunnelInteriorMaterial = new THREE.MeshStandardMaterial({ color: "#111722", roughness: 0.98 });
  const tunnelFloorMaterial = new THREE.MeshStandardMaterial({ color: "#353b45", roughness: 0.94 });
  const wayfindingMaterial = new THREE.MeshStandardMaterial({ color: "#e5b451", roughness: 0.6, metalness: 0.12 });
  const auxiliaryGroups = [];
  model.stageObjects.forEach((item, objectIndex) => {
    const g = item.geometry || {};
    const sourceWidth = Math.max(1, Number(g.width || 40));
    const sourceDepth = Math.max(1, Number(g.height || 20));
    const w = Math.max(0.5, sourceWidth * scale);
    const d = Math.max(0.5, sourceDepth * scale);
    const cx = (Number(g.x || 0) + sourceWidth / 2 - centerX) * scale;
    const cz = -(Number(g.y || 0) + sourceDepth / 2 - centerY) * scale;
    const section = model.sectionById?.get(String(item.section_id)) || null;
    const baseY = section ? sectionElevation(section) : 0;
    const group = new THREE.Group();
    group.userData.floorId = String(item.floor_id || section?.floor_id || "");
    group.userData.zoneId = String(item.zone_id || section?.zone_id || "");
    if (item.type === "stage" || item.type === "shape") {
      if (item.type === "stage") {
        // Build a compact concert-style stage in local coordinates so platform,
        // screen and lighting truss all share the chart-authored rotation.
        const stageGroup = new THREE.Group();
        stageGroup.position.set(cx, baseY, cz);
        stageGroup.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;

        const platform = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), stageMaterial);
        platform.position.y = 0.05;
        stageGroup.add(platform);

        const fascia = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.96, 0.28, 0.12),
          entranceMaterial
        );
        fascia.position.set(0, -0.42, d * 0.48);
        stageGroup.add(fascia);

        const screenWidth = Math.max(1.2, w * 0.62);
        const screenHeight = Math.max(0.9, Math.min(5.2, d * 0.24));
        const screenFrame = new THREE.Mesh(
          new THREE.BoxGeometry(screenWidth + 0.32, screenHeight + 0.3, 0.32),
          entranceMaterial
        );
        screenFrame.position.set(0, screenHeight / 2 + 1.35, -d * 0.34);
        stageGroup.add(screenFrame);

        const screenMaterial = new THREE.MeshStandardMaterial({
          color: "#243b63", emissive: "#173b70", emissiveIntensity: 1.15,
          roughness: 0.32, metalness: 0.12
        });
        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(screenWidth, screenHeight),
          screenMaterial
        );
        screen.position.set(0, screenHeight / 2 + 1.35, -d * 0.34 + 0.18);
        stageGroup.add(screen);

        // Flanking line-array speaker towers add recognizable stage-side
        // structure while remaining proportionate to small chart stages.
        const speakerCabinetMaterial = new THREE.MeshStandardMaterial({
          color: "#171b23", roughness: 0.72, metalness: 0.28
        });
        const speakerConeMaterial = new THREE.MeshStandardMaterial({
          color: "#080b10", roughness: 0.88, metalness: 0.08
        });
        const towerWidth = Math.max(0.34, Math.min(0.82, w * 0.055));
        const towerHeight = Math.max(1.8, Math.min(4.6, screenHeight * 0.9 + 1.2));
        const towerZ = -d * 0.08;
        [-1, 1].forEach((side) => {
          const tower = new THREE.Group();
          tower.position.set(side * (screenWidth * 0.5 + towerWidth * 0.72), towerHeight / 2, towerZ);
          const cabinet = new THREE.Mesh(
            new THREE.BoxGeometry(towerWidth, towerHeight, 0.48),
            speakerCabinetMaterial
          );
          tower.add(cabinet);
          const driverCount = Math.max(3, Math.min(6, Math.round(towerHeight / 0.72)));
          for (let driverIndex = 0; driverIndex < driverCount; driverIndex += 1) {
            const driver = new THREE.Mesh(
              new THREE.CylinderGeometry(0.105, 0.105, 0.035, 12),
              speakerConeMaterial
            );
            driver.rotation.x = Math.PI / 2;
            driver.position.set(0, -towerHeight * 0.38 + driverIndex * (towerHeight * 0.76 / Math.max(1, driverCount - 1)), 0.255);
            tower.add(driver);
          }
          stageGroup.add(tower);
        });

        const trussY = screenHeight + 2.15;
        const trussZ = -d * 0.24;
        const truss = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.78, 0.16, 0.16),
          entranceMaterial
        );
        truss.position.set(0, trussY, trussZ);
        stageGroup.add(truss);

        const supportGeometry = new THREE.CylinderGeometry(0.055, 0.075, trussY, 7);
        [-1, 1].forEach((side) => {
          const support = new THREE.Mesh(supportGeometry, entranceMaterial);
          support.position.set(side * w * 0.37, trussY / 2, trussZ);
          stageGroup.add(support);
        });

        const lampMaterial = new THREE.MeshStandardMaterial({
          color: "#fff0c2", emissive: "#ffbd63", emissiveIntensity: 1.7,
          roughness: 0.3
        });
        const lampCount = Math.max(4, Math.min(12, Math.round(w / 1.8)));
        for (let lampIndex = 0; lampIndex < lampCount; lampIndex += 1) {
          const lampX = -w * 0.34 + (w * 0.68 * lampIndex) / Math.max(1, lampCount - 1);
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lampMaterial);
          lamp.position.set(lampX, trussY - 0.18, trussZ + 0.12);
          stageGroup.add(lamp);
        }
        group.add(stageGroup);
      } else if (buyerTemplate === "arena-bowl" && item.label === "Rink") {
        const canvas = document.createElement("canvas");
        canvas.width = 1024; canvas.height = 560;
        const ctx = canvas.getContext("2d");
        const roundRink = (inset, radius) => {
          ctx.beginPath();
          ctx.roundRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2, radius);
        };
        roundRink(3, 100); ctx.fillStyle = "#e2f0fa"; ctx.fill();
        ctx.save(); ctx.clip();
        const line = (x, color, size) => {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height);
          ctx.strokeStyle = color; ctx.lineWidth = size; ctx.stroke();
        };
        line(512, "#d94652", 5); line(340, "#427bea", 8); line(684, "#427bea", 8);
        [205, 819].forEach(x => [150, 410].forEach(y => {
          ctx.beginPath(); ctx.arc(x, y, 70, 0, Math.PI * 2);
          ctx.strokeStyle = "#d94652"; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = "#d94652"; ctx.fill();
        }));
        ctx.beginPath(); ctx.arc(512, 280, 74, 0, Math.PI * 2);
        ctx.strokeStyle = "#427bea"; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
        roundRink(3, 100); ctx.strokeStyle = "#d4b55c"; ctx.lineWidth = 8; ctx.stroke();
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const ice = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({
          map: texture, transparent: true, alphaTest: 0.1, roughness: 0.42, metalness: 0.03, side: THREE.DoubleSide
        }));
        ice.rotation.x = -Math.PI / 2;
        const rink = new THREE.Group();
        rink.position.set(cx, baseY + 0.08, cz);
        rink.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;
        rink.add(ice); group.add(rink);
      } else {
        const height = Math.max(0.02, Math.min(20, Number(item.style?.heightM) || 0.3));
        const material = new THREE.MeshStandardMaterial({
          color: /^#[0-9a-f]{6}$/i.test(item.style?.fill || "") ? item.style.fill : "#64748b",
          roughness: 0.8, side: THREE.DoubleSide
        });
        let shape;
        if (Array.isArray(g.points) && g.points.length >= 3) {
          const outline = new THREE.Shape();
          g.points.forEach((p, i) => {
            const x = (Number(p.x) - Number(g.x) - sourceWidth / 2) * scale;
            const y = (Number(p.y) - Number(g.y) - sourceDepth / 2) * scale;
            if (i) outline.lineTo(x, y); else outline.moveTo(x, y);
          });
          outline.closePath();
          shape = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false }), material);
          shape.rotation.x = -Math.PI / 2;
          shape.position.set(cx, baseY + objectIndex * 0.002, cz);
        } else {
          shape = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), material);
          shape.position.set(cx, baseY + height / 2 + objectIndex * 0.002, cz);
          shape.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;
        }
        group.add(shape);
      }
    } else if (item.type === "aisle") {
      const path = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), aisleMaterial);
      path.position.set(cx, baseY + 0.04, cz);
      path.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;
      group.add(path);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, w * 0.035), 0.06, d), entranceMaterial);
      edge.position.set(cx - w * 0.46, baseY + 0.12, cz);
      edge.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;
      group.add(edge);

      // Model the aisle as a shallow run of visible treads rather than a
      // featureless ramp. Treads follow the aisle's own rotation and preserve
      // the chart-authored aisle footprint.
      const stepCount = Math.max(3, Math.min(18, Math.round(d / 0.72)));
      const treadDepth = d / stepCount;
      const treadHeight = Math.min(0.16, Math.max(0.07, d * 0.018));
      const rotation = -Number(g.rotation || 0) * Math.PI / 180;
      for (let step = 0; step < stepCount; step += 1) {
        const localZ = -d / 2 + treadDepth * (step + 0.5);
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.3, w * 0.88), treadHeight, Math.max(0.12, treadDepth * 0.72)),
          entranceMaterial
        );
        tread.position.set(
          cx + Math.sin(rotation) * localZ,
          baseY + 0.13 + step * treadHeight * 0.34,
          cz + Math.cos(rotation) * localZ
        );
        tread.rotation.y = rotation;
        group.add(tread);
      }
    } else if (item.type === "entrance") {
      // A chart-authored entrance becomes a short, open-front concourse tunnel.
      // Build in local space so the whole portal follows the editor rotation.
      const postHeight = 2.8;
      const openingWidth = Math.max(1.2, w * 0.72);
      const wallThickness = Math.max(0.18, Math.min(0.42, w * 0.055));
      const tunnelLength = Math.max(1.2, d * 0.78);
      const localGroup = new THREE.Group();
      localGroup.position.set(cx, baseY, cz);
      localGroup.rotation.y = -Number(g.rotation || 0) * Math.PI / 180;

      const tunnelFloor = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth, 0.12, tunnelLength),
        tunnelFloorMaterial
      );
      tunnelFloor.position.set(0, 0.06, -tunnelLength * 0.42);
      localGroup.add(tunnelFloor);

      [-1, 1].forEach((side) => {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(wallThickness, postHeight, tunnelLength),
          entranceMaterial
        );
        wall.position.set(side * (openingWidth / 2 + wallThickness / 2), postHeight / 2, -tunnelLength * 0.42);
        localGroup.add(wall);

        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(wallThickness * 1.35, postHeight + 0.18, 0.48),
          entranceMaterial
        );
        pillar.position.set(side * openingWidth / 2, (postHeight + 0.18) / 2, 0);
        localGroup.add(pillar);
      });

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth + wallThickness * 2, 0.34, tunnelLength),
        entranceMaterial
      );
      roof.position.set(0, postHeight + 0.12, -tunnelLength * 0.42);
      localGroup.add(roof);

      const darkInterior = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth * 0.94, postHeight * 0.88, 0.08),
        tunnelInteriorMaterial
      );
      darkInterior.position.set(0, postHeight * 0.47, -tunnelLength * 0.84);
      localGroup.add(darkInterior);

      const threshold = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth * 0.94, 0.07, 0.34),
        wayfindingMaterial
      );
      threshold.position.set(0, 0.14, -0.18);
      localGroup.add(threshold);

      const header = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth + wallThickness * 2, 0.3, 0.56),
        entranceMaterial
      );
      header.position.set(0, postHeight + 0.28, 0);
      localGroup.add(header);
      group.add(localGroup);
      group.userData.hasTunnel = true;
    } else if (item.type === "wayfinding") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.7, 8), entranceMaterial);
      pole.position.set(cx, baseY + 0.85, cz);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.8, w), 0.62, 0.12), wayfindingMaterial);
      sign.position.set(cx, baseY + 1.65, cz);
      group.add(pole, sign);
    }
    scene.add(group);
    auxiliaryGroups.push(group);
  });

  const riserMaterial = new THREE.MeshStandardMaterial({
    color: "#62594d", roughness: 0.94, metalness: 0.02,
    side: THREE.DoubleSide
  });
  const riserEdgeMaterial = new THREE.LineBasicMaterial({
    color: "#98836a", transparent: true, opacity: 0.48
  });
  const sectionRailMaterial = new THREE.MeshStandardMaterial({
    color: "#b49a72", roughness: 0.48, metalness: 0.55
  });

  model.sections.forEach((section) => {
    const settings = section.settings3D || {};
    const materialColor = model.categoryColors.get(section.categoryId) || "#64748b";
    const material = new THREE.MeshStandardMaterial({
      color: materialColor, roughness: 0.86, metalness: 0.04,
      transparent: true, opacity: 0.86, side: THREE.DoubleSide
    });
    let mesh;
    if (buyerTemplate === "arena-bowl" && section.radialRows && section.radialBack > section.radialFront) {
      // Reconstruct each tread in the chart's elliptical coordinates. The
      // separate vertical faces remain visible when the camera moves close.
      const points = section.geometry.points;
      const fw = Math.max(1, Number(model.chart.width));
      const fh = Math.max(1, Number(model.chart.height));
      const focus = model.focalPoint;
      const first = Math.atan2((points[0].y - focus.y) / fh, (points[0].x - focus.x) / fw);
      const angles = points.map(p => {
        let a = Math.atan2((p.y - focus.y) / fh, (p.x - focus.x) / fw);
        while (a - first > Math.PI) a -= Math.PI * 2;
        while (a - first < -Math.PI) a += Math.PI * 2;
        return a;
      });
      const a0 = Math.min(...angles), a1 = Math.max(...angles);
      const r0 = section.radialFront, dr = (section.radialBack - r0) / section.radialRows;
      const treadMaterial = new THREE.MeshStandardMaterial({
        color: "#34343e", roughness: 0.94, metalness: 0.02
      });
      const wallMaterial = new THREE.MeshStandardMaterial({ color: "#20232e", roughness: 0.93 });
      const stairMaterial = new THREE.MeshStandardMaterial({ color: "#a5afc0", roughness: 0.8 });
      const stripMaterial = new THREE.MeshStandardMaterial({ color: "#d6ad55", roughness: 0.75 });
      const at = (r, a) => ({ x: focus.x + Math.cos(a) * fw * r, y: focus.y + Math.sin(a) * fh * r });
      const band = (inner, outer, left, right) => {
        const shape = new THREE.Shape();
        const n = Math.max(2, Math.ceil((right - left) * 32));
        const add = (p, move) => {
          const x = (p.x - centerX) * scale, y = (p.y - centerY) * scale;
          if (move) shape.moveTo(x, y); else shape.lineTo(x, y);
        };
        for (let i = 0; i <= n; i++) add(at(outer, left + (right-left)*i/n), i === 0);
        for (let i = n; i >= 0; i--) add(at(inner, left + (right-left)*i/n), false);
        shape.closePath();
        return shape;
      };
      const extrude = (shape, depth) => {
        const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
        g.rotateX(-Math.PI / 2);
        return g;
      };
      const stairParts = [], stripParts = [];
      const combine = (parts, material, shadeSides = false) => {
        if (!parts.length) return;
        const positions = [], normals = [], uvs = [], colors = [];
        const treadColor = new THREE.Color("#a5afc0"), faceColor = new THREE.Color("#353b48");
        parts.forEach(part => {
          const geometry = part.index ? part.toNonIndexed() : part;
          positions.push(...geometry.getAttribute("position").array);
          normals.push(...geometry.getAttribute("normal").array);
          uvs.push(...geometry.getAttribute("uv").array);
          if (shadeSides) {
            const n = geometry.getAttribute("normal");
            for (let i = 0; i < n.count; i++) {
              const c = n.getY(i) > 0.8 ? treadColor : faceColor;
              colors.push(c.r, c.g, c.b);
            }
          }
          geometry.dispose();
          if (geometry !== part) part.dispose();
        });
        const merged = new THREE.BufferGeometry();
        merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
        merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        if (shadeSides) merged.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        const result = new THREE.Mesh(merged, material);
        result.userData.floorId = String(section.floor_id || "");
        result.userData.zoneId = String(section.zone_id || "");
        scene.add(result);
        auxiliaryGroups.push(result);
      };
      for (let row = 0; row < section.radialRows; row++) {
        const inner = r0 + row * dr, outer = inner + dr;
        const mid = at((inner + outer) / 2, (a0+a1)/2);
        const top = sectionElevation(section) + terraceRiseAt(section, mid.x, mid.y, model);
        const bottom = Math.min(-0.7, sectionElevation(section) - 0.7);
        const tread = new THREE.Mesh(extrude(band(inner, outer, a0, a1), top - bottom), [treadMaterial, wallMaterial]);
        tread.position.y = bottom;
        tread.userData.sectionId = section.id;
        tread.userData.floorId = String(section.floor_id || "");
        tread.userData.zoneId = String(section.zone_id || "");
        tread.userData.isSectionSurface = true;
        scene.add(tread);
        sectionMeshes.push(tread);
        mesh = tread;
        // Half of the open sector gap belongs to this block. Two short
        // stair treads per seating row create a continuous radial aisle.
        const gap = 0.025;
        for (const side of [-1, 1]) {
          const edge = side < 0 ? a0 : a1;
          const left = side < 0 ? edge-gap : edge;
          const right = side < 0 ? edge : edge+gap;
          for (let step = 0; step < 2; step++) {
            const ri = inner + dr * step / 2, ro = inner + dr * (step+1) / 2;
            const sample = at((ri+ro)/2, (left+right)/2);
            const level = sectionElevation(section) + sectionRiseAt(section, sample.x, sample.y, model);
            const treadTop = Math.max(bottom + 0.03, level + 0.025);
            const stair = extrude(band(ri, ro, left, right), treadTop-bottom);
            stair.translate(0, bottom, 0);
            stairParts.push(stair);
            const stripLeft = side < 0 ? left : right - (right-left)*0.22;
            const stripRight = side < 0 ? left + (right-left)*0.22 : right;
            const strip = extrude(band(ri, ri+(ro-ri)*0.12, stripLeft, stripRight), 0.018);
            strip.translate(0, treadTop + 0.003, 0);
            stripParts.push(strip);
          }
        }
      }
      stairMaterial.color.set("#ffffff");
      stairMaterial.vertexColors = true;
      combine(stairParts, stairMaterial, true);
      combine(stripParts, stripMaterial);
    } else {
      const geometry = new THREE.ExtrudeGeometry(sectionPolygon(section, scale, centerX, centerY), {
        depth: 0.62, bevelEnabled: true, bevelSegments: 1,
        steps: 1, bevelSize: 0.08, bevelThickness: 0.05
      });
      geometry.rotateX(-Math.PI / 2);
      slopeSectionGeometry(geometry, section);
      mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = sectionElevation(section) - 0.68;
      mesh.userData.sectionId = section.id;
      mesh.userData.floorId = String(section.floor_id || '');
      mesh.userData.zoneId = String(section.zone_id || '');
      mesh.userData.isSectionSurface = true;
      scene.add(mesh);
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: "#76644e", transparent: true, opacity: 0.72 }));
      outline.position.copy(mesh.position);
      mesh.userData.outline = outline;
      scene.add(outline);
      sectionMeshes.push(mesh);
    }

    // Low perimeter guardrails make tier edges legible, but leave real
    // openings wherever a chart-authored aisle crosses the section boundary.
    if (buyerTemplate === "chart" && settings.railing3D === true) {
      const boundary = sectionPolygon(section, scale, centerX, centerY).extractPoints(8).shape;
      const railY = sectionElevation(section) + 0.92;
      const aisleObjects = model.stageObjects.filter((item) => {
        if (item.type !== "aisle") return false;
        if (item.section_id && String(item.section_id) !== String(section.id)) return false;
        if (item.floor_id && section.floor_id && String(item.floor_id) !== String(section.floor_id)) return false;
        if (item.zone_id && section.zone_id && String(item.zone_id) !== String(section.zone_id)) return false;
        return true;
      });
      const isAisleOpening = (point) => {
        const chartX = point.x / scale + centerX;
        const chartY = -point.z / scale + centerY;
        return aisleObjects.some((item) => {
          const g = item.geometry || {};
          const aisleWidth = Math.max(1, Number(g.width || 1));
          const aisleDepth = Math.max(1, Number(g.height || 1));
          const aisleX = Number(g.x || 0) + aisleWidth / 2;
          const aisleY = Number(g.y || 0) + aisleDepth / 2;
          const angle = Number(g.rotation || 0) * Math.PI / 180;
          const dx = chartX - aisleX;
          const dy = chartY - aisleY;
          const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
          const localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
          const margin = 0.48 / scale;
          return Math.abs(localX) <= aisleWidth / 2 + margin &&
            Math.abs(localY) <= aisleDepth / 2 + margin;
        });
      };

      if (boundary.length >= 3) {
        const postGeometry = new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6);
        const addRailRun = (run) => {
          if (run.length < 2) return;
          const curve = new THREE.CatmullRomCurve3(run, false, "centripetal");
          const rail = new THREE.Mesh(
            new THREE.TubeGeometry(curve, Math.max(8, run.length * 3), 0.055, 6, false),
            sectionRailMaterial
          );
          rail.userData.sectionId = section.id;
          scene.add(rail);
          run.forEach((point, index) => {
            if (index % 3 !== 0 && index !== run.length - 1) return;
            const post = new THREE.Mesh(postGeometry, sectionRailMaterial);
            post.position.set(point.x, point.y - 0.46, point.z);
            post.userData.sectionId = section.id;
            scene.add(post);
          });
        };

        boundary.forEach((from, edgeIndex) => {
          const to = boundary[(edgeIndex + 1) % boundary.length];
          const subdivisions = Math.max(8, Math.ceil(from.distanceTo(to) / 0.65));
          let run = [];
          for (let step = 0; step <= subdivisions; step += 1) {
            const t = step / subdivisions;
            const point = new THREE.Vector3(
              from.x + (to.x - from.x) * t,
              railY,
              -(from.y + (to.y - from.y) * t)
            );
            point.y += sectionSurfaceRise(section, point.z, point.x);
            if (isAisleOpening(point)) {
              addRailRun(run);
              run = [];
            } else {
              run.push(point);
            }
          }
          addRailRun(run);
        });
      }
    }

    if (badgeLayer) {
      const badge = document.createElement("span");
      badge.className = "scb-3d-badge";
      badge.textContent = section.label;
      badgeLayer.appendChild(badge);
      badgeElements.push({ element: badge, type: "section", section, mesh, sectionId: String(section.id), floorId: String(section.floor_id || ""), zoneId: String(section.zone_id || "") });
    }
  });

  model.rows.forEach((row) => {
    const label = String(row.label || row.name || "").trim();
    if (!label || !badgeLayer) return;
    const geometry = row.geometry || {};
    const section = model.sectionById?.get(String(row.section_id)) || null;
    const badge = document.createElement("span");
    badge.className = "scb-3d-row-badge";
    badge.textContent = label;
    badgeLayer.appendChild(badge);
    badgeElements.push({
      element: badge,
      type: "row",
      sectionId: String(row.section_id || ""),
      floorId: String(row.floor_id || section?.floor_id || ""),
      zoneId: String(row.zone_id || section?.zone_id || ""),
      x: Number(geometry.x || 0) + Number(geometry.width || 1) / 2,
      y: Number(geometry.y || 0) + Number(geometry.height || 1) / 2
    });
  });

  if (isArena && badgeLayer) {
    model.zones.forEach((zone, zoneIndex) => {
      const candidates = model.sections.filter(section => String(section.zone_id) === String(zone.id));
      if (!candidates.length) return;
      const section = candidates[Math.floor(zoneIndex * candidates.length / Math.max(1, model.zones.length)) % candidates.length];
      const badge = document.createElement("span");
      badge.className = "scb-3d-badge scb-3d-zone-badge";
      badge.textContent = zone.name;
      badgeLayer.appendChild(badge);
      badgeElements.push({ element: badge, type: "zone", section, sectionId: String(section.id),
        floorId: String(section.floor_id || ""), zoneId: String(zone.id) });
    });
  }

  const categorySeats = new Map();
  model.seats.forEach((seat) => {
    const groupKey = `${seat.categoryId}::${seat.seatStyle || "theatre"}`;
    if (!categorySeats.has(groupKey)) categorySeats.set(groupKey, { categoryId: seat.categoryId, style: seat.seatStyle || "theatre", seats: [] });
    categorySeats.get(groupKey).seats.push(seat);
    const point = seatWorldPoint(seat, model);
    const section = model.sectionById?.get(String(seat.sectionId)) || null;
    const tierY = sectionElevation(section || { settings3D: {} });
    const y = Math.max(tierY, point.y);
    const position = new THREE.Vector3(point.x, y, point.z);
    let rotation = rowSeatRotation(seat, model);
    if (model.focalPoint && Number.isFinite(Number(model.focalPoint.x)) && Number.isFinite(Number(model.focalPoint.y))) {
      const focusX = (Number(model.focalPoint.x) - centerX) * scale;
      const focusZ = -(Number(model.focalPoint.y) - centerY) * scale;
      // The chair's local +Z axis is its back; local -Z is the viewing
      // direction. Convert the world-space focal vector into that convention
      // so chair fronts and the eye-level camera both face the venue focus.
      rotation = Math.atan2(-(focusX - point.x), -(focusZ - point.z));
    }
    const seatWidth = clamp(seat.width * scale * 0.74, 0.32, 0.94);
    const seatDepth = clamp(seat.height * scale * 0.68, 0.28, 0.82);
    const backOffset = new THREE.Vector3(0, 0, seatDepth * 0.44).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
    seatWorld.set(seat.id, {
      position: position.clone(), rotation, seatWidth, seatDepth, sectionId: seat.sectionId,
      forward: new THREE.Vector3(-Math.sin(rotation), 0, -Math.cos(rotation))
    });
  });

  // Rounded chair faces are shared by all instances. Keeping the geometry in
  // unit coordinates lets each chart retain its own seat dimensions.
  const chairOutline = new THREE.Shape();
  chairOutline.moveTo(-0.38, -0.5);
  chairOutline.lineTo(0.38, -0.5);
  chairOutline.quadraticCurveTo(0.5, -0.5, 0.5, -0.36);
  chairOutline.lineTo(0.46, 0.30);
  chairOutline.quadraticCurveTo(0.44, 0.5, 0.28, 0.5);
  chairOutline.lineTo(-0.28, 0.5);
  chairOutline.quadraticCurveTo(-0.44, 0.5, -0.46, 0.30);
  chairOutline.lineTo(-0.5, -0.36);
  chairOutline.quadraticCurveTo(-0.5, -0.5, -0.38, -0.5);
  const chairBack = new THREE.ExtrudeGeometry(chairOutline, {
    depth: 0.78, bevelEnabled: true, bevelSize: 0.045,
    bevelThickness: 0.11, bevelSegments: 1, curveSegments: 3, steps: 1
  });
  chairBack.translate(0, 0, -0.39);
  const chairCushion = chairBack.clone();
  chairCushion.rotateX(-Math.PI / 2);
  const chairStyleBack = (style) => {
    const shape=new THREE.Shape();
    if(style==='dining'){shape.moveTo(-.34,-.5);shape.lineTo(.34,-.5);shape.lineTo(.29,.28);shape.quadraticCurveTo(0,.58,-.29,.28);shape.closePath()}
    else if(style==='folding'){shape.moveTo(-.42,-.5);shape.lineTo(.42,-.5);shape.lineTo(.42,.5);shape.lineTo(-.42,.5);shape.closePath()}
    else if(style==='armchair'){shape.moveTo(-.48,-.5);shape.lineTo(.48,-.5);shape.lineTo(.5,.22);shape.quadraticCurveTo(.52,.5,.27,.48);shape.lineTo(-.27,.48);shape.quadraticCurveTo(-.52,.5,-.5,.22);shape.closePath()}
    else if(style==='standard'||style==='recliner'){shape.moveTo(-.42,-.5);shape.lineTo(.42,-.5);shape.lineTo(.42,.27);shape.quadraticCurveTo(.4,.5,.2,.5);shape.lineTo(-.2,.5);shape.quadraticCurveTo(-.4,.5,-.42,.27);shape.closePath()}
    else{shape.moveTo(-.38,-.5);shape.lineTo(.38,-.5);shape.quadraticCurveTo(.5,-.5,.5,-.36);shape.lineTo(.46,.3);shape.quadraticCurveTo(.44,.5,.28,.5);shape.lineTo(-.28,.5);shape.quadraticCurveTo(-.44,.5,-.46,.3);shape.lineTo(-.5,-.36);shape.quadraticCurveTo(-.5,-.5,-.38,-.5);shape.closePath()}
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:.78,bevelEnabled:style!=='folding',bevelSize:.045,bevelThickness:.11,bevelSegments:1,curveSegments:4,steps:1});geometry.translate(0,0,-.39);return geometry;
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const legMaterial = new THREE.MeshStandardMaterial({ color: "#414650", roughness: 0.84 });
  categorySeats.forEach(({ seats, categoryId, style }) => {
    const profile={standard:{back:.54,width:.88,cushion:.16,arms:false,lean:.06},theatre:{back:.72,width:.98,cushion:.19,arms:true,arm:.085,lean:.12},dining:{back:.55,width:.72,cushion:.14,arms:false,lean:.1},folding:{back:.48,width:.84,cushion:.1,arms:false,lean:.03},armchair:{back:.76,width:1.12,cushion:.25,arms:true,arm:.14,lean:.1},recliner:{back:.94,width:1.14,cushion:.28,arms:true,arm:.16,lean:-.17},stool:{back:0,width:.82,cushion:.14,arms:false,lean:0,round:true},bench:{back:.1,width:1.5,cushion:.16,arms:false,lean:.08},'sofa-two':{back:.64,width:1.65,cushion:.28,arms:true,arm:.17,lean:.08}}[style]||{back:.72,width:.98,cushion:.19,arms:true,arm:.085,lean:.12};
    const styleBack=chairStyleBack(style),styleCushion=profile.round?new THREE.CylinderGeometry(.5,.46,1,24):styleBack.clone();if(!profile.round)styleCushion.rotateX(-Math.PI/2);
    const baseMaterial = new THREE.MeshStandardMaterial({ color: model.categoryColors.get(categoryId), roughness: 0.72 });
    const backMaterial = new THREE.MeshStandardMaterial({ color: model.categoryColors.get(categoryId), roughness: 0.76 });
    const cushion = new THREE.InstancedMesh(styleCushion, baseMaterial, seats.length);
    const back = new THREE.InstancedMesh(styleBack, backMaterial, seats.length);
    const legs = new THREE.InstancedMesh(box, legMaterial, seats.length * 4);
    const arms = new THREE.InstancedMesh(box, legMaterial, seats.length * 2);
    cushion.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    back.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    arms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const ids = [];
    const baseMatrices = { cushion: [], back: [], legs: [], arms: [] };
    const dummy = new THREE.Object3D();
    seats.forEach((seat, index) => {
      const item = seatWorld.get(seat.id);
      const backHeight = profile.back;
      const hasArms = profile.arms;
      const seatWidthScale = profile.width;
      ids[index] = seat.id;
      const backOffset = new THREE.Vector3(0, 0, item.seatDepth * 0.37).applyAxisAngle(new THREE.Vector3(0, 1, 0), item.rotation);
      dummy.position.copy(item.position).add(new THREE.Vector3(0, 0.34, 0));
      dummy.rotation.set(0, item.rotation, 0);
      dummy.scale.set(item.seatWidth * seatWidthScale, profile.cushion, item.seatDepth);
      dummy.updateMatrix();
      baseMatrices.cushion[index] = dummy.matrix.clone();
      cushion.setMatrixAt(index, dummy.matrix);

      dummy.position.copy(item.position).add(new THREE.Vector3(0, 0.34 + backHeight * 0.52, 0)).add(backOffset);
      dummy.rotation.order = "YXZ";
      dummy.rotation.set(profile.lean, item.rotation, 0, "YXZ");
      dummy.scale.set(item.seatWidth * seatWidthScale, Math.max(.01,backHeight), style === "recliner" ? 0.2 : 0.14);
      dummy.updateMatrix();
      baseMatrices.back[index] = dummy.matrix.clone();
      back.setMatrixAt(index, dummy.matrix);

      [-1, 1].forEach((side, armIndex) => {
        const offset = new THREE.Vector3(side * item.seatWidth * 0.48, 0, 0)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), item.rotation);
        dummy.position.copy(item.position).add(offset).add(new THREE.Vector3(0, 0.51, 0));
        dummy.rotation.set(0, item.rotation, 0);
        dummy.scale.set(hasArms ? (profile.arm||.085) : 0, hasArms ? (style==='recliner'?.14:.065) : 0, item.seatDepth * 0.86);
        dummy.updateMatrix();
        const instanceIndex = index * 2 + armIndex;
        baseMatrices.arms[instanceIndex] = dummy.matrix.clone();
        arms.setMatrixAt(instanceIndex, dummy.matrix);
      });

      // Two broad side standards and their floor plates support the seat.
      // Armrests sit above the standards, matching the fixed theatre-chair form.
      const legOffsets = [
        [-0.49, 0.02, 0.055, 0.52, 0.26, 0.26],
        [0.49, 0.02, 0.055, 0.52, 0.26, 0.26],
        [-0.49, 0.02, 0.12, 0.045, 0.36, 0.0225],
        [0.49, 0.02, 0.12, 0.045, 0.36, 0.0225]
      ];
      legOffsets.forEach((offset, legIndex) => {
        const localOffset = new THREE.Vector3(
          offset[0] * item.seatWidth, 0, offset[1] * item.seatDepth
        ).applyAxisAngle(new THREE.Vector3(0, 1, 0), item.rotation);
        dummy.position.copy(item.position).add(localOffset).add(new THREE.Vector3(0, offset[5], 0));
        dummy.rotation.set(0, item.rotation, 0, "YXZ");
        dummy.scale.set(offset[2], offset[3], offset[4] * item.seatDepth);
        dummy.updateMatrix();
        const instanceIndex = index * 4 + legIndex;
        baseMatrices.legs[instanceIndex] = dummy.matrix.clone();
        legs.setMatrixAt(instanceIndex, dummy.matrix);
      });
    });
    cushion.instanceMatrix.needsUpdate = true;
    back.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    cushion.userData.seatIds = ids;
    back.userData.seatIds = ids;
    legs.userData.seatIds = ids;
    scene.add(cushion, back, legs, arms);
    seatMeshGroups.set(`${categoryId}::${style}`, { cushion, back, legs, arms, ids, baseMatrices, baseColor: model.categoryColors.get(categoryId) });
  });

  let crowdGroup = null, crowdRecords = [];
  function updateCrowd() {
    if (!crowdGroup) return;
    const invisible = new THREE.Matrix4().makeScale(0,0,0);
    crowdRecords.forEach((record,index) => {
      const seat = record.seat;
      const visible = !selected.has(seat.id) && focusedSeatId !== seat.id &&
        (!accessibleOnly || seat.accessible) && (!activeFloorId || seat.floorId === activeFloorId) &&
        (!activeZoneId || seat.zoneId === activeZoneId) && (!activeCategoryId || seat.categoryId === activeCategoryId);
      crowdGroup.children.forEach((mesh,i) => mesh.setMatrixAt(index, visible ? record.matrices[i] : invisible));
    });
    crowdGroup.children.forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; });
    sceneDirty = true;
  }
  function setCrowdEnabled(enabled) {
    if (!enabled) {
      if (crowdGroup) crowdGroup.visible = false;
      sceneDirty = true; return;
    }
    if (!crowdGroup) {
      const limit = matchMedia("(max-width: 700px)").matches ? 2000 : 6000;
      const focus = model.focalPoint ? new THREE.Vector3((model.focalPoint.x-centerX)*scale,0,-(model.focalPoint.y-centerY)*scale) : null;
      const candidates = model.seats.filter((seat,index) => {
        const world=seatWorld.get(seat.id);
        return world && index%3!==0 && (!focus || Math.hypot(world.position.x-focus.x,world.position.z-focus.z)>=6);
      });
      const stride=Math.max(1,Math.ceil(candidates.length/limit));
      crowdRecords=candidates.filter((_,index)=>index%stride===0).slice(0,limit).map(seat=>{
        const world=seatWorld.get(seat.id), dummy=new THREE.Object3D(), matrices=[];
        dummy.rotation.y=world.rotation;
        dummy.position.copy(world.position).add(new THREE.Vector3(0,.72,0));
        dummy.scale.set(.29,.42,.19);dummy.updateMatrix();matrices.push(dummy.matrix.clone());
        dummy.position.copy(world.position).add(new THREE.Vector3(0,1.17,0));
        dummy.scale.set(.15,.19,.15);dummy.updateMatrix();matrices.push(dummy.matrix.clone());
        return {seat,matrices};
      });
      crowdGroup=new THREE.Group();
      const geometries=[new THREE.SphereGeometry(1,7,5),new THREE.SphereGeometry(1,7,5)];
      const colors=["#344052","#987d70"];
      geometries.forEach((geometry,i)=>{
        const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color:colors[i],roughness:1}),crowdRecords.length);
        crowdGroup.add(mesh);
      });
      scene.add(crowdGroup);updateCrowd();
    }
    crowdGroup.visible=true;sceneDirty=true;
  }

  const seatSpotlight = new THREE.PointLight(0xffd28d, 2.8, 9);
  seatSpotlight.visible = false;
  scene.add(seatSpotlight);

  const focusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({ color: SELECTED_COLOR, transparent: true, opacity: 0.95 })
  );
  focusRing.rotation.x = Math.PI / 2;
  focusRing.visible = false;
  scene.add(focusRing);

  function applyCamera() {
    if (viewSeatId) return;
    const horizontal = Math.cos(pitch) * distance;
    camera.position.set(
      target.x + Math.sin(yaw) * horizontal,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * horizontal
    );
    camera.lookAt(target);
  }

  function animateCamera(nextTarget, nextDistance, nextYaw = yaw, nextPitch = pitch) {
    const token = ++cameraAnimationToken;
    const from = { target: target.clone(), distance, yaw, pitch };
    const duration = reducedMotion ? 1 : 520;
    const start = performance.now();
    const toTarget = nextTarget.clone();
    const frame = (now) => {
      if (disposed || token !== cameraAnimationToken) return;
      const t = clamp((now - start) / duration, 0, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      target.lerpVectors(from.target, toTarget, ease);
      distance = from.distance + (nextDistance - from.distance) * ease;
      yaw = from.yaw + (nextYaw - from.yaw) * ease;
      pitch = from.pitch + (nextPitch - from.pitch) * ease;
      applyCamera();
      if (t < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function resetView() {
    orbitVelocity = { yaw: 0, pitch: 0 };
    viewSeatId = null;
    seatViewLookDistance = 20;
    focusRing.visible = false;
    seatSpotlight.visible = false;
    ceilingGroup.visible = false;
    updateSelectionHalo();
    const bounds = new THREE.Vector3(0, 0, 0);
    animateCamera(bounds, homeDistance, homeYaw, 0.78);
    if (callbacks.onViewMode) callbacks.onViewMode("overview", null);
  }

  function focusSection(sectionId) {
    const section = model.sections.find((item) => item.id === sectionId);
    if (!section) return;
    const bounds = section.bounds;
    const center = new THREE.Vector3(
      ((bounds.minX + bounds.maxX) / 2 - centerX) * scale,
      sectionElevation(section) + 0.6,
      -((bounds.minY + bounds.maxY) / 2 - centerY) * scale
    );
    const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * scale;
    viewSeatId = null;
    focusRing.visible = false;
    seatSpotlight.visible = false;
    ceilingGroup.visible = false;
    animateCamera(center, clamp(span * 2.1 + 8, 8, maxDimension * 1.7), yaw, 0.82);
    if (callbacks.onViewMode) callbacks.onViewMode("section", sectionId);
  }

  function getSeatScreenPoint(id) {
    const world=seatWorld.get(String(id));
    if (!world) return null;
    camera.updateMatrixWorld();
    const p=world.position.clone().addScaledVector(world.forward,world.seatDepth*.18);
    p.y+=.39;p.project(camera);
    if(p.z < -1 || p.z > 1 || Math.abs(p.x)>1 || Math.abs(p.y)>1)return null;
    const r=renderer.domElement.getBoundingClientRect();
    return {x:r.left+(p.x*.5+.5)*r.width,y:r.top+(-p.y*.5+.5)*r.height};
  }

  function focusSeatDetail(id) {
    const world=seatWorld.get(String(id));
    if (!world) return;
    viewSeatId=null;ceilingGroup.visible=false;seatSpotlight.visible=false;
    animateCamera(world.position.clone().add(new THREE.Vector3(0,.4,0)),6.5,yaw,.8);
    callbacks.onViewMode?.("section",world.sectionId);
  }

  function showRowDetail() {
    const candidates = model.seats.filter(seat =>
      (!activeFloorId || seat.floorId === activeFloorId) &&
      (!activeZoneId || seat.zoneId === activeZoneId));
    const preferred = candidates.find(item => selected.has(item.id));
    const sectionId = candidates[Math.floor(candidates.length * 0.55)]?.sectionId;
    const block = candidates.filter(item => item.sectionId === sectionId);
    const rowIds = [...new Set(block.map(item => item.rowId))];
    const row = block.filter(item => item.rowId === rowIds[Math.floor(rowIds.length / 2)]);
    const seat = preferred || row[Math.floor(row.length / 2)] || candidates[Math.floor(candidates.length / 2)];
    if (!seat) return;
    const world = seatWorld.get(seat.id);
    if (!world) return;
    orbitVelocity = { yaw: 0, pitch: 0 };
    viewSeatId = null;
    focusRing.visible = false;
    seatSpotlight.visible = false;
    ceilingGroup.visible = false;
    const center = world.position.clone().add(new THREE.Vector3(0, 0.35, 0));
    const front = world.forward;
    const angle = Math.atan2(front.x, front.z) + 0.55;
    ++cameraAnimationToken;
    target.copy(center);
    distance = 21;
    yaw = angle;
    pitch = 0.70;
    applyCamera();
    sceneDirty = true;
    callbacks.onViewMode?.("detail", seat.sectionId);
  }

  function viewFromSeat(seatId, options = {}) {
    orbitVelocity = { yaw: 0, pitch: 0 };
    const seat = model.seats.find((item) => item.id === seatId);
    const world = seatWorld.get(seatId);
    if (!seat || !world) return;
    setFocusedSeat(null);
    const preserveLook = options.preserveLook === true && Boolean(viewSeatId);
    viewSeatId = seatId;
    ceilingGroup.visible = true;
    seatSpotlight.visible = true;
    seatSpotlight.position.copy(world.position).add(new THREE.Vector3(0, 4.2, 0));
    focusRing.visible = true;
    focusRing.position.copy(world.position).add(new THREE.Vector3(0, 0.1, 0));

    // Seat pivots sit near the middle of the cushion. Move the camera slightly
    // forward so it starts just clear of its own chair back and armrests.
    const eye = world.position.clone()
      .addScaledVector(world.forward, clamp(world.seatDepth * 0.48, 0.16, 0.38))
      .add(new THREE.Vector3(0, seatEyeHeight, 0));
    if (!preserveLook) seatViewLookDistance = 20;
    const seatDirection = world.forward.clone();
    seatDirection.y = 0;
    if (seatDirection.lengthSq() < 0.0001) seatDirection.set(0, 0, -1);
    seatDirection.normalize();

    // Aim at the chart focal point when available. This is the venue-authored
    // sightline target (pitch/field/court), and using its full 3D direction
    // keeps elevated seats looking down toward the playing surface.
    let viewDirection = seatDirection.clone();
    const stageTargets = (model.stageObjects || [])
      .filter((item) => item.type === "stage")
      .map((item) => {
        const geometry = item.geometry || {};
        const width = Math.max(1, Number(geometry.width || 40));
        const depth = Math.max(1, Number(geometry.height || 20));
        return new THREE.Vector3(
          (Number(geometry.x || 0) + width / 2 - centerX) * scale,
          sectionElevation(model.sectionById?.get(String(item.section_id))) + 2.2,
          -(Number(geometry.y || 0) + depth / 2 - centerY) * scale
        );
      });
    if (!preserveLook && model.focalPoint &&
        Number.isFinite(Number(model.focalPoint.x)) && Number.isFinite(Number(model.focalPoint.y))) {
      const focus = new THREE.Vector3(
        (Number(model.focalPoint.x) - centerX) * scale,
        0,
        -(Number(model.focalPoint.y) - centerY) * scale
      );
      const toFocus = focus.sub(eye);
      if (toFocus.lengthSq() > 0.0001) {
        seatViewLookDistance = clamp(toFocus.length(), 5, 42);
        viewDirection = toFocus.normalize();
      }
    } else if (!preserveLook && stageTargets.length) {
      const stageTarget = stageTargets.reduce((nearest, candidate) =>
        candidate.distanceToSquared(eye) < nearest.distanceToSquared(eye) ? candidate : nearest
      );
      const stageDirection = stageTarget.clone().sub(eye);
      if (stageDirection.lengthSq() > 0.0001) {
        seatViewLookDistance = clamp(stageDirection.length(), 5, 42);
        stageDirection.normalize();
        viewDirection = stageDirection;
      }
    }

    if (!preserveLook) {
      yaw = Math.atan2(-viewDirection.x, -viewDirection.z);
      pitch = clamp(Math.asin(clamp(viewDirection.y, -1, 1)), -Math.PI / 3, Math.PI / 3);
    }
    const lookDirection = new THREE.Vector3(-Math.sin(yaw), Math.sin(pitch), -Math.cos(yaw)).normalize();
    const look = eye.clone().add(lookDirection.multiplyScalar(seatViewLookDistance));
    const fromEye = camera.position.clone();
    const fromLook = target.clone();
    const duration = reducedMotion ? 1 : (preserveLook ? 300 : 350);
    const startedAt = performance.now();
    const token = ++cameraAnimationToken;
    const transition = (now) => {
      if (disposed || token !== cameraAnimationToken) return;
      const progress = clamp((now - startedAt) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      camera.position.lerpVectors(fromEye, eye, eased);
      target.lerpVectors(fromLook, look, eased);
      camera.lookAt(target);
      if (progress < 1) requestAnimationFrame(transition);
      else {
        camera.position.copy(eye);
        target.copy(look);
        camera.lookAt(target);
      }
    };
    requestAnimationFrame(transition);
    if (callbacks.onViewMode) callbacks.onViewMode("seat", seatId);
  }

  function updateSeatViewCamera() {
    if (!viewSeatId) return;
    const seat = seatWorld.get(viewSeatId);
    if (!seat) return;
    const eye = seat.position.clone()
      .addScaledVector(seat.forward, clamp(seat.seatDepth * 0.48, 0.16, 0.38))
      .add(new THREE.Vector3(0, seatEyeHeight, 0));
    const direction = new THREE.Vector3(-Math.sin(yaw), Math.sin(pitch), -Math.cos(yaw)).normalize();
    const look = eye.clone().add(direction.multiplyScalar(seatViewLookDistance));
    camera.position.copy(eye);
    camera.lookAt(look);
    target.copy(look);
  }

  function zoomBy(factor) {
    if (viewSeatId) {
      seatViewLookDistance = clamp(seatViewLookDistance * factor, 5, 42);
      updateSeatViewCamera();
      return;
    }
    distance = clamp(distance * factor, 6, maxDimension * 3.3 + 25);
    applyCamera();
  }

  function updateSelectionHalo() {
    sceneDirty = true;
    if (viewSeatId) return;
    const selectedIds = [...selected];
    const activeId = focusedSeatId || (selectedIds.length ? selectedIds[selectedIds.length - 1] : null);
    const world = activeId ? seatWorld.get(activeId) : null;
    if (!world) {
      focusRing.visible = false;
      seatSpotlight.visible = false;
      return;
    }
    const selectedSeat = seatById.get(activeId);
    if ((activeCategoryId && selectedSeat?.categoryId !== activeCategoryId) || (accessibleOnly && !selectedSeat?.accessible) || (activeFloorId && selectedSeat?.floorId !== activeFloorId) || (activeZoneId && selectedSeat?.zoneId !== activeZoneId)) {
      focusRing.visible = false;
      seatSpotlight.visible = false;
      return;
    }
    focusRing.visible = true;
    focusRing.position.copy(world.position).add(new THREE.Vector3(0, 0.12, 0));
    const radius = Math.max(0.36, Math.min(0.9, Math.max(world.seatWidth, world.seatDepth) * 0.78));
    focusRing.scale.setScalar(radius / 0.66);
    if (focusedSeatId) {
      seatSpotlight.visible = true;
      seatSpotlight.position.copy(world.position).add(new THREE.Vector3(0, 3.5, 0));
    } else {
      seatSpotlight.visible = false;
    }
  }

  function updateSeatVisibility() {
    sceneDirty = true;
    updateCrowd();
    const invisible = new THREE.Matrix4().makeScale(0, 0, 0);
    seatMeshGroups.forEach((group) => {
      group.ids.forEach((id, index) => {
        const seat = seatById.get(id);
        const visible = (!accessibleOnly || Boolean(seat?.accessible)) &&
          (!activeFloorId || String(seat?.floorId || '') === activeFloorId) &&
          (!activeZoneId || String(seat?.zoneId || '') === activeZoneId) &&
          (!activeCategoryId || seat?.categoryId === activeCategoryId);
        const matrix = (key) => visible ? group.baseMatrices[key][index] : invisible;
        group.cushion.setMatrixAt(index, matrix("cushion"));
        group.back.setMatrixAt(index, matrix("back"));
        for (let armIndex = 0; armIndex < 2; armIndex += 1) {
          const instanceIndex = index * 2 + armIndex;
          group.arms.setMatrixAt(instanceIndex, visible ? group.baseMatrices.arms[instanceIndex] : invisible);
        }
        for (let legIndex = 0; legIndex < 4; legIndex += 1) {
          const instanceIndex = index * 4 + legIndex;
          group.legs.setMatrixAt(instanceIndex, visible ? group.baseMatrices.legs[instanceIndex] : invisible);
        }
      });
      group.cushion.instanceMatrix.needsUpdate = true;
      group.back.instanceMatrix.needsUpdate = true;
      group.legs.instanceMatrix.needsUpdate = true;
      group.arms.instanceMatrix.needsUpdate = true;
    });
    auxiliaryGroups.forEach((group) => {
      group.visible = (!activeFloorId || !group.userData.floorId || group.userData.floorId === activeFloorId) &&
        (!activeZoneId || !group.userData.zoneId || group.userData.zoneId === activeZoneId);
    });
    sectionMeshes.forEach((mesh) => {
      mesh.visible = (!activeFloorId || mesh.userData.floorId === activeFloorId) && (!activeZoneId || mesh.userData.zoneId === activeZoneId);
      if (mesh.userData.outline) mesh.userData.outline.visible = mesh.visible;
      badgeElements.filter((entry) => entry.sectionId === mesh.userData.sectionId).forEach((entry) => {
        entry.element.hidden = !mesh.visible;
      });
    });
  }

  function setFocusedSeat(id) {
    focusedSeatId = id && seatWorld.has(String(id)) ? String(id) : null;
    updateCrowd();
    if (seatPin) {
      const seat = seatById.get(focusedSeatId);
      seatPin.hidden = !seat;
      seatPin.textContent = seat ? [seat.rowLabel, seat.seatNumber || seat.label].filter(Boolean).join("-") : "";
    }
    updateSelectionHalo();
  }

  function setSelectedSeatIds(ids) {
    selected.clear();
    (ids || []).forEach((id) => selected.add(String(id)));
    seatMeshGroups.forEach((group) => {
      const apply = (mesh) => {
        group.ids.forEach((id, index) => {
          const color = selected.has(id) ? SELECTED_COLOR : group.baseColor;
          mesh.setColorAt(index, new THREE.Color(color));
        });
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      };
      apply(group.cushion);
      apply(group.back);
    });
    updateSelectionHalo();
    updateCrowd();
  }

  function setAccessibleOnly(enabled) {
    accessibleOnly = Boolean(enabled);
    updateSeatVisibility(); updateCrowd();
  }

  function focusFloor(floorId) {
    const floorSections = model.sections.filter((section) => String(section.floor_id || "") === floorId);
    if (!floorSections.length) return;
    const minX = Math.min(...floorSections.map((section) => section.bounds.minX));
    const maxX = Math.max(...floorSections.map((section) => section.bounds.maxX));
    const minY = Math.min(...floorSections.map((section) => section.bounds.minY));
    const maxY = Math.max(...floorSections.map((section) => section.bounds.maxY));
    const center = new THREE.Vector3(
      ((minX + maxX) / 2 - centerX) * scale,
      Math.max(...floorSections.map(sectionElevation)) + 0.6,
      -((minY + maxY) / 2 - centerY) * scale
    );
    const span = Math.max(maxX - minX, maxY - minY) * scale;
    viewSeatId = null;
    focusRing.visible = false;
    seatSpotlight.visible = false;
    ceilingGroup.visible = false;
    animateCamera(center, clamp(span * 1.65 + 10, 9, maxDimension * 2.4), yaw, 0.8);
  }

  function setFloor(floorId) {
    activeFloorId = floorId ? String(floorId) : null;
    updateSeatVisibility();
    if (activeFloorId) focusFloor(activeFloorId);
    else resetView();
    updateSelectionHalo();
  }

  function setZone(zoneId) {
    activeZoneId = zoneId ? String(zoneId) : null;
    updateSeatVisibility();
    updateSelectionHalo();
  }
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const meshes = [];
    seatMeshGroups.forEach((group) => meshes.push(group.cushion, group.back));
    const hits = raycaster.intersectObjects([...meshes, ...sectionMeshes], false);
    if (!hits.length) return;
    // Seat cushions are the actionable targets. A section slab can be closer to
    // the camera than a chair, so always resolve the nearest seat hit first.
    const seatHit = hits.find((entry) =>
      entry.object.userData.seatIds && Number.isInteger(entry.instanceId)
    );
    const sectionHit = hits.find((entry) => entry.object.userData.sectionId);
    const hit = seatHit || sectionHit;
    if (!hit) return;
    if (hit.object.userData.seatIds && Number.isInteger(hit.instanceId)) {
      const id = hit.object.userData.seatIds[hit.instanceId];
      if (id) {
        const item = seatWorld.get(id);
        const rect = renderer.domElement.getBoundingClientRect();
        const centerPoint = item.position.clone().project(camera);
        const edgePoint = item.position.clone().add(new THREE.Vector3(item.seatWidth, 0, 0)).project(camera);
        const projectedWidth = Math.abs(edgePoint.x - centerPoint.x) * rect.width * 0.5;
        callbacks.onSeatPick?.(id, {
          touch: lastPointerType === "touch",
          needsZoom: lastPointerType === "touch" && projectedWidth < 28
        });
      }
      return;
    }
    if (hit.object.userData.sectionId) {
      callbacks.onSectionPick?.(hit.object.userData.sectionId);
      focusSection(hit.object.userData.sectionId);
    }
  }

  function panPixels(dx, dy) {
    const factor = distance * 0.0014;
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    target.addScaledVector(right, -dx * factor).addScaledVector(forward, dy * factor);
    target.x = clamp(target.x, -worldWidth * .6, worldWidth * .6);
    target.z = clamp(target.z, -worldDepth * .6, worldDepth * .6);
    applyCamera();
  }

  function groundAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((clientX-rect.left)/rect.width*2-1, -(clientY-rect.top)/rect.height*2+1);
    camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0), -target.y), new THREE.Vector3());
  }

  function zoomAt(factor, x, y) {
    const before = groundAt(x,y);
    zoomBy(factor);
    const after = groundAt(x,y);
    if (!before || !after) return;
    target.add(before.sub(after));
    target.x=clamp(target.x,-worldWidth*.6,worldWidth*.6);
    target.z=clamp(target.z,-worldDepth*.6,worldDepth*.6);
    applyCamera();
  }

  let lastPointerType = "mouse";
  let dragOrigin = null;
  let startYaw = yaw;
  let startPitch = pitch;
  let startDistance = distance;
  let pinchStart = null;
  let orbitVelocity = { yaw: 0, pitch: 0 };
  renderer.domElement.addEventListener("pointerdown", (event) => {
    if (disposed) return;
    cameraAnimationToken += 1;
    lastPointerType = event.pointerType || "mouse";
    renderer.domElement.setPointerCapture?.(event.pointerId);
    pointerPositions.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointerPositions.size === 1) {
      dragOrigin = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false, shift: event.shiftKey || event.button === 2 };
      startYaw = yaw;
      startPitch = pitch;
      startDistance = distance;
    } else if (pointerPositions.size === 2) {
      const points = [...pointerPositions.values()];
      pinchStart = {
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
        midpointX: (points[0].x + points[1].x) / 2,
        midpointY: (points[0].y + points[1].y) / 2,
        angle: Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x),
        yaw,
        seatLookDistance: seatViewLookDistance,
        pitch
      };
    }
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (!pointerPositions.has(event.pointerId)) return;
    pointerPositions.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointerPositions.size >= 2 && pinchStart) {
      const points = [...pointerPositions.values()];
      const currentDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const midpointY = (points[0].y + points[1].y) / 2;
      const angle = Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x);
      const twist = angle - pinchStart.angle;
      const normalizedTwist = Math.abs(twist) > Math.PI ? twist - Math.sign(twist) * Math.PI * 2 : twist;
      yaw = pinchStart.yaw + (Math.abs(normalizedTwist) > Math.PI / 18 ? normalizedTwist : 0);

      if (viewSeatId) {
        seatViewLookDistance = clamp(
          pinchStart.seatLookDistance * (pinchStart.distance / Math.max(20, currentDistance)),
          5,
          42
        );
        pitch = clamp(pinchStart.pitch - (midpointY - pinchStart.midpointY) * 0.003, -1.05, 1.05);
        updateSeatViewCamera();
      } else {
        const mx = (points[0].x + points[1].x) / 2;
        const before = groundAt(mx, midpointY);
        distance = clamp(startDistance * (pinchStart.distance / Math.max(20, currentDistance)), 6, maxDimension * 3.3 + 25);
        pitch = clamp(startPitch + (midpointY - pinchStart.midpointY) * 0.003, 0.16, 1.42);
        applyCamera();
        const after = groundAt(mx, midpointY);
        if (before && after) {
          target.add(before.sub(after));
          target.x=clamp(target.x,-worldWidth*.6,worldWidth*.6);
          target.z=clamp(target.z,-worldDepth*.6,worldDepth*.6);
          applyCamera();
        }
      }
      if (dragOrigin) dragOrigin.moved = true;
      return;
    }
    if (!dragOrigin || pointerPositions.size !== 1) return;
    const dx = event.clientX - dragOrigin.x;
    const dy = event.clientY - dragOrigin.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) dragOrigin.moved = true;
    if (viewSeatId) {
      const seat = seatWorld.get(viewSeatId);
      if (!seat) return;
      const nextYaw = startYaw - (event.clientX - dragOrigin.x) * 0.004;
      const nextPitch = clamp(startPitch - (event.clientY - dragOrigin.y) * 0.003, -Math.PI / 3, Math.PI / 3);
      yaw = nextYaw;
      pitch = nextPitch;
      updateSeatViewCamera();
    } else if (dragOrigin.shift || (lastPointerType === "touch" && callbacks.touchNavigation3D !== "classic")) {
      panPixels(event.clientX-dragOrigin.lastX,event.clientY-dragOrigin.lastY);
    } else {
      const deltaX = event.clientX - dragOrigin.lastX;
      const deltaY = event.clientY - dragOrigin.lastY;
      yaw = startYaw - (event.clientX - dragOrigin.x) * 0.004;
      pitch = clamp(startPitch + (event.clientY - dragOrigin.y) * 0.003, 0.16, 1.42);
      orbitVelocity.yaw = -deltaX * 0.0011;
      orbitVelocity.pitch = deltaY * 0.0008;
      applyCamera();
    }
    dragOrigin.lastX = event.clientX;
    dragOrigin.lastY = event.clientY;
  });
  renderer.domElement.addEventListener("pointerup", (event) => {
    const moved = dragOrigin?.moved;
    const pointerType = event.pointerType;
    pointerPositions.delete(event.pointerId);
    if (pointerPositions.size < 2) pinchStart = null;
    if (!moved && pointerPositions.size === 0) pick(event.clientX, event.clientY);
    if (pointerPositions.size === 1) {
      // Rebase a continuing one-finger drag after a pinch so the camera
      // doesn't jump back to the original first-pointer coordinates.
      const remaining = [...pointerPositions.values()][0];
      dragOrigin = {
        x: remaining.x,
        y: remaining.y,
        lastX: remaining.x,
        lastY: remaining.y,
        moved: true,
        shift: false
      };
      startYaw = yaw;
      startPitch = pitch;
      startDistance = distance;
    } else if (pointerPositions.size === 0) {
      dragOrigin = null;
    }
    lastPointerType = pointerType || lastPointerType;
  });
  renderer.domElement.addEventListener("pointercancel", (event) => {
    pointerPositions.delete(event.pointerId);
    pinchStart = null;
    if (pointerPositions.size === 1) {
      const remaining = [...pointerPositions.values()][0];
      dragOrigin = {
        x: remaining.x,
        y: remaining.y,
        lastX: remaining.x,
        lastY: remaining.y,
        moved: true,
        shift: false
      };
      startYaw = yaw;
      startPitch = pitch;
      startDistance = distance;
    } else {
      dragOrigin = null;
    }
  });
  renderer.domElement.addEventListener("wheel", (event) => {
    cameraAnimationToken += 1;
    event.preventDefault();
    if (viewSeatId) zoomBy(event.deltaY > 0 ? 1.08 : 0.92);
    else zoomAt(event.deltaY > 0 ? 1.08 : 0.92, event.clientX, event.clientY);
  }, { passive: false });
  renderer.domElement.addEventListener("keydown", (event) => {
    const key = event.key;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "_", "Home", "Escape"].includes(key)) return;
    event.preventDefault();
    cameraAnimationToken += 1;
    orbitVelocity = { yaw: 0, pitch: 0 };
    const turn = 0.075;
    if (key === "ArrowLeft") yaw -= turn;
    else if (key === "ArrowRight") yaw += turn;
    else if (key === "ArrowUp") pitch = clamp(pitch + turn, viewSeatId ? -1.05 : 0.16, viewSeatId ? 1.05 : 1.42);
    else if (key === "ArrowDown") pitch = clamp(pitch - turn, viewSeatId ? -1.05 : 0.16, viewSeatId ? 1.05 : 1.42);
    else if (key === "+" || key === "=") {
      zoomBy(0.9);
      return;
    } else if (key === "-" || key === "_") {
      zoomBy(1.1);
      return;
    } else if (key === "Home") {
      resetView();
      return;
    } else if (key === "Escape") {
      if (viewSeatId) resetView();
      return;
    }
    if (viewSeatId) updateSeatViewCamera();
    else applyCamera();
  });
  renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());

  function resize() {
    sceneDirty = true;
    if (disposed) return;
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  window.addEventListener("resize", resize, { passive: true });
  resize();
  applyCamera();

  function updateBadges() {
    if (!badgeLayer) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (seatPin && focusedSeatId) {
      const point = seatWorld.get(focusedSeatId)?.position.clone().add(new THREE.Vector3(0, 1.35, 0)).project(camera);
      const visible = point && point.z > -1 && point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
      seatPin.hidden = !visible;
      if (visible) seatPin.style.transform = `translate(-50%, -100%) translate(${(point.x*.5+.5)*rect.width}px, ${(-point.y*.5+.5)*rect.height}px)`;
    }
    if (!badgeElements.length) return;
    const occupied = [];
    badgeElements.forEach((entry) => {
      // Overview labels describe tiers. Section and row labels appear as the
      // camera approaches, keeping the bowl readable at venue scale.
      const showLabel = !isArena || (entry.type === "zone" ? distance >= maxDimension * 0.68 :
        entry.type === "section" ? distance < maxDimension * 0.68 && distance >= maxDimension * 0.28 :
        distance < maxDimension * 0.28);
      if (!showLabel) { entry.element.hidden = true; return; }
      let position;
      if (entry.type === "row") {
        const section = model.sectionById?.get(entry.sectionId);
        const sectionSettings = section?.settings3D || {};
        const floorElevation = Number(model.floorById?.get(entry.floorId)?.elevation || 0);
        const elevation = floorElevation + Math.max(0, Number(sectionSettings.frontElevationM || 0)) + clamp(Number(sectionSettings.tier || 0), 0, 3) * 1.25;
        position = new THREE.Vector3(
          (entry.x - centerX) * scale,
          elevation + sectionSurfaceRise(section, -(entry.y - centerY) * scale, (entry.x - centerX) * scale) + 0.92,
          -(entry.y - centerY) * scale
        );
      } else {
        const section = entry.section;
        const bounds = section.bounds;
        position = new THREE.Vector3(
          ((bounds.minX + bounds.maxX) / 2 - centerX) * scale,
          sectionElevation(section) + sectionSurfaceRise(section, -((bounds.minY + bounds.maxY) / 2 - centerY) * scale, ((bounds.minX + bounds.maxX) / 2 - centerX) * scale) + 1.0,
          -((bounds.minY + bounds.maxY) / 2 - centerY) * scale
        );
      }
      position.project(camera);
      const active = (!activeFloorId || entry.floorId === activeFloorId || (entry.type === "section" && entry.section.floor_id === activeFloorId)) &&
        (!activeZoneId || entry.zoneId === activeZoneId || (entry.type === "section" && entry.section.zone_id === activeZoneId));
      const visible = active && position.z > -1 && position.z < 1 && Math.abs(position.x) < 1.15 && Math.abs(position.y) < 1.15;
      entry.element.hidden = !visible;
      if (visible) {
        const px = (position.x * 0.5 + 0.5) * rect.width, py = (-position.y * 0.5 + 0.5) * rect.height;
        if (isArena) {
          const halfWidth = Math.max(16, (entry.element.textContent || "").length * 3.7 + 8);
          const box = { left: px - halfWidth, right: px + halfWidth, top: py - 11, bottom: py + 11 };
          if (occupied.some(b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)) {
            entry.element.hidden = true; return;
          }
          occupied.push(box);
        }
        entry.element.style.transform = `translate(-50%, -50%) translate(${px}px, ${py}px)`;
      }
    });
  }

  function renderLoop() {
    if (disposed) return;
    animationFrame = requestAnimationFrame(renderLoop);
    if (!reducedMotion && !dragOrigin && pointerPositions.size === 0 && !viewSeatId) {
      if (Math.abs(orbitVelocity.yaw) + Math.abs(orbitVelocity.pitch) > 0.00008) {
        yaw += orbitVelocity.yaw;
        pitch = clamp(pitch + orbitVelocity.pitch, 0.16, 1.42);
        orbitVelocity.yaw *= 0.9;
        orbitVelocity.pitch *= 0.9;
        applyCamera();
      } else {
        orbitVelocity.yaw = 0;
        orbitVelocity.pitch = 0;
      }
    }
    // A stationary venue needs no new GPU frames. Camera transitions,
    // interaction and filter changes invalidate the scene as needed.
    if (sceneDirty || !camera.position.equals(lastCameraPosition) || !camera.quaternion.equals(lastCameraRotation)) {
      renderer.render(scene, camera);
      updateBadges();
      lastCameraPosition.copy(camera.position);
      lastCameraRotation.copy(camera.quaternion);
      sceneDirty = false;
    }
  }
  renderLoop();

  const contextLost = () => callbacks.onContextLost?.();
  renderer.domElement.addEventListener("webglcontextlost", contextLost, false);

  return {
    resetView,
    focusSection,
    focusSeatDetail,
    getSeatScreenPoint,
    showRowDetail,
    viewFromSeat,
    zoomIn: () => zoomBy(0.86),
    zoomOut: () => zoomBy(1.16),
    setSelectedSeatIds,
    setFocusedSeat,
    setCrowdEnabled,
    setCategory(id) { activeCategoryId = id ? String(id) : null; updateSeatVisibility(); updateSelectionHalo(); updateCrowd(); },
    setAccessibleOnly,
    setFloor,
    setZone,
    getViewState(){return{yaw,pitch,distance,viewSeatId}},
    restoreViewState(state){if(!state)return;yaw=Number.isFinite(Number(state.yaw))?Number(state.yaw):yaw;pitch=clamp(Number(state.pitch)||pitch,.16,1.42);distance=clamp(Number(state.distance)||distance,2,maxDimension*3+60);viewSeatId=state.viewSeatId||null;applyCamera();sceneDirty=true},
    destroy() {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else { object.material?.map?.dispose?.(); object.material?.dispose?.(); }
      });
      renderer.dispose();
      badgeElements.forEach(({ element }) => element.remove());
      seatPin?.remove();
      container.replaceChildren();
    }
  };
}

export function createSeatStylePreview(container, initialStyle = "theatre", initialColor = "#d55b78") {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;
  container.replaceChildren(renderer.domElement);renderer.domElement.className="sc-seat-style-preview-canvas";renderer.domElement.setAttribute("role","img");
  renderer.domElement.setAttribute("aria-label","Rotating three-dimensional seat design preview");
  const scene=new THREE.Scene();scene.background=new THREE.Color("#171b24");
  const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(3.2,2.55,4.2);camera.lookAt(0,.82,0);
  scene.add(new THREE.HemisphereLight("#ffffff","#333845",2.1));
  const key=new THREE.DirectionalLight("#fff4e6",3.2);key.position.set(3,5,3);scene.add(key);
  const fill=new THREE.DirectionalLight("#93b8ff",1.15);fill.position.set(-3,2,-2);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(2,48),new THREE.MeshStandardMaterial({color:"#262b35",roughness:.86}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;scene.add(floor);
  const model=new THREE.Group();scene.add(model);
  const metal=new THREE.MeshStandardMaterial({color:"#3b424e",roughness:.63,metalness:.18});
  const disposeModel=()=>{model.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material&&!Array.isArray(object.material))object.material.dispose()});model.clear()};
  const box=(parent,material,x,y,z,w,h,d,rotationX=0)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.rotation.x=rotationX;parent.add(mesh);return mesh};
  const cylinder=(parent,material,x,y,z,rTop,rBottom,h)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,h,24),material);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
  const roundedBack=(style,material,width,height,lean=0)=>{
    const shape=new THREE.Shape();
    if(style==="dining"){shape.moveTo(-.36,-.5);shape.lineTo(.36,-.5);shape.lineTo(.3,.24);shape.quadraticCurveTo(0,.58,-.3,.24);shape.closePath()}
    else if(style==="folding"||style==="standard"){shape.moveTo(-.44,-.5);shape.lineTo(.44,-.5);shape.lineTo(.44,.5);shape.lineTo(-.44,.5);shape.closePath()}
    else if(style==="armchair"){shape.moveTo(-.5,-.5);shape.lineTo(.5,-.5);shape.lineTo(.5,.25);shape.quadraticCurveTo(.52,.5,.24,.5);shape.lineTo(-.24,.5);shape.quadraticCurveTo(-.52,.5,-.5,.25);shape.closePath()}
    else{shape.moveTo(-.4,-.5);shape.lineTo(.4,-.5);shape.quadraticCurveTo(.52,-.5,.5,-.3);shape.lineTo(.45,.34);shape.quadraticCurveTo(.43,.5,.25,.5);shape.lineTo(-.25,.5);shape.quadraticCurveTo(-.43,.5,-.45,.34);shape.lineTo(-.5,-.3);shape.quadraticCurveTo(-.52,-.5,-.4,-.5);shape.closePath()}
    const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:true,bevelSize:.035,bevelThickness:.05,bevelSegments:2,curveSegments:8}),material);
    mesh.position.set(0,.89,-.38);mesh.rotation.x=lean;mesh.scale.set(width,height,1);model.add(mesh);return mesh;
  };
  const build=(style,color)=>{
    disposeModel();const upholstery=new THREE.MeshStandardMaterial({color:/^#[\da-f]{6}$/i.test(color)?color:"#d55b78",roughness:.52});
    const lightUpholstery=new THREE.MeshStandardMaterial({color:/^#[\da-f]{6}$/i.test(color)?color:"#d55b78",roughness:.58});
    if(style==="stool"){
      cylinder(model,upholstery,0,.68,0,.48,.45,.2);cylinder(model,metal,0,.35,0,.13,.17,.52);
      for(let i=0;i<4;i++){const angle=Math.PI/4+i*Math.PI/2;box(model,metal,Math.cos(angle)*.34,.12,Math.sin(angle)*.34,.055,.28,.055)}
      return;
    }
    const widths={standard:.9,theatre:1,dining:.76,folding:.86,armchair:1.18,recliner:1.2,bench:1.85,"sofa-two":2.05};
    const width=widths[style]||1,seatDepth=style==="recliner"?.82:.68,seatY=style==="folding"?.55:.62;
    const seatHeight=style==="recliner"?.28:style==="armchair"||style==="sofa-two"?.25:style==="folding"?.11:.18;
    box(model,upholstery,0,seatY,0,width,seatHeight,seatDepth);
    const backHeight={standard:.72,theatre:.92,dining:.67,folding:.56,armchair:1.02,recliner:1.3,bench:.64,"sofa-two":.9}[style]||.92;
    roundedBack(style,upholstery,width*.94,backHeight,style==="recliner"?-.2:.06);
    if(style==="sofa-two"){
      box(model,lightUpholstery,-.47,seatY+.13,.015,.82,.055,.52);box(model,lightUpholstery,.47,seatY+.13,.015,.82,.055,.52);
      box(model,metal,0,seatY+.19,-.365,.055,.72,.06);
    }
    if(style==="bench"){
      box(model,metal,-.68,.33,.22,.075,.48,.075);box(model,metal,.68,.33,.22,.075,.48,.075);
      box(model,metal,-.68,.33,-.22,.075,.48,.075);box(model,metal,.68,.33,-.22,.075,.48,.075);return;
    }
    const arms=["theatre","armchair","recliner","sofa-two"].includes(style);
    if(arms){const armWidth=style==="sofa-two"?.18:style==="recliner"?.16:style==="armchair"?.15:.085;
      [-1,1].forEach(side=>{box(model,upholstery,side*(width*.5-armWidth*.5),seatY+.31,0,armWidth,.34,seatDepth*.92);box(model,metal,side*(width*.5-armWidth*.5),.29,0,armWidth*.58,.42,armWidth*.58)});
    }
    if(style==="recliner")box(model,upholstery,0,.43,.62,width*.86,.22,.38,-.16);
    const legW=style==="folding"?.045:.075;
    if(style==="folding"){
      [-1,1].forEach(side=>{const leg=box(model,metal,side*.27,.3,0,legW,.64,legW);leg.rotation.z=side*.43;const brace=box(model,metal,side*.15,.3,0,legW,.54,legW);brace.rotation.z=-side*.43});
    }else{
      [-1,1].forEach(x=>[-1,1].forEach(z=>box(model,metal,x*width*.39,.3,z*seatDepth*.38,legW,.58,legW)));
    }
  };
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||false;let style=initialStyle,color=initialColor,frame=0,disposed=false,angle=0;
  const animate=()=>{frame=0;if(disposed||!container.isConnected||container.clientWidth<=0||reduced)return;angle+=.0035;model.rotation.y=Math.sin(angle)*.26;renderer.render(scene,camera);frame=requestAnimationFrame(animate)};
  const resize=()=>{const rect=container.getBoundingClientRect(),width=Math.max(1,Math.round(rect.width)),height=Math.max(1,Math.round(rect.height));renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();renderer.render(scene,camera);if(!disposed&&!reduced&&!frame)frame=requestAnimationFrame(animate)};
  build(style,color);const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;observer?.observe(container);resize();
  return{setStyle(nextStyle,nextColor=color){style=nextStyle;color=nextColor;build(style,color);resize()},destroy(){disposed=true;cancelAnimationFrame(frame);observer?.disconnect();disposeModel();scene.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material)object.material.dispose()});renderer.dispose();container.replaceChildren()}};
}
