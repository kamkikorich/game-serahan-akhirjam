export function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function smoothstep01(n) {
  const x = clamp01(n);
  return x * x * (3 - 2 * x);
}

export function V(start, end, time) {
  if (end <= start) return time >= end ? 1 : 0;
  return smoothstep01((time - start) / (end - start));
}

export function Re(fadeInStart, fadeInEnd, fadeOutStart, fadeOutEnd, time) {
  return V(fadeInStart, fadeInEnd, time) * (1 - V(fadeOutStart, fadeOutEnd, time));
}

export function At(windows, time) {
  for (let i = 0; i < windows.length; i += 1) {
    const item = windows[i];
    if (time >= item.start && time < item.end) return { item, index: i };
  }
  return null;
}

export function envelopeProgress(startMs, endMs, timeMs) {
  return smoothstep01((timeMs - startMs) / Math.max(1, endMs - startMs));
}
