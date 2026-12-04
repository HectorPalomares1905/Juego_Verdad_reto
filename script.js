"use strict";

/* =========================================================
   VERDAD O RETO · Ruleta
   Lógica del juego
   ========================================================= */

// ==================== Configuración ====================
const SECTORS = 10;                       // Número de secciones
const SEGMENT_DEG = 360 / SECTORS;        // Grados por sección (36)
const SPIN_DURATION = 3000;               // Giro total: 3 segundos
const BASE_TURNS = 6;                     // Vueltas mínimas antes de frenar
const RANDOM_TURNS = 2;                   // Vueltas extra aleatorias (0 a 2)
const DECELERATION_POWER = 2.6;           // Más alto = frenado más marcado al final

// Las palabras se alternan: 5 "VERDAD" y 5 "RETO"
const LABELS = [
  "VERDAD", "RETO", "VERDAD", "RETO", "VERDAD",
  "RETO", "VERDAD", "RETO", "VERDAD", "RETO"
];

// Diez colores muy distintos entre sí
const SEGMENT_COLORS = [
  "#E63946", // rojo
  "#FFD60A", // amarillo
  "#118AB2", // azul
  "#FF9F1C", // naranja
  "#5B4BDB", // violeta
  "#06D6A0", // verde menta
  "#B5179E", // magenta
  "#2A9D8F", // verde azulado
  "#FF5D8F", // rosa
  "#2B2D42"  // azul noche
];

// Color de la letra para que siempre tenga buen contraste
const LABEL_COLORS = [
  "#FFFFFF", "#3A2600", "#FFFFFF", "#3A1C00", "#FFFFFF",
  "#04352B", "#FFFFFF", "#FFFFFF", "#3B0A1E", "#FFFFFF"
];

const TAU = Math.PI * 2;
const toRad = (deg) => (deg * Math.PI) / 180;
const normalize = (deg) => ((deg % 360) + 360) % 360;

// ==================== Elementos del documento ====================
const canvas = document.getElementById("wheelCanvas");
const ctx = canvas.getContext("2d");
const wheelEl = document.getElementById("wheel");
const playBtn = document.getElementById("playBtn");
const playBtnText = playBtn.querySelector(".play-btn__text");
const resultWord = document.getElementById("resultWord");
const confettiLayer = document.getElementById("confetti");

let rotation = 0;        // Rotación acumulada en grados
let isSpinning = false;  // Evita giros dobles

// ==================== Dibujo de la ruleta ====================
function drawWheel() {
  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const outer = cx - 6;                 // Radio del aro exterior
  const inner = outer * 0.955;          // Radio de los sectores de color
  const labelRadius = outer * 0.62;     // Distancia del texto al centro
  const fontSize = outer * 0.112;       // Letras grandes

  ctx.clearRect(0, 0, size, size);

  // --- Aro blanco exterior ---
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, TAU);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // --- Sectores de color ---
  for (let i = 0; i < SECTORS; i++) {
    const start = toRad(i * SEGMENT_DEG - 90 - SEGMENT_DEG / 2);
    const end = start + toRad(SEGMENT_DEG);

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, inner, start, end);
    ctx.closePath();
    ctx.fillStyle = SEGMENT_COLORS[i];
    ctx.fill();
  }

  // --- Separadores blancos entre secciones ---
  ctx.lineWidth = Math.max(3, outer * 0.008);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineCap = "round";

  for (let i = 0; i < SECTORS; i++) {
    const angle = toRad(i * SEGMENT_DEG - 90 - SEGMENT_DEG / 2);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.stroke();
  }

  // --- Sombra radial hacia el borde (profundidad) ---
  const edgeShade = ctx.createRadialGradient(
    cx, cy - outer * 0.1, outer * 0.35,
    cx, cy, inner
  );
  edgeShade.addColorStop(0, "rgba(10, 4, 24, 0)");
  edgeShade.addColorStop(0.78, "rgba(10, 4, 24, 0)");
  edgeShade.addColorStop(1, "rgba(10, 4, 24, 0.20)");

  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, TAU);
  ctx.fillStyle = edgeShade;
  ctx.fill();

  // --- Brillo superior (efecto de luz) ---
  const gloss = ctx.createLinearGradient(0, cy - inner, 0, cy + inner);
  gloss.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  gloss.addColorStop(0.38, "rgba(255, 255, 255, 0.03)");
  gloss.addColorStop(0.62, "rgba(255, 255, 255, 0)");

  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, TAU);
  ctx.fillStyle = gloss;
  ctx.fill();

  // --- Palabras de cada sección ---
  ctx.save();
  ctx.translate(cx, cy);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${fontSize}px Outfit, "Segoe UI", Arial, sans-serif`;

  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = `${Math.round(fontSize * 0.03)}px`;
  }

  for (let i = 0; i < SECTORS; i++) {
    const mid = toRad(i * SEGMENT_DEG - 90);

    ctx.save();
    ctx.rotate(mid);
    ctx.fillStyle = LABEL_COLORS[i];
    ctx.shadowColor = "rgba(0, 0, 0, 0.22)";
    ctx.shadowBlur = fontSize * 0.14;
    ctx.shadowOffsetY = fontSize * 0.05;
    ctx.fillText(LABELS[i], labelRadius, 0);
    ctx.restore();
  }

  ctx.restore();

  // --- Filo interior suave ---
  ctx.beginPath();
  ctx.arc(cx, cy, inner + 1, 0, TAU);
  ctx.strokeStyle = "rgba(20, 10, 40, 0.10)";
  ctx.lineWidth = 3;
  ctx.stroke();
}

// ==================== Giro de la ruleta ====================
function spin() {
  if (isSpinning) return;
  isSpinning = true;

  // Bloquea el botón mientras gira
  playBtn.disabled = true;
  playBtnText.textContent = "Girando…";

  // Limpia el resultado anterior
  resultWord.className = "result__word";
  resultWord.textContent = "…";

  // Elige la sección ganadora y calcula el ángulo exacto
  const index = Math.floor(Math.random() * SECTORS);
  const targetMod = normalize(-index * SEGMENT_DEG); // centro bajo la flecha
  const currentMod = normalize(rotation);
  const delta = normalize(targetMod - currentMod);
  const turns = BASE_TURNS + Math.floor(Math.random() * (RANDOM_TURNS + 1));
  const total = turns * 360 + delta;

  const from = rotation;
  const startTime = performance.now();

  const animate = (now) => {
    const t = Math.min((now - startTime) / SPIN_DURATION, 1);

    // Arranca rápido y va frenando hasta detenerse por completo
    const eased = 1 - Math.pow(1 - t, DECELERATION_POWER);
    rotation = from + total * eased;
    wheelEl.style.transform = `rotate(${rotation}deg)`;

    if (t < 1) {
      requestAnimationFrame(animate);
    } else {
      rotation = from + total;
      wheelEl.style.transform = `rotate(${rotation}deg)`;
      finishSpin(index);
    }
  };

  requestAnimationFrame(animate);
}

// ==================== Fin del giro ====================
function finishSpin(index) {
  isSpinning = false;
  playBtn.disabled = false;
  playBtnText.textContent = "Jugar";

  const word = LABELS[index];
  showResult(word);
  launchConfetti();
}

function showResult(word) {
  resultWord.textContent = word;
  resultWord.className =
    "result__word " + (word === "VERDAD" ? "verdad" : "reto");

  // Reinicia la animación de aparición
  void resultWord.offsetWidth;
  resultWord.classList.add("is-popping");
}

// ==================== Confeti ====================
function launchConfetti() {
  if (!confettiLayer) return;

  const palette = ["#ffd60a", "#ff5d6c", "#4ee1c1", "#5b4bdb", "#ffffff", "#ff9f1c"];
  const amount = 46;

  for (let i = 0; i < amount; i++) {
    const piece = document.createElement("span");
    const duration = 1.9 + Math.random() * 1.3;
    const delay = Math.random() * 0.2;
    const rounded = Math.random() > 0.65;

    piece.className = "confetti__piece";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = palette[i % palette.length];
    piece.style.width = `${6 + Math.random() * 7}px`;
    piece.style.height = `${8 + Math.random() * 10}px`;
    piece.style.borderRadius = rounded ? "50%" : "2px";
    piece.style.setProperty("--dx", `${(Math.random() * 2 - 1) * 140}px`);
    piece.style.setProperty("--spin", `${(Math.random() * 2 - 1) * 900}deg`);
    piece.style.animationDuration = `${duration}s`;
    piece.style.animationDelay = `${delay}s`;

    confettiLayer.appendChild(piece);
    setTimeout(() => piece.remove(), (duration + delay) * 1000 + 120);
  }
}

// ==================== Inicio ====================
drawWheel();

// Vuelve a dibujar cuando la tipografía termina de cargar
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(drawWheel).catch(() => {});
}

playBtn.addEventListener("click", spin);
