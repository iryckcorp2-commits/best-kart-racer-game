// karts.js: the eight racers. One job: kart state, driving physics
// (grip, drift, mini-turbo, spin) and drawing one kart with its driver.

import { SAMPLE_COUNT, TRACK_HALF_WIDTH, nearestSampleIndex, onShortcut, pointOnTrack } from "./track.js";

export const RACER_ROSTER = [
  { name: "YOU",    body: "#ffcf2e", suit: "#e23b3b", skin: "#f2b183", isPlayer: true },
  { name: "Mako",   body: "#2ea6ff", suit: "#123a8f", skin: "#c97e4f" },
  { name: "Pina",   body: "#ff5fa2", suit: "#7a1e5c", skin: "#ffd9b3" },
  { name: "Koko",   body: "#37c978", suit: "#14532d", skin: "#8a5a33" },
  { name: "Rocco",  body: "#ff7a29", suit: "#5c2408", skin: "#f2b183" },
  { name: "Vela",   body: "#9b5cff", suit: "#2d145e", skin: "#ffd9b3" },
  { name: "Bram",   body: "#e8e8f0", suit: "#374151", skin: "#c97e4f" },
  { name: "Suki",   body: "#18c8c0", suit: "#0b4f4a", skin: "#ffd9b3" },
];

export function makeKart(rosterEntry, gridSlot) {
  // Grid: two columns behind the start line, player starts last for the chase.
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const index = SAMPLE_COUNT - 26 - row * 13;
  const spot = pointOnTrack(index, col === 0 ? -42 : 42);
  return {
    ...rosterEntry, gridSlot,
    x: spot.x, y: spot.y, heading: spot.heading, vx: 0, vy: 0,
    sampleIndex: ((index % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT,
    progress: index - SAMPLE_COUNT - (rosterEntry.isPlayer ? 0.5 : 0), lap: 1, position: gridSlot + 1,
    item: null, boostUntil: 0, starUntil: 0, shieldUntil: 0,
    spinUntil: 0, immuneUntil: 0, driftCharge: 0, drifting: false, driftDir: 0,
    finished: false, finishTime: 0, offRoad: false, steerVisual: 0,
    laneOffset: (col === 0 ? -40 : 40), skill: 0.9 + Math.random() * 0.14,
    itemCooldownUntil: 0, wobble: Math.random() * 10,
  };
}

export function kartSpeed(kart) { return Math.hypot(kart.vx, kart.vy); }

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.heading) + kart.vy * Math.sin(kart.heading);
}

// input: { throttle -1..1, steer -1..1, drift bool }
export function driveKart(kart, input, dt, now, particles) {
  const spinning = now < kart.spinUntil;
  const boosting = now < kart.boostUntil || now < kart.starUntil;
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  let fwd = kart.vx * fx + kart.vy * fy;
  let side = -kart.vx * fy + kart.vy * fx;

  const near = nearestSampleIndex(kart.x, kart.y, kart.sampleIndex);
  const delta = ((near.index - kart.sampleIndex + SAMPLE_COUNT * 1.5) % SAMPLE_COUNT) - SAMPLE_COUNT / 2;
  kart.progress += delta;
  kart.sampleIndex = near.index;
  kart.offRoad = near.distance > TRACK_HALF_WIDTH && !onShortcut(kart.x, kart.y);

  // Steering: sharper while drifting, useless at a standstill or mid-spin.
  const speedFactor = Math.min(1, Math.abs(fwd) / 190);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && fwd > 230 && !spinning;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || fwd < 150 || spinning) {
      // Release: charged drift pays out as mini-turbo, longer charge, longer boost.
      if (kart.driftCharge > 0.55 && !spinning)
        kart.boostUntil = Math.max(kart.boostUntil, now + (kart.driftCharge > 1.25 ? 1.15 : 0.6));
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
      kart.heading += kart.driftDir * 2.35 * dt * speedFactor;
      if (particles && Math.random() < 0.85)
        particles.push({ kind: "smoke", x: kart.x - fx * 20, y: kart.y - fy * 20,
          vx: -kart.vx * 0.15 + (Math.random() - 0.5) * 40, vy: -kart.vy * 0.15 + (Math.random() - 0.5) * 40,
          born: now, life: 0.65, size: 9 + Math.random() * 10 });
    }
  }
  if (!kart.drifting && !spinning)
    kart.heading += input.steer * 2.5 * dt * speedFactor * (fwd < 0 ? -1 : 1);
  kart.steerVisual += ((kart.drifting ? kart.driftDir : input.steer) - kart.steerVisual) * Math.min(1, dt * 10);

  // Engine, brake, reverse, and the caps that make boost and dirt matter.
  const topSpeed = boosting ? 690 : kart.offRoad ? 215 : 470;
  if (!spinning && input.throttle > 0)
    fwd += (boosting ? 620 : 360) * input.throttle * dt * Math.max(0.12, 1 - fwd / (topSpeed * 1.12));
  if (!spinning && input.throttle < 0)
    fwd += (fwd > 30 ? -620 : -240) * dt;
  fwd -= fwd * (kart.offRoad ? 1.5 : 0.32) * dt;
  if (fwd > topSpeed) fwd = Math.max(topSpeed, fwd - 520 * dt);
  if (fwd < -150) fwd = -150;

  // Grip pulls sideways velocity back into line; drifting loosens it on purpose.
  const grip = kart.drifting ? 2.1 : 9.5;
  side -= side * Math.min(1, grip * dt);
  if (spinning) { kart.heading += 11 * dt; fwd -= fwd * 2.4 * dt; }

  const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
  kart.vx = nfx * fwd - nfy * side;
  kart.vy = nfy * fwd + nfx * side;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  if (boosting && particles && Math.random() < 0.9)
    particles.push({ kind: now < kart.starUntil ? "sparkle" : "flame",
      x: kart.x - nfx * 26, y: kart.y - nfy * 26,
      vx: -kart.vx * 0.35, vy: -kart.vy * 0.35, born: now, life: 0.32, size: 13 + Math.random() * 9 });
  return { spinning, boosting };
}

// A hit spins a kart exactly once, then brief immunity stops chain spins.
// Shield and star block the hit entirely.
export function hitKart(kart, now) {
  if (now < kart.starUntil || now < kart.shieldUntil || now < kart.immuneUntil) return false;
  kart.spinUntil = now + 1.15;
  kart.immuneUntil = now + 2.6;
  kart.drifting = false; kart.driftCharge = 0;
  return true;
}

export function bumpKarts(a, b, now) {
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  if (dist === 0 || dist > 46) return;
  const push = (46 - dist) / 2, ux = dx / dist, uy = dy / dist;
  a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
  // A starred kart bulldozes rivals; otherwise it is a friendly shove.
  if (now < a.starUntil) hitKart(b, now);
  if (now < b.starUntil) hitKart(a, now);
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) { a.vx += ux * rel * 0.6; a.vy += uy * rel * 0.6; b.vx -= ux * rel * 0.6; b.vy -= uy * rel * 0.6; }
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Top-down kart with shadow, four wheels, spoiler, nose cone and a driver
// whose helmet and suit match the roster colors.
export function drawKart(ctx, kart, now) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow offset toward the lower right, sun from the upper left.
  ctx.fillStyle = "rgba(0,30,20,0.35)";
  ctx.beginPath(); ctx.ellipse(7, 10, 30, 19, kart.heading, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.heading);

  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer * 0.42);
    ctx.fillStyle = "#191c22"; roundedRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
    ctx.fillStyle = "#d7dde8"; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  wheel(17, -19, kart.steerVisual); wheel(17, 19, kart.steerVisual);
  wheel(-17, -20, 0); wheel(-17, 20, 0);

  // Body shell with a darker underbody and a bright nose stripe.
  ctx.fillStyle = "rgba(0,0,0,0.28)"; roundedRect(ctx, -27, -16, 56, 35, 12); ctx.fill();
  ctx.fillStyle = kart.body; roundedRect(ctx, -28, -17, 57, 34, 12); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(8, -9); ctx.lineTo(8, 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.suit; roundedRect(ctx, -31, -19, 9, 38, 3); ctx.fill(); // spoiler
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(-31, -3, 9, 6);

  // Driver: suit shoulders, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = kart.suit;
  ctx.beginPath(); ctx.ellipse(-4, 0, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.suit; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-2, -9); ctx.lineTo(10, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 9); ctx.lineTo(10, 7); ctx.stroke();
  ctx.strokeStyle = "#22262e"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(12, 0, 6.5, -1.2, 1.2); ctx.stroke(); // steering wheel
  ctx.fillStyle = kart.skin; ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-5, 0, 10, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.fillStyle = "rgba(20,30,50,0.9)"; roundedRect(ctx, 0, -7, 6, 14, 3); ctx.fill(); // visor

  if (now < kart.shieldUntil) {
    ctx.strokeStyle = "rgba(110,220,255,0.9)"; ctx.lineWidth = 3.5;
    ctx.fillStyle = "rgba(110,220,255,0.16)";
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(now * 6) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (now < kart.starUntil) {
    ctx.strokeStyle = `hsl(${(now * 420) % 360} 100% 65%)`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 38, now * 5, now * 5 + 4.6); ctx.stroke();
  }
  ctx.restore();

  // Name plate so rivals read at a glance in a pack.
  ctx.save();
  ctx.font = "700 13px 'Trebuchet MS', sans-serif"; ctx.textAlign = "center";
  const label = kart.isPlayer ? "YOU" : kart.name;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = kart.isPlayer ? "rgba(255,180,0,0.92)" : "rgba(6,40,60,0.72)";
  roundedRect(ctx, kart.x - w / 2, kart.y - 52, w, 19, 9); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? "#4a2600" : "#fff";
  ctx.fillText(label, kart.x, kart.y - 38);
  ctx.restore();
}
