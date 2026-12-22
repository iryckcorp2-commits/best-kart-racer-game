// track.js: the island circuit. One job: track shape, samples, shortcut,
// item box spots, boost pads and scenery placement data.

export const TRACK_HALF_WIDTH = 108;
export const SAMPLE_COUNT = 720;
export const TOTAL_LAPS = 3;

// Control points of the closed island loop, clockwise from the start straight.
const CONTROL_POINTS = [
  [0, -640], [500, -590], [850, -330], [770, 10], [990, 290], [640, 570],
  [200, 480], [-110, 650], [-560, 540], [-890, 270], [-710, -50],
  [-930, -380], [-540, -620],
];

// The dirt shortcut cuts the south-west hairpin. Driving it is legal and fast,
// but narrow, so it rewards racers who go looking for it.
export const SHORTCUT = { from: [-760, 150], via: [-520, 330], to: [-300, 560], halfWidth: 52 };

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCenterlineSamples() {
  const pts = CONTROL_POINTS, n = pts.length, samples = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const f = (i / SAMPLE_COUNT) * n, seg = Math.floor(f) % n, t = f - Math.floor(f);
    const [x, y] = catmullRom(pts[(seg + n - 1) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t);
    samples.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0 });
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = samples[(i + SAMPLE_COUNT - 2) % SAMPLE_COUNT];
    const b = samples[(i + 2) % SAMPLE_COUNT];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len; samples[i].ty = dy / len;
    samples[i].nx = -samples[i].ty; samples[i].ny = samples[i].tx;
    const ahead = samples[(i + 26) % SAMPLE_COUNT];
    samples[i].curve = Math.abs(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(samples[i].ty, samples[i].tx));
    if (samples[i].curve > Math.PI) samples[i].curve = 2 * Math.PI - samples[i].curve;
  }
  return samples;
}

export const SAMPLES = buildCenterlineSamples();

export function sampleAt(index) {
  return SAMPLES[((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT];
}

export function pointOnTrack(index, lateralOffset) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateralOffset, y: s.y + s.ny * lateralOffset,
           heading: Math.atan2(s.ty, s.tx) };
}

// Nearest centerline index, searched in a window around the last known index
// so progress can never jump across the island to a parallel straight.
export function nearestSampleIndex(x, y, aroundIndex, windowSize = 90) {
  let best = aroundIndex, bestDist = Infinity;
  for (let d = -windowSize; d <= windowSize; d++) {
    const i = ((aroundIndex + d) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = SAMPLES[i], dist = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (dist < bestDist) { bestDist = dist; best = i; }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

export function distanceToTrack(x, y) {
  let best = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const s = SAMPLES[i], d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function distanceToSegment(px, py, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (a[0] + vx * t), py - (a[1] + vy * t));
}

export function onShortcut(x, y) {
  return Math.min(
    distanceToSegment(x, y, SHORTCUT.from, SHORTCUT.via),
    distanceToSegment(x, y, SHORTCUT.via, SHORTCUT.to)) < SHORTCUT.halfWidth;
}

// Item box rows across the road at four places around the lap.
export const ITEM_BOX_ROWS = [120, 300, 470, 640];
export function makeItemBoxes() {
  const boxes = [];
  for (const idx of ITEM_BOX_ROWS)
    for (const lat of [-58, 0, 58]) {
      const p = pointOnTrack(idx, lat);
      boxes.push({ x: p.x, y: p.y, active: true, respawnAt: 0, spin: idx * 0.1 + lat });
    }
  return boxes;
}

// Boost pads sit on corner exits: hit one for a free surge.
export const BOOST_PADS = [205, 395, 560].map((idx) => {
  const p = pointOnTrack(idx, 0);
  return { x: p.x, y: p.y, heading: p.heading, index: idx };
});

// Deterministic scenery: palms, tents, umbrellas, rocks, crowd stands and
// tiki torches scattered off the racing surface with a seeded generator.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeScenery() {
  const rnd = seededRandom(20261222), items = [];
  const kinds = ["palm", "palm", "palm", "tent", "umbrella", "rock", "torch", "bush"];
  for (let tries = 0; tries < 2600 && items.length < 340; tries++) {
    const x = -1250 + rnd() * 2500, y = -950 + rnd() * 1900;
    if (distanceToTrack(x, y) < TRACK_HALF_WIDTH + 42) continue;
    if (onShortcut(x, y)) continue;
    items.push({ kind: kinds[Math.floor(rnd() * kinds.length)], x, y,
                 scale: 0.75 + rnd() * 0.7, hue: rnd(), lean: (rnd() - 0.5) * 0.5 });
  }
  // Crowd stands and flags near the start straight and the hairpin.
  for (const [x, y, rot] of [[-60, -830, 0], [420, -790, 0.15], [-1010, 60, 1.35], [1120, 430, -0.5]])
    items.push({ kind: "stand", x, y, scale: 1, hue: rnd(), lean: rot });
  return items;
}

export const WORLD_BOUNDS = { minX: -1350, maxX: 1350, minY: -1020, maxY: 1020 };
