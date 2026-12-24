import { buildBuyerModel, getSeatLabel, formatBuyerPrice, findBestSeats, resolveSeatPanorama, CATEGORY_PALETTE } from "./seatcanvas-buyer-core.js?v=0.1.17";

const ROOT_SELECTOR = ".seatcanvas-buyer";
const $ = (root, selector) => root.querySelector(selector);

function createMapRenderer(canvas, model, onSeat, selection, accessibleOnly) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas rendering is unavailable.");
  let view = { scale: 1, x: 0, y: 0 };
  let pointer = null;
  let dragMoved = false;
  let visibleSeats = model.seats;
  let accessibleOnlyState = Boolean(accessibleOnly);
  let activeFloorId = null;
  let activeZoneId = null;
  let activeCategoryId = null;
  const hitRadius = 28;

  function applyFilters() {
    visibleSeats = model.seats.filter((seat) =>
      (!accessibleOnlyState || seat.accessible) &&
      (!activeFloorId || seat.floorId === activeFloorId) &&
      (!activeZoneId || seat.zoneId === activeZoneId) &&
      (!activeCategoryId || seat.categoryId === activeCategoryId)
    );
    render();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    render();
  }

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const padding = 42;
    const width = Math.max(1, Number(model.chart.width || 1600));
    const height = Math.max(1, Number(model.chart.height || 1000));
    view.scale = Math.min((rect.width - padding * 2) / width, (rect.height - padding * 2) / height);
    view.x = (rect.width - width * view.scale) / 2;
    view.y = (rect.height - height * view.scale) / 2;
    render();
  }

  function render() {
    if (!canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, rect.width, rect.height);
    context.fillStyle = "#111827";
    context.fillRect(0, 0, rect.width, rect.height);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);

    model.sections.filter((section) => (!activeFloorId || String(section.floor_id || '') === activeFloorId) && (!activeZoneId || String(section.zone_id || '') === activeZoneId)).forEach((section) => {
      const g = section.geometry || {};
      const b = section.bounds;
      const color = model.categoryColors.get(section.categoryId) || CATEGORY_PALETTE[0];
      context.beginPath();
      if (Array.isArray(g.points) && g.points.length >= 3) {
        g.points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
      } else {
        const x = Number(g.x || 0);
        const y = Number(g.y || 0);
        const width = Math.max(1, Number(g.width || 1));
        const height = Math.max(1, Number(g.height || 1));
        const angle = Number(g.rotation || 0) * Math.PI / 180;
        const cx = x + width / 2;
        const cy = y + height / 2;
        const corners = [
          { x, y }, { x: x + width, y },
          { x: x + width, y: y + height }, { x, y: y + height }
        ].map((point) => {
          const dx = point.x - cx;
          const dy = point.y - cy;
          return {
            x: cx + dx * Math.cos(angle) - dy * Math.sin(angle),
            y: cy + dx * Math.sin(angle) + dy * Math.cos(angle)
          };
        });
        corners.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
      }
      context.closePath();
      context.fillStyle = color + "35";
      context.strokeStyle = color;
      context.lineWidth = 2 / view.scale;
      context.fill();
      context.stroke();
      context.fillStyle = "#e5e7eb";
      context.font = `600 ${Math.max(10, 13 / view.scale)}px system-ui`;
      context.fillText(section.label, b.minX + 8, b.minY + 18);
    });

    visibleSeats.forEach((seat) => {
      const chartRadius = Math.max(2.2, Math.min(7, seat.width * 0.23));
      const size = Math.max(5, Math.min(9, chartRadius * view.scale)) / Math.max(0.03, view.scale);
      context.beginPath();
      context.arc(seat.x, seat.y, selection.has(seat.id) ? size * 1.3 : size, 0, Math.PI * 2);
      context.fillStyle = selection.has(seat.id) ? "#ffc247" : seat.color;
      context.fill();
      if (selection.has(seat.id)) {
        context.strokeStyle = "#fff5d6";
        context.lineWidth = 1.2 / view.scale;
        context.stroke();
      }
    });
    context.restore();
  }

  function toChartPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - view.x) / view.scale, y: (clientY - rect.top - view.y) / view.scale };
  }

  function pick(clientX, clientY) {
    const point = toChartPoint(clientX, clientY);
    const tolerance = hitRadius / Math.max(0.1, view.scale);
    let candidate = null;
    let distance = Infinity;
    for (const seat of visibleSeats) {
      const dx = seat.x - point.x;
      const dy = seat.y - point.y;
      const current = dx * dx + dy * dy;
      if (current < tolerance * tolerance && current < distance) {
        candidate = seat;
        distance = current;
      }
    }
    if (candidate) onSeat(candidate.id);
  }

  function zoomBy(factor) {
    const rect = canvas.getBoundingClientRect();
    const px = rect.width / 2;
    const py = rect.height / 2;
    const previous = view.scale;
    view.scale = Math.max(0.03, Math.min(8, previous * factor));
    view.x = px - (px - view.x) * (view.scale / previous);
    view.y = py - (py - view.y) * (view.scale / previous);
    render();
  }

  canvas.addEventListener("pointerdown", (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    dragMoved = false;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!pointer) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
    if (dragMoved) {
      view.x += dx;
      view.y += dy;
      pointer = { x: event.clientX, y: event.clientY };
      render();
    }
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!dragMoved && pointer) pick(event.clientX, event.clientY);
    pointer = null;
  });
  canvas.addEventListener("pointercancel", () => { pointer = null; });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const oldScale = view.scale;
    const factor = event.deltaY > 0 ? 0.9 : 1.1;
    view.scale = Math.max(0.03, Math.min(8, view.scale * factor));
    view.x = px - (px - view.x) * (view.scale / oldScale);
    view.y = py - (py - view.y) * (view.scale / oldScale);
    render();
  }, { passive: false });
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  window.addEventListener("resize", resize, { passive: true });
  resize();
  fit();

  return {
    render,
    fit,
    zoomIn() { zoomBy(1.22); },
    zoomOut() { zoomBy(1 / 1.22); },
    setAccessibleOnly(value) {
      accessibleOnlyState = Boolean(value);
      applyFilters();
    },
    setFloor(floorId) {
      activeFloorId = floorId ? String(floorId) : null;
      applyFilters();
      fit();
    },
    setCategory(id) { activeCategoryId = id ? String(id) : null; applyFilters(); },
    setZone(zoneId) {
      activeZoneId = zoneId ? String(zoneId) : null;
      applyFilters();
    },
    destroy() {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      canvas.replaceChildren?.();
    }
  };
}

function initBuyer(root) {
  if (root.dataset.initialized === "1") return;
  root.dataset.initialized = "1";
  const apiUrl = root.dataset.apiUrl;
  const options = root.seatCanvasOptions || {};
  const urlPrefix = "sc_" + root.dataset.chartId + "_";
  let crowdEnabled = false;
  let suggestedIds = [];
  const mapCanvas = document.createElement("canvas");
  mapCanvas.className = "scb-map-canvas";
  mapCanvas.dataset.scMapCanvas = "";
  mapCanvas.tabIndex = 0;
  mapCanvas.setAttribute("aria-label", "2D venue map. Use the seat list below for keyboard navigation.");
  $(root, "[data-sc-map-view]").replaceChildren(mapCanvas);

  const mapView = $(root, "[data-sc-map-view]");
  const threeView = $(root, "[data-sc-3d-view]");
  const loading = $(root, "[data-sc-loading]");
  const errorBox = $(root, "[data-sc-error]");
  const detail = $(root, "[data-sc-detail]");
  const detailSection = $(root, "[data-sc-detail-section]");
  const detailRow = $(root, "[data-sc-detail-row]");
  const detailSeat = $(root, "[data-sc-detail-seat]");
  const detailCategory = $(root, "[data-sc-detail-category]");
  const detailPrice = $(root, "[data-sc-detail-price]");
  const categories = $(root, "[data-sc-categories]");
  const selectedList = $(root, "[data-sc-selected-list]");
  const selectedCount = $(root, "[data-sc-selected-count]");
  const ticketCount = $(root, "[data-sc-ticket-count]");
  const seatList = $(root, "[data-sc-seat-list]");
  const viewHere = $(root, "[data-sc-view-here]");
  const viewHereLabel = $(root, "[data-sc-view-here-label]");
  const mapControls = $(root, ".scb-map-controls");
  let model = null;
  let mapRenderer = null;
  let viewer = null;
  let panorama = null;
  let panoramaRequest = 0;
  let selected = new Set();
  let activeSeatId = null;
  let touchCandidate = null;
  let lastDetailFocus = null;
  let accessibleOnly = false;
  let currentView = "map";
  let categorySearch = "";
  let currentFloorId = "";
  let currentZoneId = "";
  let currentCategoryId = "";

  const seatById = new Map();
  const sectionById = new Map();

  function readableText(hex) {
    const value = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex.slice(1) : "334155";
    const rgb = [0, 2, 4].map(i => parseInt(value.slice(i, i+2), 16));
    return rgb[0]*0.299 + rgb[1]*0.587 + rgb[2]*0.114 > 150 ? "#111827" : "#ffffff";
  }

  function setStatus(message) {
    const status = $(root, "[data-sc-mode-status]");
    if (status) status.textContent = message;
  }
  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    loading.hidden = true;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }
  function analytics(type, detail = {}) {
    const event = { type, chartId: root.dataset.chartId, ...detail };
    options.onAnalytics?.(event);
    root.dispatchEvent(new CustomEvent("seatcanvas:analytics", { detail: event }));
  }
  function syncUrl() {
    if (options.syncUrl === false) return;
    const url = new URL(location.href);
    for (const [key,value] of [["view",currentView],["floor",currentFloorId],["zone",currentZoneId]]) {
      if (value) url.searchParams.set(urlPrefix+key,value); else url.searchParams.delete(urlPrefix+key);
    }
    history.replaceState(history.state,"",url);
  }
  function switchView(mode) {
    currentView = mode;
    detail.hidden = true;
    viewer?.setFocusedSeat(null);
    mapView.hidden = mode !== "map";
    threeView.hidden = mode !== "3d";
    if (mapControls) mapControls.hidden = mode !== "map";
    root.querySelectorAll("[data-sc-view]").forEach((button) => {
      const active = button.dataset.scView === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    setStatus(mode === "3d" ? "3D live venue" : "2D map");
    const crowdButton = $(root, "[data-sc-crowd]");
    if (crowdButton) crowdButton.hidden = mode !== "3d";
    syncUrl();
    options.onBuyerViewChange?.(mode);
    if (mode === "3d") analytics("3d_view");
  }

  function renderNavigationControls() {
    const floorSelect = $(root, "[data-sc-floor]");
    const zoneSelect = $(root, "[data-sc-zone]");
    if (!floorSelect || !zoneSelect) return;
    floorSelect.replaceChildren(new Option("All floors", ""));
    model.floors.forEach((floor) => floorSelect.add(new Option(String(floor.name || floor.id), String(floor.id))));
    zoneSelect.replaceChildren(new Option("All zones", ""));
    model.zones.forEach((zone) => zoneSelect.add(new Option(String(zone.name || zone.id), String(zone.id))));
    floorSelect.value = currentFloorId;
    zoneSelect.value = currentZoneId;
  }

  function renderCategories() {
    categories.replaceChildren();
    const filter = $(root, "[data-sc-price-filter]");
    if (filter) {
      filter.replaceChildren(new Option("All prices", ""));
      model.categories.forEach(category => filter.add(new Option(category.name + " · " + formatBuyerPrice(category.buyerPrice, category.buyerCurrency), category.id)));
    }
    if (!model.categories.length) {
      const empty = document.createElement("p");
      empty.textContent = "No ticket categories are assigned yet.";
      categories.append(empty);
      return;
    }
    model.categories.forEach((category) => {
      const row = document.createElement("div");
      row.className = "scb-category-item";
      const dot = document.createElement("span");
      dot.className = "scb-category-dot";
      dot.style.backgroundColor = category.color;
      const name = document.createElement("strong");
      name.textContent = category.name;
      const price = document.createElement("span");
      price.className = "scb-category-price";
      price.textContent = formatBuyerPrice(category.buyerPrice, category.buyerCurrency);
      row.append(dot, name, price);
      categories.append(row);
    });
  }

  function renderSelected() {
    selectedCount.textContent = `${selected.size} selected`;
    ticketCount.textContent = `${selected.size} ${selected.size === 1 ? "seat" : "seats"}`;
    const total = $(root, "[data-sc-total]");
    const priced = [...selected].map(id => seatById.get(id)).filter(Boolean);
    if (total) {
      const currencies = new Set(priced.map(seat => seat.currency));
      total.textContent = priced.length && priced.every(seat => typeof seat.price === "number") && currencies.size === 1
        ? formatBuyerPrice(priced.reduce((sum,seat) => sum+seat.price,0),priced[0].currency) : "Preview selection";
    }
    selectedList.replaceChildren();
    if (!selected.size) {
      const empty = document.createElement("p");
      empty.textContent = "No seats selected yet.";
      selectedList.append(empty);
    } else {
      selected.forEach((id) => {
        const seat = seatById.get(id);
        if (!seat) return;
        const card = document.createElement("div");
        card.className = "scb-selected-card";
        const copy = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = seat.sectionName || "Section";
        const meta = document.createElement("small");
        meta.textContent = `${seat.rowLabel ? `Row ${seat.rowLabel} · ` : ""}Seat ${seat.seatNumber || seat.label} · ${seat.categoryName}`;
        copy.append(title, meta);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "scb-remove-seat";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Remove ${getSeatLabel(seat)}`);
        remove.addEventListener("click", () => {
          selected.delete(id);
          syncSelection();
          if (activeSeatId === id) detail.hidden = true;
        });
        card.append(copy, remove);
        selectedList.append(card);
      });
    }
    if (mapRenderer) mapRenderer.render();
    viewer?.setSelectedSeatIds([...selected]);
  }

  function syncSelection() {
    renderSelected();
    renderAccessibleSeats();
  }

  function openSeatDetails(seatId) {
    const seat = seatById.get(String(seatId));
    if (!seat) return;
    activeSeatId = seat.id;
    if (currentView === "3d") analytics("3d_seat_inspect", { seatId: seat.id });
    detailSection.textContent = seat.sectionName || "—";
    detailRow.textContent = seat.rowLabel || "—";
    detailSeat.textContent = seat.seatNumber || seat.label;
    detailCategory.textContent = seat.categoryName;
    const attributes = $(detail, "[data-sc-detail-attributes]");
    if (attributes) {
      const labels = {wheelchair:"Wheelchair",companion:"Companion",aisle_transfer:"Aisle transfer",limited_view:"Limited view",premium:"Premium"};
      attributes.textContent = seat.seatTypes.map(type=>labels[type]).filter(Boolean).join(" · ");
      attributes.hidden = !attributes.textContent;
    }
    detailPrice.textContent = formatBuyerPrice(seat.price, seat.currency);
    detail.querySelector(".scb-detail-category").style.backgroundColor = seat.color;
    detail.querySelector(".scb-detail-category").style.color = readableText(seat.color);
    const addButton = $(root, "[data-sc-add-seat]");
    addButton.textContent = selected.has(seat.id) ? "Remove seat" : "Add seat";
    if (detail.hidden) lastDetailFocus = document.activeElement;
    detail.hidden = false;
    detail.tabIndex = -1;
    detail.focus({ preventScroll: true });
    if (currentView === "map") {
      detail.classList.add("is-map-detail");
    } else {
      detail.classList.remove("is-map-detail");
      viewer?.setFocusedSeat(seat.id);
    }
  }

  function closeSeatDetails(restoreFocus = true) {
    detail.hidden = true;
    viewer?.setFocusedSeat(null);
    if (restoreFocus && lastDetailFocus?.isConnected) lastDetailFocus.focus({ preventScroll: true });
    lastDetailFocus = null;
  }

  function addOrRemoveActiveSeat() {
    if (!activeSeatId) return;
    if (selected.has(activeSeatId)) selected.delete(activeSeatId);
    else selected.add(activeSeatId);
    syncSelection();
    closeSeatDetails();
    activeSeatId = null;
  }

  function buildAccessibleSeatList() {
    const search = document.createElement("input");
    search.type = "search";
    search.className = "scb-seat-search";
    search.placeholder = "Search section, row or seat…";
    search.setAttribute("aria-label", "Search available chart seats");
    search.addEventListener("input", () => { categorySearch = search.value.trim().toLowerCase(); renderAccessibleSeats(); });
    seatList.replaceChildren(search);
    const results = document.createElement("div");
    results.className = "scb-seat-list-results";
    results.dataset.scSeatResults = "";
    seatList.append(results);
    renderAccessibleSeats();
  }

  function renderAccessibleSeats() {
    const results = $(root, "[data-sc-seat-results]");
    if (!results || !model) return;
    results.replaceChildren();
    const matches = model.seats.filter((seat) => {
      if (accessibleOnly && !seat.accessible) return false;
      if (currentCategoryId && seat.categoryId !== currentCategoryId) return false;
      if (currentFloorId && seat.floorId !== currentFloorId) return false;
      if (currentZoneId && seat.zoneId !== currentZoneId) return false;
      const haystack = `${seat.sectionName} ${seat.rowLabel} ${seat.seatNumber} ${seat.categoryName}`.toLowerCase();
      return !categorySearch || haystack.includes(categorySearch);
    });
    const limit = 200;
    matches.slice(0, limit).forEach((seat) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "scb-seat-list-item";
      button.textContent = getSeatLabel(seat);
      button.setAttribute("aria-pressed", selected.has(seat.id) ? "true" : "false");
      button.addEventListener("click", () => openSeatDetails(seat.id));
      results.append(button);
    });
    if (matches.length > limit) {
      const note = document.createElement("p");
      note.className = "scb-muted";
      note.textContent = `Showing the first ${limit} of ${matches.length} matching seats. Search to narrow the list.`;
      results.append(note);
    }
    if (!matches.length) {
      const note = document.createElement("p");
      note.textContent = "No seats match this search.";
      results.append(note);
    }
  }

  async function activate3D() {
    if (viewer) {
      switchView("3d");
      return viewer;
    }
    const maxSeats = Number(options.max3DSeats) || (matchMedia("(max-width: 700px)").matches ? 30000 : 60000);
    if (model.seats.length > maxSeats) {
      showError("This chart exceeds the 3D seat limit. Continue using the 2D map.");
      analytics("3d_limit", { count: model.seats.length });
      return null;
    }
    hideError();
    setStatus("Loading 3D venue…");
    threeView.hidden = false;
    mapView.hidden = true;
    try {
      const module = await import("./seatcanvas-buyer-3d.js?v=0.1.17");
      viewer = module.createBuyer3DViewer(
        $(root, "[data-sc-3d-canvas]"),
        $(root, "[data-sc-3d-badges]"),
        model,
        {
          touchNavigation3D: options.touchNavigation3D || "map",
          onSeatPick: (id, options) => {
            if (options?.needsZoom && touchCandidate !== id) {
              touchCandidate = id;
              const seat = seatById.get(id);
              if (seat?.sectionId) viewer?.focusSection(seat.sectionId);
              viewer?.focusSeatDetail(id);
              setStatus("Tap the seat again to inspect it");
              return;
            }
            touchCandidate = null;
            openSeatDetails(id);
          },
          onSectionPick: () => { setStatus("Section focused — choose a seat"); },
          onViewMode: (mode, id) => {
            if (mode === "seat") {
              const seat = seatById.get(id);
              viewHereLabel.textContent = seat ? getSeatLabel(seat) : "View from here";
              viewHere.hidden = false;
              setStatus("View from your seat");
            } else {
              viewHere.hidden = true;
              setStatus(mode === "section" ? "Section view" : "3D venue overview");
            }
          },
          onContextLost: () => {
            viewer?.destroy();
            viewer = null;
            switchView("map");
            showError("The 3D graphics context was lost. You can continue using the 2D venue map.");
          }
        }
      );
      viewer.setSelectedSeatIds([...selected]);
      viewer.setAccessibleOnly(accessibleOnly);
      viewer.setFloor(currentFloorId);
      viewer.setZone(currentZoneId);
      viewer.setCategory(currentCategoryId);
      viewer.setCrowdEnabled(crowdEnabled);
      switchView("3d");
      return viewer;
    } catch (error) {
      threeView.hidden = true;
      mapView.hidden = false;
      switchView("map");
      showError("3D is unavailable on this device or browser. Continue with the accessible 2D map.");
      return null;
    }
  }

  function closePanorama() {
    panoramaRequest++;
    panorama?.destroy(); panorama = null;
    threeView.classList.remove("has-panorama");
  }

  async function enterSeatView(id, preserveLook = false) {
    const seat = seatById.get(id);
    if (!seat) return;
    closePanorama();
    const request = panoramaRequest;
    closeSeatDetails(false);
    const currentViewer = await activate3D();
    if (!currentViewer || request !== panoramaRequest) return;
    activeSeatId = id;
    analytics("3d_seat_view", { seatId: id });
    const media = resolveSeatPanorama(model, seat);
    if (media) {
      try {
        const module = await import("./seatcanvas-panorama.js?v=0.1.17");
        if (request !== panoramaRequest) return;
        threeView.classList.add("has-panorama");
        panorama = module.createPanorama(threeView, media, () => {
          if (request !== panoramaRequest) return;
          closePanorama(); currentViewer.viewFromSeat(id, { preserveLook });
          setStatus("Panorama unavailable. Showing procedural live 3D.");
        });
        viewHereLabel.textContent = getSeatLabel(seat) + " · panorama";
        viewHere.hidden = false;
        setStatus("Seat panorama");
        return;
      } catch { closePanorama(); }
    }
    currentViewer.viewFromSeat(id, { preserveLook });
  }

  function changeToMap() {
    closePanorama();
    viewer?.destroy();
    viewer = null;
    viewHere.hidden = true;
    switchView("map");
    mapRenderer?.render();
  }

  function navigateSeat(direction) {
    const seat = seatById.get(activeSeatId);
    if (!seat) return;
    const inSeatView = !viewHere.hidden;
    const sameRow = model.seats.filter(item => seat.rowId && item.rowId === seat.rowId);
    const sameSection = sameRow.length > 1 ? sameRow : model.seats.filter(item => item.sectionId === seat.sectionId);
    const index = sameSection.findIndex((item) => item.id === seat.id);
    const next = sameSection[(index + direction + sameSection.length) % sameSection.length];
    if (next) {
      if (inSeatView) {
        activeSeatId = next.id;
        viewHereLabel.textContent = getSeatLabel(next);
        enterSeatView(next.id, true);
      } else {
        openSeatDetails(next.id);
        enterSeatView(next.id);
      }
    }
  }

  function bindControls() {
    root.querySelectorAll("[data-sc-view]").forEach((button) => {
      button.addEventListener("click", () => button.dataset.scView === "3d" ? activate3D() : changeToMap());
    });
    $(root, "[data-sc-map-zoom-in]")?.addEventListener("click", () => mapRenderer?.zoomIn());
    $(root, "[data-sc-map-zoom-out]")?.addEventListener("click", () => mapRenderer?.zoomOut());
    $(root, "[data-sc-map-fit]")?.addEventListener("click", () => mapRenderer?.fit());
    $(root, "[data-sc-fit]").addEventListener("click", () => {
      if (currentView === "3d") { closePanorama(); viewer?.resetView(); viewHere.hidden=true; }
      else mapRenderer?.fit();
    });
    $(root, "[data-sc-floor]").addEventListener("change", (event) => {
      currentFloorId = event.currentTarget.value;
      syncUrl();
      if (currentZoneId) {
        const zone = model.zones.find((item) => String(item.id) === currentZoneId);
        if (zone && currentFloorId && String(zone.floor_id) !== currentFloorId) {
          currentZoneId = "";
          $(root, "[data-sc-zone]").value = "";
        }
      }
      mapRenderer?.setFloor(currentFloorId);
      viewer?.setFloor(currentFloorId);
      mapRenderer?.setZone(currentZoneId);
      viewer?.setZone(currentZoneId);
      renderAccessibleSeats();
    });
    $(root, "[data-sc-zone]").addEventListener("change", (event) => {
      currentZoneId = event.currentTarget.value;
      syncUrl();
      mapRenderer?.setZone(currentZoneId);
      viewer?.setZone(currentZoneId);
      renderAccessibleSeats();
    });
    $(root, "[data-sc-crowd]")?.addEventListener("click", event => {
      crowdEnabled = !crowdEnabled;
      event.currentTarget.setAttribute("aria-pressed",String(crowdEnabled));
      event.currentTarget.textContent = crowdEnabled ? "Hide crowd" : "Show crowd";
      viewer?.setCrowdEnabled(crowdEnabled);
      analytics("3d_crowd", { enabled: crowdEnabled });
    });
    $(root, "[data-sc-price-filter]")?.addEventListener("change", event => {
      currentCategoryId = event.currentTarget.value;
      mapRenderer?.setCategory(currentCategoryId); viewer?.setCategory(currentCategoryId);
      closeSeatDetails(false); renderAccessibleSeats();
    });
    $(root, "[data-sc-best]")?.addEventListener("click", async () => {
      const count = Number($(root, "[data-sc-best-count]").value);
      const seats = findBestSeats(model, count, { floorId: currentFloorId, zoneId: currentZoneId, categoryId: currentCategoryId, accessibleOnly });
      const status = $(root, "[data-sc-best-status]");
      suggestedIds = seats.map(seat=>seat.id);
      const addSuggestion = $(root, "[data-sc-add-suggestion]");
      if (addSuggestion) addSuggestion.hidden = !suggestedIds.length;
      if (!seats.length) { status.textContent = "No matching contiguous row found."; return; }
      status.textContent = seats.length + " seats together found in " + (seats[0].sectionName || "the venue") + ".";
      if (currentView === "3d" && seats[0].sectionId) viewer?.focusSection(seats[0].sectionId);
      else mapRenderer?.fit();
      openSeatDetails(seats[0].id);
    });
    $(root, "[data-sc-add-suggestion]")?.addEventListener("click", () => {
      suggestedIds.forEach(id => selected.add(id));
      syncSelection(); closeSeatDetails(false); activeSeatId=null;
      suggestedIds=[];$(root,"[data-sc-add-suggestion]").hidden=true;
      $(root,"[data-sc-best-status]").textContent="Suggested seats added to your preview selection.";
    });
    $(root, "[data-sc-accessibility]").addEventListener("click", (event) => {
      accessibleOnly = !accessibleOnly;
      event.currentTarget.setAttribute("aria-pressed", accessibleOnly ? "true" : "false");
      event.currentTarget.classList.toggle("is-active", accessibleOnly);
      mapRenderer?.setAccessibleOnly(accessibleOnly);
      viewer?.setAccessibleOnly(accessibleOnly);
      renderAccessibleSeats();
    });
    const fullscreenButton = $(root, "[data-sc-fullscreen]");
    fullscreenButton.addEventListener("click", () => {
      if (document.fullscreenElement === root) document.exitFullscreen?.();
      else root.requestFullscreen?.();
    });
    document.addEventListener("fullscreenchange", () => {
      const active = document.fullscreenElement === root;
      fullscreenButton.setAttribute("aria-label", active ? "Exit full screen" : "Enter full screen");
      fullscreenButton.setAttribute("aria-pressed", active ? "true" : "false");
    });
    $(root, "[data-sc-reset-view]").addEventListener("click", () => { closePanorama(); viewer?.resetView(); viewHere.hidden=true; });
    $(root, "[data-sc-back-view]").addEventListener("click", () => { closePanorama(); viewer?.resetView(); viewHere.hidden=true; });
    $(root, "[data-sc-zoom-in]").addEventListener("click", () => panorama ? panorama.zoomIn() : viewer?.zoomIn());
    $(root, "[data-sc-zoom-out]").addEventListener("click", () => panorama ? panorama.zoomOut() : viewer?.zoomOut());
    $(root, "[data-sc-cancel]").addEventListener("click", () => { closeSeatDetails(); activeSeatId = null; });
    detail.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); closeSeatDetails(); activeSeatId = null; }
    });
    $(root, "[data-sc-add-seat]").addEventListener("click", addOrRemoveActiveSeat);
    $(root, "[data-sc-view-from-seat]").addEventListener("click", () => {
      if (activeSeatId) enterSeatView(activeSeatId);
    });
    $(root, "[data-sc-previous-seat]").addEventListener("click", () => navigateSeat(-1));
    $(root, "[data-sc-next-seat]").addEventListener("click", () => navigateSeat(1));
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && panorama) {
        event.preventDefault(); closePanorama(); viewer?.resetView(); viewHere.hidden=true;
      }
    });
    $(root, "[data-sc-look-around]").addEventListener("click", () => {
      const canvas = panorama ? $(root, ".scb-panorama canvas") : $(root, "[data-sc-3d-canvas] canvas");
      canvas?.focus();
      setStatus("Drag the 3D view to look around");
    });
  }

  async function load() {
    try {
      const response = await fetch(apiUrl, { headers: { Accept: "application/json" }, credentials: "same-origin" });
      if (!response.ok) throw new Error(response.status === 404 ? "This published chart is not available." : "Could not load the published venue chart.");
      const payload = await response.json();
      model = buildBuyerModel(payload.chart);
      model.seats.forEach((seat) => seatById.set(seat.id, seat));
      model.sections.forEach((section) => sectionById.set(section.id, section));
      mapRenderer = createMapRenderer(mapCanvas, model, openSeatDetails, selected, accessibleOnly);
      const params = new URL(location.href).searchParams;
      const floor = params.get(urlPrefix+"floor") || "";
      const zone = params.get(urlPrefix+"zone") || "";
      currentFloorId = model.floors.some(item => String(item.id) === floor) ? floor : "";
      currentZoneId = model.zones.some(item => String(item.id) === zone && (!currentFloorId || String(item.floor_id) === currentFloorId)) ? zone : "";
      mapRenderer.setFloor(currentFloorId); mapRenderer.setZone(currentZoneId);
      renderCategories();
      renderNavigationControls();
      buildAccessibleSeatList();
      bindControls();
      renderSelected();
      loading.hidden = true;
      setStatus("2D map");
      root.seatCanvas = {
        getBuyerView: () => currentView,
        setBuyerView: mode => mode === "3d" ? activate3D() : changeToMap(),
        getFloors: () => model.floors.slice(),
        setFloor: id => {
          const select = $(root,"[data-sc-floor]");
          if (!select) return;
          select.value = String(id || ""); select.dispatchEvent(new Event("change"));
        },
        bestAvailable: count => findBestSeats(model,count,{floorId:currentFloorId,zoneId:currentZoneId,categoryId:currentCategoryId,accessibleOnly}).map(seat=>seat.id),
        getSelection: () => [...selected],
        holdSelection: () => typeof options.holdSelection === "function" ? Promise.resolve(options.holdSelection([...selected])) : Promise.reject(new Error("Checkout is not connected."))
      };
      if (new URL(location.href).searchParams.get(urlPrefix+"view") === "3d") activate3D();
    } catch (error) {
      showError(error?.message || "Could not load the venue.");
    }
  }
  load();

  root.addEventListener("seatcanvas:destroy", () => {
    closePanorama();
    delete root.seatCanvas;
    mapRenderer?.destroy();
    viewer?.destroy();
    viewer = null;
  }, { once: true });
}

document.querySelectorAll(ROOT_SELECTOR).forEach(initBuyer);

export function createBuyerMapPreview(canvas, model, onSeat = () => {}, selection = new Set()) {
  return createMapRenderer(canvas, model, onSeat, selection, false);
}

