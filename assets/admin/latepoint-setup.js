/* Guided pricing editor. Server validation remains authoritative. */
(() => {
  'use strict';
  const form = document.getElementById('sc-lp-form');
  const dataNode = document.getElementById('sc-lp-data');
  if (!form || !dataNode) return;
  const data = JSON.parse(dataNode.textContent);
  const labels = window.scLatePointLabels || {};
  const t = (key) => labels[key] || key;
  const tabs = document.getElementById('sc-lp-target-tabs');
  const panels = document.getElementById('sc-lp-price-panels');
  const cache = new Map();
  let active = '';
  let chartId = '';
  const make = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const selected = () => [...form.querySelectorAll('[name="target_ids[]"]:checked')].map(el => el.value);
  const chart = () => data.charts[chartId] || {categories: {}};
  const money = (minor) => (Number(minor || 0) / 100).toFixed(2);
  function amountInput(name, value) {
    const input = make('input');
    input.type = 'number'; input.min = '0'; input.max = '1000000'; input.step = '0.01';
    input.name = name; input.value = value; input.required = true;
    return input;
  }
  function rowFor(id, index, initial = {}) {
    const row = make('div', undefined, 'sc-lp-price-row');
    const group = make('fieldset');
    group.append(make('legend', t('Seat categories')));
    Object.entries(chart().categories || {}).forEach(([key, name]) => {
      const label = make('label');
      const input = make('input');
      input.type = 'checkbox';
      input.name = 'pricing[' + id + '][rows][' + index + '][categories][]';
      input.value = key;
      input.checked = (initial.categories || []).includes(key);
      label.append(input, document.createTextNode(' ' + name));
      group.append(label);
    });
    const price = make('label', t('Price'), 'sc-lp-input');
    price.append(amountInput('pricing[' + id + '][rows][' + index + '][amount]', initial.amount || '0.00'));
    const remove = make('button', t('Remove price row'), 'button');
    remove.type = 'button'; remove.addEventListener('click', () => row.remove());
    row.append(group, price, remove);
    return row;
  }
  function createPanel(id) {
    const panel = make('fieldset', undefined, 'sc-lp-price-panel');
    panel.dataset.target = id;
    panel.append(make('legend', data.targets[id] || id));
    const old = data.old && Object.keys(data.old).length ? data.old : {};
    const defaultLabel = make('label', t('Default price'), 'sc-lp-input');
    defaultLabel.append(amountInput('pricing[' + id + '][default]', money(old.default_minor)));
    const rows = make('div');
    let next = 0;
    if (old.categories && chartId === data.oldChart) {
      Object.entries(old.categories).forEach(([category, minor]) => {
        if (Object.hasOwn(chart().categories || {}, category)) {
          rows.append(rowFor(id, next++, {categories: [category], amount: money(minor)}));
        }
      });
    }
    const add = make('button', t('Add price row'), 'button');
    add.type = 'button';
    add.disabled = !Object.keys(chart().categories || {}).length;
    add.addEventListener('click', () => rows.append(rowFor(id, next++)));
    panel.append(defaultLabel, rows, add);
    return panel;
  }
  function show(id) {
    active = id;
    cache.forEach((panel, key) => { panel.hidden = key !== id; });
  }
  function sync() {
    const nextChart = form.querySelector('[name="chart_id"]:checked')?.value || '';
    if (nextChart !== chartId) {
      cache.clear(); panels.replaceChildren(); chartId = nextChart;
    }
    const ids = selected();
    for (const [id, panel] of cache) {
      panel.disabled = !ids.includes(id);
      if (panel.disabled) panel.hidden = true;
    }
    tabs.replaceChildren();
    if (!chartId || !ids.length) { panels.hidden = true; return; }
    panels.hidden = false;
    if (!ids.includes(active)) active = ids[0];
    ids.forEach(id => {
      if (!cache.has(id)) {
        const panel = createPanel(id); cache.set(id, panel); panels.append(panel);
      }
      cache.get(id).disabled = false;
      const button = make('button', data.targets[id] || id, 'button sc-lp-target-tab');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(id === active));
      button.addEventListener('click', () => { show(id); sync(); });
      tabs.append(button);
    });
    show(active);
  }
  form.addEventListener('change', event => {
    if (event.target.name === 'target_ids[]' || event.target.name === 'chart_id') sync();
  });
  form.noValidate = true;
  form.addEventListener('submit', event => {
    if (!selected().length || !form.querySelector('[name="chart_id"]:checked')) {
      event.preventDefault();
      window.alert(t('Select at least one target and a published chart.'));
      return;
    }
    for (const id of selected()) {
      const panel = cache.get(id);
      if (!panel) { event.preventDefault(); return; }
      for (const row of panel.querySelectorAll('.sc-lp-price-row')) {
        if (!row.querySelector('input[type="checkbox"]:checked')) {
          event.preventDefault(); show(id);
          window.alert(t('Choose at least one category for each price row.'));
          return;
        }
      }
    }
    const invalid = [...form.elements].find(el => el.willValidate && !el.validity.valid);
    if (invalid) {
      event.preventDefault();
      const panel = invalid.closest('[data-target]');
      if (panel) show(panel.dataset.target);
      invalid.reportValidity();
    }
  });
  sync();
})();
