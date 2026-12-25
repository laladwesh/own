// Small, dependency-free helpers for the kube-sim engine (seeded PRNG + id generator). Kept local
// to src/kube/ on purpose, rather than importing the mesh's copies — this engine has no UI
// dependency of its own.
export const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hashOf = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
export const shortId = (rand, len = 5) => {
  let s = "";
  for (let i = 0; i < len; i++) s += ID_CHARS[Math.floor(rand() * ID_CHARS.length)];
  return s;
};
