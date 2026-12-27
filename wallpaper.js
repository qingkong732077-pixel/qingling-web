(() => {
  const canvas = document.querySelector('.wallpaper');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const forced = matchMedia('(forced-colors: active)');
  const { sin, PI } = Math;
  const cadence = 1000 / 30;
  let w, h, elapsed = 0, frame = 0, last = 0;
  // 复用两枚柔光笔刷，让星尘的绘制开销与屏幕像素数解耦。
  function glow(rgb) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 48;
    const light = sprite.getContext('2d');
    const tint = light.createRadialGradient(24, 24, 0, 24, 24, 24);
    tint.addColorStop(0, 'white');
    tint.addColorStop(.15, 'rgba(' + rgb + ',.95)');
    tint.addColorStop(.38, 'rgba(' + rgb + ',.32)');
    tint.addColorStop(1, 'rgba(' + rgb + ',0)');
    light.fillStyle = tint;
    light.fillRect(0, 0, 48, 48);
    return sprite;
  }
  const ice = glow('128,224,255'), ember = glow('255,175,82');

  function dust(t) {
    const count = Math.min(148, Math.ceil(w / 9));
    for (let i = 1; i <= count; i++) {
      const depth = .3 + (i * .347 % .7);
      const x = (i * .618034 % 1) * w + 24 * sin(t * .44 + i) * depth;
      const y = h * (1 - (i * .1373 + t * .064 * depth) % 1);
      const size = 2 + 12 * depth ** 3;
      ctx.globalAlpha = (.66 + .33 * sin(t * 2 * depth + i)) *
        Math.min(1, Math.abs(x / w - .5) * 3.2, y / 44);
      ctx.drawImage(x > w * .58 ? ember : ice, x - size / 2, y - size / 2, size, size);
    }
  }

  function meteor(t, start, offset, warm) {
    const phase = (t + offset) % 7.6 / 1.9;
    if (phase >= 1) return;
    const length = Math.min(w * .17, 210);
    const x = w * start - phase * length * 1.85;
    const y = h * .035 + phase * h * .43;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.atan2(h * .43, length * 1.85));
    ctx.globalAlpha = sin(PI * phase) ** 2;
    const tail = ctx.createLinearGradient(0, 0, length, 0);
    tail.addColorStop(0, 'white');
    tail.addColorStop(.18, warm ? '#ffdda4ce' : '#9aeeffce');
    tail.addColorStop(1, 'transparent');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(length, 0);
    ctx.lineTo(0, 1);
    ctx.fill();
    ctx.drawImage(warm ? ember : ice, -11, -11, 22, 22);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const t = elapsed / 1000;
    dust(t);
    meteor(t, .44, .35, false);
    meteor(t, .96, 4.15, true);
    ctx.globalAlpha = 1;
  }

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    w = width;
    h = height;
    // 保留高分屏细线，同时限制超宽屏缓冲区的面积。
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2000000 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  }

  function advance(now) {
    if (!last) last = now;
    const delta = now - last;
    if (delta >= cadence - .5) {
      elapsed += Math.min(delta, 96);
      last = now;
      draw();
    }
    frame = requestAnimationFrame(advance);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (document.hidden || forced.matches || document.documentElement.classList.contains('still')) return;
    frame = requestAnimationFrame(advance);
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('motionchange', sync);
  forced.addEventListener('change', sync);
  resize();
  sync();
})();
