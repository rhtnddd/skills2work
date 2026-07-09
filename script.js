const state = {
  depth: 200,
  material: 'coated',
  months: 0,
  cleaning: 'coating',
  failedNodes: [],
  radius: 5,
  introProgress: 0, // 0 = surface, 1 = seafloor
  corrosionYear: 0,
};

// ---------- Nav: active link on scroll ----------
const navLinks = document.querySelectorAll('.nav-link');
const scenes = document.querySelectorAll('.scene');

const navObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
        });
      }
    });
  },
  { threshold: 0.5 }
);
scenes.forEach((scene) => navObserver.observe(scene));

// ---------- Canvas helpers ----------
function setupCanvas(canvas) {
  const cssWidth = canvas.width;
  const cssHeight = canvas.height;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, w: cssWidth, h: cssHeight };
}

function oceanBackground(ctx, w, h, depthFactor = 0.3) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, mixColor('#1c3d5e', '#050b14', depthFactor));
  grad.addColorStop(1, '#04070d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function mixColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgb(${r},${g},${bl})`;
}

function hexToRgb(hex) {
  const v = hex.replace('#', '');
  return {
    r: parseInt(v.substring(0, 2), 16),
    g: parseInt(v.substring(2, 4), 16),
    b: parseInt(v.substring(4, 6), 16),
  };
}

function drawBubbles(ctx, w, h, time, count = 12) {
  ctx.fillStyle = 'rgba(210,235,255,0.22)';
  for (let i = 0; i < count; i++) {
    const seed = i * 91.7;
    const speed = 14 + (i % 5) * 6;
    const y = h - (((time / 45) * (speed / 30) + seed) % (h + 20));
    const x = (seed * 2.3) % w + Math.sin(time / 600 + i) * 4;
    const rad = 1.2 + (i % 3) * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Draws the data-center capsule (Natick-style pod) centered around (cx, cy)
function drawCapsule(ctx, cx, cy, opts = {}) {
  const {
    length = 180,
    thickness = 70,
    wallStress = 0.25,
    rustSpots = 0,
    barnacles = 0,
    crackCount = 0,
    litWindow = true,
  } = opts;

  const r = thickness / 2;
  const left = cx - length / 2;
  const top = cy - r;

  ctx.save();

  // fins
  ctx.fillStyle = '#3f5468';
  drawFin(ctx, left - 2, cy, r, -1);
  drawFin(ctx, left + length + 2, cy, r, 1);

  // hull path (capsule/pill shape)
  ctx.beginPath();
  ctx.moveTo(left + r, top);
  ctx.lineTo(left + length - r, top);
  ctx.arc(left + length - r, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(left + r, top + r * 2);
  ctx.arc(left + r, cy, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(0, top, 0, top + r * 2);
  hullGrad.addColorStop(0, '#d7e2ea');
  hullGrad.addColorStop(0.45, '#93a7b8');
  hullGrad.addColorStop(1, '#4b5c6c');
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.lineWidth = 3 + wallStress * 16;
  ctx.strokeStyle = '#eef3f7';
  ctx.stroke();

  ctx.save();
  ctx.clip();

  // ribbing
  ctx.strokeStyle = 'rgba(25,35,45,0.3)';
  ctx.lineWidth = 2;
  const ribs = 6;
  for (let i = 1; i < ribs; i++) {
    const x = left + r + ((length - 2 * r) * i) / ribs;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + r * 2);
    ctx.stroke();
  }

  // porthole
  const pgx = left + length * 0.4;
  const pgy = cy;
  const pr = r * 0.5;
  const pGrad = ctx.createRadialGradient(pgx, pgy, 2, pgx, pgy, pr);
  if (litWindow) {
    pGrad.addColorStop(0, '#bff3ff');
    pGrad.addColorStop(1, '#1a6b7d');
  } else {
    pGrad.addColorStop(0, '#2c3e4a');
    pGrad.addColorStop(1, '#141d24');
  }
  ctx.beginPath();
  ctx.arc(pgx, pgy, pr, 0, Math.PI * 2);
  ctx.fillStyle = pGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#28343d';
  ctx.stroke();

  // rust spots
  if (rustSpots > 0) {
    ctx.fillStyle = '#b8492f';
    for (let i = 0; i < rustSpots; i++) {
      const t = (i * 0.618) % 1;
      const x = left + r + t * (length - 2 * r);
      const wob = Math.sin(i * 12.9) * r * 0.8;
      const y = cy + wob;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // barnacles
  if (barnacles > 0) {
    for (let i = 0; i < barnacles; i++) {
      const t = (i * 0.382) % 1;
      const x = left + r + t * (length - 2 * r);
      const wob = Math.sin(i * 8.3) * r * 0.85;
      const y = cy + wob;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#cdbb63';
      ctx.fill();
      ctx.strokeStyle = '#8a7a3a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // stress cracks
  if (crackCount > 0) {
    ctx.strokeStyle = 'rgba(255,90,60,0.75)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < crackCount; i++) {
      const t = (i * 0.27) % 1;
      const x = left + r + t * (length - 2 * r);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + (i % 2 === 0 ? 6 : -6), top + 10);
      ctx.stroke();
    }
  }

  ctx.restore();
  ctx.restore();
}

function drawFin(ctx, x, y, r, dir) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.55);
  ctx.lineTo(x + dir * 13, y - r * 0.18);
  ctx.lineTo(x + dir * 13, y + r * 0.18);
  ctx.lineTo(x, y + r * 0.55);
  ctx.closePath();
  ctx.fill();
}

function drawSeafloor(ctx, w, h) {
  ctx.fillStyle = '#0a1420';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 14);
  for (let x = 0; x <= w; x += 20) {
    ctx.lineTo(x, h - 14 - Math.sin(x / 25) * 5);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

// ---------- rAF driver ----------
const renderers = [];
function registerRenderer(fn) {
  renderers.push(fn);
}
function tick(time) {
  renderers.forEach((fn) => fn(time));
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ---------- Scene 0: Intro ----------
const introCanvasEl = document.getElementById('intro-canvas');
const introPlayBtn = document.getElementById('intro-play');
const timelineStages = document.querySelectorAll('.timeline-stage');
const introSetup = setupCanvas(introCanvasEl);
let introAnimStart = null;
const INTRO_DURATION = 2600;

function renderIntro(time) {
  const { ctx, w, h } = introSetup;
  if (introAnimStart !== null) {
    const elapsed = time - introAnimStart;
    const t = Math.min(1, elapsed / INTRO_DURATION);
    state.introProgress = easeInOutCubic(t);
    const stageIdx = t < 0.15 ? 0 : t < 0.55 ? 1 : 2;
    timelineStages.forEach((s, i) => s.classList.toggle('active', i <= stageIdx));
    if (t >= 1) introAnimStart = null;
  }

  oceanBackground(ctx, w, h, 0.15 + state.introProgress * 0.7);
  drawBubbles(ctx, w, h, time, 16);
  drawSeafloor(ctx, w, h);

  // barge at surface
  ctx.save();
  ctx.globalAlpha = Math.max(0.15, 1 - state.introProgress * 1.4);
  ctx.fillStyle = '#5a6f80';
  ctx.fillRect(w / 2 - 40, 14, 80, 14);
  ctx.fillStyle = '#2f3f4c';
  ctx.fillRect(w / 2 - 4, 4, 4, 14);
  ctx.restore();

  // cable
  const capsuleY = 40 + state.introProgress * (h - 90);
  ctx.strokeStyle = 'rgba(180,195,205,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2, 20);
  ctx.lineTo(w / 2, capsuleY);
  ctx.stroke();

  drawCapsule(ctx, w / 2, capsuleY, {
    length: 110,
    thickness: 46,
    wallStress: 0.15,
    litWindow: true,
  });
}
registerRenderer(renderIntro);

introPlayBtn.addEventListener('click', () => {
  introAnimStart = performance.now();
  timelineStages.forEach((s) => s.classList.remove('active'));
});

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ---------- Scene 1: Pressure ----------
const depthSlider = document.getElementById('depth-slider');
const depthValue = document.getElementById('depth-value');
const pressureReadout = document.getElementById('pressure-readout');
const pressureWarning = document.getElementById('pressure-warning');
const pressureSetup = setupCanvas(document.getElementById('pressure-canvas'));

function renderPressure(time) {
  const { ctx, w, h } = pressureSetup;
  const depth = state.depth;
  const stress = Math.min(1, depth / 1000);

  oceanBackground(ctx, w, h, 0.25 + stress * 0.6);
  drawBubbles(ctx, w, h, time, 10);
  drawCapsule(ctx, w / 2, h / 2, {
    length: 190,
    thickness: 76,
    wallStress: stress,
    crackCount: depth > 700 ? Math.round((depth - 700) / 60) : 0,
    litWindow: true,
  });
}
registerRenderer(renderPressure);

function updatePressureUI() {
  const depth = state.depth;
  const atm = 1 + depth / 10;
  depthValue.textContent = depth;
  pressureReadout.textContent = `${atm.toFixed(1)} atm`;
  pressureWarning.classList.toggle('hidden', depth < 300);
}

depthSlider.addEventListener('input', (e) => {
  state.depth = Number(e.target.value);
  updatePressureUI();
});
updatePressureUI();

// ---------- Scene 2: Corrosion ----------
const materialRadios = document.querySelectorAll('input[name="material"]');
const corrosionPlayBtn = document.getElementById('corrosion-play');
const corrosionYearLabel = document.getElementById('corrosion-year');
const corrosionSetup = setupCanvas(document.getElementById('corrosion-canvas'));
const corrosionRates = { steel: 1, coated: 0.4, anode: 0.15 };
let corrosionTimer = null;

function renderCorrosion(time) {
  const { ctx, w, h } = corrosionSetup;
  oceanBackground(ctx, w, h, 0.2);
  drawBubbles(ctx, w, h, time, 8);
  const rate = corrosionRates[state.material];
  const spots = Math.round(state.corrosionYear * rate * 3);
  drawCapsule(ctx, w / 2, h / 2, {
    length: 190,
    thickness: 76,
    wallStress: 0.15,
    rustSpots: spots,
    litWindow: true,
  });
}
registerRenderer(renderCorrosion);

materialRadios.forEach((radio) => {
  radio.addEventListener('change', (e) => {
    state.material = e.target.value;
  });
});

corrosionPlayBtn.addEventListener('click', () => {
  if (corrosionTimer) clearInterval(corrosionTimer);
  state.corrosionYear = 0;
  corrosionYearLabel.textContent = '0년차';
  corrosionTimer = setInterval(() => {
    state.corrosionYear += 1;
    corrosionYearLabel.textContent = `${state.corrosionYear}년차`;
    if (state.corrosionYear >= 10) clearInterval(corrosionTimer);
  }, 400);
});

// ---------- Scene 3: Biofouling ----------
const monthsSlider = document.getElementById('months-slider');
const monthsValue = document.getElementById('months-value');
const cleaningRadios = document.querySelectorAll('input[name="cleaning"]');
const biofoulingCaption = document.getElementById('biofouling-caption');
const efficiencyPath = document.getElementById('efficiency-path');
const robotFailMarker = document.getElementById('robot-fail-marker');
const biofoulingSetup = setupCanvas(document.getElementById('biofouling-canvas'));

const ROBOT_FAIL_MONTH = 14; // illustrative: robot's own motor/brush wears out around here

const BARNACLE_FACTOR = { none: 2.5, coating: 1, copper: 0.25 };
const DECAY_RATE = { none: 3, coating: 1.2, copper: 0.35 };

function barnacleCountFor(months, cleaning) {
  if (cleaning === 'robot') {
    if (months < ROBOT_FAIL_MONTH) return months % 3 === 0 ? 0 : 1;
    return Math.round((months - ROBOT_FAIL_MONTH) * 3.2);
  }
  return Math.round(months * BARNACLE_FACTOR[cleaning]);
}

function efficiencyFor(months, cleaning) {
  if (cleaning === 'robot') {
    if (months < ROBOT_FAIL_MONTH) return 97;
    return Math.max(18, 97 - (months - ROBOT_FAIL_MONTH) * 7);
  }
  return Math.max(20, 100 - months * DECAY_RATE[cleaning]);
}

function renderBiofouling(time) {
  const { ctx, w, h } = biofoulingSetup;
  oceanBackground(ctx, w, h, 0.2);
  drawBubbles(ctx, w, h, time, 8);
  const barnacleCount = barnacleCountFor(state.months, state.cleaning);
  drawCapsule(ctx, w / 2, h / 2, {
    length: 190,
    thickness: 70,
    wallStress: 0.15,
    barnacles: barnacleCount,
    litWindow: true,
  });
}
registerRenderer(renderBiofouling);

function renderEfficiencyGraph() {
  const points = [];
  for (let m = 0; m <= 24; m++) {
    const efficiency = efficiencyFor(m, state.cleaning);
    const x = (m / 24) * 300;
    const y = 90 - (efficiency / 100) * 80;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  efficiencyPath.setAttribute('d', `M${points.join(' L')}`);

  robotFailMarker.classList.toggle('hidden', state.cleaning !== 'robot');
  if (state.cleaning === 'robot') {
    const x = (ROBOT_FAIL_MONTH / 24) * 300;
    robotFailMarker.setAttribute('x1', x);
    robotFailMarker.setAttribute('x2', x);
  }
}

function updateBiofoulingCaption() {
  if (state.cleaning === 'none') {
    biofoulingCaption.textContent = '아무 대응이 없어서 따개비가 빠르게 쌓이고 있어요';
  } else if (state.cleaning === 'coating') {
    biofoulingCaption.textContent = '코팅이 생물 부착 속도를 늦추고 있어요';
  } else if (state.cleaning === 'copper') {
    biofoulingCaption.textContent = '🔶 구리 이온이 계속 나와서 따개비가 애초에 못 붙어요 (고장 없음)';
  } else if (state.months < ROBOT_FAIL_MONTH) {
    biofoulingCaption.textContent = `🤖 로봇이 정상 청소 중 (약 ${ROBOT_FAIL_MONTH}개월째 고장 예정)`;
  } else {
    biofoulingCaption.textContent = '⚠ 로봇 고장! 사람이 못 내려가서 아무도 못 고쳐요 — 따개비가 급증합니다';
  }
}

monthsSlider.addEventListener('input', (e) => {
  state.months = Number(e.target.value);
  monthsValue.textContent = state.months;
  renderEfficiencyGraph();
  updateBiofoulingCaption();
});
cleaningRadios.forEach((radio) => {
  radio.addEventListener('change', (e) => {
    state.cleaning = e.target.value;
    renderEfficiencyGraph();
    updateBiofoulingCaption();
  });
});
renderEfficiencyGraph();
updateBiofoulingCaption();

// ---------- Scene 4: Maintenance ----------
const nodeGrid = document.getElementById('node-grid');
const uptimeValue = document.getElementById('uptime-value');
const resetNodesBtn = document.getElementById('reset-nodes');
const maintenanceCaption = document.getElementById('maintenance-caption');
const GRID_COLS = 12;
const GRID_ROWS = 6;
const TOTAL_NODES = GRID_COLS * GRID_ROWS;
const DEFAULT_CAPTION = '👉 서버(사각형)를 하나 클릭해서 고장을 내보세요';

function buildNodeGrid() {
  nodeGrid.innerHTML = '';
  for (let i = 0; i < TOTAL_NODES; i++) {
    const node = document.createElement('div');
    node.className = 'node';
    node.dataset.index = i;
    node.addEventListener('click', () => failNode(i));
    nodeGrid.appendChild(node);
  }
}

function getNeighbors(index) {
  const row = Math.floor(index / GRID_COLS);
  const col = index % GRID_COLS;
  const neighbors = [];
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < GRID_ROWS && c >= 0 && c < GRID_COLS) {
      neighbors.push(r * GRID_COLS + c);
    }
  });
  return neighbors;
}

function failNode(index) {
  if (state.failedNodes.includes(index)) return;
  state.failedNodes.push(index);
  const nodeEls = nodeGrid.children;
  nodeEls[index].classList.add('failed');

  maintenanceCaption.textContent = `⚠ ${index}번 서버 고장 발생!`;

  setTimeout(() => {
    maintenanceCaption.textContent = `🔒 ${index}번 서버를 시스템이 자동으로 격리했어요 (회색)`;
  }, 500);

  setTimeout(() => {
    const neighbors = getNeighbors(index).filter((n) => !state.failedNodes.includes(n));
    neighbors.forEach((n) => {
      nodeEls[n].classList.add('overloaded');
      setTimeout(() => nodeEls[n].classList.remove('overloaded'), 1000);
    });
    maintenanceCaption.textContent = neighbors.length
      ? `↪ 옆 서버 ${neighbors.length}대가 그 몫의 작업을 나눠 맡았어요 (주황색)`
      : '↪ 주변 서버들이 작업을 나눠 맡았어요';
  }, 1000);

  setTimeout(() => {
    maintenanceCaption.textContent = '✅ 사람이 내려가지 않아도 서비스는 계속 돌아가고 있어요';
  }, 2000);

  renderUptime();
}

function renderUptime() {
  const uptime = 100 - (state.failedNodes.length / TOTAL_NODES) * 60;
  uptimeValue.textContent = uptime.toFixed(1);
}

resetNodesBtn.addEventListener('click', () => {
  state.failedNodes = [];
  buildNodeGrid();
  renderUptime();
  maintenanceCaption.textContent = DEFAULT_CAPTION;
});

buildNodeGrid();
renderUptime();

// ---------- Scene 5: Ecosystem ----------
const radiusSlider = document.getElementById('radius-slider');
const radiusValue = document.getElementById('radius-value');
const ecosystemSetup = setupCanvas(document.getElementById('ecosystem-canvas'));

function renderEcosystem(time) {
  const { ctx, w, h } = ecosystemSetup;
  oceanBackground(ctx, w, h, 0.25);

  const cx = w / 2;
  const cy = h / 2;
  const heatR = 14 + (state.radius / 50) * 106;

  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, heatR);
  grad.addColorStop(0, 'rgba(255,122,60,0.5)');
  grad.addColorStop(1, 'rgba(255,122,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, heatR, 0, Math.PI * 2);
  ctx.fill();

  drawBubbles(ctx, w, h, time, 8);

  // fish icons outside the affected radius
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + time / 4000;
    const dist = heatR + 40 + (i % 2) * 14;
    const fx = cx + Math.cos(angle) * dist;
    const fy = cy + Math.sin(angle) * dist * 0.7;
    if (fx < 6 || fx > w - 6 || fy < 6 || fy > h - 6) continue;
    drawFish(ctx, fx, fy, Math.cos(angle) > 0 ? 1 : -1);
  }

  drawCapsule(ctx, cx, cy, {
    length: 130,
    thickness: 54,
    wallStress: 0.15,
    litWindow: true,
  });
}
registerRenderer(renderEcosystem);

function drawFish(ctx, x, y, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(200,220,235,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-10, -3);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const ecosystemCaption = document.getElementById('ecosystem-caption');

function updateEcosystemCaption() {
  radiusValue.textContent = state.radius;
  ecosystemCaption.textContent =
    state.radius <= 10
      ? '✅ Natick 실측 범위 내 (35m 수심, 캡슐 인근 수 m)'
      : '⚠ 실측 범위 밖 — 200m 심해를 가정한 참고용 추정치';
}

radiusSlider.addEventListener('input', (e) => {
  state.radius = Number(e.target.value);
  updateEcosystemCaption();
});
updateEcosystemCaption();
