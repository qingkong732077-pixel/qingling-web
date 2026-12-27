// 切回标签页时校准时间。后台不运行时钟和动效。
(() => {
  const clock = document.getElementById('clock');
  const date = document.getElementById('date');
  const pad = n => String(n).padStart(2, '0');
  let timer;
  function tick() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    const month = now.getMonth() + 1;
    clock.textContent = clock.dateTime = pad(now.getHours()) + ':' + pad(now.getMinutes());
    date.dateTime = [now.getFullYear(), pad(month), pad(now.getDate())].join('-');
    date.textContent = month + '月' + now.getDate() + '日　星期' + '日一二三四五六'[now.getDay()];
    timer = setTimeout(tick, 60000 - Date.now() % 60000 + 20);
  }
  document.addEventListener('visibilitychange', tick);
  tick();

  const grid = document.getElementById('grid');

  const motion = document.getElementById('motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const preference = 'qingling-web:cardMotionOff';
  let off = false;
  try { off = localStorage.getItem(preference) === '1'; } catch {}
  let current, next, frame = 0, x, y;

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    current?.classList.remove('lit');
    current = next = null;
  }

  function configure() {
    clear();
    const enabled = !off && !reduce.matches;
    document.documentElement.classList.toggle('still', !enabled);
    motion.setAttribute('aria-pressed', String(enabled));
    motion.disabled = reduce.matches;
    motion.title = reduce.matches ? '已跟随系统减少动态效果' : (enabled ? '暂停动态壁纸与卡片动效' : '开启动态壁纸与卡片动效');
    document.dispatchEvent(new Event('motionchange'));
  }
  motion.onclick = () => {
    off = !off;
    try { localStorage.setItem(preference, off ? '1' : '0'); } catch {}
    configure();
  };
  window.addEventListener('storage', e => {
    if (e.key === preference) { off = e.newValue === '1'; configure(); }
  });
  reduce.addEventListener('change', configure);
  mouse.addEventListener('change', clear);
  configure();

  // 只读未倾斜的外层尺寸，避免悬浮图标变形后反复改变指针的相对位置。
  function paint() {
    frame = 0;
    if (!next?.isConnected || next.hidden) return clear();
    if (current !== next) current?.classList.remove('lit');
    current = next;
    const box = current.getBoundingClientRect();
    if (!box.width || !box.height) return clear();
    const icon = current.querySelector('.icon-wrap');
    const style = current.style;
    if (icon) {
      const cx = box.left + icon.offsetLeft + icon.offsetWidth / 2;
      const cy = box.top + icon.offsetTop + icon.offsetHeight / 2;
      const dx = Math.max(-1, Math.min(1, (x - cx) / 56));
      const dy = Math.max(-1, Math.min(1, (y - cy) / 56));
      const angle = Math.atan2(y - cy, x - cx);
      style.setProperty('--angle', (90 + angle * 180 / Math.PI).toFixed(1) + 'deg');
      style.setProperty('--iturn', (dx * 18).toFixed(1) + 'deg');
      style.setProperty('--ipitch', (-dy * 16).toFixed(1) + 'deg');
      style.setProperty('--ix', (50 + dx * 42).toFixed(0) + '%');
      style.setProperty('--iy', (50 + dy * 42).toFixed(0) + '%');
    }
    current.classList.add('lit');
  }
  grid.addEventListener('pointermove', e => {
    if (e.buttons || grid.classList.contains('sorting') || off || reduce.matches || !mouse.matches || e.pointerType !== 'mouse') return;
    next = e.target.closest('.site');
    if (!next) return clear();
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(paint);
  }, { passive: true });
  for (const type of ['pointerdown', 'pointerleave', 'pointercancel', 'focusin', 'sortstart', 'gridchange']) grid.addEventListener(type, clear);
  for (const type of ['blur', 'scroll', 'resize', 'pagehide']) window.addEventListener(type, clear);
  document.addEventListener('visibilitychange', clear);
})();

// 只记录视口附近的位置。编辑、跨标签同步、落下与撤销沿同一节奏移动。
const gridMotion = (() => {
  const flights = new Map();

  function stopFlights() {
    for (const animation of flights.values()) animation.cancel();
    flights.clear();
  }
  document.addEventListener('motionchange', stopFlights);

  function capture({ groupsOnly = false, tabsOnly = false } = {}) {
    const grid = document.getElementById('grid');
    const boxes = new Map();
    if (document.hidden || document.documentElement.classList.contains('still')) return boxes;
    if (tabsOnly) {
      for (const tab of document.getElementById('categoryTabs').children) {
        if (!tab.hidden) boxes.set(tab, tab.getBoundingClientRect());
      }
      return boxes;
    }
    if (!grid.childElementCount) return boxes;
    if (groupsOnly) {
      for (const group of grid.children) {
        if (group.hidden) continue;
        const box = group.getBoundingClientRect();
        if (box.bottom >= -140 && box.top <= innerHeight + 140) boxes.set(group, box);
      }
      return boxes;
    }
    for (const group of grid.children) {
      if (group.hidden) continue;
      const gBox = group.getBoundingClientRect();
      if (gBox.bottom < -140 || gBox.top > innerHeight + 140) continue;
      const body = group.querySelector('.category-grid') || group;
      const css = getComputedStyle(body);
      const columns = Math.max(1, css.gridTemplateColumns.split(' ').length);
      const items = [...body.children].filter(node => !node.hidden);
      if (!items.length) continue;
      const pitch = items[0].getBoundingClientRect().height + (parseFloat(css.rowGap) || 0);
      const top = body.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor((-140 - top) / pitch)) * columns;
      const last = Math.min(items.length, Math.ceil((innerHeight + 140 - top) / pitch) * columns);
      for (let i = first; i < last; i++) boxes.set(items[i], items[i].getBoundingClientRect());
    }
    return boxes;
  }

  function play(boxes) {
    stopFlights();
    if (!boxes.size || document.hidden || document.documentElement.classList.contains('still')) return;
    const timing = getComputedStyle(document.getElementById('grid'));
    const options = { duration: parseFloat(timing.getPropertyValue('--settle')), easing: timing.getPropertyValue('--ease').trim() };
    for (const [node, before] of boxes) {
      if (!node.isConnected) continue;
      const end = node.getBoundingClientRect();
      const x = before.left - end.left, y = before.top - end.top;
      if (!end.width || Math.hypot(x,y) < .6 || Math.abs(y) > innerHeight) continue;
      const a = node.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], options);
      flights.set(node, a);
      a.onfinish = () => { if (flights.get(node) === a) flights.delete(node); };
    }
  }
  return { capture, play, stop: stopFlights };
})();
