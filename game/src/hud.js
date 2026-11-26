// AERIS HUD: the lit instruments — speed, altitude, heading, throttle, fuel, score, rings and
// timer — plus an attitude indicator, a compass strip, warnings and centre messages.
import { terrainHeight } from './terrain.js';

const KT = 1.94384;
const FT = 3.28084;

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

export function createHud(doc) {
  const el = (id) => doc.getElementById(id);
  const hud = el('hud');
  const speedEl = el('hud-speed');
  const altEl = el('hud-alt');
  const aglEl = el('hud-agl');
  const hdgEl = el('hud-hdg');
  const thrFill = el('throttle-fill');
  const thrText = el('throttle-text');
  const fuelFill = el('fuel-fill');
  const fuelText = el('fuel-text');
  const scoreEl = el('hud-score');
  const ringsEl = el('hud-rings');
  const timeEl = el('hud-time');
  const warnEl = el('warn');
  const msgEl = el('message');
  const attCanvas = el('attitude');
  const attCtx = attCanvas.getContext('2d');
  const compCanvas = el('compass');
  const compCtx = compCanvas.getContext('2d');
  let msgTimer = null;
  let warnTimer = 0;

  function drawAttitude(pitch, bank) {
    const w = attCanvas.width;
    const h = attCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    attCtx.clearRect(0, 0, w, h);
    attCtx.save();
    attCtx.beginPath();
    attCtx.arc(cx, cy, 52, 0, Math.PI * 2);
    attCtx.clip();
    attCtx.translate(cx, cy);
    attCtx.rotate(-bank);
    const pitchPx = Math.max(-40, Math.min(40, pitch * 90));
    attCtx.translate(0, pitchPx);
    attCtx.fillStyle = '#2f7fc4';
    attCtx.fillRect(-60, -60, 120, 60);
    attCtx.fillStyle = '#8a6a3a';
    attCtx.fillRect(-60, 0, 120, 60);
    attCtx.strokeStyle = '#f5f2e8';
    attCtx.lineWidth = 2;
    attCtx.beginPath();
    attCtx.moveTo(-60, 0);
    attCtx.lineTo(60, 0);
    attCtx.stroke();
    attCtx.restore();
    // Fixed wings marker.
    attCtx.strokeStyle = '#ffd166';
    attCtx.lineWidth = 3;
    attCtx.beginPath();
    attCtx.moveTo(cx - 34, cy);
    attCtx.lineTo(cx - 10, cy);
    attCtx.moveTo(cx + 10, cy);
    attCtx.lineTo(cx + 34, cy);
    attCtx.moveTo(cx, cy - 8);
    attCtx.lineTo(cx, cy + 4);
    attCtx.stroke();
    attCtx.strokeStyle = 'rgba(245,242,232,0.5)';
    attCtx.lineWidth = 1.5;
    attCtx.beginPath();
    attCtx.arc(cx, cy, 52, 0, Math.PI * 2);
    attCtx.stroke();
  }

  function drawCompass(headingDeg) {
    const w = compCanvas.width;
    const h = compCanvas.height;
    compCtx.clearRect(0, 0, w, h);
    compCtx.fillStyle = 'rgba(10,14,18,0.72)';
    compCtx.fillRect(0, 0, w, h);
    const pxPerDeg = 2.4;
    const centre = w / 2;
    compCtx.font = 'bold 13px sans-serif';
    compCtx.textAlign = 'center';
    compCtx.textBaseline = 'middle';
    for (let d = -60; d <= 60; d += 5) {
      let deg = Math.round(headingDeg + d);
      deg = ((deg % 360) + 360) % 360;
      const x = centre + d * pxPerDeg;
      const major = deg % 30 === 0;
      compCtx.strokeStyle = major ? '#ffd166' : 'rgba(245,242,232,0.55)';
      compCtx.lineWidth = major ? 2 : 1;
      compCtx.beginPath();
      compCtx.moveTo(x, h - 8);
      compCtx.lineTo(x, h - (major ? 20 : 14));
      compCtx.stroke();
      if (major) {
        const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg);
        compCtx.fillStyle = '#f5f2e8';
        compCtx.fillText(label, x, 11);
      }
    }
    compCtx.fillStyle = '#ff7a1a';
    compCtx.beginPath();
    compCtx.moveTo(centre - 6, 0);
    compCtx.lineTo(centre + 6, 0);
    compCtx.lineTo(centre, 7);
    compCtx.closePath();
    compCtx.fill();
  }

  return {
    setVisible(v) {
      hud.style.display = v ? 'block' : 'none';
    },
    /** Update every instrument from the flight state and mission state. */
    update(state, mission, elapsed) {
      const agl = Math.max(0, state.y - terrainHeight(state.x, state.z));
      const altFt = Math.round(state.y * FT);
      const aglFt = Math.round(agl * FT);
      const speedKt = Math.round(state.speed * KT);
      const headingDeg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
      speedEl.textContent = String(speedKt);
      altEl.textContent = String(altFt);
      aglEl.textContent = `AGL ${aglFt} FT`;
      hdgEl.textContent = String(Math.round(headingDeg)).padStart(3, '0');
      thrFill.style.width = `${Math.round(state.throttle * 100)}%`;
      thrText.textContent = `THR ${Math.round(state.throttle * 100)}%`;
      fuelFill.style.width = `${Math.round(state.fuel)}%`;
      fuelFill.classList.toggle('low', state.fuel < 20);
      fuelText.textContent = `FUEL ${Math.round(state.fuel)}%`;
      scoreEl.textContent = String(mission.score);
      ringsEl.textContent = `${mission.ringsHit}/${mission.ringTotal}`;
      if (mission.parSeconds > 0) {
        timeEl.textContent = formatTime(mission.parSeconds - elapsed);
        timeEl.classList.toggle('over', elapsed > mission.parSeconds);
      } else {
        timeEl.textContent = formatTime(elapsed);
      }
      drawAttitude(state.pitch, state.bank);
      drawCompass(headingDeg);
    },
    /** Flash a warning line (e.g. LOW FUEL, STALL, PULL UP). Empty string clears it. */
    warn(text) {
      if (text) {
        warnEl.textContent = text;
        warnEl.style.display = 'block';
        warnTimer = 0;
      } else {
        warnEl.style.display = 'none';
      }
    },
    warnTick(dt) {
      if (warnEl.style.display !== 'block') return;
      warnTimer += dt;
      warnEl.style.opacity = Math.floor(warnTimer * 3) % 2 === 0 ? '1' : '0.25';
    },
    /** A centre-screen message that fades after `ms`. */
    message(text, ms = 2600) {
      msgEl.textContent = text;
      msgEl.style.display = 'block';
      msgEl.style.opacity = '1';
      if (msgTimer) clearTimeout(msgTimer);
      msgTimer = setTimeout(() => {
        msgEl.style.opacity = '0';
        setTimeout(() => {
          msgEl.style.display = 'none';
        }, 400);
      }, ms);
    },
  };
}
