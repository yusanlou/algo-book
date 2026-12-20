(() => {
  const canvas = document.getElementById('v79-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnComp = document.getElementById('v79-rule-comp');
  const btnSplit = document.getElementById('v79-rule-split');
  const btnTriad = document.getElementById('v79-rule-triad');
  const btnGold = document.getElementById('v79-rule-gold');
  const btnRegen = document.getElementById('v79-regen');
  const sliderHue = document.getElementById('v79-hue');
  const valHue = document.getElementById('v79-val-hue');
  const sliderChroma = document.getElementById('v79-chroma');
  const valChroma = document.getElementById('v79-val-chroma');

  const mHue = document.getElementById('v79-metric-hue');
  const mRule = document.getElementById('v79-metric-rule');
  const mContrast = document.getElementById('v79-metric-contrast');
  const mRead = document.getElementById('v79-metric-read');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Convert OKLCH(L, C, H_deg) -> sRGB hex/css (100% browser-compatible even in older WebViews!)
  function oklchToRgb(L, C, Hdeg) {
    const hr = (Hdeg * Math.PI) / 180;
    const a = C * Math.cos(hr);
    const b = C * Math.sin(hr);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    let r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    let g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    let bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    const gamma = (x) => {
      const c = Math.max(0, Math.min(1, x));
      return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    };
    return `rgb(${Math.round(gamma(r) * 255)}, ${Math.round(gamma(g) * 255)}, ${Math.round(gamma(bl) * 255)})`;
  }

  let baseHue = 212;
  let chroma = 0.13;
  let rule = 'comp'; // 'comp' | 'split' | 'triad' | 'gold'
  let badPalette = [];
  let mountainSeed = 1.7;

  const RULE_NAMES = {
    comp: '互补撞色 (180°)',
    split: '分裂互补 (150°/210°)',
    triad: '三分和谐 (120°)',
    gold: '黄金角 (137.5°)'
  };

  function randBadRGB() {
    return `rgb(${Math.floor(Math.random() * 255)}, ${Math.floor(Math.random() * 255)}, ${Math.floor(Math.random() * 255)})`;
  }

  function regenBad() {
    badPalette = [randBadRGB(), randBadRGB(), randBadRGB(), randBadRGB(), randBadRGB()];
    mountainSeed = 0.8 + Math.random() * 4.5;
  }

  function buildGoodPalette() {
    let hAccent = (baseHue + 180) % 360;
    let hMid = (baseHue + 20) % 360;
    if (rule === 'split') { hAccent = (baseHue + 150) % 360; hMid = (baseHue + 210) % 360; }
    else if (rule === 'triad') { hAccent = (baseHue + 120) % 360; hMid = (baseHue + 240) % 360; }
    else if (rule === 'gold') { hAccent = (baseHue + 137.5) % 360; hMid = (baseHue + 275) % 360; }

    return [
      oklchToRgb(0.24, chroma * 0.72, baseHue),           // 0: Deep Sky
      oklchToRgb(0.40, chroma * 0.85, (baseHue + 14) % 360), // 1: Far Hills
      oklchToRgb(0.30, chroma * 0.90, hMid),              // 2: Mid Ridges
      oklchToRgb(0.16, chroma * 0.55, baseHue),           // 3: Foreground Silhouette
      oklchToRgb(0.84, Math.min(0.21, chroma * 1.25), hAccent) // 4: Sun & Hero Accent
    ];
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPlanetScene(x, y, w, h, pal, title, isGood) {
    ctx.save();
    drawRoundedRect(x, y, w, h, 10);
    ctx.clip();

    // Sky
    ctx.fillStyle = pal[0];
    ctx.fillRect(x, y, w, h);

    // Giant Sun / Moon
    const sunX = x + w * 0.72, sunY = y + h * 0.28;
    ctx.save();
    if (isGood) {
      ctx.shadowColor = pal[4];
      ctx.shadowBlur = 28;
    }
    ctx.fillStyle = pal[4];
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Subtle planetary ring around sun
    ctx.strokeStyle = pal[4];
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sunX, sunY, 56, 14, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Far Mountain Layer
    ctx.fillStyle = pal[1];
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 8) {
      const u = px / w;
      const my = y + h * 0.56 - Math.sin(u * 4.5 + mountainSeed) * 28 - Math.cos(u * 9 + mountainSeed * 2) * 10;
      ctx.lineTo(x + px, my);
    }
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Mid Mountain Layer
    ctx.fillStyle = pal[2];
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 8) {
      const u = px / w;
      const my = y + h * 0.70 - Math.sin(u * 5.8 + mountainSeed * 1.4) * 22 - Math.sin(u * 13) * 6;
      ctx.lineTo(x + px, my);
    }
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Foreground Cliff & Monument Valley Tower + Glowing Hero
    ctx.fillStyle = pal[3];
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h * 0.80);
    ctx.lineTo(x + w * 0.36, y + h * 0.76);
    ctx.lineTo(x + w * 0.58, y + h * 0.85);
    ctx.lineTo(x + w, y + h * 0.81);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Little Monument Spire
    ctx.fillRect(x + w * 0.22, y + h * 0.58, 18, h * 0.22);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22 - 4, y + h * 0.58);
    ctx.lineTo(x + w * 0.22 + 9, y + h * 0.51);
    ctx.lineTo(x + w * 0.22 + 22, y + h * 0.58);
    ctx.closePath();
    ctx.fill();

    // Tiny Explorer Hero in Accent Color standing on cliff
    ctx.fillStyle = pal[4];
    ctx.beginPath();
    ctx.arc(x + w * 0.31, y + h * 0.725, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + w * 0.31 - 3.5, y + h * 0.735, 7, 11);

    // Top title badge
    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    drawRoundedRect(x + 10, y + 10, w - 20, 26, 6);
    ctx.fill();
    ctx.fillStyle = isGood ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(title, x + 18, y + 27);

    ctx.restore();

    // Border
    ctx.strokeStyle = isGood ? '#34d399' : '#f87171';
    ctx.lineWidth = 1.8;
    drawRoundedRect(x, y, w, h, 10);
    ctx.stroke();

    // 5 Swatch Chips below each scene
    const swW = (w - 24) / 5;
    for (let i = 0; i < 5; i++) {
      const sx = x + i * (swW + 6);
      const sy = y + h + 10;
      ctx.fillStyle = pal[i];
      drawRoundedRect(sx, sy, swW, 28, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function render() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('相同地形剪影对比：🔴 随机 RGB 辣眼配色（左） vs 🟢 OKLCH 感知均匀大师配色（右）', 18, 24);

    const goodPal = buildGoodPalette();
    drawPlanetScene(18, 38, 332, 318, badPalette, '🔴 随机 RGB（明度乱跳 · 前景糊成一团）', false);
    drawPlanetScene(370, 38, 332, 318, goodPal, `🟢 OKLCH ${RULE_NAMES[rule]}（明度阶梯锁死！）`, true);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('下方 5 格色卡 = [天空 · 远山 · 中景 · 近景 · 主角/太阳强调色]（注意右侧明度层次永远清晰！）', 18, 408);

    mHue.textContent = `${baseHue}°`;
    mRule.textContent = `法则：${RULE_NAMES[rule]}`;
    mContrast.textContent = `ΔL = 60%`;
    mRead.textContent = chroma > 0.19 ? '可读性：高饱和赛博风' : '可读性：极佳（不辣眼）';
    valHue.textContent = `${baseHue}°`;
    valChroma.textContent = chroma.toFixed(2);
  }

  function setRule(r, btn) {
    rule = r;
    [btnComp, btnSplit, btnTriad, btnGold].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
    render();
  }

  btnComp.addEventListener('click', () => setRule('comp', btnComp));
  btnSplit.addEventListener('click', () => setRule('split', btnSplit));
  btnTriad.addEventListener('click', () => setRule('triad', btnTriad));
  btnGold.addEventListener('click', () => setRule('gold', btnGold));
  btnRegen.addEventListener('click', () => {
    baseHue = Math.floor(Math.random() * 360);
    sliderHue.value = String(baseHue);
    regenBad();
    render();
  });
  sliderHue.addEventListener('input', () => { baseHue = Number(sliderHue.value); render(); });
  sliderChroma.addEventListener('input', () => { chroma = Number(sliderChroma.value); render(); });

  // IntersectionObserver present for consistency & clean redraw
  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) render();
  }, { threshold: 0.05 });
  io.observe(canvas);

  regenBad();
  render();
})();
