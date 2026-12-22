// hud.js: race interface. One job: position, lap counter, timer, standings,
// minimap, item slot, speedometer and big center banners, all on the canvas.

import { SAMPLES, TOTAL_LAPS } from "./track.js";
import { ITEM_INFO } from "./items.js";
import { forwardSpeed } from "./karts.js";

export function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, "0")}.${tenth}`;
}

function panel(ctx, x, y, w, h, fill = "rgba(5,42,64,0.78)") {
  ctx.save();
  ctx.fillStyle = fill; ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawPositionAndLap(ctx, state, player) {
  panel(ctx, 18, 16, 196, 108);
  ctx.save(); ctx.textAlign = "left";
  ctx.fillStyle = "#ffd93b"; ctx.font = "900 italic 58px 'Trebuchet MS', sans-serif";
  ctx.fillText(`${player.position}`, 34, 76);
  const digitWidth = ctx.measureText(`${player.position}`).width;
  ctx.font = "900 24px 'Trebuchet MS', sans-serif"; ctx.fillStyle = "#fff";
  const suffix = ["st", "nd", "rd"][player.position - 1] || "th";
  ctx.fillText(suffix, 40 + digitWidth, 76);
  ctx.font = "800 19px 'Trebuchet MS', sans-serif"; ctx.fillStyle = "#7df0d4";
  ctx.fillText(`of ${state.karts.length}`, 118, 76);
  ctx.fillStyle = "#fff"; ctx.font = "900 25px 'Trebuchet MS', sans-serif";
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 110);
  ctx.restore();
}

function drawTimerAndStandings(ctx, state, width) {
  panel(ctx, width - 214, 16, 196, 52);
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = "#fff"; ctx.font = "900 30px 'Trebuchet MS', sans-serif";
  ctx.fillText(formatRaceTime(state.raceTime), width - 116, 52);
  ctx.restore();
  panel(ctx, width - 214, 78, 196, 178);
  ctx.save(); ctx.font = "800 17px 'Trebuchet MS', sans-serif";
  const ordered = [...state.karts].sort((a, b) => a.position - b.position);
  ordered.forEach((kart, i) => {
    const y = 106 + i * 20;
    ctx.fillStyle = kart.isPlayer ? "#ffd93b" : "rgba(255,255,255,0.92)";
    ctx.textAlign = "left"; ctx.fillText(`${kart.position}.`, width - 198, y);
    ctx.fillStyle = kart.body; ctx.beginPath();
    ctx.arc(width - 162, y - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? "#ffd93b" : "rgba(255,255,255,0.92)";
    ctx.fillText(kart.isPlayer ? "YOU" : kart.name, width - 148, y);
    ctx.textAlign = "right";
    ctx.fillText(kart.finished ? "FIN" : `L${Math.min(kart.lap, TOTAL_LAPS)}`, width - 30, y);
  });
  ctx.restore();
}

function drawMinimap(ctx, state, height) {
  const w = 218, h = 168, x = 18, y = height - h - 16;
  panel(ctx, x, y, w, h, "rgba(5,42,64,0.66)");
  const scaleX = (w - 26) / 2300, scaleY = (h - 26) / 1750, scale = Math.min(scaleX, scaleY);
  const px = (wx) => x + w / 2 + wx * scale, py = (wy) => y + h / 2 + wy * scale;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 7; ctx.lineJoin = "round";
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i === 0 ? ctx.moveTo(px(s.x), py(s.y)) : ctx.lineTo(px(s.x), py(s.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = "#3d4450"; ctx.lineWidth = 4; ctx.stroke();
  // Start tick on the minimap.
  ctx.fillStyle = "#ffd93b"; ctx.fillRect(px(SAMPLES[0].x) - 3, py(SAMPLES[0].y) - 8, 6, 16);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.body; ctx.strokeStyle = kart.isPlayer ? "#ffd93b" : "#fff";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 7 : 5.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "800 12px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left"; ctx.fillText("TIKI ISLAND", x + 12, y + 20);
  ctx.restore();
}

function drawItemSlotAndSpeed(ctx, state, player, width, height) {
  const x = width - 132, y = height - 150;
  panel(ctx, x, y, 114, 132, player.item ? "rgba(90,50,0,0.85)" : "rgba(5,42,64,0.78)");
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.fillText("ITEM  [SPACE]", x + 57, y + 24);
  if (player.item) {
    const info = ITEM_INFO[player.item];
    ctx.font = "52px serif"; ctx.fillText(info.icon, x + 57, y + 82);
    ctx.fillStyle = info.color; ctx.font = "900 16px 'Trebuchet MS', sans-serif";
    ctx.fillText(info.label, x + 57, y + 112);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.font = "900 44px 'Trebuchet MS', sans-serif";
    ctx.fillText("?", x + 57, y + 84);
    ctx.font = "800 14px 'Trebuchet MS', sans-serif";
    ctx.fillText("grab a box", x + 57, y + 112);
  }
  ctx.restore();

  // Speedometer arc, bottom center-right.
  const kmh = Math.round(Math.abs(forwardSpeed(player)) * 0.42);
  panel(ctx, width - 292, height - 86, 142, 68);
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = state.now < player.boostUntil ? "#ffd93b" : "#fff";
  ctx.font = "900 italic 38px 'Trebuchet MS', sans-serif";
  ctx.fillText(`${kmh}`, width - 236, height - 34);
  ctx.font = "800 14px 'Trebuchet MS', sans-serif"; ctx.fillStyle = "#7df0d4";
  ctx.fillText("km/h", width - 182, height - 34);
  if (player.drifting) {
    ctx.fillStyle = player.driftCharge > 1.25 ? "#ff8a3d" : player.driftCharge > 0.55 ? "#6edcff" : "#fff";
    ctx.font = "900 15px 'Trebuchet MS', sans-serif";
    ctx.fillText(player.driftCharge > 0.55 ? "MINI-TURBO READY!" : "DRIFTING...", width - 221, height - 96);
  }
  ctx.restore();
}

function drawBanner(ctx, state, width, height) {
  if (!state.banner || state.now > state.banner.until) return;
  const remain = state.banner.until - state.now;
  const scale = remain > state.banner.duration - 0.18 ? 1.35 : 1;
  ctx.save(); ctx.textAlign = "center";
  ctx.translate(width / 2, height * 0.30); ctx.scale(scale, scale);
  ctx.font = "900 italic 84px 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 12; ctx.strokeStyle = "rgba(6,44,66,0.9)";
  ctx.strokeText(state.banner.text, 0, 0);
  ctx.fillStyle = state.banner.color || "#ffd93b";
  ctx.fillText(state.banner.text, 0, 0);
  if (state.banner.sub) {
    ctx.font = "800 26px 'Trebuchet MS', sans-serif";
    ctx.lineWidth = 7; ctx.strokeText(state.banner.sub, 0, 44);
    ctx.fillStyle = "#fff"; ctx.fillText(state.banner.sub, 0, 44);
  }
  ctx.restore();
}

export function drawHud(ctx, state, width, height) {
  const player = state.karts.find((k) => k.isPlayer);
  drawPositionAndLap(ctx, state, player);
  drawTimerAndStandings(ctx, state, width);
  drawMinimap(ctx, state, height);
  drawItemSlotAndSpeed(ctx, state, player, width, height);
  drawBanner(ctx, state, width, height);
  if (state.message && state.now < state.message.until) {
    ctx.save(); ctx.textAlign = "center";
    ctx.font = "900 24px 'Trebuchet MS', sans-serif";
    const w = ctx.measureText(state.message.text).width + 36;
    panel(ctx, width / 2 - w / 2, height - 64, w, 44, "rgba(5,42,64,0.85)");
    ctx.fillStyle = "#fff"; ctx.fillText(state.message.text, width / 2, height - 34);
    ctx.restore();
  }
}
