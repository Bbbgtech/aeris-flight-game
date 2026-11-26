// AERIS main: boots the renderer, the HUD and the audio, runs the screens (title, play,
// pause, end) and the game loop, and stages the deterministic ?shot= poses for screenshots.
import { START_STATE, MISSIONS } from './config.js';
import { createRender } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { freshState, stepFlight, isStalling, isLowFuel } from './physics.js';
import { freshMission, checkRing, scoreLanding, courseDone, nextRingIndex } from './missions.js';
import { stageShot } from './shots.js';
import { terrainHeight } from './terrain.js';

const canvas = document.getElementById('scene');
const hud = createHud(document);
const audio = createAudio();
const render = createRender(canvas);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

let screen = 'title';
let state = freshState(START_STATE);
let mission = freshMission('ring-run');
let selectedMission = 'ring-run';
let elapsed = 0;
let time = 0;
let lastWarnBeep = 0;
let shot = null;

const titleEl = document.getElementById('title');
const pauseEl = document.getElementById('pause');
const endEl = document.getElementById('end');
const endTitle = document.getElementById('end-title');
const endBody = document.getElementById('end-body');
const endResume = document.getElementById('end-resume');
const endRestart = document.getElementById('end-restart');

function showOnly(el) {
  for (const panel of [titleEl, pauseEl, endEl]) panel.style.display = 'none';
  if (el) el.style.display = 'flex';
}

function startMission(id) {
  selectedMission = id;
  mission = freshMission(id);
  state = freshState(START_STATE);
  elapsed = 0;
  screen = 'play';
  showOnly(null);
  hud.setVisible(true);
  audio.start();
  hud.message(`${mission.name} — ${mission.blurb}`, 4200);
}

function endFlight(kind, detail) {
  screen = 'end';
  hud.setVisible(false);
  if (kind === 'crash') {
    audio.crash();
    endTitle.textContent = 'CRASHED';
    endTitle.className = 'bad';
    endBody.innerHTML = `The airframe is done. Rings ${mission.ringsHit}/${mission.ringTotal} · Score ${mission.score}<br>${detail || ''}`;
    endResume.style.display = 'none';
  } else {
    audio.thud();
    const done = courseDone(mission);
    endTitle.textContent = done ? 'MISSION COMPLETE' : 'LANDED';
    endTitle.className = 'good';
    endBody.innerHTML = `Touchdown on the runway. Landing +${detail} pts · Score ${mission.score}<br>${done ? 'Course flown and wheels down. Well flown, pilot.' : 'Refuelled and ready — take off again or start a new flight.'}`;
    endResume.style.display = done ? 'none' : 'inline-block';
  }
  showOnly(endEl);
}

function resumeFlight() {
  state.landed = false;
  screen = 'play';
  showOnly(null);
  hud.setVisible(true);
  hud.message('Refuelled — throttle up and take off', 3000);
}

const input = createInput(canvas, {
  onKey(code) {
    audio.start();
    if (code === 'KeyM') {
      const muted = audio.toggleMute();
      hud.message(muted ? 'Sound off' : 'Sound on', 1200);
      return;
    }
    if (screen === 'title') {
      if (code === 'Digit1') startMission('ring-run');
      if (code === 'Digit2') startMission('landing');
      if (code === 'Digit3') startMission('free');
      if (code === 'Enter') startMission(selectedMission);
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (screen === 'play') {
        screen = 'pause';
        showOnly(pauseEl);
        input.unlockPointer();
      } else if (screen === 'pause') {
        screen = 'play';
        showOnly(null);
      }
      return;
    }
    if (code === 'KeyR' && (screen === 'play' || screen === 'end' || screen === 'pause')) {
      startMission(selectedMission);
    }
  },
  onCanvasClick() {
    if (screen === 'play') input.lockPointer();
  },
  onWheel(dir) {
    if (screen !== 'play') return;
    state.throttle = Math.max(0, Math.min(1, state.throttle + dir * 0.08));
  },
});

// Title screen mission buttons.
document.querySelectorAll('[data-mission]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.start();
    audio.click();
    startMission(btn.dataset.mission);
  });
  btn.addEventListener('mouseenter', () => {
    selectedMission = btn.dataset.mission;
    document.querySelectorAll('[data-mission]').forEach((b) => b.classList.toggle('selected', b === btn));
  });
});
document.getElementById('title-start').addEventListener('click', () => startMission(selectedMission));
endResume.addEventListener('click', resumeFlight);
endRestart.addEventListener('click', () => startMission(selectedMission));
document.getElementById('pause-resume').addEventListener('click', () => {
  screen = 'play';
  showOnly(null);
});
document.getElementById('pause-restart').addEventListener('click', () => startMission(selectedMission));

function warnCheck(dt) {
  const agl = Math.max(0, state.y - terrainHeight(state.x, state.z));
  let warn = '';
  if (state.fuel <= 0) warn = 'OUT OF FUEL — GLIDE TO THE RUNWAY';
  else if (isLowFuel(state)) warn = 'LOW FUEL';
  else if (isStalling(state)) warn = 'STALL — NOSE DOWN, THROTTLE UP';
  else if (agl < 30 && state.verticalSpeed < -3 && !state.onGround) warn = 'PULL UP';
  else if (state.damage > 60) warn = 'AIRFRAME DAMAGE';
  hud.warn(warn);
  hud.warnTick(dt);
  if (warn) {
    lastWarnBeep += dt;
    if (lastWarnBeep > 1.4) {
      lastWarnBeep = 0;
      audio.warn();
    }
  } else {
    lastWarnBeep = 0;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  time += dt;

  if (shot) {
    // Screenshot pose: render the staged frame, HUD live, nothing moves.
    render.frameOnce(shot.state);
    render.updateRings(shot.mission, time);
    hud.update(shot.state, shot.mission, shot.elapsed);
    return;
  }

  if (screen === 'play') {
    elapsed += dt;
    input.refresh();
    input.decayMouse(dt);
    const ctl = input.state;
    if (ctl.brake && state.onGround) state.speed = Math.max(0, state.speed - 22 * dt);
    const event = stepFlight(state, ctl, dt);
    if (event === 'takeoff') hud.message('AIRBORNE', 1800);
    if (event === 'graze') {
      hud.message('ROUGH LANDING — AIRFRAME DAMAGED', 2600);
      audio.thud();
    }
    if (event === 'crash') {
      endFlight('crash');
    } else if (event === 'landed') {
      const points = scoreLanding(state, mission, elapsed);
      endFlight('landed', points);
    }
    const ring = checkRing(state, mission);
    if (ring) {
      audio.chime();
      hud.message(`RING ${ring.index + 1}  +${ring.points} PTS`, 2200);
      if (courseDone(mission) && mission.ringMode === 'all') {
        hud.message('COURSE COMPLETE — LAND ON THE RUNWAY', 4200);
      }
    }
    warnCheck(dt);
    audio.update(state.throttle, state.speed, state.onGround);
    hud.update(state, mission, elapsed);
    render.updateRings(mission, time);
    render.frame(state, dt, time);
  } else if (screen === 'title') {
    // The title screen circles the parked plane on the runway.
    render.titleFrame(state, time);
  } else {
    // Pause and end screens keep rendering the frozen scene behind the panel.
    render.frame(state, 0, time);
  }
}

// Screenshot mode: stage the pose, show the matching screen, render it still.
if (shotName) {
  shot = stageShot(shotName);
  if (shot.screen === 'title') {
    showOnly(titleEl);
    hud.setVisible(false);
  } else {
    showOnly(null);
    hud.setVisible(true);
    hud.update(shot.state, shot.mission, shot.elapsed);
  }
  render.frameOnce(shot.state);
  render.updateRings(shot.mission, 0);
} else {
  showOnly(titleEl);
  hud.setVisible(false);
}

// Debug hook for automated play-testing (read-only state snapshot).
window.__aeris = {
  get screen() { return screen; },
  get state() { return state; },
  get mission() { return mission; },
  get elapsed() { return elapsed; },
};

requestAnimationFrame(frame);
