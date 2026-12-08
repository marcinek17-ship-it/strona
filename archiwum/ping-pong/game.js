"use strict";

const menuScreen = document.getElementById("menuScreen");
const difficultyScreen = document.getElementById("difficultyScreen");
const gameScreen = document.getElementById("gameScreen");
const playBotButton = document.getElementById("playBotButton");
const difficultyBackButton = document.getElementById("difficultyBackButton");
const menuButton = document.getElementById("menuButton");
const soundButton = document.getElementById("soundButton");
const restartButton = document.getElementById("restartButton");
const playAgainButton = document.getElementById("playAgainButton");
const overlayMenuButton = document.getElementById("overlayMenuButton");
const difficultyLabel = document.getElementById("difficultyLabel");
const statusText = document.getElementById("statusText");
const playerScoreText = document.getElementById("playerScore");
const botScoreText = document.getElementById("botScore");
const messageOverlay = document.getElementById("messageOverlay");
const messageTitle = document.getElementById("messageTitle");
const messageText = document.getElementById("messageText");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const DIFFICULTIES = {
  easy: { label: "ŁATWY", botSpeed: 0.48, reaction: 0.22, error: 0.23, ballSpeed: 0.43 },
  medium: { label: "ŚREDNI", botSpeed: 0.7, reaction: 0.12, error: 0.12, ballSpeed: 0.49 },
  hard: { label: "TRUDNY", botSpeed: 0.92, reaction: 0.055, error: 0.045, ballSpeed: 0.55 }
};

const state = {
  screen: "menu",
  difficulty: "medium",
  running: false,
  roundActive: false,
  lastTime: 0,
  serveTimer: 0,
  playerScore: 0,
  botScore: 0,
  playerX: 0,
  playerTargetX: 0,
  botX: 0,
  botTargetX: 0,
  botThinkTimer: 0,
  playerSwing: 0,
  botSwing: 0,
  bouncePulse: null,
  keys: new Set(),
  sound: localStorage.getItem("ping-pong-sound") !== "off",
  ball: { x: 0, z: .5, h: .18, vx: 0, vz: 0, direction: 1, bounceZ: .7, trail: [] }
};

let audioContext = null;

function showScreen(name) {
  menuScreen.classList.toggle("hidden", name !== "menu");
  difficultyScreen.classList.toggle("hidden", name !== "difficulty");
  gameScreen.classList.toggle("hidden", name !== "game");
  state.screen = name;
}

function ensureAudio() {
  if (!state.sound) return null;
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function tone(frequency, duration = .06, volume = .055, type = "sine") {
  const audio = ensureAudio();
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

function updateSoundButton() {
  soundButton.textContent = state.sound ? "♪" : "×";
  soundButton.setAttribute("aria-label", state.sound ? "Wyłącz dźwięk" : "Włącz dźwięk");
}

function resetBall(direction = Math.random() < .5 ? -1 : 1) {
  const settings = DIFFICULTIES[state.difficulty];
  state.ball.x = (Math.random() - .5) * .16;
  state.ball.z = .5;
  state.ball.vx = (Math.random() - .5) * .3;
  state.ball.vz = settings.ballSpeed * direction;
  state.ball.direction = direction;
  state.ball.bounceZ = direction > 0 ? .68 + Math.random() * .09 : .32 - Math.random() * .09;
  state.ball.h = ballHeight(state.ball.z, direction, state.ball.bounceZ);
  state.ball.trail = [];
  state.bouncePulse = null;
  state.roundActive = false;
  state.serveTimer = 1;
  statusText.textContent = "Przygotuj się";
}

function startMatch() {
  state.playerScore = 0;
  state.botScore = 0;
  state.playerX = 0;
  state.playerTargetX = 0;
  state.botX = 0;
  state.botTargetX = 0;
  state.running = true;
  state.lastTime = performance.now();
  playerScoreText.textContent = "0";
  botScoreText.textContent = "0";
  messageOverlay.classList.add("hidden");
  resetBall(1);
  canvas.focus({ preventScroll: true });
}

function beginGame(difficulty) {
  state.difficulty = difficulty;
  difficultyLabel.textContent = `POZIOM ${DIFFICULTIES[difficulty].label}`;
  showScreen("game");
  startMatch();
}

function endMatch(playerWon) {
  state.running = false;
  state.roundActive = false;
  messageTitle.textContent = playerWon ? "Wygrana!" : "Bot wygrywa";
  messageText.textContent = `${state.playerScore} : ${state.botScore}`;
  messageOverlay.classList.remove("hidden");
  statusText.textContent = playerWon ? "Mecz wygrany" : "Koniec meczu";
  tone(playerWon ? 720 : 180, .28, .08, playerWon ? "sine" : "sawtooth");
}

function scorePoint(playerWon) {
  if (playerWon) {
    state.playerScore += 1;
    playerScoreText.textContent = String(state.playerScore);
    statusText.textContent = "Punkt dla Ciebie";
    tone(620, .11, .07);
  } else {
    state.botScore += 1;
    botScoreText.textContent = String(state.botScore);
    statusText.textContent = "Punkt dla bota";
    tone(170, .15, .065, "triangle");
  }

  if (state.playerScore >= 5 || state.botScore >= 5) {
    endMatch(state.playerScore >= 5);
    return;
  }

  resetBall(playerWon ? 1 : -1);
}

function paddleHalfWidth(z) {
  return .2 - z * .06;
}

function ballHeight(z, direction, bounceZ) {
  const progress = direction > 0 ? z : 1 - z;
  const bounceProgress = direction > 0 ? bounceZ : 1 - bounceZ;
  if (progress <= bounceProgress) {
    const t = Math.max(0, Math.min(1, progress / bounceProgress));
    return ((1 - t) ** 2) * .08 + 2 * (1 - t) * t * .34;
  }
  const t = Math.max(0, Math.min(1, (progress - bounceProgress) / (1 - bounceProgress)));
  return 2 * (1 - t) * t * .2 + (t ** 2) * .08;
}

function setReturn(direction, hitDistance) {
  const ball = state.ball;
  ball.direction = direction;
  ball.vz = Math.abs(ball.vz) * direction * 1.018;
  ball.vx += hitDistance * 1.45;
  ball.vx = Math.max(-.68, Math.min(.68, ball.vx));
  ball.bounceZ = direction > 0 ? .67 + Math.random() * .11 : .33 - Math.random() * .11;
  ball.h = .08;
}

function updateBall(dt) {
  if (!state.roundActive) {
    state.serveTimer -= dt;
    if (state.serveTimer <= 0) {
      state.roundActive = true;
      statusText.textContent = "Gra!";
      tone(420, .05, .04);
    }
    return;
  }

  const ball = state.ball;
  const previousZ = ball.z;
  ball.trail.unshift({ x: ball.x, z: ball.z, h: ball.h });
  if (ball.trail.length > 8) ball.trail.pop();
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.h = ballHeight(ball.z, ball.direction, ball.bounceZ);

  const crossedBounce = ball.direction > 0
    ? previousZ < ball.bounceZ && ball.z >= ball.bounceZ
    : previousZ > ball.bounceZ && ball.z <= ball.bounceZ;
  if (crossedBounce) {
    state.bouncePulse = { x: ball.x, z: ball.bounceZ, life: 1 };
    tone(205, .035, .034, "triangle");
  }

  if (state.bouncePulse) {
    state.bouncePulse.life -= dt * 3.2;
    if (state.bouncePulse.life <= 0) state.bouncePulse = null;
  }

  if (ball.z <= .035) {
    const hitDistance = ball.x - state.playerX;
    if (Math.abs(hitDistance) <= paddleHalfWidth(0)) {
      ball.z = .035;
      setReturn(1, hitDistance);
      state.playerSwing = 1;
      tone(310, .055, .065, "square");
    } else {
      scorePoint(false);
    }
  } else if (ball.z >= .965) {
    const hitDistance = ball.x - state.botX;
    if (Math.abs(hitDistance) <= paddleHalfWidth(1)) {
      ball.z = .965;
      setReturn(-1, hitDistance + (Math.random() - .5) * .06);
      state.botSwing = 1;
      tone(265, .05, .055, "square");
    } else {
      scorePoint(true);
    }
  }
}

function updatePaddles(dt) {
  state.playerSwing = Math.max(0, state.playerSwing - dt * 5.5);
  state.botSwing = Math.max(0, state.botSwing - dt * 5.5);
  if (state.keys.has("a") || state.keys.has("arrowleft")) state.playerTargetX -= dt * 1.65;
  if (state.keys.has("d") || state.keys.has("arrowright")) state.playerTargetX += dt * 1.65;
  state.playerTargetX = Math.max(-.76, Math.min(.76, state.playerTargetX));
  state.playerX += (state.playerTargetX - state.playerX) * Math.min(1, dt * 14);

  const settings = DIFFICULTIES[state.difficulty];
  state.botThinkTimer -= dt;
  if (state.botThinkTimer <= 0) {
    const isIncoming = state.ball.vz > 0;
    const intended = isIncoming ? state.ball.x : state.ball.x * .35;
    state.botTargetX = intended + (Math.random() - .5) * settings.error;
    state.botThinkTimer = settings.reaction;
  }
  const change = state.botTargetX - state.botX;
  const maxMove = settings.botSpeed * dt;
  state.botX += Math.max(-maxMove, Math.min(maxMove, change));
  state.botX = Math.max(-.8, Math.min(.8, state.botX));
}

function tablePoint(x, z) {
  const nearY = canvas.height * .88;
  const farY = canvas.height * .18;
  const perspectiveZ = Math.pow(z, .78);
  const y = nearY + (farY - nearY) * perspectiveZ;
  const halfWidth = canvas.width * (.46 - perspectiveZ * .27);
  return { x: canvas.width / 2 + x * halfWidth, y, halfWidth };
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#0b2035");
  gradient.addColorStop(.52, "#071525");
  gradient.addColorStop(1, "#050b14");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const horizonGlow = ctx.createRadialGradient(canvas.width / 2, canvas.height * .17, 5, canvas.width / 2, canvas.height * .17, canvas.width * .55);
  horizonGlow.addColorStop(0, "rgba(78,184,255,.18)");
  horizonGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, canvas.width, canvas.height * .65);

  ctx.fillStyle = "rgba(255,255,255,.035)";
  for (let i = 0; i < 18; i += 1) {
    const x = (i * 137) % canvas.width;
    const y = 42 + ((i * 83) % Math.floor(canvas.height * .28));
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawTable() {
  const nearLeft = tablePoint(-1, 0);
  const nearRight = tablePoint(1, 0);
  const farLeft = tablePoint(-1, 1);
  const farRight = tablePoint(1, 1);
  const surface = ctx.createLinearGradient(0, farLeft.y, 0, nearLeft.y);
  surface.addColorStop(0, "#18568b");
  surface.addColorStop(.52, "#1375a7");
  surface.addColorStop(1, "#0f7f9e");

  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = "rgba(196,244,255,.72)";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, farLeft.y);
  ctx.lineTo(canvas.width / 2, nearLeft.y);
  ctx.strokeStyle = "rgba(220,251,255,.45)";
  ctx.lineWidth = 3;
  ctx.stroke();

  const net = tablePoint(0, .5);
  const netLeft = tablePoint(-1, .5);
  const netRight = tablePoint(1, .5);
  ctx.fillStyle = "rgba(4,12,22,.78)";
  ctx.fillRect(netLeft.x, net.y - 17, netRight.x - netLeft.x, 20);
  ctx.strokeStyle = "rgba(210,245,255,.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(netLeft.x, net.y - 18);
  ctx.lineTo(netRight.x, net.y - 18);
  ctx.stroke();

  ctx.strokeStyle = "rgba(126,221,255,.16)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 8; i += 1) {
    const x = netLeft.x + ((netRight.x - netLeft.x) / 8) * i;
    ctx.beginPath();
    ctx.moveTo(x, net.y - 17);
    ctx.lineTo(x, net.y + 2);
    ctx.stroke();
  }
}

function drawPaddle(x, z, color, swing = 0) {
  const point = tablePoint(x, z);
  const scale = 1 - z * .48;
  const faceWidth = 132 * scale;
  const faceHeight = 150 * scale;
  const direction = z < .5 ? 1 : -1;
  const angle = (x * .12 + swing * direction * .22);
  ctx.save();
  ctx.translate(point.x, point.y - 20 * scale);
  ctx.rotate(angle);
  ctx.shadowColor = color;
  ctx.shadowBlur = (18 + swing * 22) * scale;

  const handleGradient = ctx.createLinearGradient(0, faceHeight * .18, 0, faceHeight * .9);
  handleGradient.addColorStop(0, "#d5a066");
  handleGradient.addColorStop(1, "#82502c");
  ctx.fillStyle = handleGradient;
  const handleY = direction > 0 ? faceHeight * .24 : -faceHeight * .24 - 88 * scale;
  ctx.beginPath();
  ctx.roundRect(-15 * scale, handleY, 30 * scale, 88 * scale, 11 * scale);
  ctx.fill();

  const faceGradient = ctx.createRadialGradient(-faceWidth * .2, -faceHeight * .2, 4, 0, 0, faceWidth * .68);
  faceGradient.addColorStop(0, "#ffffff");
  faceGradient.addColorStop(.08, color);
  faceGradient.addColorStop(1, z < .5 ? "#087a92" : "#8d1e50");
  ctx.fillStyle = faceGradient;
  ctx.strokeStyle = "rgba(255,255,255,.82)";
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.ellipse(0, 0, faceWidth / 2, faceHeight / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.ellipse(-faceWidth * .1, -faceHeight * .12, faceWidth * .28, faceHeight * .3, -.35, Math.PI * .95, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();
}

function drawBallAt(ball, alpha = 1) {
  const point = tablePoint(ball.x, ball.z);
  const radius = 8 + (1 - ball.z) * 12;
  const height = Number.isFinite(ball.h) ? ball.h : ballHeight(ball.z, state.ball.direction, state.ball.bounceZ);
  const lift = height * canvas.height * .4;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(0,0,0,.3)";
  ctx.beginPath();
  ctx.ellipse(point.x, point.y - 4, radius * (1.2 + height), radius * .35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "rgba(255,255,255,.9)";
  ctx.shadowBlur = 22 * alpha;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(point.x, point.y - 23 - lift, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBouncePulse() {
  if (!state.bouncePulse) return;
  const point = tablePoint(state.bouncePulse.x, state.bouncePulse.z);
  const progress = 1 - state.bouncePulse.life;
  ctx.save();
  ctx.globalAlpha = state.bouncePulse.life * .7;
  ctx.strokeStyle = "#d9fbff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(point.x, point.y - 3, 16 + progress * 42, 6 + progress * 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  drawBackground();
  drawTable();
  drawPaddle(state.botX, .94, "#ff4f91", state.botSwing);
  drawBouncePulse();
  [...state.ball.trail].reverse().forEach((ball, index) => drawBallAt(ball, .04 + index * .025));
  drawBallAt(state.ball, 1);
  drawPaddle(state.playerX, .025, "#61e9ff", state.playerSwing);

  if (!state.roundActive && state.running) {
    const number = Math.max(1, Math.ceil(state.serveTimer));
    ctx.fillStyle = "rgba(5,12,23,.42)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 86px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(number), canvas.width / 2, canvas.height * .48);
  }
}

function loop(time) {
  const dt = Math.min(.032, Math.max(0, (time - state.lastTime) / 1000));
  state.lastTime = time;
  if (state.screen === "game" && state.running) {
    updatePaddles(dt);
    updateBall(dt);
  }
  if (state.screen === "game") draw();
  requestAnimationFrame(loop);
}

function pointerToPaddle(clientX) {
  const rect = canvas.getBoundingClientRect();
  const normalized = ((clientX - rect.left) / rect.width) * 2 - 1;
  state.playerTargetX = Math.max(-.76, Math.min(.76, normalized));
}

playBotButton.addEventListener("click", () => showScreen("difficulty"));
difficultyBackButton.addEventListener("click", () => showScreen("menu"));
document.querySelectorAll("[data-difficulty]").forEach((button) => {
  button.addEventListener("click", () => beginGame(button.dataset.difficulty));
});

menuButton.addEventListener("click", () => {
  state.running = false;
  showScreen("menu");
});

overlayMenuButton.addEventListener("click", () => {
  messageOverlay.classList.add("hidden");
  showScreen("menu");
});

restartButton.addEventListener("click", startMatch);
playAgainButton.addEventListener("click", startMatch);
soundButton.addEventListener("click", () => {
  state.sound = !state.sound;
  localStorage.setItem("ping-pong-sound", state.sound ? "on" : "off");
  updateSoundButton();
  if (state.sound) tone(520, .06, .045);
});

canvas.addEventListener("pointermove", (event) => pointerToPaddle(event.clientX));
canvas.addEventListener("pointerdown", (event) => {
  pointerToPaddle(event.clientX);
  canvas.setPointerCapture(event.pointerId);
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["a", "d", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
    state.keys.add(key);
  }
});

window.addEventListener("keyup", (event) => state.keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => state.keys.clear());

updateSoundButton();
requestAnimationFrame((time) => {
  state.lastTime = time;
  requestAnimationFrame(loop);
});
