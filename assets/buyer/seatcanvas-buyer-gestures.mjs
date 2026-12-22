function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function readTwoPoints(points) {
  if (!Array.isArray(points) || points.length !== 2) {
    throw new TypeError("A pinch gesture requires exactly two pointer positions.");
  }
  const normalized = points.map((point) => ({ x: Number(point?.x), y: Number(point?.y) }));
  if (!normalized.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) {
    throw new TypeError("Pinch pointer positions must be finite numbers.");
  }
  return normalized;
}

export function capturePinchBaseline(points, cameraState) {
  const [first, second] = readTwoPoints(points);
  const distance = Number(cameraState?.distance);
  const pitch = Number(cameraState?.pitch);
  const yaw = Number(cameraState?.yaw);
  if (![distance, pitch, yaw].every(Number.isFinite) || distance <= 0) {
    throw new TypeError("Pinch camera state must contain finite distance, pitch and yaw values.");
  }

  return {
    span: Math.hypot(first.x - second.x, first.y - second.y),
    midpointX: (first.x + second.x) / 2,
    midpointY: (first.y + second.y) / 2,
    angle: Math.atan2(second.y - first.y, second.x - first.x),
    distance,
    pitch,
    yaw
  };
}

export function calculatePinchCamera(baseline, points, limits = {}) {
  if (!baseline || ![baseline.span, baseline.midpointX, baseline.midpointY, baseline.angle,
    baseline.distance, baseline.pitch, baseline.yaw].every((value) => Number.isFinite(Number(value)))) {
    throw new TypeError("A valid pinch baseline is required.");
  }
  const [first, second] = readTwoPoints(points);
  const span = Math.hypot(first.x - second.x, first.y - second.y);
  const midpointX = (first.x + second.x) / 2;
  const midpointY = (first.y + second.y) / 2;
  const angle = Math.atan2(second.y - first.y, second.x - first.x);
  const twist = angle - baseline.angle;
  const normalizedTwist = Math.abs(twist) > Math.PI
    ? twist - Math.sign(twist) * Math.PI * 2
    : twist;

  const minDistance = Number.isFinite(Number(limits.minDistance)) ? Number(limits.minDistance) : 6;
  const maxDistance = Number.isFinite(Number(limits.maxDistance)) ? Number(limits.maxDistance) : 250;
  const minPitch = Number.isFinite(Number(limits.minPitch)) ? Number(limits.minPitch) : 0.16;
  const maxPitch = Number.isFinite(Number(limits.maxPitch)) ? Number(limits.maxPitch) : 1.42;
  if (minDistance <= 0 || maxDistance < minDistance || maxPitch < minPitch) {
    throw new RangeError("Pinch camera limits are invalid.");
  }

  return {
    distance: clamp(baseline.distance * (baseline.span / Math.max(20, span)), minDistance, maxDistance),
    pitch: clamp(baseline.pitch + (midpointY - baseline.midpointY) * 0.003, minPitch, maxPitch),
    yaw: baseline.yaw + (Math.abs(normalizedTwist) > Math.PI / 18 ? normalizedTwist : 0),
    midpointDeltaX: midpointX - baseline.midpointX,
    midpointDeltaY: midpointY - baseline.midpointY
  };
}
