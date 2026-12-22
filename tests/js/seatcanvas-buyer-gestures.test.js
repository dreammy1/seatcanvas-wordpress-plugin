const test = require("node:test");
const assert = require("node:assert/strict");

test("pinch calculations use the camera state captured when the second pointer arrives", async () => {
  const gestures = await import("../../assets/buyer/seatcanvas-buyer-gestures.mjs");
  const baseline = gestures.capturePinchBaseline(
    [{ x: 100, y: 100 }, { x: 200, y: 100 }],
    { distance: 40, pitch: 0.7, yaw: 0.25 }
  );

  // The span doubles after the second finger arrives; zoom is calculated from
  // the captured 40-unit distance rather than the first finger's older state.
  const result = gestures.calculatePinchCamera(
    baseline,
    [{ x: 50, y: 100 }, { x: 250, y: 100 }],
    { minDistance: 6, maxDistance: 200 }
  );

  assert.equal(result.distance, 20);
  assert.equal(result.pitch, 0.7);
  assert.equal(result.yaw, 0.25);
});

test("pinch midpoint movement pans while vertical movement adjusts pitch", async () => {
  const gestures = await import("../../assets/buyer/seatcanvas-buyer-gestures.mjs");
  const baseline = gestures.capturePinchBaseline(
    [{ x: 100, y: 100 }, { x: 200, y: 100 }],
    { distance: 60, pitch: 0.6, yaw: 0 }
  );
  const result = gestures.calculatePinchCamera(
    baseline,
    [{ x: 130, y: 120 }, { x: 230, y: 120 }]
  );

  assert.equal(result.midpointDeltaX, 30);
  assert.equal(result.midpointDeltaY, 20);
  assert.ok(Math.abs(result.pitch - 0.66) < 0.000001);
});

test("pinch rotation ignores movement below ten degrees and applies larger twists", async () => {
  const gestures = await import("../../assets/buyer/seatcanvas-buyer-gestures.mjs");
  const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  const baseline = gestures.capturePinchBaseline(points, { distance: 30, pitch: 0.8, yaw: 1 });

  const small = gestures.calculatePinchCamera(baseline, [{ x: 0, y: 0 }, { x: 100, y: 8 }]);
  const large = gestures.calculatePinchCamera(baseline, [{ x: 0, y: 0 }, { x: 86.6025, y: 50 }]);

  assert.equal(small.yaw, 1);
  assert.ok(Math.abs(large.yaw - (1 + Math.PI / 6)) < 0.0001);
});

test("pinch camera values stay inside configured distance and pitch limits", async () => {
  const gestures = await import("../../assets/buyer/seatcanvas-buyer-gestures.mjs");
  const baseline = gestures.capturePinchBaseline(
    [{ x: 0, y: 0 }, { x: 100, y: 0 }],
    { distance: 80, pitch: 0.8, yaw: 0 }
  );
  const limits = { minDistance: 6, maxDistance: 90, minPitch: 0.16, maxPitch: 1.42 };
  const upperBound = gestures.calculatePinchCamera(
    baseline,
    [{ x: 0, y: 2000 }, { x: 1, y: 2000 }],
    limits
  );
  const lowerBound = gestures.calculatePinchCamera(
    baseline,
    [{ x: 0, y: -2000 }, { x: 1, y: -2000 }],
    limits
  );

  assert.equal(upperBound.distance, 90);
  assert.equal(upperBound.pitch, 1.42);
  assert.equal(lowerBound.pitch, 0.16);
});

test("pinch helpers reject malformed pointer and camera inputs", async () => {
  const gestures = await import("../../assets/buyer/seatcanvas-buyer-gestures.mjs");
  assert.throws(() => gestures.capturePinchBaseline([{ x: 1, y: 2 }], { distance: 10, pitch: 0, yaw: 0 }), TypeError);
  assert.throws(() => gestures.capturePinchBaseline(
    [{ x: 1, y: 2 }, { x: Number.NaN, y: 4 }],
    { distance: 10, pitch: 0, yaw: 0 }
  ), TypeError);
  assert.throws(() => gestures.calculatePinchCamera(
    { span: 0, midpointX: 0, midpointY: 0, angle: 0, distance: 10, pitch: 0, yaw: 0 },
    [{ x: 0, y: 0 }, { x: 10, y: 0 }],
    { minDistance: 20, maxDistance: 10 }
  ), RangeError);
});
