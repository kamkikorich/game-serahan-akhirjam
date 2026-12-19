export function hash32(value) {
  let x = (value | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 1831565813);
  x = Math.imul(x ^ (x >>> 15), 1831565813);
  x ^= x >>> 16;
  return x >>> 0;
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return hash32(h);
}

export class SeededRandom {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.state = this.seed || 0x6d2b79f5;
    this.counter = 0;
  }

  nextU32() {
    this.counter = (this.counter + 1) | 0;
    const n = (this.state + Math.imul(this.counter, 0x6d2b79f5)) | 0;
    return hash32(n);
  }

  next() {
    return this.nextU32() / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  pick(items) {
    return items[Math.min(items.length - 1, Math.floor(this.next() * items.length))];
  }

  fork(label) {
    return new SeededRandom(hash32((this.seed ^ hashString(String(label))) >>> 0));
  }
}

export function makeRunSeed() {
  const time = Date.now() >>> 0;
  const entropy = Math.floor(Math.random() * 0xffffffff) >>> 0;
  return hash32((time ^ entropy) >>> 0);
}
