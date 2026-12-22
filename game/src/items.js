// items.js: pickups and weapons. One job: item boxes, the comeback-weighted
// item roll, using items, and hazards/projectiles that spin karts once.

import { hitKart } from "./karts.js";

export const ITEM_INFO = {
  chili:  { label: "Chili Boost", icon: "🌶", color: "#ff4747" },
  banana: { label: "Banana Peel", icon: "🍌", color: "#ffd93b" },
  oil:    { label: "Oil Slick",   icon: "🛢", color: "#5b6b7f" },
  rocket: { label: "Tiki Rocket", icon: "🚀", color: "#ff8a3d" },
  shield: { label: "Bubble Shield", icon: "🫧", color: "#6edcff" },
  star:   { label: "Sun Star",    icon: "⭐", color: "#ffe45e" },
};

// Comeback weighting: leaders get defense and traps, the back of the pack
// gets rockets and stars, so no race is decided by lap one.
export function rollItem(position, totalRacers) {
  const t = totalRacers <= 1 ? 0 : (position - 1) / (totalRacers - 1); // 0 leader, 1 last
  const table = [
    ["banana", 26 - 16 * t], ["oil", 18 - 10 * t], ["shield", 20 - 8 * t],
    ["chili", 20 + 14 * t], ["rocket", 6 + 30 * t], ["star", 1 + 15 * t],
  ];
  let sum = 0; for (const [, w] of table) sum += w;
  let roll = Math.random() * sum;
  for (const [item, w] of table) { roll -= w; if (roll <= 0) return item; }
  return "chili";
}

export function updateItemBoxes(boxes, karts, now, events) {
  for (const box of boxes) {
    if (!box.active) { if (now >= box.respawnAt) box.active = true; continue; }
    for (const kart of karts) {
      if (kart.finished || kart.item) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
        box.active = false; box.respawnAt = now + 6;
        kart.item = rollItem(kart.position, karts.length);
        events.push({ type: "pickup", kart });
        break;
      }
    }
  }
}

// Fire the held item. Hazards drop behind, the rocket hunts the kart ahead.
export function useItem(kart, karts, hazards, rockets, now, events) {
  const item = kart.item;
  if (!item || kart.finished || now < kart.spinUntil) return false;
  kart.item = null;
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  if (item === "chili") kart.boostUntil = Math.max(kart.boostUntil, now + 1.5);
  else if (item === "star") { kart.starUntil = now + 5.5; kart.boostUntil = Math.max(kart.boostUntil, now + 5.5); }
  else if (item === "shield") kart.shieldUntil = now + 9;
  else if (item === "banana" || item === "oil")
    hazards.push({ kind: item, x: kart.x - fx * 44, y: kart.y - fy * 44,
                   born: now, owner: kart, armedAt: now + 0.8 });
  else if (item === "rocket") {
    let target = null, bestGap = Infinity;
    for (const other of karts) {
      const gap = other.progress - kart.progress;
      if (other !== kart && !other.finished && gap > 0 && gap < bestGap) { bestGap = gap; target = other; }
    }
    rockets.push({ x: kart.x + fx * 40, y: kart.y + fy * 40, heading: kart.heading,
                   speed: 560, target, owner: kart, born: now });
  }
  events.push({ type: "use", kart, item });
  return true;
}

export function updateHazards(hazards, karts, now, events) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (now - h.born > 45) { hazards.splice(i, 1); continue; }
    if (now < h.armedAt) continue;
    for (const kart of karts) {
      if (kart.finished || Math.hypot(kart.x - h.x, kart.y - h.y) > 34) continue;
      if (hitKart(kart, now)) events.push({ type: "hit", kart, by: h.kind });
      hazards.splice(i, 1);
      break;
    }
  }
}

export function updateRockets(rockets, karts, dt, now, events, particles) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    if (now - r.born > 7) { rockets.splice(i, 1); continue; }
    if (r.target && !r.target.finished) {
      const want = Math.atan2(r.target.y - r.y, r.target.x - r.x);
      let turn = ((want - r.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      r.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    }
    r.speed = Math.min(860, r.speed + 420 * dt);
    r.x += Math.cos(r.heading) * r.speed * dt;
    r.y += Math.sin(r.heading) * r.speed * dt;
    if (particles) particles.push({ kind: "flame", x: r.x, y: r.y,
      vx: -Math.cos(r.heading) * 90, vy: -Math.sin(r.heading) * 90,
      born: now, life: 0.3, size: 10 + Math.random() * 7 });
    for (const kart of karts) {
      if (kart === r.owner || kart.finished) continue;
      if (Math.hypot(kart.x - r.x, kart.y - r.y) < 40) {
        if (hitKart(kart, now)) events.push({ type: "hit", kart, by: "rocket" });
        rockets.splice(i, 1);
        break;
      }
    }
  }
}

// Floating rainbow item box with a question mark, bobbing and spinning so it
// reads instantly as "drive through me".
export function drawItemBox(ctx, box, now) {
  if (!box.active) return;
  const bob = Math.sin(now * 3.2 + box.spin) * 5;
  const hue = (now * 160 + box.spin * 40) % 360;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = "rgba(0,30,20,0.30)";
  ctx.beginPath(); ctx.ellipse(3, 22 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(now * 2.4 + box.spin) * 0.35);
  const grad = ctx.createLinearGradient(-20, -20, 20, 20);
  grad.addColorStop(0, `hsl(${hue} 95% 68%)`);
  grad.addColorStop(1, `hsl(${(hue + 90) % 360} 95% 52%)`);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(-20, -20, 40, 40, 9); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = "900 28px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
  ctx.fillText("?", 0, 2);
  ctx.restore();
}

export function drawHazard(ctx, hazard, now) {
  ctx.save(); ctx.translate(hazard.x, hazard.y);
  ctx.fillStyle = "rgba(0,30,20,0.28)";
  ctx.beginPath(); ctx.ellipse(2, 5, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (hazard.kind === "banana") {
    // Hand-drawn peel: three yellow skins curling out from a brown stem,
    // readable at any size without depending on emoji fonts.
    ctx.rotate(Math.sin(hazard.born * 7) * 0.6);
    ctx.fillStyle = "#ffd93b"; ctx.strokeStyle = "#c9930a"; ctx.lineWidth = 2;
    for (const a of [-0.9, 0, 0.9]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 2); ctx.quadraticCurveTo(-7, -14, -3, -26);
      ctx.quadraticCurveTo(4, -14, 5, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#8a5a33"; ctx.beginPath(); ctx.arc(0, 4, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = "rgba(18,22,34,0.92)";
    ctx.beginPath(); ctx.ellipse(0, 0, 25, 16, hazard.born, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `hsl(${(now * 90) % 360} 80% 70%)`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 10, hazard.born, 0.4, 2.6); ctx.stroke();
  }
  ctx.restore();
}

export function drawRocket(ctx, rocket, now) {
  ctx.save(); ctx.translate(rocket.x, rocket.y); ctx.rotate(rocket.heading);
  ctx.fillStyle = "rgba(0,30,20,0.3)";
  ctx.beginPath(); ctx.ellipse(2, 9, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8edf5"; ctx.beginPath(); ctx.roundRect(-20, -9, 38, 18, 8); ctx.fill();
  ctx.fillStyle = "#e23b3b";
  ctx.beginPath(); ctx.moveTo(18, -9); ctx.lineTo(32, 0); ctx.lineTo(18, 9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-30, -18); ctx.lineTo(-12, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(-30, 18); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2ea6ff"; ctx.beginPath(); ctx.arc(6, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${35 + Math.sin(now * 40) * 12} 100% 58%)`;
  ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-38 - Math.random() * 10, 0); ctx.lineTo(-20, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
