// main.js: race director. One job: game state, input, camera, countdown,
// laps, positions, finish, menus and the deterministic screenshot scenes.

import { SAMPLE_COUNT, TOTAL_LAPS, BOOST_PADS, makeItemBoxes, makeScenery, pointOnTrack } from "./track.js";
import { RACER_ROSTER, makeKart, driveKart, bumpKarts, forwardSpeed } from "./karts.js";
import { updateItemBoxes, useItem, updateHazards, updateRockets, ITEM_INFO } from "./items.js";
import { aiDriveInput, aiWantsItemUse, armAiItemTimer } from "./ai.js";
import { drawWorld } from "./render.js";
import { drawHud, formatRaceTime } from "./hud.js";
import { KartAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const menuEl = document.getElementById("menu");
const pauseEl = document.getElementById("pause");
const finishEl = document.getElementById("finish");
const resultsEl = document.getElementById("results");
const audio = new KartAudio();
const keys = new Set();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

let width = 1280, height = 720;
function resizeCanvas() {
  width = window.innerWidth; height = window.innerHeight;
  canvas.width = width; canvas.height = height;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function freshRaceState() {
  // Player starts last on the grid; rivals fill slots ahead in roster order.
  const karts = RACER_ROSTER.map((entry, i) =>
    makeKart(entry, entry.isPlayer ? 7 : i - 1));
  return {
    phase: "menu", now: 0, raceTime: 0, countdownEnd: 0, lastCount: 4,
    karts, itemBoxes: makeItemBoxes(), hazards: [], rockets: [], particles: [],
    scenery: makeScenery(), banner: null, message: null, finishShownAt: 0,
  };
}

let state = freshRaceState();
const camera = { x: 0, y: -560, zoom: 0.8 };
const player = () => state.karts.find((k) => k.isPlayer);

function showBanner(text, sub, duration = 1.6, color = "#ffd93b") {
  state.banner = { text, sub, until: state.now + duration, duration, color };
}
function showMessage(text, duration = 2.2) {
  state.message = { text, until: state.now + duration };
}

function startRace() {
  const keepScenery = state.scenery;
  state = freshRaceState();
  state.scenery = keepScenery;
  state.phase = "countdown";
  state.countdownEnd = state.now + 3.4;
  menuEl.classList.add("hidden");
  pauseEl.classList.add("hidden");
  finishEl.classList.add("hidden");
  audio.ensureStarted();
}

function updatePositions() {
  const ordered = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ordered.forEach((kart, i) => { kart.position = i + 1; });
}

function checkLapsAndFinish(kart) {
  const lap = Math.floor(kart.progress / SAMPLE_COUNT) + 1;
  if (lap > kart.lap && lap <= TOTAL_LAPS) {
    kart.lap = lap;
    if (kart.isPlayer) {
      if (lap === TOTAL_LAPS) { showBanner("FINAL LAP!", "Bring it home!", 1.8, "#ff8a3d"); audio.lapJingle(); }
      else { showBanner(`LAP ${lap}/${TOTAL_LAPS}`, "", 1.4); audio.lapJingle(); }
    }
  }
  if (!kart.finished && kart.progress >= TOTAL_LAPS * SAMPLE_COUNT) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    kart.lap = TOTAL_LAPS;
    if (kart.isPlayer) finishRace();
    else showMessage(`${kart.name} finished ${kart.position}${["st", "nd", "rd"][kart.position - 1] || "th"}!`);
  }
}

function finishRace() {
  state.phase = "finished";
  state.finishShownAt = state.now + 1.6;
  updatePositions();
  const p = player();
  showBanner(p.position === 1 ? "YOU WIN!" : "FINISH!",
    `${p.position}${["st", "nd", "rd"][p.position - 1] || "th"} place in ${formatRaceTime(state.raceTime)}`,
    2.4, p.position === 1 ? "#ffd93b" : "#7df0d4");
  audio.fanfare();
  for (let i = 0; i < 130; i++)
    state.particles.push({ kind: "confetti",
      x: p.x + (Math.random() - 0.5) * 520, y: p.y - 160 - Math.random() * 220,
      vx: (Math.random() - 0.5) * 60, vy: 130 + Math.random() * 130,
      born: state.now, life: 2.6, size: 6 + Math.random() * 8,
      color: ["#ff5fa2", "#ffd93b", "#2ea6ff", "#37c978", "#ff7a29"][i % 5] });
}

function showResults() {
  updatePositions();
  const ordered = [...state.karts].sort((a, b) => a.position - b.position);
  const p = player();
  resultsEl.innerHTML =
    `<h2>${p.position === 1 ? "🏆 CHAMPION!" : "RACE RESULTS"}</h2><table>` +
    ordered.map((k) => `<tr class="${k.isPlayer ? "me" : ""}">
      <td class="pos">${k.position}.</td>
      <td><span class="dot" style="background:${k.body}"></span>${k.isPlayer ? "YOU" : k.name}</td>
      <td>${k.finished ? formatRaceTime(k.finishTime) : "Lap " + Math.min(k.lap, TOTAL_LAPS)}</td></tr>`).join("") +
    `</table>`;
  finishEl.classList.remove("hidden");
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === "pickup") {
      armAiItemTimer(ev.kart, state.now);
      if (ev.kart.isPlayer) {
        audio.pickup();
        showMessage(`${ITEM_INFO[ev.kart.item].icon} ${ITEM_INFO[ev.kart.item].label} ready. Space to use!`);
      }
    } else if (ev.type === "use") {
      if (ev.item === "chili" || ev.item === "star") audio.boost();
      if (ev.item === "rocket") audio.rocketLaunch();
    } else if (ev.type === "hit") {
      if (ev.kart.isPlayer) { audio.hit(); showMessage("Spun out! Shake it off, go go go!"); }
      else if (ev.kart.position <= 3) showMessage(`${ev.kart.name} spun out!`);
    }
  }
}

function playerInput() {
  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    throttle: (down("KeyW", "ArrowUp") ? 1 : 0) + (down("KeyS", "ArrowDown") ? -1 : 0),
    steer: (down("KeyD", "ArrowRight") ? 1 : 0) - (down("KeyA", "ArrowLeft") ? 1 : 0),
    drift: down("ShiftLeft", "ShiftRight"),
  };
}

function stepRace(dt) {
  const events = [];
  const p = player();
  for (const kart of state.karts) {
    let input;
    if (kart.isPlayer) input = playerInput();
    else {
      input = aiDriveInput(kart, state.now, p.progress);
      if (aiWantsItemUse(kart, state.now, state.karts))
        useItem(kart, state.karts, state.hazards, state.rockets, state.now, events);
    }
    if (state.phase === "countdown") input = { throttle: 0, steer: 0, drift: false };
    driveKart(kart, input, dt, state.now, state.particles);
    // Boost pads: free surge on corner exits, short per-kart cooldown.
    if (state.now > (kart.padCooldownUntil || 0))
      for (const pad of BOOST_PADS)
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 74) {
          kart.boostUntil = Math.max(kart.boostUntil, state.now + 0.95);
          kart.padCooldownUntil = state.now + 2.5;
          if (kart.isPlayer) { audio.boost(); showMessage("Boost pad! Wheee!"); }
        }
    if (state.phase === "racing" || state.phase === "finished") checkLapsAndFinish(kart);
  }
  for (let i = 0; i < state.karts.length; i++)
    for (let j = i + 1; j < state.karts.length; j++)
      bumpKarts(state.karts[i], state.karts[j], state.now);
  updateItemBoxes(state.itemBoxes, state.karts, state.now, events);
  updateHazards(state.hazards, state.karts, state.now, events);
  updateRockets(state.rockets, state.karts, dt, state.now, events, state.particles);
  handleEvents(events);
  updatePositions();
  state.particles = state.particles.filter((pt) => state.now - pt.born < pt.life);
  audio.setEngine(forwardSpeed(p) / 560, p.drifting);
}

function stepCountdown() {
  const remain = state.countdownEnd - state.now;
  const count = Math.ceil(remain - 0.4);
  if (count !== state.lastCount && count >= 0) {
    state.lastCount = count;
    if (count > 0) { showBanner(`${count}`, "Get ready...", 0.95, "#fff"); audio.countdownBeep(false); }
    else {
      showBanner("GO!", "Floor it!", 1.1, "#37c978"); audio.countdownBeep(true);
      state.phase = "racing";
    }
  }
}

function updateCamera(dt) {
  const p = player();
  const lead = 0.32;
  const tx = p.x + p.vx * lead, ty = p.y + p.vy * lead;
  const base = Math.max(0.60, Math.min(1.02, Math.min(width / 1220, height / 700)));
  const targetZoom = state.phase === "menu" ? 0.52 : base * (state.now < p.boostUntil ? 0.92 : 1);
  const k = Math.min(1, dt * 4.2);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2.4);
  if (state.phase === "menu") {
    camera.x = Math.cos(state.now * 0.07) * 260;
    camera.y = -120 + Math.sin(state.now * 0.07) * 200;
  }
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  if (!shotMode) {
    state.now += dt;
    if (state.phase === "countdown") { stepCountdown(); stepRace(dt); }
    else if (state.phase === "racing") { state.raceTime += dt; stepRace(dt); }
    else if (state.phase === "finished") {
      stepRace(dt);
      if (state.now >= state.finishShownAt && finishEl.classList.contains("hidden")) showResults();
    }
    updateCamera(dt);
  }
  drawWorld(ctx, state, camera, width, height);
  if (state.phase !== "menu") drawHud(ctx, state, width, height);
  requestAnimationFrame(frame);
}

// --- Deterministic screenshot scenes: real game state, frozen mid-action. ---
function placeKart(kart, index, lateral, progress, speed = 430) {
  const spot = pointOnTrack(index, lateral);
  kart.x = spot.x; kart.y = spot.y; kart.heading = spot.heading;
  kart.sampleIndex = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  kart.progress = progress;
  kart.vx = Math.cos(spot.heading) * speed;
  kart.vy = Math.sin(spot.heading) * speed;
}

function seedParticles(kind, cx, cy, count, spread, life = 0.6) {
  for (let i = 0; i < count; i++)
    state.particles.push({ kind, x: cx + (Math.random() - 0.5) * spread,
      y: cy + (Math.random() - 0.5) * spread, vx: -60, vy: 20,
      born: state.now - Math.random() * life * 0.7, life, size: 10 + Math.random() * 12,
      color: ["#ff5fa2", "#ffd93b", "#2ea6ff", "#37c978"][i % 4] });
}

function setupShotScene(name) {
  menuEl.classList.add("hidden");
  state.now = 12;
  const p = player();
  const rivals = state.karts.filter((k) => !k.isPlayer);
  if (name === "grid") {
    state.phase = "countdown"; state.raceTime = 0;
    showBanner("3", "Get ready...", 99, "#fff");
    camera.x = -190; camera.y = -640; camera.zoom = 0.78;
    p.item = null;
  } else if (name === "race") {
    state.phase = "racing"; state.raceTime = 83.4;
    const base = SAMPLE_COUNT + 292;
    placeKart(p, 292, -18, base, 470); p.lap = 2; p.item = "rocket";
    const spots = [[318, -44], [306, 40], [284, 52], [272, -52], [258, 6], [240, -40], [228, 44]];
    rivals.forEach((k, i) => { placeKart(k, spots[i][0], spots[i][1], SAMPLE_COUNT + spots[i][0]); k.lap = 2; });
    rivals[1].item = "banana";
    const bananaSpot = pointOnTrack(310, -4);
    state.hazards.push({ kind: "banana", x: bananaSpot.x, y: bananaSpot.y, born: 11, owner: rivals[0], armedAt: 0 });
    seedParticles("flame", p.x - 40, p.y + 18, 9, 46, 0.35);
    camera.x = p.x + 40; camera.y = p.y; camera.zoom = 0.94;
    showMessage("🚀 Tiki Rocket ready. Space to use!", 99);
  } else if (name === "drift") {
    state.phase = "racing"; state.raceTime = 154.2;
    const base = 2 * SAMPLE_COUNT + 462;
    placeKart(p, 462, 26, base, 500); p.lap = 3; p.item = "chili";
    p.heading += 0.55; p.drifting = true; p.driftDir = 1; p.driftCharge = 1.45; p.steerVisual = 1;
    const spots = [[486, -38], [448, -54], [436, 48], [420, -8], [404, 52], [390, -46], [374, 10]];
    rivals.forEach((k, i) => { placeKart(k, spots[i][0], spots[i][1], 2 * SAMPLE_COUNT + spots[i][0]); k.lap = 3; });
    const ahead = pointOnTrack(492, -20);
    state.rockets.push({ x: ahead.x, y: ahead.y, heading: ahead.heading, speed: 700,
                         target: rivals[0], owner: p, born: 11.4 });
    state.hazards.push({ kind: "oil", x: p.x - 190, y: p.y + 130, born: 11, owner: rivals[2], armedAt: 0 });
    seedParticles("smoke", p.x - 46, p.y + 30, 16, 90, 0.7);
    seedParticles("flame", p.x - 30, p.y + 12, 8, 40, 0.35);
    camera.x = p.x + 30; camera.y = p.y - 10; camera.zoom = 0.94;
    showBanner("MINI-TURBO!", "Release Shift to boost", 99, "#6edcff");
  } else if (name === "finish") {
    state.phase = "finished"; state.raceTime = 187.65;
    placeKart(p, 6, -14, 3 * SAMPLE_COUNT + 6, 460);
    p.lap = 3; p.finished = true; p.finishTime = 187.65; p.item = null;
    const spots = [[688, 40], [676, -46], [662, 8], [648, -52], [634, 44], [620, -10], [606, 36]];
    rivals.forEach((k, i) => { placeKart(k, spots[i][0], spots[i][1], 3 * SAMPLE_COUNT - (SAMPLE_COUNT - spots[i][0])); k.lap = 3; });
    rivals[0].finished = true; rivals[0].finishTime = 189.1;
    seedParticles("confetti", p.x, p.y - 120, 90, 560, 2.6);
    camera.x = p.x + 400; camera.y = p.y + 40; camera.zoom = 0.82;
    showBanner("YOU WIN!", "1st place in 3:07.6", 99);
    finishEl.style.background = "rgba(3,32,52,0.30)";
    showResults();
  }
  updatePositions();
  if (name === "race") { p.position = 3; }
  if (name === "drift") { p.position = 2; }
  if (name === "finish") { p.position = 1; }
}

document.getElementById("startBtn").addEventListener("click", startRace);
document.getElementById("againBtn").addEventListener("click", startRace);
document.getElementById("restartBtn").addEventListener("click", startRace);
document.getElementById("resumeBtn").addEventListener("click", () => {
  state.phase = "racing"; pauseEl.classList.add("hidden");
});
canvas.addEventListener("click", () => {
  audio.ensureStarted();
  if (state.phase === "racing") {
    const events = [];
    useItem(player(), state.karts, state.hazards, state.rockets, state.now, events);
    handleEvents(events);
  }
});

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code))
    event.preventDefault();
  audio.ensureStarted();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === "Space" && state.phase === "racing") {
    const events = [];
    useItem(player(), state.karts, state.hazards, state.rockets, state.now, events);
    handleEvents(events);
  }
  if (event.code === "KeyM") showMessage(audio.toggleMute() ? "Sound off" : "Sound on");
  if (event.code === "KeyR" && state.phase !== "menu") startRace();
  if ((event.code === "KeyP" || event.code === "Escape")) {
    if (state.phase === "racing") { state.phase = "paused"; pauseEl.classList.remove("hidden"); }
    else if (state.phase === "paused") { state.phase = "racing"; pauseEl.classList.add("hidden"); }
  }
  if (event.code === "Enter" && state.phase === "menu") startRace();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));

if (shotMode) setupShotScene(shotMode);
requestAnimationFrame(frame);
