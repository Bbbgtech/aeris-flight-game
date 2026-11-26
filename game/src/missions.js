// AERIS missions: Ring Run, River Landing and Free Flight. A mission tracks which rings have
// been flown, the score, the clock and whether the sortie ended in a landing or a crash.
import { RINGS, RING_RADIUS, MISSIONS } from './config.js';
import { onRunway } from './terrain.js';

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

export function getMissionDef(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

/** Fresh mission state for the chosen mission id. */
export function freshMission(id) {
  const def = getMissionDef(id);
  return {
    id: def.id,
    name: def.name,
    blurb: def.blurb,
    parSeconds: def.parSeconds,
    ringPoints: def.ringPoints,
    landingPoints: def.landingPoints,
    ringsHit: 0,
    ringTotal: RINGS.length,
    nextRing: 0,
    score: 0,
    complete: false,
    landed: false,
    crashed: false,
    endReason: '',
    // In the landing mission only rings 1 and 8 count; the rest are optional scenery.
    ringMode: def.id === 'landing' ? 'first-last' : 'all',
  };
}

/** Distance from the plane to the centre of ring `index`. */
export function ringDistance(state, index) {
  const r = RINGS[index];
  return Math.hypot(state.x - r.x, state.y - r.y, state.z - r.z);
}

/** The next ring the pilot must fly through, or null when the course is done. */
export function nextRingIndex(mission) {
  if (mission.ringMode === 'first-last') {
    if (mission.ringsHit === 0) return 0;
    if (mission.ringsHit === 1) return RINGS.length - 1;
    return null;
  }
  return mission.nextRing < RINGS.length ? mission.nextRing : null;
}

/**
 * Check the plane against the next ring. Returns 'ring' when the plane just flew through it,
 * with the points earned, else null. Rings are flown in order; a ring only counts inside its
 * radius and while the plane is moving forward through it.
 */
export function checkRing(state, mission) {
  const idx = nextRingIndex(mission);
  if (idx === null || mission.complete) return null;
  if (ringDistance(state, idx) > RING_RADIUS) return null;
  mission.ringsHit += 1;
  if (mission.ringMode === 'all') mission.nextRing += 1;
  let points = mission.ringPoints;
  if (mission.ringMode === 'all' && mission.ringsHit === RINGS.length) {
    points += 150; // course-complete bonus
    mission.complete = true;
  }
  mission.score += points;
  return { type: 'ring', index: idx, points, total: mission.score };
}

/**
 * Score a landing. Called once when the plane touches down on the runway.
 * Returns the points earned (0 when the touchdown was off the strip).
 */
export function scoreLanding(state, mission, elapsed) {
  if (!onRunway(state.x, state.z, 0)) return 0;
  let points = mission.landingPoints;
  if (mission.parSeconds > 0 && elapsed < mission.parSeconds) {
    points += Math.round((mission.parSeconds - elapsed) * 2); // time bonus
  }
  points += Math.round(state.fuel); // fuel left is worth something
  mission.score += points;
  mission.landed = true;
  return points;
}

/** True when the mission's flying goal is done and only the landing remains. */
export function courseDone(mission) {
  return mission.ringMode === 'first-last' ? mission.ringsHit >= 2 : mission.nextRing >= RINGS.length;
}

/** Heading error in degrees between the plane and the runway direction (+z). */
export function runwayAlignmentDeg(state) {
  const hdg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
  return Math.min(hdg, 360 - hdg);
}

/** Clamp helper reused by render for the ring pulse. */
export { clamp };
