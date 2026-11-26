// AERIS aircraft: a low-poly propeller plane built from Three.js primitives — fuselage,
// wings, tail, canopy, spinning propeller and navigation lights. Nothing borrowed.
import * as THREE from 'three';

/** Build the plane mesh. The group faces +z when heading is 0; main.js rotates it. */
export function buildAircraft() {
  const group = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({ color: 0xd8432e }); // vermilion red
  const cream = new THREE.MeshLambertMaterial({ color: 0xf2e8d5 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2a2e33 });
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4e8 });

  // Fuselage: a tapered cylinder along z.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.55, 7.2, 10), paint);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 0, 0.4);
  group.add(fuselage);
  // Nose cone.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.6, 10), cream);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 4.8);
  group.add(nose);
  // Tail cone.
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 8), paint);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0, -4.2);
  group.add(tail);
  // Main wing (low wing) with cream tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.28, 2.1), paint);
  wing.position.set(0, -0.25, 0.6);
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 2.1), cream);
    tip.position.set(side * 5.35, -0.25, 0.6);
    group.add(tip);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff2222 : 0x22ff66 }),
    );
    light.position.set(side * 5.95, -0.25, 0.6);
    group.add(light);
  }
  // Tailplane and fin.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.3), paint);
  tailplane.position.set(0, 0.15, -4.4);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 1.8), paint);
  fin.position.set(0, 1.0, -4.4);
  group.add(fin);
  const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 1.8), cream);
  finTip.position.set(0, 2.1, -4.4);
  group.add(finTip);
  // Canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), glass);
  canopy.scale.set(0.85, 0.75, 1.7);
  canopy.position.set(0, 0.85, 1.4);
  group.add(canopy);
  // Belly stripe.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 6.4), cream);
  stripe.position.set(0, -0.95, 0.4);
  group.add(stripe);
  // Propeller: hub + two blades, spun by update().
  const prop = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), dark);
  prop.add(hub);
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.6, 0.12), dark);
    blade.rotation.z = a;
    blade.position.set(0, 0, 0);
    prop.add(blade);
  }
  prop.position.set(0, 0, 5.7);
  group.add(prop);
  // Landing gear: two wheels and a tail wheel.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(side * 1.1, -1.0, 1.2);
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.1, -1.6, 1.2);
    group.add(wheel);
  }
  group.userData.prop = prop;
  group.traverse((child) => {
    if (child.isMesh) child.castShadow = false;
  });
  return group;
}

/** Spin the propeller with the engine; idle when the throttle is closed. */
export function updateAircraft(group, dt, throttle, speed) {
  const spin = 4 + throttle * 26 + speed * 0.25;
  group.userData.prop.rotation.z += spin * dt;
}
