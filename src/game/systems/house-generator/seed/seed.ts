export function createRng(x: number, z: number, salt = 0) {
  let h = Math.imul(x ^ salt, 374761393) ^ Math.imul(z, 668265263);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return function next(): number {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 1000000) / 1000000;
  };
}

export function pick<T>(rng: () => number, options: T[]): T {
  const idx = Math.floor(rng() * options.length);
  return options[idx];
}
