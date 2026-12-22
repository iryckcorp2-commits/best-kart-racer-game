// ai.js: rival drivers. One job: turn each AI kart toward a racing line,
// brake for corners, drift the fast ones, dodge nothing, use items, and
// rubber-band gently so the pack stays a race instead of a parade.

import { SAMPLE_COUNT, pointOnTrack, sampleAt } from "./track.js";
import { forwardSpeed } from "./karts.js";

function angleGap(a, b) {
  return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

// Returns a drive input for one AI kart. playerProgress drives rubber-banding:
// rivals far behind get a little pace, runaway leaders ease off a touch.
export function aiDriveInput(kart, now, playerProgress) {
  const speed = forwardSpeed(kart);
  // Lane wanders slowly so rivals do not stack into a single-file train.
  kart.laneOffset += Math.sin(now * 0.35 + kart.wobble) * 0.55;
  kart.laneOffset = Math.max(-62, Math.min(62, kart.laneOffset));

  const lookAhead = 16 + Math.abs(speed) * 0.055;
  const target = pointOnTrack(kart.sampleIndex + lookAhead, kart.laneOffset);
  const wantHeading = Math.atan2(target.y - kart.y, target.x - kart.x);
  const gap = angleGap(wantHeading, kart.heading);
  const steer = Math.max(-1, Math.min(1, gap * 2.4));

  // Corner speed from how much the road bends just ahead.
  const bend = sampleAt(kart.sampleIndex + 30).curve + sampleAt(kart.sampleIndex + 55).curve;
  let targetSpeed = 478 * kart.skill - Math.min(215, bend * 330);
  const behind = playerProgress - kart.progress;
  if (behind > 260) targetSpeed += Math.min(46, (behind - 260) * 0.05);
  if (behind < -420) targetSpeed -= Math.min(34, (-behind - 420) * 0.04);
  if (now < kart.starUntil) targetSpeed = 640;

  const throttle = speed < targetSpeed ? 1 : speed > targetSpeed + 55 ? -0.7 : 0.25;
  // Drift long fast corners, which also charges their mini-turbo.
  const drift = Math.abs(gap) > 0.42 && speed > 300 && bend > 0.34;
  return { throttle, steer, drift };
}

// AI spends items after a human-ish delay, rockets only with someone ahead.
export function aiWantsItemUse(kart, now, karts) {
  if (!kart.item || now < kart.itemCooldownUntil || kart.finished) return false;
  if (kart.item === "rocket" && kart.position === 1) return false;
  if ((kart.item === "banana" || kart.item === "oil") && kart.position === karts.length) return false;
  return Math.random() < 0.012;
}

export function armAiItemTimer(kart, now) {
  kart.itemCooldownUntil = now + 1.2 + Math.random() * 2.4;
}

export { SAMPLE_COUNT };
