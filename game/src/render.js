// AERIS render: the Three.js renderer, the chase camera that never fights the pilot, and the
// per-frame placement of the aircraft and the rings.
import * as THREE from 'three';
import { buildWorld, buildRings } from './terrain.js';
import { buildAircraft, updateAircraft } from './aircraft.js';
import { RINGS } from './config.js';
import { nextRingIndex } from './missions.js';

const DEG = Math.PI / 180;

export function createRender(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 9000);
  const world = buildWorld(scene);
  const ringMeshes = buildRings(scene);
  const aircraft = buildAircraft();
  scene.add(aircraft);

  // Chase camera state: smoothed position and look-at, so the view never snaps.
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let firstFrame = true;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    /** Colour the rings: next ring amber and pulsing, flown rings green, later rings dim. */
    updateRings(mission, time) {
      const next = nextRingIndex(mission);
      ringMeshes.forEach((group, i) => {
        const torus = group.userData.torus;
        const plate = group.userData.plate;
        const flown = mission.ringMode === 'first-last'
          ? (i === 0 && mission.ringsHit >= 1) || (i === RINGS.length - 1 && mission.ringsHit >= 2)
          : i < mission.nextRing;
        if (flown) {
          torus.material.color.setHex(0x35c759);
          plate.visible = false;
        } else if (i === next) {
          torus.material.color.setHex(0xff7a1a);
          torus.scale.setScalar(1 + 0.06 * Math.sin(time * 5));
          plate.visible = true;
        } else {
          torus.material.color.setHex(0x8a94a6);
          torus.scale.setScalar(1);
          plate.visible = i === next;
        }
      });
    },
    /** Place the aircraft and chase camera from the flight state. */
    frame(state, dt, time) {
      world.update(dt);
      aircraft.position.set(state.x, state.y, state.z);
      aircraft.rotation.set(0, 0, 0);
      aircraft.rotateY(state.heading);
      aircraft.rotateX(-state.pitch);
      aircraft.rotateZ(-state.bank);
      updateAircraft(aircraft, dt, state.throttle, state.speed);

      // Chase camera: behind and above the plane, in the plane's own frame.
      const back = 15 + state.speed * 0.09;
      const up = 4.5 + state.speed * 0.012;
      const fx = Math.sin(state.heading);
      const fz = Math.cos(state.heading);
      const desired = new THREE.Vector3(state.x - fx * back, state.y + up, state.z - fz * back);
      // Keep the camera out of the ground.
      if (desired.y < 4) desired.y = 4;
      if (firstFrame) {
        camPos.copy(desired);
        camTarget.copy(aircraft.position);
        firstFrame = false;
      } else {
        const k = 1 - Math.exp(-dt * 7);
        camPos.lerp(desired, k);
        camTarget.lerp(aircraft.position, 1 - Math.exp(-dt * 12));
      }
      camera.position.copy(camPos);
      lookAt.copy(camTarget);
      lookAt.x += fx * 22;
      lookAt.z += fz * 22;
      lookAt.y += state.speed * Math.sin(state.pitch) * 0.4;
      camera.lookAt(lookAt);
      // Speed widens the view a little.
      const targetFov = 62 + Math.min(14, state.speed * 0.12);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
    },
    /** Render one frame for a staged pose (screenshots): no smoothing, camera set at once. */
    frameOnce(state) {
      world.update(0);
      aircraft.position.set(state.x, state.y, state.z);
      aircraft.rotation.set(0, 0, 0);
      aircraft.rotateY(state.heading);
      aircraft.rotateX(-state.pitch);
      aircraft.rotateZ(-state.bank);
      const back = 15 + state.speed * 0.09;
      const up = 4.5 + state.speed * 0.012;
      const fx = Math.sin(state.heading);
      const fz = Math.cos(state.heading);
      camera.position.set(state.x - fx * back, Math.max(4, state.y + up), state.z - fz * back);
      lookAt.set(state.x + fx * 22, state.y, state.z + fz * 22);
      camera.lookAt(lookAt);
      camera.fov = 62 + Math.min(14, state.speed * 0.12);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    /** Title screen: the plane stays parked while the camera circles it slowly. */
    titleFrame(state, time) {
      world.update(0.016);
      aircraft.position.set(state.x, state.y, state.z);
      aircraft.rotation.set(0, 0, 0);
      aircraft.rotateY(state.heading);
      updateAircraft(aircraft, 0.016, 0, 0);
      const a = time * 0.06;
      const radius = 42;
      camera.position.set(
        state.x + Math.sin(a) * radius,
        state.y + 12 + Math.sin(time * 0.11) * 2,
        state.z + Math.cos(a) * radius,
      );
      lookAt.set(state.x, state.y + 2, state.z);
      camera.lookAt(lookAt);
      camera.fov = 58;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
