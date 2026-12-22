// Pure logic for the Voronoi mesh background: seeding, site placement and per-site drift. No
// canvas/DOM here — see MeshBackground.jsx for the renderer.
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

export const siteCountFor = (width) => (width < 768 ? 22 : width < 1280 ? 35 : 70);

// Event names: the bridge between the mesh canvas and the rest of the page (the `broadcast`
// terminal command, the status rack's "scroll to and highlight this service" click action).
export const MESH_BROADCAST_EVENT = "mesh:broadcast";
export const MESH_BROADCAST_RESULT_EVENT = "mesh:broadcast-result";
export const MESH_SCROLL_TO_SERVICE_EVENT = "mesh:scroll-to-service";

// Rejection-sampled placement (a cheap Poisson-disc approximation): points are spread with a
// minimum spacing worked out from the target density, so cells come out roughly even-sized.
export const generateSites = (rand, width, height, count) => {
  const minDist = Math.sqrt((width * height) / count) * 0.65;
  const pts = [];
  const maxAttempts = count * 60;
  let attempts = 0;
  while (pts.length < count && attempts < maxAttempts) {
    attempts++;
    const x = rand() * width;
    const y = rand() * height;
    let ok = true;
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      if (dx * dx + dy * dy < minDist * minDist) {
        ok = false;
        break;
      }
    }
    if (ok) pts.push({ x, y });
  }
  while (pts.length < count) pts.push({ x: rand() * width, y: rand() * height });

  // Each site drifts very slowly (amplitude x frequency capped well under 6px/s) and also
  // breathes on its own small orbit (6-14px radius, 8-16s period) — two independent motions.
  return pts.map((p) => ({
    baseX: p.x,
    baseY: p.y,
    amp: 2 + rand() * 3,
    freqX: 0.12 + rand() * 0.2,
    freqY: 0.12 + rand() * 0.2,
    phaseX: rand() * Math.PI * 2,
    phaseY: rand() * Math.PI * 2,
    orbitR: 6 + rand() * 8,
    orbitHz: 1 / (8 + rand() * 8), // one lap every 8-16s
    orbitPhase: rand() * Math.PI * 2,
  }));
};

// A site's position at its own local clock `tSec` (seconds — see energy/scroll handling in
// MeshBackground, which speeds this clock up rather than the real wall clock), or its resting
// position if `drift` is false (prefers-reduced-motion, or a non-drifting service node).
export const siteAt = (site, tSec, drift) => {
  if (!drift) return { x: site.baseX, y: site.baseY };
  const orbitAngle = tSec * site.orbitHz * 2 * Math.PI + site.orbitPhase;
  return {
    x: site.baseX + site.amp * Math.sin(tSec * site.freqX + site.phaseX) + site.orbitR * Math.cos(orbitAngle),
    y: site.baseY + site.amp * Math.sin(tSec * site.freqY + site.phaseY) + site.orbitR * Math.sin(orbitAngle),
  };
};
