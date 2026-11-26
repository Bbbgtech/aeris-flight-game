// AERIS flight model: arcade handling with real discipline — throttle sets the target speed,
// bank turns the plane, pitch trades speed for height, the wing stalls below flying speed,
// fuel drains, and the ground is unforgiving unless the landing is gentle and on the runway.
import { PHYSICS, RUNWAY } from './config.js';
import { terrainHeight, onRunway } from './terrain.js';

const DEG = Math.PI / 180;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** Fresh flight state for a new sortie. */
export function freshState(start) {
  return {
    x: start.x,
    y: start.y,
    z: start.z,
    heading: start.heading,
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    fuel: start.fuel,
    damage: 0,
    verticalSpeed: 0,
    onGround: true,
    landed: false,
    crashed: false,
    engineOn: true,
  };
}

/**
 * Advance the flight state by dt seconds. `ctl` carries the pilot's inputs:
 * { pitch: -1..1 (pull up positive), roll: -1..1 (right positive),
 *   throttle: -1..1 (change per second), yaw: -1..1 }.
 * Returns an event string ('crash' | 'landed' | 'takeoff' | 'graze' | null).
 */
export function stepFlight(state, ctl, dt) {
  if (state.crashed) return null;
  const wasOnGround = state.onGround;

  // Throttle.
  state.throttle = clamp(state.throttle + ctl.throttle * 0.55 * dt, 0, 1);
  const hasFuel = state.fuel > 0;
  state.engineOn = hasFuel;
  const targetSpeed = hasFuel ? 12 + state.throttle * (PHYSICS.maxSpeed - 12) : 0;
  const accel = state.engineOn ? PHYSICS.accel : 6;
  if (state.speed < targetSpeed) state.speed = Math.min(targetSpeed, state.speed + accel * dt);
  else state.speed = Math.max(targetSpeed, state.speed - accel * 0.6 * dt);

  // Attitude targets from the stick.
  const targetPitch = ctl.pitch * PHYSICS.maxPitchDeg * DEG;
  const targetBank = ctl.roll * PHYSICS.maxBankDeg * DEG;
  const pitchRate = state.onGround ? PHYSICS.pitchRate * 0.4 : PHYSICS.pitchRate;
  state.pitch += clamp(targetPitch - state.pitch, -pitchRate * dt, pitchRate * dt);
  state.bank += clamp(targetBank - state.bank, -PHYSICS.bankRate * dt, PHYSICS.bankRate * dt);

  // Coordinated turn: bank turns the heading, faster when slow.
  const turnRate = (PHYSICS.gravity * Math.tan(state.bank)) / Math.max(state.speed, 22);
  state.heading += turnRate * dt + ctl.yaw * 0.35 * dt;

  // Vertical motion: pitch climbs, a slow wing sinks.
  let climb = state.speed * Math.sin(state.pitch);
  if (state.speed < PHYSICS.minFlyingSpeed && !state.onGround) {
    climb -= (PHYSICS.minFlyingSpeed - state.speed) * 0.85;
  }
  // On the ground the plane only leaves it once it is fast enough and pulling up.
  if (state.onGround && (state.speed < PHYSICS.takeoffSpeed || state.pitch <= 0.02)) climb = 0;
  state.verticalSpeed = climb;

  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  state.x += fx * state.speed * dt;
  state.z += fz * state.speed * dt;
  state.y += climb * dt;

  // Fuel.
  if (state.engineOn) {
    state.fuel = Math.max(0, state.fuel - (PHYSICS.fuelIdleDrain + state.throttle * PHYSICS.fuelDrain) * dt);
  }

  // Ground.
  const ground = terrainHeight(state.x, state.z);
  const gearHeight = 1.6;
  const overRunway = onRunway(state.x, state.z, 0);
  if (state.y <= ground + gearHeight) {
    state.y = ground + gearHeight;
    const sink = -climb;
    const gentle = sink <= PHYSICS.maxLandingSink;
    const aligned = Math.abs(state.bank) <= PHYSICS.maxLandingBankDeg * DEG;
    const slowEnough = state.speed <= PHYSICS.maxLandingSpeed + 12;
    if (!state.onGround) {
      if (overRunway && gentle && aligned && slowEnough) {
        state.onGround = true;
        state.landed = true;
        state.pitch = 0;
        state.bank = 0;
        return 'landed';
      }
      if (gentle && aligned && state.speed < 40 && !overRunway) {
        // A soft field landing: survivable, but it hurts the airframe.
        state.onGround = true;
        state.damage = Math.min(100, state.damage + 25);
        state.pitch = 0;
        state.bank = 0;
        return 'graze';
      }
      state.crashed = true;
      return 'crash';
    }
    state.onGround = true;
    // Rolling on the ground: drag slows the plane, the runway refuels it.
    if (overRunway) {
      state.fuel = Math.min(PHYSICS.fuelCapacity, state.fuel + PHYSICS.refuelRate * dt);
    }
    if (state.speed < PHYSICS.takeoffSpeed) state.pitch = 0;
  } else {
    state.onGround = false;
    if (wasOnGround && state.speed >= PHYSICS.takeoffSpeed) return 'takeoff';
  }

  // World edge: turn the plane back gently instead of letting it fly off the map.
  const r = Math.hypot(state.x, state.z);
  if (r > 1950) {
    const inward = Math.atan2(-state.x, -state.z);
    let diff = inward - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += clamp(diff, -0.8 * dt, 0.8 * dt);
  }
  if (state.damage >= 100) {
    state.crashed = true;
    return 'crash';
  }
  return null;
}

/** Stall warning: true when airborne and too slow to fly properly. */
export function isStalling(state) {
  return !state.onGround && state.speed < PHYSICS.stallSpeed;
}

/** Low-fuel warning threshold. */
export function isLowFuel(state) {
  return state.fuel < 20;
}
