// AERIS configuration: one place for the world layout, the ring course, the missions and the
// flight-model constants. Everything the other modules need to agree on lives here.
export const WORLD = {
  size: 4000,
  half: 2000,
  seed: 7,
};

export const RUNWAY = {
  x: 480,
  z: -650,
  length: 700,
  width: 44,
  // The runway runs along the z axis; landing heading is +z (north).
  heading: 0,
};

export const TOWN = { x: -420, z: 350, name: 'Marlow' };

/** The river winds north-south through the valley; x is a function of z. */
export function riverX(z) {
  return 260 * Math.sin(z * 0.0011) + 120 * Math.sin(z * 0.0027 + 1.7);
}

/** The ring course: a loop out of the runway, over the river, the town and the western
 *  mountains, and back to a landing approach from the south. */
export const RINGS = [
  { x: 480, y: 90, z: -550 },
  { x: 330, y: 120, z: -80 },
  { x: 80, y: 150, z: 380 },
  { x: -420, y: 110, z: 350 },
  { x: -760, y: 180, z: -20 },
  { x: -520, y: 200, z: -520 },
  { x: -40, y: 140, z: -820 },
  { x: 480, y: 90, z: -1150 },
];

export const RING_RADIUS = 18;

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    blurb: 'Fly all 8 rings in order against the clock, then bring her home to the runway.',
    parSeconds: 180,
    ringPoints: 100,
    landingPoints: 250,
  },
  {
    id: 'landing',
    name: 'River Landing',
    blurb: 'Take off, climb out over the river, and land on the runway. Gentle wins.',
    parSeconds: 150,
    ringPoints: 100,
    landingPoints: 400,
  },
  {
    id: 'free',
    name: 'Free Flight',
    blurb: 'No clock, no pressure. Explore the valley, thread the rings, mind the fuel.',
    parSeconds: 0,
    ringPoints: 100,
    landingPoints: 250,
  },
];

export const PHYSICS = {
  maxSpeed: 92, // m/s at full throttle
  minFlyingSpeed: 26, // below this the wing stops flying and the plane sinks
  stallSpeed: 32, // warning below this
  cruiseSpeed: 55,
  accel: 14, // m/s^2 toward the throttle target speed
  maxPitchDeg: 26,
  maxBankDeg: 62,
  pitchRate: 1.9, // rad/s toward the target pitch
  bankRate: 2.4, // rad/s toward the target bank
  gravity: 9.81,
  fuelDrain: 0.42, // % per second at full throttle
  fuelIdleDrain: 0.06,
  refuelRate: 25, // % per second on the runway
  fuelCapacity: 100,
  takeoffSpeed: 30,
  maxLandingSink: 4.5, // m/s vertical speed allowed for a good landing
  maxLandingBankDeg: 15,
  maxLandingSpeed: 55,
};

export const START_STATE = {
  x: RUNWAY.x,
  y: 1.6, // resting on the gear: ground (0) + gear height
  z: RUNWAY.z - RUNWAY.length / 2 + 60,
  heading: 0, // +z, straight down the runway
  pitch: 0,
  bank: 0,
  speed: 0,
  throttle: 0,
  fuel: 100,
  damage: 0,
};
