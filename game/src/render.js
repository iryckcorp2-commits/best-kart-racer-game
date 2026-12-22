// render.js: drawing the island. One job: water, sand, grass, the circuit
// with kerbs and start line, shortcut, scenery, effects and every kart.

import { BOOST_PADS, SAMPLES, SHORTCUT, TRACK_HALF_WIDTH, pointOnTrack } from "./track.js";
import { drawKart } from "./karts.js";
import { drawHazard, drawItemBox, drawRocket } from "./items.js";

function traceCenterline(ctx) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
  ctx.closePath();
}

function strokeCenterline(ctx, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset; }
  traceCenterline(ctx); ctx.stroke();
  ctx.restore();
}

// Fixed sparkle positions on the water so waves do not swim between frames.
const WAVES = [];
for (let i = 0; i < 260; i++) {
  const a = i * 2.39996, r = 1150 + (i * 137) % 900;
  WAVES.push({ x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.82, s: 14 + (i * 29) % 26 });
}
const BOATS = [[-1420, -520, 0.5], [1380, 240, -0.4], [420, -1180, 0.2], [-700, 1120, 2.8]];

function drawWater(ctx, view) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x, view.y + view.h);
  grad.addColorStop(0, "#1593c4"); grad.addColorStop(0.55, "#0e76ab"); grad.addColorStop(1, "#0a5d8f");
  ctx.fillStyle = grad;
  ctx.fillRect(view.x - 60, view.y - 60, view.w + 120, view.h + 120);
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (const w of WAVES) {
    if (w.x < view.x - 80 || w.x > view.x + view.w + 80 || w.y < view.y - 80 || w.y > view.y + view.h + 80) continue;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.s, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
  }
  for (const [x, y, rot] of BOATS) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = "rgba(0,40,60,0.25)"; ctx.beginPath(); ctx.ellipse(4, 8, 52, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8a5a33"; ctx.beginPath();
    ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(34, 20); ctx.lineTo(-34, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff7e0"; ctx.beginPath();
    ctx.moveTo(0, -64); ctx.lineTo(0, -4); ctx.lineTo(38, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff5fa2"; ctx.beginPath();
    ctx.moveTo(-4, -52); ctx.lineTo(-4, -4); ctx.lineTo(-30, -4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawIslandAndTrack(ctx, now) {
  // Sand ring, grass infield, then the road sandwich: kerb, edge, asphalt.
  strokeCenterline(ctx, (TRACK_HALF_WIDTH + 168) * 2, "#f2d492");
  strokeCenterline(ctx, (TRACK_HALF_WIDTH + 168) * 2 - 26, "#eccd7e");
  traceCenterline(ctx); ctx.fillStyle = "#58b368"; ctx.fill();
  strokeCenterline(ctx, (TRACK_HALF_WIDTH + 78) * 2, "#4da75e");
  strokeCenterline(ctx, (TRACK_HALF_WIDTH + 34) * 2, "#67c477");
  // Red and white kerbs as alternating dashes under the asphalt edge.
  strokeCenterline(ctx, TRACK_HALF_WIDTH * 2 + 30, "#e23b3b", [46, 46]);
  strokeCenterline(ctx, TRACK_HALF_WIDTH * 2 + 30, "#f7f7f2", [46, 46], 46);
  strokeCenterline(ctx, TRACK_HALF_WIDTH * 2 + 8, "#f7f7f2");
  strokeCenterline(ctx, TRACK_HALF_WIDTH * 2, "#3d4450");
  strokeCenterline(ctx, TRACK_HALF_WIDTH * 2 - 14, "#454e5c");
  // Worn racing line and dashed center paint.
  strokeCenterline(ctx, 92, "rgba(20,24,32,0.20)");
  strokeCenterline(ctx, 7, "rgba(255,255,255,0.55)", [34, 40]);
  drawShortcut(ctx);
  drawBoostPads(ctx, now);
  drawStartLine(ctx);
}

function drawShortcut(ctx) {
  ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
  const path = () => { ctx.beginPath(); ctx.moveTo(...SHORTCUT.from);
    ctx.quadraticCurveTo(...SHORTCUT.via, ...SHORTCUT.to); };
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 16; ctx.strokeStyle = "#c99a5b"; path(); ctx.stroke();
  ctx.lineWidth = SHORTCUT.halfWidth * 2; ctx.strokeStyle = "#dcb277"; path(); ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(120,80,40,0.55)";
  ctx.setLineDash([16, 22]); path(); ctx.stroke(); ctx.setLineDash([]);
  // Wooden sign pointing racers at the sneaky line.
  ctx.translate(SHORTCUT.from[0] + 30, SHORTCUT.from[1] - 88); ctx.rotate(0.5);
  ctx.fillStyle = "#7a4a21"; ctx.fillRect(-5, 0, 10, 44);
  ctx.fillStyle = "#a06a35"; ctx.beginPath(); ctx.roundRect(-72, -34, 144, 38, 7); ctx.fill();
  ctx.strokeStyle = "#5e3a17"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#fff3c4"; ctx.font = "900 21px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center"; ctx.fillText("SHORTCUT →", 0, -8);
  ctx.restore();
}

function drawBoostPads(ctx, now) {
  for (const pad of BOOST_PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.heading);
    const pulse = 0.75 + Math.sin(now * 7) * 0.25;
    ctx.fillStyle = `rgba(255,140,30,${0.30 * pulse})`;
    ctx.beginPath(); ctx.roundRect(-46, -78, 92, 156, 16); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? "#ffd93b" : "#ff8a3d";
      ctx.beginPath();
      const x = -30 + i * 30;
      ctx.moveTo(x, -62); ctx.lineTo(x + 24, 0); ctx.lineTo(x, 62);
      ctx.lineTo(x + 12, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartLine(ctx) {
  const s = SAMPLES[0], angle = Math.atan2(s.ty, s.tx);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(angle);
  const cell = 27;
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#14181f" : "#ffffff";
      ctx.fillRect(-cell + row * cell, -TRACK_HALF_WIDTH + col * cell, cell, cell);
    }
  // Gantry banner over the line with checkered flags on both posts.
  ctx.fillStyle = "#5e3a17";
  ctx.fillRect(58, -TRACK_HALF_WIDTH - 66, 18, 66);
  ctx.fillRect(58, TRACK_HALF_WIDTH, 18, 66);
  ctx.save(); ctx.translate(67, 0); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#0c7a63"; ctx.beginPath(); ctx.roundRect(-TRACK_HALF_WIDTH - 60, -30, (TRACK_HALF_WIDTH + 60) * 2, 48, 10); ctx.fill();
  ctx.strokeStyle = "#ffd93b"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "#ffd93b"; ctx.font = "900 italic 24px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center"; ctx.fillText("TURBO TIKI GRAND PRIX", 0, 4);
  ctx.restore();
  ctx.restore();
}

const CROWD_COLORS = ["#ff5fa2", "#ffd93b", "#2ea6ff", "#37c978", "#ff7a29", "#fff", "#9b5cff"];

function drawSceneryItem(ctx, item, now) {
  ctx.save(); ctx.translate(item.x, item.y); ctx.scale(item.scale, item.scale);
  ctx.fillStyle = "rgba(0,40,25,0.25)";
  ctx.beginPath(); ctx.ellipse(8, 10, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
  if (item.kind === "palm") {
    ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(item.lean * 40, -16, item.lean * 62, -44); ctx.stroke();
    const tx = item.lean * 62, ty = -44;
    ctx.strokeStyle = "#1f9d55"; ctx.lineWidth = 7;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + item.hue * 2;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 34, ty + Math.sin(a) * 22 - 12,
                           tx + Math.cos(a) * 54, ty + Math.sin(a) * 36 + 8);
      ctx.stroke();
    }
    ctx.fillStyle = "#6b4423";
    ctx.beginPath(); ctx.arc(tx - 6, ty + 5, 6, 0, Math.PI * 2); ctx.arc(tx + 7, ty + 6, 6, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "tent") {
    const c = CROWD_COLORS[Math.floor(item.hue * CROWD_COLORS.length)];
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(-42, 22); ctx.lineTo(0, -38); ctx.lineTo(42, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath();
    ctx.moveTo(-14, 22); ctx.lineTo(0, -38); ctx.lineTo(14, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5e3a17"; ctx.beginPath();
    ctx.moveTo(-11, 22); ctx.lineTo(0, -8); ctx.lineTo(11, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e23b3b"; ctx.beginPath();
    ctx.moveTo(0, -38); ctx.lineTo(24, -30 + Math.sin(now * 6 + item.hue * 9) * 3); ctx.lineTo(0, -22); ctx.closePath(); ctx.fill();
  } else if (item.kind === "umbrella") {
    const c = CROWD_COLORS[Math.floor(item.hue * CROWD_COLORS.length)];
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(0, -8); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#fff" : c;
      ctx.beginPath(); ctx.moveTo(0, -10);
      ctx.arc(0, -10, 42, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (item.kind === "stand") {
    ctx.rotate(item.lean);
    ctx.fillStyle = "#33506e"; ctx.beginPath(); ctx.roundRect(-130, -46, 260, 92, 10); ctx.fill();
    for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) {
      ctx.fillStyle = CROWD_COLORS[(i * 3 + r * 5 + Math.floor(item.hue * 7)) % CROWD_COLORS.length];
      const bounce = Math.sin(now * 5 + i * 1.7 + r) * 2.5;
      ctx.beginPath(); ctx.arc(-112 + i * 15, -30 + r * 20 + bounce, 6.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#e23b3b"; ctx.beginPath(); ctx.roundRect(-140, -64, 280, 22, 8); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 15px 'Trebuchet MS', sans-serif"; ctx.textAlign = "center";
    ctx.fillText("TIKI FANS", 0, -49);
  } else if (item.kind === "torch") {
    ctx.fillStyle = "#5e3a17"; ctx.fillRect(-4, -18, 8, 42);
    ctx.fillStyle = "#3a2a18"; ctx.beginPath(); ctx.roundRect(-10, -30, 20, 16, 4); ctx.fill();
    const flick = Math.sin(now * 13 + item.hue * 20) * 3;
    ctx.fillStyle = "#ff8a3d"; ctx.beginPath();
    ctx.ellipse(flick * 0.4, -42, 9, 16 + flick, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd93b"; ctx.beginPath();
    ctx.ellipse(flick * 0.4, -40, 4.5, 9 + flick * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "rock") {
    ctx.fillStyle = "#8d99a8"; ctx.beginPath();
    ctx.moveTo(-30, 16); ctx.lineTo(-18, -16); ctx.lineTo(8, -26); ctx.lineTo(32, -4); ctx.lineTo(26, 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath();
    ctx.moveTo(-18, -16); ctx.lineTo(8, -26); ctx.lineTo(12, -4); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
  } else { // bush with flowers
    ctx.fillStyle = "#2e8b47";
    for (const [x, y, r] of [[-16, 4, 17], [14, 5, 18], [0, -10, 20]]) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = CROWD_COLORS[Math.floor(item.hue * CROWD_COLORS.length)];
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-18 + (i * 37 + item.hue * 40) % 38, -16 + (i * 23) % 26, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles, now) {
  for (const p of particles) {
    const age = (now - p.born) / p.life;
    if (age < 0 || age > 1) continue;
    const x = p.x + p.vx * (now - p.born), y = p.y + p.vy * (now - p.born);
    ctx.save(); ctx.globalAlpha = 1 - age;
    if (p.kind === "smoke") {
      ctx.fillStyle = "rgba(235,240,245,0.75)";
      ctx.beginPath(); ctx.arc(x, y, p.size * (0.6 + age), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === "flame") {
      ctx.fillStyle = age < 0.4 ? "#ffd93b" : "#ff7a29";
      ctx.beginPath(); ctx.arc(x, y, p.size * (1 - age * 0.7), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === "sparkle") {
      ctx.fillStyle = `hsl(${(now * 500 + p.size * 20) % 360} 100% 68%)`;
      ctx.translate(x, y); ctx.rotate(now * 6 + p.size);
      ctx.fillRect(-p.size / 2, -2, p.size, 4); ctx.fillRect(-2, -p.size / 2, 4, p.size);
    } else if (p.kind === "confetti") {
      ctx.fillStyle = p.color; ctx.translate(x, y); ctx.rotate(now * 7 + p.size);
      ctx.fillRect(-5, -3, 10, 6);
    }
    ctx.restore();
  }
}

// Full world render. camera: {x, y, zoom}; view size in CSS pixels.
export function drawWorld(ctx, state, camera, width, height) {
  const now = state.now;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  const view = { x: camera.x - width / camera.zoom / 2, y: camera.y - height / camera.zoom / 2,
                 w: width / camera.zoom, h: height / camera.zoom };
  drawWater(ctx, view);
  drawIslandAndTrack(ctx, now);
  const visible = (x, y, m = 180) => x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m;
  for (const item of state.scenery) if (visible(item.x, item.y, 260)) drawSceneryItem(ctx, item, now);
  for (const box of state.itemBoxes) if (visible(box.x, box.y)) drawItemBox(ctx, box, now);
  for (const hazard of state.hazards) drawHazard(ctx, hazard, now);
  drawParticles(ctx, state.particles, now);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, now);
  for (const rocket of state.rockets) drawRocket(ctx, rocket, now);
  ctx.restore();

  // Gentle vignette keeps eyes on the racing.
  const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.95);
  vg.addColorStop(0, "rgba(0,20,40,0)"); vg.addColorStop(1, "rgba(0,20,40,0.30)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, width, height);
}

export function gridSpotForShot(index, lateral) { return pointOnTrack(index, lateral); }
