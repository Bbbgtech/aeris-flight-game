// AERIS screenshot poses: deterministic staged scenes behind ?shot=start|play|town|land.
// Each pose places the plane, the mission and the camera exactly, from the seeded world, so
// the same URL always renders the same frame.
import { START_STATE, RINGS } from './config.js';
import { freshMission } from './missions.js';

/**
 * Stage a shot and return { state, mission, screen, elapsed } for main.js to render.
 * `screen` is 'title' for the title shot and 'play' for the in-flight shots.
 */
export function stageShot(name) {
  const mission = freshMission('ring-run');
  if (name === 'start') {
    const state = {
      ...START_STATE,
      x: START_STATE.x,
      y: 1.6,
      z: START_STATE.z,
      heading: 0,
      pitch: 0,
      bank: 0,
      speed: 0,
      throttle: 0,
      fuel: 100,
      damage: 0,
      verticalSpeed: 0,
      onGround: true,
      landed: false,
      crashed: false,
      engineOn: false,
    };
    return { state, mission, screen: 'title', elapsed: 0 };
  }
  if (name === 'town') {
    // Low pass over Marlow and the river, ring 4 ahead over the town.
    const state = {
      x: -180, y: 95, z: 620,
      heading: 3.86, // heading west-northwest toward the town and ring 4
      pitch: 0.02, bank: -0.18,
      speed: 62, throttle: 0.72, fuel: 71, damage: 0,
      verticalSpeed: 0, onGround: false, landed: false, crashed: false, engineOn: true,
    };
    mission.ringsHit = 3;
    mission.nextRing = 3;
    mission.score = 300;
    return { state, mission, screen: 'play', elapsed: 74 };
  }
  if (name === 'land') {
    // Final approach: on the glide path to the runway, gear down, ring 8 flown.
    const state = {
      x: 480, y: 42, z: -1420,
      heading: 0,
      pitch: -0.06, bank: 0,
      speed: 38, throttle: 0.28, fuel: 34, damage: 0,
      verticalSpeed: -2.3, onGround: false, landed: false, crashed: false, engineOn: true,
    };
    mission.ringsHit = 8;
    mission.nextRing = 8;
    mission.score = 950;
    mission.complete = true;
    return { state, mission, screen: 'play', elapsed: 168 };
  }
  // 'play' (default): climbing out over the runway, ring 1 ahead, the strip below.
  const ring = RINGS[0];
  const state = {
    x: ring.x,
    y: 62,
    z: ring.z - 370,
    heading: 0,
    pitch: 0.06, bank: 0.12,
    speed: 55, throttle: 0.85, fuel: 88, damage: 0,
    verticalSpeed: 3, onGround: false, landed: false, crashed: false, engineOn: true,
  };
  mission.ringsHit = 0;
  mission.nextRing = 0;
  mission.score = 0;
  return { state, mission, screen: 'play', elapsed: 12 };
}
