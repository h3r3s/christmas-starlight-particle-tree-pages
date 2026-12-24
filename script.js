const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d", { alpha: false });
const TAU = Math.PI * 2;
const themes = {
  pink: {
    colors: ["#ffd7eb", "#ff8fc9", "#fff4fb", "#e7a4ff", "#ffbd93"],
    garland: "#ffd1e9",
    backdrop: "#100817",
    code: 'const wish = "let it snow";'
  },
  aurora: {
    colors: ["#dcfbff", "#82e9ff", "#ffffff", "#75b5ff", "#c5ffe8"],
    garland: "#bcf7ff",
    backdrop: "#04121b",
    code: 'while (winter) { glow(); }'
  }
};

const state = {
  width: 0,
  height: 0,
  dpr: 1,
  theme: "pink",
  particles: [],
  ornaments: [],
  snow: [],
  bursts: [],
  startedAt: performance.now(),
  lastFrame: performance.now(),
  rotation: 0,
  pointerX: 0,
  pointerY: 0,
  dragging: false,
  dragStartX: 0,
  pointerDownY: 0,
  dragStartRotation: 0,
  soundOn: false,
  audio: null
};

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  canvas.width = Math.round(state.width * state.dpr);
  canvas.height = Math.round(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  createTree();
  createSnow();
}

function createTree() {
  const { particles, ornaments } = state;
  particles.length = 0;
  ornaments.length = 0;
  const count = state.width < 760 ? 1450 : 2400;
  const treeHeight = 2.25;

  for (let i = 0; i < count; i++) {
    const y = Math.random() * treeHeight;
    const normalizedY = y / treeHeight;
    const tier = 0.9 + 0.1 * Math.cos(normalizedY * Math.PI * 6);
    const edge = 1.02 * (1 - normalizedY) * tier;
    const radius = edge * (0.32 + Math.sqrt(Math.random()) * 0.68);
    const angle = Math.random() * TAU;
    const colorIndex = Math.floor(Math.random() * themes[state.theme].colors.length);
    particles.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      colorIndex,
      size: randomBetween(0.65, 1.65),
      alpha: randomBetween(0.4, 0.95),
      phase: Math.random() * TAU,
      twinkle: randomBetween(0.6, 1.6),
      buildDelay: normalizedY * 850 + Math.random() * 650
    });
  }

  const garlandCount = 330;
  for (let i = 0; i < garlandCount; i++) {
    const t = i / garlandCount;
    const y = 0.11 + t * 2.05;
    const radius = 1.02 * (1 - y / 2.35) * 0.92;
    const angle = t * TAU * 4.25;
    particles.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      colorIndex: -1,
      size: randomBetween(0.7, 1.2),
      alpha: randomBetween(0.55, 0.95),
      phase: Math.random() * TAU,
      twinkle: randomBetween(0.8, 1.4),
      buildDelay: 450 + t * 900
    });
  }

  for (let i = 0; i < 32; i++) {
    const y = 0.2 + Math.random() * 1.88;
    const radius = 1.02 * (1 - y / 2.35) * 0.96;
    const angle = Math.random() * TAU;
    ornaments.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      size: randomBetween(2.2, 4.1),
      colorIndex: Math.floor(Math.random() * themes[state.theme].colors.length),
      phase: Math.random() * TAU
    });
  }
}

function createSnow() {
  state.snow.length = 0;
  const amount = Math.min(190, Math.floor(state.width * 0.12));
  for (let i = 0; i < amount; i++) {
    state.snow.push({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      radius: randomBetween(0.4, 1.7),
      speed: randomBetween(8, 28),
      drift: randomBetween(-8, 8),
      phase: Math.random() * TAU,
      alpha: randomBetween(0.15, 0.7)
    });
  }
}

function getCamera() {
  const mobile = state.width < 760;
  const unit = mobile
    ? Math.min(state.height * 0.275, state.width * 0.47)
    : Math.min(state.height * 0.29, state.width * 0.265);
  return {
    cx: state.width * (mobile ? 0.5 : 0.405),
    baseY: state.height * (mobile ? 0.715 : 0.82),
    unit,
    focal: 5,
    pitch: 0.07 + state.pointerY * 0.045
  };
}

function project(point, camera, extraRotation = 0) {
  const angle = state.rotation + extraRotation + state.pointerX * 0.06;
  const cosY = Math.cos(angle);
  const sinY = Math.sin(angle);
  const x = point.x * cosY - point.z * sinY;
  const z = point.x * sinY + point.z * cosY;
  const cosX = Math.cos(camera.pitch);
  const sinX = Math.sin(camera.pitch);
  const y = (point.y - 0.8) * cosX - z * sinX + 0.8;
  const depthZ = (point.y - 0.8) * sinX + z * cosX;
  const perspective = 5 / (5 - depthZ);
  return {
    x: camera.cx + x * camera.unit * perspective,
    y: camera.baseY - y * camera.unit * perspective,
    depth: depthZ,
    perspective
  };
}

function drawBackground(dt) {
  const palette = themes[state.theme];
  const { width, height } = state;
  const gradient = ctx.createRadialGradient(width * 0.43, height * 0.54, 4, width * 0.43, height * 0.54, Math.max(width, height) * 0.75);
  gradient.addColorStop(0, state.theme === "pink" ? "#1c1020" : "#0a202b");
  gradient.addColorStop(0.48, palette.backdrop);
  gradient.addColorStop(1, "#030308");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  for (const flake of state.snow) {
    flake.y += flake.speed * dt;
    flake.x += (flake.drift + Math.sin(performance.now() * 0.00035 + flake.phase) * 5) * dt;
    if (flake.y > height + 5) {
      flake.y = -5;
      flake.x = Math.random() * width;
    }
    if (flake.x < -5) flake.x = width + 5;
    if (flake.x > width + 5) flake.x = -5;
    ctx.globalAlpha = flake.alpha;
    ctx.fillStyle = "#f4f4ff";
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.radius, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGround(camera, build) {
  const y = camera.baseY + camera.unit * 0.07;
  const radius = Math.max(1, camera.unit * 0.56 * build);
  const glow = ctx.createRadialGradient(camera.cx, y, 0, camera.cx, y, radius);
  glow.addColorStop(0, state.theme === "pink" ? "rgba(255, 164, 213, .24)" : "rgba(123, 224, 255, .22)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(camera.cx, y, radius, camera.unit * 0.1, 0, 0, TAU);
  ctx.fill();
}

function drawTree(camera, elapsed, build) {
  const palette = themes[state.theme];
  const points = [];
  for (const particle of state.particles) {
    const appeared = Math.min(1, Math.max(0, (elapsed - particle.buildDelay) / 650));
    if (!appeared) continue;
    const pos = project(particle, camera);
    points.push({ ...pos, particle, appeared });
  }
  points.sort((a, b) => a.depth - b.depth);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const point of points) {
    const p = point.particle;
    const color = p.colorIndex < 0 ? palette.garland : palette.colors[p.colorIndex];
    const sparkle = 0.58 + (Math.sin(elapsed * 0.002 * p.twinkle + p.phase) + 1) * 0.21;
    const alpha = p.alpha * sparkle * point.appeared * build;
    const radius = p.size * point.perspective * (p.colorIndex < 0 ? 1.1 : 0.85);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, TAU);
    ctx.fill();

    if (p.colorIndex < 0 && radius > 0.75) {
      ctx.globalAlpha = alpha * 0.16;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius * 4.8, 0, TAU);
      ctx.fill();
    }
  }

  for (const ornament of state.ornaments) {
    const pos = project(ornament, camera);
    const color = palette.colors[ornament.colorIndex];
    const pulse = 0.8 + (Math.sin(elapsed * 0.0014 + ornament.phase) + 1) * 0.1;
    const radius = Math.max(0, ornament.size * pos.perspective * pulse * build);
    ctx.globalAlpha = 0.84 * build;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  drawTrunk(camera, build);
  drawTopper(camera, elapsed, build);
}

function drawTrunk(camera, build) {
  ctx.save();
  ctx.globalAlpha = build * 0.52;
  const trunk = ctx.createLinearGradient(camera.cx, camera.baseY - 5, camera.cx, camera.baseY + camera.unit * 0.17);
  trunk.addColorStop(0, state.theme === "pink" ? "#b97767" : "#76a6a8");
  trunk.addColorStop(1, "rgba(22, 19, 27, 0)");
  ctx.fillStyle = trunk;
  ctx.fillRect(camera.cx - camera.unit * 0.055, camera.baseY - 2, camera.unit * 0.11, camera.unit * 0.18);
  ctx.restore();
}

function drawTopper(camera, elapsed, build) {
  const pos = project({ x: 0, y: 2.39 * build, z: 0 }, camera);
  const pulse = 1 + Math.sin(elapsed * 0.002) * 0.09;
  const radius = Math.max(5, camera.unit * 0.035) * pulse;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = build;
  ctx.translate(pos.x, pos.y);
  ctx.rotate(elapsed * 0.00009);
  ctx.shadowColor = themes[state.theme].colors[0];
  ctx.shadowBlur = 28;
  ctx.fillStyle = "#fff4d2";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.34;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBursts(now) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  state.bursts = state.bursts.filter(burst => now - burst.createdAt < 900);
  for (const burst of state.bursts) {
    const age = (now - burst.createdAt) / 900;
    const color = themes[state.theme].colors[0];
    for (let i = 0; i < burst.sparks.length; i++) {
      const spark = burst.sparks[i];
      const x = burst.x + spark.dx * age;
      const y = burst.y + spark.dy * age + age * age * 24;
      ctx.globalAlpha = (1 - age) * spark.alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, spark.radius * (1 - age * 0.45), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function render(now) {
  const dt = Math.min(0.04, (now - state.lastFrame) / 1000);
  state.lastFrame = now;
  const elapsed = now - state.startedAt;
  state.rotation += dt * (state.dragging ? 0 : 0.075);
  state.pointerX += ((state.targetPointerX || 0) - state.pointerX) * 0.04;
  state.pointerY += ((state.targetPointerY || 0) - state.pointerY) * 0.04;
  const build = Math.max(0, Math.min(1, elapsed / 2200));
  const camera = getCamera();

  drawBackground(dt);
  drawGround(camera, build);
  drawTree(camera, elapsed, build);
  drawBursts(now);
  requestAnimationFrame(render);
}

function makeBurst(x, y) {
  state.bursts.push({
    x,
    y,
    createdAt: performance.now(),
    sparks: Array.from({ length: 22 }, () => {
      const angle = Math.random() * TAU;
      const speed = randomBetween(18, 88);
      return {
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        radius: randomBetween(0.7, 2.2),
        alpha: randomBetween(0.55, 1)
      };
    })
  });
  if (state.soundOn) playChime();
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!state.audio) state.audio = new AudioContextClass();
  if (state.audio.state === "suspended") state.audio.resume();
  return state.audio;
}

function playChime() {
  const audio = getAudioContext();
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const frequency = [659.25, 783.99, 987.77, 1174.66][Math.floor(Math.random() * 4)];
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.5, audio.currentTime + 0.32);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.045, audio.currentTime + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.85);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.9);
}

function setTheme(theme) {
  state.theme = theme;
  document.body.classList.toggle("theme-pink", theme === "pink");
  document.body.classList.toggle("theme-aurora", theme === "aurora");
  document.querySelectorAll(".theme-button").forEach(button => {
    button.classList.toggle("is-active", button.dataset.theme === theme);
  });
  document.getElementById("codeNote").textContent = themes[theme].code;
  createTree();
  state.startedAt = performance.now() - 1500;
}

function setMultilineText(element, value) {
  element.replaceChildren();
  value.split(/\r?\n/).forEach((line, index) => {
    if (index) element.append(document.createElement("br"));
    element.append(document.createTextNode(line));
  });
}

canvas.addEventListener("pointerdown", event => {
  state.dragging = true;
  state.dragStartX = event.clientX;
  state.pointerDownY = event.clientY;
  state.dragStartRotation = state.rotation;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  state.targetPointerX = (event.clientX / state.width - 0.5) * 2;
  state.targetPointerY = (event.clientY / state.height - 0.5) * 2;
  if (state.dragging) {
    state.rotation = state.dragStartRotation + (event.clientX - state.dragStartX) * 0.008;
  }
});

canvas.addEventListener("pointerup", event => {
  const distance = Math.hypot(event.clientX - state.dragStartX, event.clientY - state.pointerDownY);
  if (distance < 9) makeBurst(event.clientX, event.clientY);
  state.dragging = false;
});

canvas.addEventListener("pointercancel", () => {
  state.dragging = false;
});
window.addEventListener("resize", resize);
document.querySelectorAll(".theme-button").forEach(button => {
  button.addEventListener("click", () => setTheme(button.dataset.theme));
});

function replay() {
  state.startedAt = performance.now();
  state.bursts.length = 0;
  createTree();
}

document.getElementById("resetScene").addEventListener("click", event => {
  event.preventDefault();
  replay();
});
document.getElementById("replayButton").addEventListener("click", replay);

document.getElementById("soundButton").addEventListener("click", event => {
  state.soundOn = !state.soundOn;
  event.currentTarget.setAttribute("aria-pressed", String(state.soundOn));
  if (state.soundOn) playChime();
});

const lastChristmasPanel = document.getElementById("lastChristmasPanel");
const lastChristmasPlayer = document.getElementById("lastChristmasPlayer");
const musicButton = document.getElementById("musicButton");
function startChristmasMusic() {
  lastChristmasPanel.hidden = false;
  musicButton.setAttribute("aria-expanded", "true");
  lastChristmasPlayer.src = "https://music.163.com/outchain/player?type=2&id=2650073949&auto=1&height=66";
}
musicButton.addEventListener("click", startChristmasMusic);
document.getElementById("closeLastChristmas").addEventListener("click", () => {
  lastChristmasPanel.hidden = true;
  musicButton.setAttribute("aria-expanded", "false");
  lastChristmasPlayer.removeAttribute("src");
});
startChristmasMusic();

const dialog = document.getElementById("wishDialog");
const wishForm = document.getElementById("wishForm");
document.getElementById("customizeButton").addEventListener("click", () => {
  document.getElementById("titleInput").value = document.getElementById("greetingTitle").innerText.replace(/\n/g, " ");
  document.getElementById("recipientInput").value = document.getElementById("recipient").textContent;
  document.getElementById("messageInput").value = document.getElementById("greetingMessage").innerText;
  dialog.showModal();
});
document.getElementById("closeDialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});

function getWish() {
  return {
    title: document.getElementById("greetingTitle").innerText.replace(/\n/g, " "),
    recipient: document.getElementById("recipient").textContent,
    message: document.getElementById("greetingMessage").innerText
  };
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function encodeWish(wish) {
  const bytes = new TextEncoder().encode(JSON.stringify([
    wish.title,
    wish.recipient,
    wish.message,
    state.theme
  ]));

  if (typeof CompressionStream === "function" && typeof DecompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
      return `d${encodeBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))}`;
    } catch (error) {
      console.warn("Could not compress the Christmas wish; using a compact fallback.", error);
    }
  }
  return `j${encodeBase64Url(bytes)}`;
}

async function saveWishToUrl() {
  const url = new URL(window.location.href);
  const wish = getWish();
  for (const key of ["title", "to", "message", "theme", "w"]) url.searchParams.delete(key);
  if (
    wish.title !== "Merry Christmas" ||
    wish.recipient !== "TO: 亲爱的朋友" ||
    wish.message !== "愿冬日星光照亮你的每一天，平安喜乐，心想事成。圣诞快乐！" ||
    state.theme !== "pink"
  ) {
    url.searchParams.set("w", await encodeWish(wish));
  }
  window.history.replaceState(null, "", url);
  return url.href;
}

function applyWish(wish) {
  setMultilineText(document.getElementById("greetingTitle"), wish.title);
  document.getElementById("recipient").textContent = wish.recipient;
  setMultilineText(document.getElementById("greetingMessage"), wish.message);
}

wishForm.addEventListener("submit", async event => {
  event.preventDefault();
  const title = document.getElementById("titleInput").value.trim() || "Merry Christmas";
  const recipient = document.getElementById("recipientInput").value.trim() || "TO: 亲爱的朋友";
  const message = document.getElementById("messageInput").value.trim();
  applyWish({
    title,
    recipient,
    message: message || "愿冬日星光照亮你的每一天，平安喜乐，心想事成。圣诞快乐！"
  });
  dialog.close();
  await saveWishToUrl();
});

const shareStatus = document.getElementById("shareStatus");
let shareStatusTimer;
function showShareStatus(message) {
  shareStatus.textContent = message;
  shareStatus.classList.add("is-visible");
  window.clearTimeout(shareStatusTimer);
  shareStatusTimer = window.setTimeout(() => {
    shareStatus.classList.remove("is-visible");
  }, 3500);
}

document.getElementById("shareButton").addEventListener("click", async () => {
  const url = await saveWishToUrl();
  const wish = getWish();
  const shareData = {
    title: wish.title,
    text: `${wish.recipient}\n${wish.message}`,
    url
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      showShareStatus("祝福链接已复制，可以发给朋友了");
      return;
    } catch (error) {
      showShareStatus(`复制失败，请手动复制地址栏链接：${url}`);
      console.error("Could not copy the Christmas wish link.", error);
      return;
    }
  }

  showShareStatus(`请手动复制地址栏链接：${url}`);
});

(async () => {
  const sharedWish = new URLSearchParams(window.location.search);
  const packedWish = sharedWish.get("w");
  if (packedWish) {
    try {
      const bytes = decodeBase64Url(packedWish.slice(1));
      const unpacked = packedWish[0] === "d"
        ? new Uint8Array(await new Response(
          new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))
        ).arrayBuffer())
        : packedWish[0] === "j"
          ? bytes
          : null;
      const decoded = unpacked && JSON.parse(new TextDecoder().decode(unpacked));
      if (
        Array.isArray(decoded) &&
        decoded.length === 4 &&
        decoded.every(value => typeof value === "string")
      ) {
        applyWish({
          title: decoded[0] || "Merry Christmas",
          recipient: decoded[1] || "TO: 亲爱的朋友",
          message: decoded[2] || "愿冬日星光照亮你的每一天，平安喜乐，心想事成。圣诞快乐！"
        });
        if (decoded[3] === "pink" || decoded[3] === "aurora") setTheme(decoded[3]);
      }
    } catch (error) {
      console.error("Could not load the shared Christmas wish.", error);
    }
  }
  const sharedTitle = sharedWish.get("title");
  const sharedRecipient = sharedWish.get("to");
  const sharedMessage = sharedWish.get("message");
  if (!packedWish && (sharedTitle !== null || sharedRecipient !== null || sharedMessage !== null)) {
    applyWish({
      title: sharedTitle || "Merry Christmas",
      recipient: sharedRecipient || "TO: 亲爱的朋友",
      message: sharedMessage || "愿冬日星光照亮你的每一天，平安喜乐，心想事成。圣诞快乐！"
    });
  }
  const sharedTheme = sharedWish.get("theme");
  if (sharedTheme === "pink" || sharedTheme === "aurora") setTheme(sharedTheme);
})();

resize();
requestAnimationFrame(render);
