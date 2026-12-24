import { formatBuyerPrice, getSeatLabel } from "./seatcanvas-buyer-core.js?v=0.1.17";

// Interactive draft preview uses the same card language as the public picker.
export function mountDraftBuyerCard(host, model, actions) {
  const selected = new Set();
  const seats = new Map(model.seats.map(seat => [seat.id, seat]));
  const card = document.createElement("div");
  card.className = "scb-detail-card scb-draft-card";
  card.hidden = true;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Seat details");
  card.tabIndex = -1;
  card.innerHTML = '<div class="scb-detail-grid"><div><small>SECTION</small><strong data-section></strong></div><div><small>ROW</small><strong data-row></strong></div><div><small>SEAT</small><strong data-seat></strong></div></div><div class="scb-detail-category"><span data-category></span><span data-price></span></div><button type="button" class="scb-view-from-seat" data-view>View from here</button><div class="scb-detail-actions"><button type="button" data-cancel>Cancel</button><button type="button" data-add>Add seat</button></div>';
  host.append(card);
  const hud = document.createElement("div");
  hud.className = "scb-draft-hud";
  hud.innerHTML = '<button type="button" data-back hidden>Back to venue</button><span data-location></span><button type="button" data-prev hidden aria-label="Previous seat">‹</button><button type="button" data-next hidden aria-label="Next seat">›</button><span data-count>0 preview seats</span>';
  host.append(hud);
  let active = null, inView = false, lastFocus = null;
  const el = selector => card.querySelector(selector);
  const h = selector => hud.querySelector(selector);
  function close(restore = true) {
    card.hidden = true;
    actions.focus?.(null);
    if (restore && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  function open(id) {
    const seat = seats.get(String(id));
    if (!seat) return;
    if (card.hidden) lastFocus = document.activeElement;
    active = seat.id;
    el("[data-section]").textContent = seat.sectionName || "—";
    el("[data-row]").textContent = seat.rowLabel || "—";
    el("[data-seat]").textContent = seat.seatNumber || seat.label;
    el("[data-category]").textContent = seat.categoryName;
    el("[data-price]").textContent = formatBuyerPrice(seat.price, seat.currency);
    const bar = el(".scb-detail-category");
    bar.style.backgroundColor = seat.color;
    const rgb = (seat.color || "#64748b").slice(1).match(/../g)?.map(v => parseInt(v,16)) || [100,116,139];
    bar.style.color = rgb[0]*.299 + rgb[1]*.587 + rgb[2]*.114 > 150 ? "#111827" : "#fff";
    el("[data-add]").textContent = selected.has(id) ? "Remove seat" : "Add seat";
    card.hidden = false;
    actions.focus?.(id);
    card.focus({ preventScroll: true });
  }
  function exitView() {
    inView = false;
    h("[data-back]").hidden = h("[data-prev]").hidden = h("[data-next]").hidden = true;
    h("[data-location]").textContent = "";
    actions.back?.();
  }
  function view(id) {
    const seat = seats.get(id);
    if (!seat) return;
    active = id; inView = true;
    close(false);
    h("[data-back]").hidden = h("[data-prev]").hidden = h("[data-next]").hidden = false;
    h("[data-location]").textContent = getSeatLabel(seat) + " · live 3D";
    actions.view?.(id);
  }
  function step(direction) {
    const current = seats.get(active);
    if (!current) return;
    const row = model.seats.filter(seat => seat.rowId && seat.rowId === current.rowId);
    const list = row.length > 1 ? row : model.seats.filter(seat => seat.sectionId === current.sectionId);
    const index = list.findIndex(seat => seat.id === active);
    const next = list[(index + direction + list.length) % list.length];
    if (next && inView) view(next.id);
  }
  el("[data-cancel]").onclick = () => close();
  el("[data-view]").onclick = () => view(active);
  el("[data-add]").onclick = () => {
    if (!active) return;
    if (selected.has(active)) selected.delete(active); else selected.add(active);
    actions.selection?.([...selected]);
    h("[data-count]").textContent = selected.size + " preview " + (selected.size === 1 ? "seat" : "seats");
    close(); active = null;
  };
  card.onkeydown = event => { if (event.key === "Escape") { event.stopPropagation(); close(); active = null; } };
  h("[data-back]").onclick = exitView;
  h("[data-prev]").onclick = () => step(-1);
  h("[data-next]").onclick = () => step(1);
  return { open, close, exitView, destroy() { card.remove(); hud.remove(); } };
}
