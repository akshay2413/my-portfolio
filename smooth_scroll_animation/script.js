const FRAME_COUNT = 96;
const FRAME_PATH = (index) =>
  `frames/frame_${String(index).padStart(4, "0")}.webp`;

// Set to false so scrolling down reveals the internal architecture (frame_0001 -> frame_0096)
const REVERSE_SEQUENCE = false;
const DAMPING_SPEED = 10;

const canvas = document.getElementById("hero-canvas");
const context = canvas.getContext("2d", { alpha: false });
const scrollContainer = document.getElementById("scroll-hero");

const images = new Array(FRAME_COUNT);
let currentFrame = 0;
let targetFrame = 0;
let lastRenderedFrame = -1;
let lastTime = performance.now();

function getSourceIndex(index) {
  const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, index));
  return REVERSE_SEQUENCE ? FRAME_COUNT - 1 - clamped : clamped;
}

function drawCoverImage(img, alpha = 1) {
  if (!img || !img.complete || !img.naturalWidth) return false;

  const cw = canvas.width;
  const ch = canvas.height;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  const scale = Math.max(cw / iw, ch / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const offsetX = (cw - drawW) / 2;
  const offsetY = (ch - drawH) / 2;

  context.globalAlpha = alpha;
  context.drawImage(img, offsetX, offsetY, drawW, drawH);
  return true;
}

// Render with sub-frame crossfade for silky motion between consecutive frames
function renderFrame(framePos) {
  const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, framePos));
  const lower = Math.floor(clamped);
  const upper = Math.min(FRAME_COUNT - 1, lower + 1);
  const blend = clamped - lower;

  const baseImg = images[getSourceIndex(lower)];
  if (!baseImg || !baseImg.complete || !baseImg.naturalWidth) return;

  context.fillStyle = "#0b0704";
  context.globalAlpha = 1;
  context.fillRect(0, 0, canvas.width, canvas.height);

  drawCoverImage(baseImg, 1);

  if (blend > 0.005 && upper !== lower) {
    const nextImg = images[getSourceIndex(upper)];
    if (nextImg && nextImg.complete && nextImg.naturalWidth) {
      drawCoverImage(nextImg, blend);
    }
  }

  context.globalAlpha = 1;
  lastRenderedFrame = clamped;
}

// Resize canvas cleanly for HiDPI screens
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  lastRenderedFrame = -1;
  renderFrame(currentFrame);
}

// Preload and decode all frames into memory to avoid first-scroll stutter
for (let i = 1; i <= FRAME_COUNT; i++) {
  const img = new Image();
  img.decoding = "async";
  img.src = FRAME_PATH(i);

  const onReady = () => {
    if (i - 1 === getSourceIndex(Math.round(currentFrame)) || lastRenderedFrame === -1) {
      renderFrame(currentFrame);
    }
  };

  img.onload = () => {
    if (typeof img.decode === "function") {
      img.decode().then(onReady).catch(onReady);
    } else {
      onReady();
    }
  };

  images[i - 1] = img;
}

// Map scroll progress to target frame
function updateTargetFrame() {
  const rect = scrollContainer.getBoundingClientRect();
  const scrollableDistance = rect.height - window.innerHeight;
  if (scrollableDistance <= 0) return;

  const scrolled = -rect.top;
  const progress = Math.max(0, Math.min(1, scrolled / scrollableDistance));
  targetFrame = progress * (FRAME_COUNT - 1);
}

// Frame-rate independent exponential damping loop
function animate(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  const diff = targetFrame - currentFrame;
  if (Math.abs(diff) > 0.002) {
    const factor = 1 - Math.exp(-DAMPING_SPEED * dt);
    currentFrame += diff * factor;
  } else {
    currentFrame = targetFrame;
  }

  if (Math.abs(currentFrame - lastRenderedFrame) > 0.001) {
    renderFrame(currentFrame);
  }

  requestAnimationFrame(animate);
}

window.addEventListener("scroll", updateTargetFrame, { passive: true });
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
updateTargetFrame();
currentFrame = targetFrame;
renderFrame(currentFrame);
requestAnimationFrame(animate);
