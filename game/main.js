/* 星尘远航 · Starlight Salvage
   Original 2D space exploration game. No libraries, no external assets:
   all art is drawn on canvas, all sounds are synthesized with WebAudio. */
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const WORLD = 3600;                 // square world, 3600 x 3600 px
const STAR = { x: WORLD / 2, y: WORLD / 2, r: 90 };

/* ---------------- state ---------------- */
let state = 'title';                // title | playing | paused | won | lost
let time = 0;                       // mission clock (s)
let stardust = 0;
let fuelUsed = 0;
let muted = false;
let shake = 0;
let log = [];
let particles = [];
let orbs = [];
let pods = [];
let asteroids = [];
let stars = [[], [], []];           // parallax starfield layers

const ship = {
  x: STAR.x, y: STAR.y - 560, angle: -Math.PI / 2, vx: 0, vy: 0,
  fuel: 100, hull: 100, thrusting: false, invuln: 0, radius: 14,
};

/* Six sites to survey. Planets orbit the star; the station and the
   anomaly are fixed landmarks. */
const SITES = [
  { id: 0, name: '苔原星', kind: 'planet', orbit: 520,  angle: 0.6,  speed: 0.020, r: 46,
    c1: '#3fae6a', c2: '#1d5c33', reward: 10,
    desc: '绿色苔原覆盖整片大陆，探测到液态水与氧气。' },
  { id: 1, name: '锈原星', kind: 'planet', orbit: 780,  angle: 2.4,  speed: 0.014, r: 54,
    c1: '#d97b4a', c2: '#7a2f16', reward: 10,
    desc: '锈红荒漠之下埋着古老的河床，曾经有水流过。' },
  { id: 2, name: '冰晶星', kind: 'planet', orbit: 1040, angle: 4.2,  speed: 0.010, r: 40,
    c1: '#a8d8f0', c2: '#3d7ea6', reward: 10,
    desc: '整颗星球被冰层封住，冰下传出微弱的热源信号。' },
  { id: 3, name: '云海星', kind: 'planet', orbit: 1300, angle: 5.5,  speed: 0.007, r: 72,
    c1: '#e8c98a', c2: '#9a6b2f', reward: 12, rings: true,
    desc: '巨大的气态行星，环带里漂浮着金属碎片。' },
  { id: 4, name: '遗迹站', kind: 'station', x: 640, y: 620, r: 42,
    c1: '#b8c4d8', c2: '#4a5a74', reward: 12,
    desc: '废弃的旧空间站，舱门还开着，里面留着前人的航行日志。' },
  { id: 5, name: '脉冲星遗迹', kind: 'anomaly', x: 2980, y: 2900, r: 48,
    c1: '#c98af0', c2: '#5a2f8a', reward: 15,
    desc: '脉冲星残骸，规律的闪光像某种信号，又像心跳。' },
];
for (const s of SITES) { s.surveyed = false; s.progress = 0; }

const HOME = { x: STAR.x, y: STAR.y - 560, r: 60 };   // 归雁站（出发点）

/* ---------------- helpers ---------------- */
function rand(a, b) { return a + Math.random() * (b - a); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function fmtTime(s) {
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return m + ':' + String(ss).padStart(2, '0');
}
function addLog(text) {
  log.push({ t: time, text });
  if (log.length > 40) log.shift();
}
function sitePos(s) {
  if (s.kind === 'planet') {
    return { x: STAR.x + Math.cos(s.angle) * s.orbit, y: STAR.y + Math.sin(s.angle) * s.orbit };
  }
  return { x: s.x, y: s.y };
}
function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rand(20, speed);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.8), max: 0.8, color, r: rand(1.5, 3.5) });
  }
}

/* ---------------- audio (synthesized, no files) ---------------- */
let audioCtx = null;
function beep(freq, dur, type, vol) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio unavailable: play silently */ }
}
const sfxPickup = () => beep(880, 0.12, 'sine', 0.06);
const sfxSurvey = () => { beep(523, 0.15, 'triangle', 0.09); setTimeout(() => beep(784, 0.25, 'triangle', 0.09), 120); };
const sfxHit = () => beep(120, 0.25, 'sawtooth', 0.12);
const sfxWin = () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.1), i * 140)); };

/* ---------------- world setup ---------------- */
function initStars() {
  stars = [[], [], []];
  const counts = [140, 90, 50];
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < counts[l]; i++) {
      stars[l].push({ x: Math.random() * WORLD, y: Math.random() * WORLD, r: rand(0.6, 1.4 + l * 0.5), tw: Math.random() * Math.PI * 2 });
    }
  }
}
function spawnOrbs() {
  orbs = [];
  for (let i = 0; i < 42; i++) {
    orbs.push({ x: rand(200, WORLD - 200), y: rand(200, WORLD - 200), phase: Math.random() * Math.PI * 2, taken: 0 });
  }
}
function spawnPods() {
  pods = [];
  for (let i = 0; i < 8; i++) {
    pods.push({ x: rand(300, WORLD - 300), y: rand(300, WORLD - 300), phase: Math.random() * Math.PI * 2, taken: 0 });
  }
}
function spawnAsteroids() {
  asteroids = [];
  for (let i = 0; i < 24; i++) {
    let x, y;
    do { x = rand(200, WORLD - 200); y = rand(200, WORLD - 200); }
    while (dist(x, y, HOME.x, HOME.y) < 300 || dist(x, y, STAR.x, STAR.y) < 260);
    asteroids.push({ x, y, vx: rand(-25, 25), vy: rand(-25, 25), r: rand(12, 30), rot: Math.random() * Math.PI * 2, vr: rand(-0.4, 0.4) });
  }
}
function resetGame() {
  time = 0; stardust = 0; fuelUsed = 0; log = []; particles = [];
  ship.x = HOME.x; ship.y = HOME.y; ship.angle = -Math.PI / 2;
  ship.vx = 0; ship.vy = 0; ship.fuel = 100; ship.hull = 100; ship.invuln = 0;
  for (const s of SITES) { s.surveyed = false; s.progress = 0; }
  spawnOrbs(); spawnPods(); spawnAsteroids();
  addLog('从归雁站出发。目标：勘测全部 6 处地点。');
}

/* ---------------- input ---------------- */
const keys = {};
let mouse = { x: W / 2, y: H / 2, down: false, inside: false };
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (W / r.width);
  mouse.y = (e.clientY - r.top) * (H / r.height);
  mouse.inside = true;
});
canvas.addEventListener('mousedown', (e) => { if (e.button === 0) mouse.down = true; });
window.addEventListener('mouseup', () => { mouse.down = false; });
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') e.preventDefault();
  if ((e.key === 'p' || e.key === 'P') && (state === 'playing' || state === 'paused')) togglePause();
  if ((e.key === 'm' || e.key === 'M')) muted = !muted;
  if ((e.key === 'r' || e.key === 'R') && (state === 'won' || state === 'lost' || state === 'playing')) startGame();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

/* ---------------- flow ---------------- */
const titleScreen = document.getElementById('title-screen');
const endScreen = document.getElementById('end-screen');
const pauseScreen = document.getElementById('pause-screen');
function show(el, on) { el.classList.toggle('hidden', !on); }
function startGame() {
  resetGame();
  state = 'playing';
  show(titleScreen, false); show(endScreen, false); show(pauseScreen, false);
}
function togglePause() {
  if (state === 'playing') { state = 'paused'; show(pauseScreen, true); }
  else if (state === 'paused') { state = 'playing'; show(pauseScreen, false); }
}
function endGame(won) {
  state = won ? 'won' : 'lost';
  document.getElementById('end-title').textContent = won ? '任务完成' : '飞船损毁';
  document.getElementById('end-sub').textContent = won ? 'MISSION COMPLETE' : 'SHIP LOST';
  document.getElementById('end-text').textContent = won
    ? '六处地点全部勘测完毕。归雁站收到了你的完整星图——这一片星空，从此有了名字。'
    : '船体损毁，勘测被迫中断。别灰心，归雁站已经派出了救援船——重整旗鼓，再出发。';
  const surveyed = SITES.filter(s => s.surveyed).length;
  document.getElementById('end-stats').innerHTML =
    '<div>勘测地点 <b>' + surveyed + ' / 6</b></div>' +
    '<div>收集星尘 <b>' + stardust + '</b></div>' +
    '<div>任务用时 <b>' + fmtTime(time) + '</b></div>' +
    '<div>船体完整度 <b>' + Math.max(0, Math.round(ship.hull)) + '%</b></div>';
  show(endScreen, true);
  if (won) sfxWin();
}
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

/* ---------------- update ---------------- */
function update(dt) {
  time += dt;
  const left = keys['a'] || keys['arrowleft'];
  const right = keys['d'] || keys['arrowright'];
  const thrustKey = keys['w'] || keys['arrowup'];
  const brake = keys['s'] || keys['arrowdown'] || keys[' '];

  // mouse steering: face the cursor and thrust while held
  let thrust = thrustKey;
  if (mouse.down && mouse.inside && state === 'playing') {
    const cam = camera();
    const wx = mouse.x + cam.x - W / 2, wy = mouse.y + cam.y - H / 2;
    const want = Math.atan2(wy - ship.y, wx - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += clamp(diff, -3.4 * dt, 3.4 * dt);
    thrust = true;
  }
  if (left) ship.angle -= 3.4 * dt;
  if (right) ship.angle += 3.4 * dt;

  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * 260 * dt;
    ship.vy += Math.sin(ship.angle) * 260 * dt;
    ship.fuel = Math.max(0, ship.fuel - 7 * dt);
    fuelUsed += 7 * dt;
    ship.thrusting = true;
    // exhaust particles
    const bx = ship.x - Math.cos(ship.angle) * 16, by = ship.y - Math.sin(ship.angle) * 16;
    particles.push({ x: bx, y: by, vx: -Math.cos(ship.angle) * 90 + rand(-15, 15), vy: -Math.sin(ship.angle) * 90 + rand(-15, 15), life: 0.35, max: 0.35, color: '#ffb347', r: rand(2, 4) });
  }
  if (brake) { ship.vx *= Math.pow(0.12, dt); ship.vy *= Math.pow(0.12, dt); }
  // gentle drag + speed cap
  ship.vx *= Math.pow(0.995, dt * 60); ship.vy *= Math.pow(0.995, dt * 60);
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > 430) { ship.vx *= 430 / sp; ship.vy *= 430 / sp; }
  ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD - 40);
  if (ship.x <= 40 || ship.x >= WORLD - 40) ship.vx *= -0.4;
  if (ship.y <= 40 || ship.y >= WORLD - 40) ship.vy *= -0.4;

  // fuel: slow solar recharge, fast near home station
  const nearHome = dist(ship.x, ship.y, HOME.x, HOME.y) < HOME.r + 120;
  if (!ship.thrusting) ship.fuel = Math.min(100, ship.fuel + (nearHome ? 25 : 2) * dt);
  if (ship.invuln > 0) ship.invuln -= dt;

  // star heat: flying too close to the star hurts
  const dStar = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (dStar < STAR.r + 40 && ship.invuln <= 0) {
    ship.hull -= 20 * dt;
    if (Math.random() < dt * 6) burst(ship.x, ship.y, '#ff7a3c', 3, 80);
  }

  // planets drift along their orbits
  for (const s of SITES) if (s.kind === 'planet') s.angle += s.speed * dt;

  // survey: linger near an unsurveyed site
  for (const s of SITES) {
    const p = sitePos(s);
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (!s.surveyed && d < s.r + 80) {
      s.progress += dt / 1.7;
      if (Math.random() < dt * 8) burst(ship.x, ship.y, '#7fd8ff', 1, 40);
      if (s.progress >= 1) {
        s.surveyed = true; s.progress = 1;
        stardust += s.reward;
        addLog('发现：' + s.name + ' —— ' + s.desc);
        burst(p.x, p.y, '#ffd76a', 26, 160);
        sfxSurvey();
        if (SITES.every(x => x.surveyed)) { endGame(true); return; }
      }
    } else if (!s.surveyed) {
      s.progress = Math.max(0, s.progress - dt / 3);
    }
  }

  // stardust orbs
  for (const o of orbs) {
    if (o.taken > 0) { o.taken -= dt; continue; }
    if (dist(ship.x, ship.y, o.x, o.y) < 28) {
      o.taken = 6; stardust += 1;
      burst(o.x, o.y, '#ffe9a8', 8, 90);
      sfxPickup();
    }
  }
  // fuel pods
  for (const p of pods) {
    if (p.taken > 0) { p.taken -= dt; continue; }
    if (dist(ship.x, ship.y, p.x, p.y) < 30) {
      p.taken = 8; ship.fuel = Math.min(100, ship.fuel + 30);
      addLog('拾取燃料舱，燃料 +' + 30 + '。');
      burst(p.x, p.y, '#7dff9a', 10, 90);
      sfxPickup();
    }
  }
  // asteroids
  for (const a of asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
    if (a.x < 30 || a.x > WORLD - 30) a.vx *= -1;
    if (a.y < 30 || a.y > WORLD - 30) a.vy *= -1;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + ship.radius && ship.invuln <= 0) {
      ship.hull -= 10; ship.invuln = 1; shake = 8;
      const nx = (ship.x - a.x) / d, ny = (ship.y - a.y) / d;
      ship.vx = nx * 220; ship.vy = ny * 220;
      burst(ship.x, ship.y, '#ff6a5e', 16, 140);
      sfxHit();
      addLog('撞上小行星！船体 -10。');
      if (ship.hull <= 0) { ship.hull = 0; endGame(false); return; }
    }
  }
  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  if (shake > 0) shake = Math.max(0, shake - 30 * dt);
}

function camera() {
  return {
    x: clamp(ship.x, W / 2, WORLD - W / 2),
    y: clamp(ship.y, H / 2, WORLD - H / 2),
  };
}

/* ---------------- draw ---------------- */
function drawStarfield(cam) {
  // screen-space parallax: stars fixed to camera with offset
  for (let l = 0; l < 3; l++) {
    const par = 0.2 + l * 0.3;
    ctx.fillStyle = l === 0 ? '#5a6d94' : l === 1 ? '#8fa3c8' : '#dfe8ff';
    for (const s of stars[l]) {
      let x = (s.x - cam.x * par) % W; if (x < 0) x += W;
      let y = (s.y - cam.y * par) % H; if (y < 0) y += H;
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + s.tw);
      ctx.globalAlpha = tw * (0.4 + l * 0.3);
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWorld(cam) {
  const ox = W / 2 - cam.x, oy = H / 2 - cam.y;
  const X = (x) => x + ox, Y = (y) => y + oy;

  // orbit guides
  ctx.strokeStyle = 'rgba(120, 150, 210, 0.16)'; ctx.lineWidth = 1;
  for (const s of SITES) if (s.kind === 'planet') {
    ctx.beginPath(); ctx.arc(X(STAR.x), Y(STAR.y), s.orbit, 0, Math.PI * 2); ctx.stroke();
  }
  // world border
  ctx.strokeStyle = 'rgba(120, 150, 210, 0.35)';
  ctx.strokeRect(X(20), Y(20), WORLD - 40, WORLD - 40);

  // central star with glow
  const g = ctx.createRadialGradient(X(STAR.x), Y(STAR.y), 10, X(STAR.x), Y(STAR.y), 260);
  g.addColorStop(0, 'rgba(255, 220, 120, 0.9)');
  g.addColorStop(0.35, 'rgba(255, 160, 60, 0.35)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(X(STAR.x), Y(STAR.y), 260, 0, Math.PI * 2); ctx.fill();
  const sg = ctx.createRadialGradient(X(STAR.x) - 18, Y(STAR.y) - 18, 5, X(STAR.x), Y(STAR.y), STAR.r);
  sg.addColorStop(0, '#fff6c8'); sg.addColorStop(0.6, '#ffb347'); sg.addColorStop(1, '#ff7a2a');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(X(STAR.x), Y(STAR.y), STAR.r, 0, Math.PI * 2); ctx.fill();

  // home station
  drawStation(X(HOME.x), Y(HOME.y), HOME.r, '#7fd8ff', '#1d4a6b', '归雁站');

  // sites
  for (const s of SITES) {
    const p = sitePos(s);
    if (s.kind === 'planet') drawPlanet(s, X(p.x), Y(p.y));
    else if (s.kind === 'station') drawStation(X(p.x), Y(p.y), s.r, s.c1, s.c2, s.name);
    else drawAnomaly(s, X(p.x), Y(p.y));
    // survey ring + progress
    ctx.strokeStyle = s.surveyed ? 'rgba(125, 255, 154, 0.7)' : 'rgba(127, 216, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), s.r + 80, 0, Math.PI * 2); ctx.stroke();
    if (!s.surveyed && s.progress > 0) {
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), s.r + 80, -Math.PI / 2, -Math.PI / 2 + s.progress * Math.PI * 2); ctx.stroke();
    }
    // label
    ctx.fillStyle = s.surveyed ? '#7dff9a' : '#dfe8ff';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((s.surveyed ? '✓ ' : '') + s.name, X(p.x), Y(p.y) - s.r - 92);
  }

  // stardust orbs
  for (const o of orbs) {
    if (o.taken > 0) continue;
    const bob = Math.sin(time * 2 + o.phase) * 3;
    const og = ctx.createRadialGradient(X(o.x), Y(o.y) + bob, 1, X(o.x), Y(o.y) + bob, 16);
    og.addColorStop(0, 'rgba(255, 233, 168, 0.95)');
    og.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(X(o.x), Y(o.y) + bob, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(X(o.x), Y(o.y) + bob, 4, 0, Math.PI * 2); ctx.fill();
  }
  // fuel pods
  for (const p of pods) {
    if (p.taken > 0) continue;
    const bob = Math.sin(time * 2 + p.phase) * 3;
    ctx.fillStyle = '#123f22';
    ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y) + bob, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(p.x) - 5, Y(p.y) + bob); ctx.lineTo(X(p.x) + 5, Y(p.y) + bob);
    ctx.moveTo(X(p.x), Y(p.y) + bob - 5); ctx.lineTo(X(p.x), Y(p.y) + bob + 5);
    ctx.stroke();
  }
  // asteroids
  for (const a of asteroids) {
    ctx.save();
    ctx.translate(X(a.x), Y(a.y)); ctx.rotate(a.rot);
    ctx.fillStyle = '#6b5d4f'; ctx.strokeStyle = '#3d342a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * Math.PI * 2, rr = a.r * (0.8 + 0.25 * Math.sin(i * 2.7 + a.r));
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawShip(X(ship.x), Y(ship.y));
}

function drawPlanet(s, x, y) {
  if (s.rings) {
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.55)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(x, y, s.r + 26, (s.r + 26) * 0.32, -0.4, 0, Math.PI * 2); ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - s.r * 0.35, y - s.r * 0.35, s.r * 0.1, x, y, s.r);
  g.addColorStop(0, s.c1); g.addColorStop(1, s.c2);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
  // surface detail: soft bands / patches
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.ellipse(x - s.r * 0.15, y - s.r * 0.3, s.r * 0.55, s.r * 0.16, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath(); ctx.ellipse(x + s.r * 0.2, y + s.r * 0.35, s.r * 0.5, s.r * 0.18, -0.2, 0, Math.PI * 2); ctx.fill();
  if (s.rings) {
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.75)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, s.r + 26, (s.r + 26) * 0.32, -0.4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
}

function drawStation(x, y, r, c1, c2, label) {
  ctx.fillStyle = c2;
  ctx.strokeStyle = c1; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c1;
  ctx.fillRect(x - r, y - 5, r * 2, 10);
  ctx.fillRect(x - 5, y - r, 10, r * 2);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r - 14);
}

function drawAnomaly(s, x, y) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  const g = ctx.createRadialGradient(x, y, 4, x, y, s.r + 40 * pulse);
  g.addColorStop(0, 'rgba(201, 138, 240, 0.85)');
  g.addColorStop(0.5, 'rgba(120, 60, 180, 0.35)');
  g.addColorStop(1, 'rgba(120, 60, 180, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, s.r + 40 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8ccff';
  ctx.beginPath(); ctx.arc(x, y, 10 + 4 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232, 204, 255, 0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = time * 0.8 + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.arc(x, y, s.r * (0.5 + i * 0.25), a, a + 1.2); ctx.stroke();
  }
}

function drawShip(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  if (ship.thrusting) {
    const fl = 16 + Math.random() * 10;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-12, 6); ctx.lineTo(-12 - fl, 0); ctx.lineTo(-12, -6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#2b4a7a'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-12, 10); ctx.lineTo(-7, 0); ctx.lineTo(-12, -10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7fd8ff';
  ctx.beginPath(); ctx.arc(6, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHUD() {
  // top-left panel: resources
  ctx.fillStyle = 'rgba(6, 12, 28, 0.72)';
  ctx.fillRect(14, 14, 250, 96);
  ctx.strokeStyle = 'rgba(127, 178, 255, 0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, 250, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.fillText('✦ 星尘 ' + stardust, 26, 42);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillText('燃料', 26, 68);
  ctx.fillStyle = '#123f22'; ctx.fillRect(66, 56, 180, 12);
  ctx.fillStyle = ship.fuel < 25 ? '#ff6a5e' : '#7dff9a';
  ctx.fillRect(66, 56, 180 * ship.fuel / 100, 12);
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText('船体', 26, 94);
  ctx.fillStyle = '#3d1020'; ctx.fillRect(66, 82, 180, 12);
  ctx.fillStyle = ship.hull < 30 ? '#ff6a5e' : '#7fb2ff';
  ctx.fillRect(66, 82, 180 * ship.hull / 100, 12);

  // top-right: mission progress + clock
  const surveyed = SITES.filter(s => s.surveyed).length;
  ctx.fillStyle = 'rgba(6, 12, 28, 0.72)';
  ctx.fillRect(W - 264, 14, 250, 64);
  ctx.strokeStyle = 'rgba(127, 178, 255, 0.5)';
  ctx.strokeRect(W - 264, 14, 250, 64);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px "Segoe UI", sans-serif';
  ctx.fillText('勘测 ' + surveyed + ' / 6', W - 252, 40);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '15px "Segoe UI", sans-serif';
  ctx.fillText('任务时间 ' + fmtTime(time), W - 252, 64);

  // minimap (bottom-right)
  const mm = 150, mx = W - mm - 14, my = H - mm - 14, sc = mm / WORLD;
  ctx.fillStyle = 'rgba(6, 12, 28, 0.72)';
  ctx.fillRect(mx - 6, my - 6, mm + 12, mm + 12);
  ctx.strokeStyle = 'rgba(127, 178, 255, 0.5)';
  ctx.strokeRect(mx - 6, my - 6, mm + 12, mm + 12);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(mx + STAR.x * sc, my + STAR.y * sc, 4, 0, Math.PI * 2); ctx.fill();
  for (const s of SITES) {
    const p = sitePos(s);
    ctx.fillStyle = s.surveyed ? '#7dff9a' : '#dfe8ff';
    ctx.beginPath(); ctx.arc(mx + p.x * sc, my + p.y * sc, s.surveyed ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7fd8ff';
  ctx.beginPath(); ctx.arc(mx + HOME.x * sc, my + HOME.y * sc, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  const sa = ship.angle;
  ctx.moveTo(mx + ship.x * sc + Math.cos(sa) * 7, my + ship.y * sc + Math.sin(sa) * 7);
  ctx.lineTo(mx + ship.x * sc + Math.cos(sa + 2.5) * 5, my + ship.y * sc + Math.sin(sa + 2.5) * 5);
  ctx.lineTo(mx + ship.x * sc + Math.cos(sa - 2.5) * 5, my + ship.y * sc + Math.sin(sa - 2.5) * 5);
  ctx.closePath(); ctx.fill();

  // log (bottom-left)
  ctx.textAlign = 'left';
  ctx.font = '14px "Segoe UI", sans-serif';
  const recent = log.slice(-4);
  recent.forEach((entry, i) => {
    ctx.globalAlpha = 0.55 + 0.45 * (i + 1) / recent.length;
    ctx.fillStyle = '#aebfde';
    ctx.fillText('[' + fmtTime(entry.t) + '] ' + entry.text, 18, H - 88 + i * 20);
  });
  ctx.globalAlpha = 1;

  // low fuel warning
  if (ship.fuel < 25 && state === 'playing') {
    ctx.fillStyle = Math.floor(time * 2) % 2 ? '#ff6a5e' : '#ffb347';
    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ 燃料不足 — 回归雁站或拾取燃料舱', W / 2, 40);
  }
  // survey hint
  const near = SITES.find(s => !s.surveyed && dist(ship.x, ship.y, sitePos(s).x, sitePos(s).y) < s.r + 80);
  if (near) {
    ctx.fillStyle = '#7fd8ff';
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('正在勘测 ' + near.name + ' … 别离开这个圈', W / 2, H - 24);
  }
}

/* ---------------- main loop ---------------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state === 'playing') update(dt);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  const cam = camera();
  drawStarfield(cam);
  drawWorld(cam);
  if (state !== 'title') drawHUD();
  ctx.restore();
  requestAnimationFrame(frame);
}

initStars();
resetGame();
requestAnimationFrame(frame);

/* Debug/test hooks: used by automated play-testing only. */
window.__game = {
  get state() { return state; },
  get stardust() { return stardust; },
  get fuel() { return ship.fuel; },
  get hull() { return ship.hull; },
  get log() { return log.slice(); },
  get surveyed() { return SITES.filter(s => s.surveyed).length; },
  get ship() { return { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy }; },
  start: startGame,
  teleport(x, y) { ship.x = x; ship.y = y; ship.vx = 0; ship.vy = 0; },
  sitePos(i) { const p = sitePos(SITES[i]); return { x: p.x, y: p.y, r: SITES[i].r }; },
};
