const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

// ---------- Game state ----------
const keys = {};
const touches = new Map(); // pointer id -> -1 (left) or 1 (right)
let state = "start";       // "start", "playing" or "over"
let player, blocks, powerUps, particles;
let time, spawnTimer, powerTimer, slowTime, shield, safeTime;
let best = loadBest();

function loadBest() {
  try { return Number(localStorage.getItem("neonDodgeBest")) || 0; }
  catch { return 0; }
}

function saveBest() {
  try { localStorage.setItem("neonDodgeBest", best); } catch {}
}

function reset() {
  player = { x: W / 2 - 20, y: H - 60, width: 40, height: 30, speed: 300 };
  blocks = [];
  powerUps = [];
  particles = [];
  time = spawnTimer = slowTime = safeTime = 0;
  powerTimer = 8;
  shield = false;
}

const score = () => Math.floor(time * 10);
const level = () => 1 + Math.floor(time / 20); // harder every 20 seconds

// ---------- Sound ----------
let audio;
function beep(freq, duration) {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = freq;
  gain.gain.value = 0.08;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

// ---------- Input ----------
function start() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!audio && Audio) audio = new Audio();
  if (audio) audio.resume();
  reset();
  state = "playing";
  overAt = 0;
  beep(440, 0.1);
}

let overAt = 0;
// Short delay after game over, so a held tap doesn't restart at once
const canStart = () => state !== "playing" && performance.now() - overAt > 600;

window.addEventListener("keydown", (e) => {
  if (e.code.startsWith("Arrow")) e.preventDefault();
  keys[e.code] = true;
  if (e.code === "Enter" && !e.repeat && canStart()) start();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("blur", () => {
  for (const code in keys) keys[code] = false;
  touches.clear();
});

function side(e) {
  const box = canvas.getBoundingClientRect();
  return e.clientX < box.left + box.width / 2 ? -1 : 1;
}
canvas.addEventListener("pointerdown", (e) => {
  if (canStart()) start();
  touches.set(e.pointerId, side(e));
});
const release = (e) => touches.delete(e.pointerId);
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);

// ---------- Logic ----------
// True if two rectangles overlap
function hits(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function burst(x, y, color) {
  for (let i = 0; i < 20; i++) {
    particles.push({ x, y, color, life: 0.6,
      vx: (Math.random() - 0.5) * 250, vy: (Math.random() - 0.5) * 250 });
  }
}

function update(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  if (state !== "playing") return;

  time += dt;
  slowTime = Math.max(0, slowTime - dt);
  safeTime = Math.max(0, safeTime - dt);

  let dir = 0;
  if (keys.ArrowLeft || keys.KeyA) dir -= 1;
  if (keys.ArrowRight || keys.KeyD) dir += 1;
  for (const d of touches.values()) dir += d;
  dir = Math.max(-1, Math.min(1, dir));
  player.x = Math.max(0, Math.min(W - player.width, player.x + dir * player.speed * dt));

  const slow = slowTime > 0 ? 0.5 : 1;

  spawnTimer -= dt * slow;
  if (spawnTimer <= 0) {
    const width = 30 + Math.random() * 40;
    blocks.push({ x: Math.random() * (W - width), y: -30, width, height: 24,
      speed: 150 + level() * 30 + Math.random() * 60 });
    spawnTimer = Math.max(0.28, 0.85 - level() * 0.08);
  }

  powerTimer -= dt;
  if (powerTimer <= 0) {
    powerUps.push({ x: Math.random() * (W - 22), y: -22, width: 22, height: 22,
      type: Math.random() < 0.5 ? "shield" : "slow" });
    powerTimer = 10;
  }

  for (const b of blocks) b.y += b.speed * slow * dt;
  for (const p of powerUps) p.y += 130 * dt;

  powerUps = powerUps.filter((p) => {
    if (!hits(player, p)) return p.y < H;
    if (p.type === "shield") shield = true;
    else slowTime = 5;
    beep(880, 0.15);
    return false;
  });

  blocks = blocks.filter((b) => {
    if (safeTime > 0 || !hits(player, b)) return b.y < H;
    burst(player.x + 20, player.y + 15, "#ff2bd6");
    if (shield) {
      shield = false;
      safeTime = 1;
      beep(220, 0.15);
    } else {
      state = "over";
      overAt = performance.now();
      best = Math.max(best, score());
      saveBest();
      beep(110, 0.4);
    }
    return false;
  });
}

// ---------- Drawing ----------
function text(str, y, size, color = "#ffffff") {
  ctx.fillStyle = color;
  ctx.font = `${size}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(str, W / 2, y);
}

function rect(o, color) {
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.fillRect(o.x, o.y, o.width, o.height);
  ctx.shadowBlur = 0;
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  if (state === "start") {
    text("NEON DODGE", 220, 40, "#00e5ff");
    text("Arrows / A D, or hold a side", 290, 18);
    text("Green = shield, Yellow = slow", 320, 18);
    text("Press Enter or tap to start", 380, 20);
    return;
  }

  for (const b of blocks) rect(b, "#ff2bd6");
  for (const p of powerUps) rect(p, p.type === "shield" ? "#39ff14" : "#ffe600");
  if (state === "playing") rect(player, shield ? "#39ff14" : "#00e5ff");
  for (const p of particles) rect({ x: p.x, y: p.y, width: 4, height: 4 }, p.color);

  text(`Score ${score()}   Level ${level()}   Best ${best}`, 28, 18);
  if (slowTime > 0) text("SLOW MOTION", 55, 16, "#ffe600");

  if (state === "over") {
    text("GAME OVER", 270, 40, "#ff2bd6");
    text(`Score ${score()}`, 315, 24);
    text("Press Enter or tap to restart", 370, 20);
  }
}

// ---------- Main loop ----------
let lastTime = 0;
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

reset();
requestAnimationFrame(loop);
