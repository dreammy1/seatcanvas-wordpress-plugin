(function (root, factory) {
	'use strict';
	const api = factory();
	if (typeof module === 'object' && module.exports) module.exports = api;
	if (root) root.SeatCanvasSeating = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
	'use strict';

	// ---- Labels -------------------------------------------------------------
	function toRoman(value) {
		const n = Math.floor(Number(value));
		if (!Number.isFinite(n) || n < 1 || n > 3999) return String(value);
		const table = [
			[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
			[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
		];
		let rest = n, out = '';
		table.forEach(pair => { while (rest >= pair[0]) { out += pair[1]; rest -= pair[0]; } });
		return out;
	}

	function letterLabel(index) {
		let n = Math.floor(Number(index));
		if (!Number.isFinite(n) || n < 1) return '';
		let out = '';
		while (n > 0) {
			const rem = (n - 1) % 26;
			out = String.fromCharCode(65 + rem) + out;
			n = Math.floor((n - 1) / 26);
		}
		return out;
	}

	/**
	 * Row labels for a sequence of rows.
	 * options: {count, mode:'letters'|'numbers', start, reverse, skipIO, prefix}
	 */
	function rowLabels(options) {
		const opts = options || {};
		const count = Math.max(0, Math.floor(Number(opts.count) || 0));
		const mode = opts.mode === 'numbers' ? 'numbers' : 'letters';
		const start = Math.max(1, Math.floor(Number(opts.start) || 1));
		const prefix = typeof opts.prefix === 'string' ? opts.prefix : '';
		const skipIO = mode === 'letters' && opts.skipIO === true;
		const labels = [];
		let value = start;
		while (labels.length < count) {
			let label;
			if (mode === 'numbers') {
				label = String(value);
			} else {
				label = letterLabel(value);
				if (skipIO && /[IO]/.test(label) && label.length === 1) { value += 1; continue; }
			}
			labels.push(prefix + label);
			value += 1;
		}
		if (opts.reverse === true) labels.reverse();
		return labels;
	}

	/**
	 * Seat labels for one row.
	 * options: {count, sequence:'sequential'|'odd'|'even'|'roman'|'letters', start, prefix, fromEnd}
	 */
	function seatLabels(options) {
		const opts = options || {};
		const count = Math.max(0, Math.floor(Number(opts.count) || 0));
		const sequence = ['odd', 'even', 'roman', 'letters'].indexOf(opts.sequence) >= 0 ? opts.sequence : 'sequential';
		const start = Math.max(1, Math.floor(Number(opts.start) || 1));
		const prefix = typeof opts.prefix === 'string' ? opts.prefix : '';
		const labels = [];
		for (let i = 0; i < count; i++) {
			let value;
			if (sequence === 'odd') value = start + i * 2;
			else if (sequence === 'even') value = start + i * 2;
			else value = start + i;
			let label;
			if (sequence === 'roman') label = toRoman(value);
			else if (sequence === 'letters') label = letterLabel(value);
			else label = String(value);
			labels.push(prefix + label);
		}
		if (opts.fromEnd === true) labels.reverse();
		return labels;
	}

	// ---- Boundary helpers ---------------------------------------------------
	function cleanPoints(points) {
		if (!Array.isArray(points) || points.length < 3) return null;
		const out = points.map(p => ({ x: Number(p && p.x), y: Number(p && p.y) }));
		return out.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) ? out : null;
	}

	function boundsOf(points) {
		return {
			minX: Math.min.apply(null, points.map(p => p.x)),
			maxX: Math.max.apply(null, points.map(p => p.x)),
			minY: Math.min.apply(null, points.map(p => p.y)),
			maxY: Math.max.apply(null, points.map(p => p.y))
		};
	}

	function rowIntersections(y, points) {
		const xs = [];
		for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
			const a = points[j], b = points[i];
			if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
				const x = a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y);
				if (Number.isFinite(x)) xs.push(x);
			}
		}
		xs.sort((a, b) => a - b);
		return xs;
	}

	/**
	 * Horizontal row bands across a boundary at a fixed row pitch.
	 * options: {rowSpacing, inset, minSpan, seatSize}
	 * Returns {rows:[{y, spans:[{startX,endX}]}], bounds}
	 */
	function rowBands(points, options) {
		const clean = cleanPoints(points);
		if (!clean) return { rows: [], bounds: null };
		const opts = options || {};
		const rowSpacing = Math.max(1, Number(opts.rowSpacing) || 44);
		const seatSize = Math.max(1, Number(opts.seatSize) || 16);
		const bounds = boundsOf(clean);
		const height = bounds.maxY - bounds.minY;
		const inset = opts.inset !== undefined ? Math.max(0, Number(opts.inset)) : Math.min(30, Math.max(12, height * 0.15));
		const minSpan = Math.max(seatSize, Number(opts.minSpan) || seatSize * 2);
		const firstY = bounds.minY + inset + seatSize / 2;
		const lastY = bounds.maxY - inset - seatSize / 2;
		const rows = [];
		if (lastY < firstY) {
			const mid = (bounds.minY + bounds.maxY) / 2;
			const intersections = rowIntersections(mid, clean);
			const spans = pairSpans(intersections, seatSize, minSpan);
			if (spans.length) rows.push({ y: mid, spans });
			return { rows, bounds };
		}
		const maxRows = Math.max(1, Math.floor((lastY - firstY) / rowSpacing) + 1);
		for (let r = 0; r < maxRows && r < 200; r++) {
			const y = firstY + r * rowSpacing;
			if (y > lastY + 0.001) break;
			const intersections = rowIntersections(y, clean);
			const spans = pairSpans(intersections, seatSize, minSpan);
			if (spans.length) rows.push({ y, spans });
		}
		return { rows, bounds };
	}

	function pairSpans(intersections, seatSize, minSpan) {
		const spans = [];
		for (let i = 0; i + 1 < intersections.length; i += 2) {
			const startX = intersections[i] + seatSize / 2;
			const endX = intersections[i + 1] - seatSize / 2;
			if (endX - startX < Math.max(1, minSpan) - seatSize) continue;
			if (endX < startX) continue;
			spans.push({ startX, endX });
		}
		return spans;
	}

	function seatsInSpan(span, seatSpacing, seatSize) {
		const spacing = Math.max(seatSize, Number(seatSpacing) || 32);
		const width = span.endX - span.startX;
		if (width < seatSize - 0.001) return [];
		const count = Math.floor((width - seatSize) / spacing) + 1;
		const centers = [];
		for (let i = 0; i < count; i++) centers.push(span.startX + seatSize / 2 + i * spacing);
		return centers;
	}

	/**
	 * Plan a seat fill inside a boundary.
	 * options: {target, rowMode:'auto'|'exact', rows, seatSpacing, rowSpacing, inset, seatSize}
	 * Returns {ok, rows:[{y, seats:[{x,y}]}], capacity, maxCapacity, target, fits, rowCount, message}
	 */
	function planSeating(points, options) {
		const clean = cleanPoints(points);
		if (!clean) return { ok: false, error: 'The section needs a usable boundary before it can be filled.', rows: [], capacity: 0, maxCapacity: 0 };
		const opts = options || {};
		const seatSize = Math.max(1, Number(opts.seatSize) || 16);
		const seatSpacing = Math.max(seatSize, Number(opts.seatSpacing) || 32);
		const rowSpacing = Math.max(seatSize, Number(opts.rowSpacing) || 44);
		const target = Math.max(0, Math.floor(Number(opts.target) || 0));
		const bands = rowBands(clean, { rowSpacing: rowSpacing, inset: opts.inset, seatSize: seatSize });
		const geometryRows = bands.rows.map(band => {
			const seats = [];
			band.spans.forEach(span => {
				seatsInSpan(span, seatSpacing, seatSize).forEach(cx => seats.push({ x: cx, y: band.y }));
			});
			return { y: band.y, seats };
		});
		const maxCapacity = geometryRows.reduce((sum, row) => sum + row.seats.length, 0);
		if (maxCapacity === 0) return { ok: false, error: 'No clear rows fit inside this section. Enlarge the section or reduce seat spacing.', rows: [], capacity: 0, maxCapacity: 0, target, fits: false };

		let chosen = geometryRows;
		if (opts.rowMode === 'exact') {
			const want = Math.max(1, Math.min(geometryRows.length, Math.floor(Number(opts.rows) || geometryRows.length)));
			const offset = Math.max(0, Math.floor((geometryRows.length - want) / 2));
			chosen = geometryRows.slice(offset, offset + want);
		} else if (target > 0) {
			// auto: grow row count until the target is met, trimming the final row.
			let total = 0, rows = [];
			for (const row of geometryRows) {
				if (total >= target) break;
				const remaining = target - total;
				const take = Math.min(row.seats.length, remaining);
				rows.push({ y: row.y, seats: row.seats.slice(0, take) });
				total += take;
			}
			chosen = rows;
		}
		const capacity = chosen.reduce((sum, row) => sum + row.seats.length, 0);
		const fits = target === 0 || capacity >= target;
		const message = fits
			? 'Planned ' + chosen.length + ' row(s) and ' + capacity + ' seat(s).'
			: 'Only ' + capacity + ' seat(s) fit across ' + chosen.length + ' row(s); ' + maxCapacity + ' fit in this section. Enlarge the section or reduce spacing.';
		return {
			ok: true,
			rows: chosen,
			capacity: capacity,
			maxCapacity: maxCapacity,
			rowCount: chosen.length,
			target: target,
			fits: fits,
			message: message
		};
	}

	/**
	 * Split a rectangle into N sections separated by aisles.
	 * geometry: {x,y,width,height}
	 * options: {count, aisleWidth, direction:'vertical'|'horizontal'}
	 */
	function divideWithAisles(geometry, options) {
		const g = geometry || {};
		const x = Number(g.x), y = Number(g.y), width = Number(g.width), height = Number(g.height);
		if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
			return { ok: false, error: 'The section needs positive width and height before it can be divided.' };
		}
		const opts = options || {};
		const count = Math.floor(Number(opts.count) || 0);
		if (count < 2 || count > 60) return { ok: false, error: 'Choose between 2 and 60 sections.' };
		const aisleWidth = Math.max(0, Number(opts.aisleWidth) || 0);
		const direction = opts.direction === 'horizontal' ? 'horizontal' : 'vertical';
		const span = direction === 'horizontal' ? height : width;
		const available = span - aisleWidth * (count - 1);
		if (available <= 0) return { ok: false, error: 'The aisle width leaves no room for seats. Reduce the aisle width or the section count.' };
		const piece = available / count;
		if (piece < 8) return { ok: false, error: 'Each divided section would be too small. Reduce the section count or aisle width.' };
		const sections = [];
		for (let i = 0; i < count; i++) {
			const offset = i * (piece + aisleWidth);
			const rect = direction === 'horizontal'
				? { x: x, y: y + offset, width: width, height: piece }
				: { x: x + offset, y: y, width: piece, height: height };
			sections.push({ index: i, x: rect.x, y: rect.y, width: rect.width, height: rect.height });
		}
		return { ok: true, sections: sections, direction: direction, aisleWidth: aisleWidth };
	}

	return {
		toRoman,
		letterLabel,
		rowLabels,
		seatLabels,
		rowBands,
		seatsInSpan,
		planSeating,
		divideWithAisles
	};
});
