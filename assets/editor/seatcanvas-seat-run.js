(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SeatCanvasSeatRun = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KEY_VERSION = 1;
  const MAX_SEATS_PER_RUN = 100000;
  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function utf8Bytes(value) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(value));
    const encoded = unescape(encodeURIComponent(value));
    return Array.from(encoded, character => character.charCodeAt(0));
  }

  function sha1(input) {
    const bytes = input.slice();
    const bitLength = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    const high = Math.floor(bitLength / 0x100000000);
    const low = bitLength >>> 0;
    for (let shift = 24; shift >= 0; shift -= 8) bytes.push((high >>> shift) & 0xff);
    for (let shift = 24; shift >= 0; shift -= 8) bytes.push((low >>> shift) & 0xff);

    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe;
    let h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const words = new Array(80);
    const rotateLeft = (value, bits) => (value << bits) | (value >>> (32 - bits));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const p = offset + i * 4;
        words[i] = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
      }
      for (let i = 16; i < 80; i++) words[i] = rotateLeft(words[i - 3] ^ words[i - 8] ^ words[i - 14] ^ words[i - 16], 1) >>> 0;

      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const temp = (rotateLeft(a, 5) + f + e + k + words[i]) >>> 0;
        e = d; d = c; c = rotateLeft(b, 30) >>> 0; b = a; a = temp;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
    }
    return [
      h0, h1, h2, h3, h4
    ].flatMap(word => [(word >>> 24) & 255, (word >>> 16) & 255, (word >>> 8) & 255, word & 255]);
  }

  function uuidBytes(uuid) {
    const hex = uuid.replace(/-/g, '');
    const bytes = [];
    for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16));
    return bytes;
  }

  function formatUuid(bytes) {
    const hex = bytes.map(byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  function derivedSeatKey(rowId, ordinal) {
    if (typeof rowId !== 'string' || !UUID_PATTERN.test(rowId)) throw new TypeError('A virtual seat requires a valid canonical row UUID.');
    if (!Number.isSafeInteger(ordinal) || ordinal < 0 || ordinal >= MAX_SEATS_PER_RUN) {
      throw new RangeError('Seat ordinal is outside the supported row-run range.');
    }
    const name = 'seatcanvas:virtual-seat:v' + KEY_VERSION + ':' + ordinal;
    const digest = sha1(uuidBytes(rowId.toLowerCase()).concat(utf8Bytes(name))).slice(0, 16);
    digest[6] = (digest[6] & 0x0f) | 0x50;
    digest[8] = (digest[8] & 0x3f) | 0x80;
    return formatUuid(digest);
  }

  function* virtualSeats(row) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        typeof row.id !== 'string' || !Number.isSafeInteger(row.seat_count) ||
        row.seat_count < 1 || row.seat_count > MAX_SEATS_PER_RUN) {
      throw new TypeError('A row run requires a UUID and a positive supported integer seat_count.');
    }
    if (!UUID_PATTERN.test(row.id)) throw new TypeError('A virtual seat requires a valid canonical row UUID.');
    for (let ordinal = 0; ordinal < row.seat_count; ordinal++) {
      yield { key: derivedSeatKey(row.id, ordinal), row_id: row.id.toLowerCase(), ordinal };
    }
  }

  return Object.freeze({ KEY_VERSION, MAX_SEATS_PER_RUN, derivedSeatKey, virtualSeats });
});
