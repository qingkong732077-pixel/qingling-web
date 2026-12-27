const STORAGE_KEY = 'qingling-web:quickLinks';
const CATEGORIES_KEY = 'qingling-web:quickCategories';

const grid = document.getElementById('grid');
const modal = document.getElementById('modal');
const modalBox = modal.querySelector('.modal-box');
const modalTitle = document.getElementById('modalTitle');
const linkForm = document.getElementById('linkForm');
const nameInput = document.getElementById('nameInput');
const urlInput = document.getElementById('urlInput');
const formError = document.getElementById('formError');
const saveBtn = document.getElementById('saveBtn');
const saveLabel = saveBtn.querySelector('.btn-label');
const cancelBtn = document.getElementById('cancelBtn');
const importFile = document.getElementById('importFile');
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const emptyTip = document.getElementById('emptyTip');
const toast = document.getElementById('toast');
const toastIcon = toast.querySelector('.toast-icon');
const toastText = toast.querySelector('.toast-text');

let links = [];
let editingId = null;
let isSaving = false;
let lastFocused = null;
let closeTimer = 0;
let toastTimer = 0;

const filterInput = document.getElementById('filterInput');
const addBtn = document.getElementById('addBtn');
const removeBtn = document.getElementById('removeBtn');
const retryIcon = document.getElementById('retryIcon');
const preview = document.getElementById('preview');
const iconStatus = document.getElementById('iconStatus');
const categoryInput = document.getElementById('categoryInput');
const categoryOptions = document.getElementById('categoryOptions');
const categoryChips = document.getElementById('categoryChips');
const categoryTabs = document.getElementById('categoryTabs');
const batchBtn = document.getElementById('batchBtn');
const batchBar = document.getElementById('batchBar');
const batchCount = document.getElementById('batchCount');
const batchSelectAll = document.getElementById('batchSelectAll');
const batchCatInput = document.getElementById('batchCatInput');
const batchMoveBtn = document.getElementById('batchMoveBtn');
const batchDeleteBtn = document.getElementById('batchDeleteBtn');
const batchDoneBtn = document.getElementById('batchDoneBtn');
let originalLink = null;
let activeCategory = '';
let batchMode = false;
const selectedIds = new Set();

const PRESET_CATEGORIES = ['AI 工具', '效率工具', '设计创意', '学习阅读', '影音社区', '生活购物', '其他常用'];
const normalizeCategory = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
function hasToken(text, token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?:^|[^a-z0-9])' + escaped + '(?:[^a-z0-9]|$)').test(text);
}
function inferCategory(link) {
  const name = (link?.name || '').toLowerCase();
  const url = (link?.url || '').toLowerCase();
  const text = name + ' ' + url;
  const rules = [
    ['AI 工具', ['chatgpt', 'openai', 'claude', 'anthropic', 'huggingface', 'gemini', 'deepseek', 'kimi', 'moonshot', 'qwen', 'tongyi', 'yiyan', 'coze', 'dify', 'perplexity', 'midjourney', 'runway', 'suno', 'cursor', 'copilot', 'openmaic', 'open maic', 'ai热点', 'aitmpl', '智能', '大模型'], ['ai', 'gpt', 'llm', 'aigc', 'agi', 'maic']],
    ['设计创意', ['huaban', '花瓣', 'dribbble', 'behance', 'figma', 'canva', 'pinterest', 'unsplash', 'pexels', 'awwwards', 'codepen', 'iconify', 'iconfont', 'logosystem', 'variant', '创意', '设计', '配色', '字体', 'sketch', 'framer', 'coolors', '灵感', '插画'], ['ui', 'ux', 'logo', 'icon', 'svg', 'font']],
    ['学习阅读', ['csdiy', 'coursera', 'udemy', 'edx', 'mooc', 'leetcode', '力扣', 'arxiv', 'scholar', 'wikipedia', '维基', 'notion', 'obsidian', 'yuque', '语雀', 'feishu', '飞书', '书架', '阅读', '小说', '求职', '招聘', '面试', '演讲', '训练', '自学', '教程', '指南', '学习', '课程', '知识', '文档', '.edu.', 'u-tokyo', 'osirisai', '地图', '百科'], ['edu', 'wiki', 'docs', 'cs', 'mit', 'ctf']],
    ['影音社区', ['youtube', 'youtu.be', '油管', 'hackertube', 'bilibili', 'b站', 'acfun', 'twitch', 'netflix', 'spotify', 'music', 'douyin', '抖音', 'iqiyi', '爱奇艺', 'youku', '优酷', 'reddit', 'zhihu', '知乎', 'weibo', '微博', 'x.com', 'twitter', 'discord', 'slack', 'telegram', 't.me', 'v2ex', 'linux.do', 'juejin', '掘金', 'csdn', 'hackernews', 'news.ycombinator', 'gmail', 'outlook', 'mail.', '邮箱', '社区', '论坛', '视频', '影视', '直播', '音乐', '听歌', '游戏', 'steam', 'epicgames'], ['tv', 'bbs', 'sns', 'mail']],
    ['生活购物', ['taobao', '淘宝', 'tmall', '天猫', 'jd.com', '京东', 'pinduoduo', '拼多多', 'amazon', '亚马逊', 'smzdm', '什么值得买', '省省吧', 'ganfan', '购物', '优惠', '省钱', '银行', 'card-fi', 'alipay', '支付宝', '理财', '外卖', '机票', '酒店', '旅行'], ['shop', 'buy', 'pay', 'mall', 'bank']],
    ['效率工具', ['github', 'gitlab', 'gitee', 'stackoverflow', 'developer.mozilla', 'npmjs', 'pypi', 'vercel', 'cloudflare', 'netlify', 'docker', 'localhost', '127.0.0.1', '192.168.', '代理', 'clash', 'huarun', 'google', 'bing', 'blng', 'baidu', '百度', 'yandex', 'duckduckgo', 'searx', 'kagi', '搜索', '检索', '引擎', '翻译', 'translate', 'deepl', '工具', '网盘', '开发', '代码', 'api', 'json', 'regex'], ['git', 'api', 'sdk', 'cli', 'dev', 'vpn', 'tool', 'tools']]
  ];
  for (const [category, phrases] of rules) {
    if (phrases.some(p => text.includes(p))) return category;
  }
  for (const [category, , tokens] of rules) {
    if (tokens.some(t => hasToken(text, t))) return category;
  }
  return '其他常用';
}
function linkCategory(link) {
  return normalizeCategory(link?.category) || inferCategory(link);
}

function readCategoryOrder() {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return [...new Set(parsed.map(normalizeCategory).filter(Boolean))];
  } catch {
    return null;
  }
}

function writeCategoryOrder(list) {
  const clean = [...new Set(list.map(normalizeCategory).filter(Boolean))];
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(clean));
  return clean;
}

function resolveCategoryOrder(grouped) {
  const stored = readCategoryOrder();
  const bySizeDesc = (a, b) => {
    const diff = (grouped.get(b)?.length || 0) - (grouped.get(a)?.length || 0);
    if (diff) return diff;
    const ia = PRESET_CATEGORIES.indexOf(a), ib = PRESET_CATEGORIES.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  };
  if (stored) {
    const seen = new Set(stored);
    const extras = [...grouped.keys()].filter(cat => !seen.has(cat)).sort(bySizeDesc);
    return [...stored, ...extras];
  }
  return [...grouped.keys()].sort(bySizeDesc);
}

function readLinks() {
  const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (!Array.isArray(list) || list.some(item => !item || typeof item.url !== 'string')) {
    throw new Error('invalid data');
  }
  return list;
}

// 全部写入共用同一把锁。在锁内重读，避免旧标签页用之前的快照覆盖其他收藏。
async function updateLinks(change, { silent = false, iconsOnly = false } = {}) {
  try {
    return await navigator.locks.request(STORAGE_KEY, () => {
      const latest = readLinks();
      if (change(latest) === false) return false;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
      if (iconsOnly) displayChanges(latest);
      else links = latest;
      return true;
    });
  } catch {
    if (!silent) showToast('无法写入本地收藏，请检查存储空间或备份', 'error');
    return false;
  }
}

function mergeLinks(list, entries) {
  const seen = new Set(list.map(l => validateNavigationUrl(l.url).url));
  const ids = new Set(list.map(l => l.id));
  let added = 0;
  for (const item of entries) {
    const { valid, url } = validateNavigationUrl(item?.url);
    if (!valid || seen.has(url)) continue;
    const name = typeof item.name === 'string' && item.name.trim().slice(0, 160) || hostname(url);
    const id = typeof item.id === 'string' && /^[\w-]{1,96}$/.test(item.id) && !ids.has(item.id) ? item.id : crypto.randomUUID();
    const icon = isImage(item.icon) ? item.icon : '';
    const category = normalizeCategory(item.category) || inferCategory({ name, url });
    seen.add(url);
    ids.add(id);
    list.push({ id, name, url, icon, category });
    added++;
  }
  return added;
}

async function initialize() {
  try {
    links = readLinks();
    const ids = new Set(links.map(l => l.id));
    if (links.some(l => !l.id || !normalizeCategory(l.category)) || ids.size !== links.length) {
      await updateLinks(list => {
        const unique = new Set();
        for (const item of list) {
          if (!item.id || unique.has(item.id)) item.id = crypto.randomUUID();
          if (!normalizeCategory(item.category)) item.category = inferCategory(item);
          unique.add(item.id);
        }
      });
    }
  } catch {
    showToast('无法读取收藏，请检查浏览器的网站存储权限', 'error');
  }
  render();
  backfillIcons();
}

function displayChanges(latest) {
  const previous = links;
  links = latest;
  const sameCards = latest.length === previous.length && latest.every((l, i) =>
    l.id === previous[i].id && l.name === previous[i].name && l.url === previous[i].url &&
    linkCategory(l) === linkCategory(previous[i]));
  if (!sameCards) return render();
  latest.forEach((l, i) => {
    if (l.icon !== previous[i].icon || l.retryAt !== previous[i].retryAt) paintIcon(l);
  });
}

function syncLinks() {
  try {
    displayChanges(readLinks());
  } catch { showToast('无法同步本地收藏', 'error'); }
}
window.addEventListener('storage', e => {
  if (e.key === STORAGE_KEY) syncLinks();
  if (e.key === CATEGORIES_KEY) render();
});
window.addEventListener('pageshow', e => { if (e.persisted) syncLinks(); });

function hostname(url) {
  try { return new URL(url).hostname; }
  catch { return url.replace(/^https?:\/\//, '').split('/')[0]; }
}

function validateNavigationUrl(input) {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) return { valid: false, url: '', reason: '请填写网址' };
  if (raw.length > 8192 || /[\u0000-\u001f\u007f\\\u202a-\u202e\u2066-\u2069]/.test(raw)) {
    return { valid: false, url: '', reason: '网址过长或包含异常字符，请检查后重试' };
  }
  if (/\s/.test(raw)) {
    return { valid: false, url: '', reason: '网址不能包含空格，请检查后重试' };
  }

  const hasHttpScheme = /^https?:\/\//i.test(raw);
  const isHostWithPort = /^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(raw);
  if (!hasHttpScheme && /^[a-z][a-z0-9+.-]*:/i.test(raw) && !isHostWithPort) {
    return { valid: false, url: '', reason: '仅支持 http:// 或 https:// 协议的网址' };
  }

  const candidate = hasHttpScheme ? raw : 'https://' + raw;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, url: '', reason: '网址格式无效（例如：bilibili.com 或 https://example.com）' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, url: '', reason: '仅支持 http:// 或 https:// 协议的网址' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, url: '', reason: '请移除网址中的账号和密码' };
  }
  const host = parsed.hostname;
  if (!host || /^\.+$/.test(host) || host.startsWith('.') || host.endsWith('..')) {
    return { valid: false, url: '', reason: '网址域名无效，请检查后重试' };
  }

  if (!hasHttpScheme && host !== 'localhost' && !host.includes('.') && !host.startsWith('[')) {
    return { valid: false, url: '', reason: '请输入完整域名或网址（例如：bilibili.com 或 https://example.com）' };
  }

  return { valid: true, url: parsed.href, reason: '' };
}

function logoFor(link) {
  const text = ((link.name || '') + ' ' + (link.url || '')).toLowerCase();
  const rules = [
    ['logo-shop',    ['淘宝', '京东', '购物', '省省吧', 'shop', 'taobao', 'jd.com', '买']],
    ['logo-video',   ['视频', '影视', '油管', 'youtube', 'bilibili', 'b站', '播放', 'tube']],
    ['logo-read',    ['书', '书架', '阅读', '小说', 'book', 'read', '文档']],
    ['logo-design',  ['设计', '创意', 'logo', '配色', '字体', 'design', 'figma', '灵感']],
    ['logo-social',  ['社区', 'reddit', '知乎', '微博', '论坛', 'social', 'x榜单', 'twitter', 'x.com', '马斯克']],
    ['logo-ai',      ['chatgpt', 'gpt', 'claude', '大模型', '智能', 'huggingface', 'gemini', 'deepseek']],
    ['logo-tool',    ['代理', '工具', 'tool', 'vpn', '开发', 'api', 'github']],
    ['logo-search',  ['搜索', 'search', 'google', 'bing', 'blng', 'yandex', '百度', '检索', '引擎']]
  ];
  for (const [file, keys] of rules) {
    if (keys.some(k => k.length <= 2 ? hasToken(text, k) : text.includes(k))) return file;
  }
  return '';
}

function isImage(icon) {
  return typeof icon === 'string' && icon.length <= 1048576 &&
    /^data:image\/(png|x-icon|vnd\.microsoft\.icon|ico|jpeg|gif|webp|avif|svg\+xml)[;,]/i.test(icon);
}

const iconProbeCanvas = document.createElement('canvas');
iconProbeCanvas.width = iconProbeCanvas.height = 32;
const iconProbeCtx = iconProbeCanvas.getContext('2d', { willReadFrequently: true });

function classifyIcon(wrap, img) {
  // 跨域图片可显示，但不能读回像素，避免污染共用画布。
  if (img.dataset.remote) return;
  try {
    iconProbeCtx.clearRect(0, 0, 32, 32);
    iconProbeCtx.drawImage(img, 0, 0, 32, 32);
    const d = iconProbeCtx.getImageData(0, 0, 32, 32).data;
    const cornerPts = [[0,0],[31,0],[0,31],[31,31],[3,3],[28,3],[3,28],[28,28]];
    let cornerVis = 0, vis = 0, lumSum = 0, maxChroma = 0;
    for (const [x, y] of cornerPts) {
      if (d[(y * 32 + x) * 4 + 3] > 200) cornerVis++;
    }
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 32) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const ch = Math.max(r, g, b) - Math.min(r, g, b);
      if (ch > maxChroma) maxChroma = ch;
      lumSum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      vis++;
    }
    const visRatio = vis / 1024;
    const avgLum = lumSum / (vis || 1);
    if (cornerVis >= 4 && visRatio >= 0.85) {
      wrap.dataset.fit = 'full';
    } else if (cornerVis < 4 && maxChroma < 30 && avgLum < 0.35) {
      wrap.dataset.ink = 'dark';
    } else if (cornerVis < 4 && avgLum < 0.5 && visRatio < 0.55) {
      wrap.dataset.ink = 'dim';
    }
  } catch { /* 非同源异常时维持默认展示 */ }
}

function drawIcon(wrap, link) {
  delete wrap.dataset.fit;
  delete wrap.dataset.ink;
  const img = new Image();
  const fallback = link.icon === 'fallback' ? logoFor(link) : '';
  img.alt = '';
  img.className = 'icon';
  const remote = siteIcons.source(link);
  if (remote || isImage(link.icon)) {
    if (remote) {
      img.dataset.remote = '1';
      if (link.icon === 'y18.svg') wrap.dataset.fit = 'full';
    }
    img.onerror = () => {
      if (!img.isConnected) return;
      img.remove();
      wrap.classList.add('pending');
      queueIcon(link, { force: true, broken: true });
    };
    img.onload = () => {
      if (img.naturalWidth < 16 || img.naturalHeight < 16) return img.onerror();
      classifyIcon(wrap, img);
      // 旧版把 Hacker News 的矢量标志缓存成了 18px PNG。只重查该站的小图，保留其它收藏的缓存。
      if (img.isConnected && img.naturalWidth < 56 && hostname(link.url) === 'news.ycombinator.com'
          && /^data:image\/png[;,]/i.test(link.icon) && !(link.retryAt > Date.now())) {
        queueIcon(link, { upgradeUrl: 'https://news.ycombinator.com/' });
      }
    };
    img.src = remote || link.icon;
  } else if (fallback) {
    img.onload = () => classifyIcon(wrap, img);
    img.src = 'icons/' + fallback + '.png';
  } else {
    const waiting = !link.retryAt && link.icon !== 'local';
    wrap.classList.toggle('pending', waiting);
    wrap.textContent = waiting ? '' : Array.from(link.name || hostname(link.url))[0].toUpperCase();
    return;
  }
  wrap.classList.remove('pending');
  wrap.replaceChildren(img);
}

function paintIcon(link) {
  const wrap = document.getElementById('site-' + link.id)?.querySelector('.icon-wrap');
  if (wrap) {
    drawIcon(wrap, link);
    wrap.closest('.site').sourceLink = link;
    wrap.classList.add('updated');
    wrap.onanimationend = () => wrap.classList.remove('updated');
  }
  if (editingId === link.id) updatePreview();
}

function updatePreview() {
  const link = links.find(l => l.id === editingId);
  const same = link && validateNavigationUrl(urlInput.value).url === validateNavigationUrl(link.url).url;
  const loading = same && queued.has(link.id);
  preview.hidden = !same;
  retryIcon.hidden = !same || link.icon === 'local';
  retryIcon.textContent = link?.icon === 'local' ? '手动获取' : '重新获取';
  retryIcon.disabled = !!loading;
  if (same) drawIcon(preview, link);
  iconStatus.textContent = !same ? '保存后自动获取网站图标'
    : loading ? '正在查找网站图标…'
    : isImage(link.icon) || siteIcons.source(link) ? '网站原图标'
    : link.icon === 'local' ? '本地或非 HTTPS 地址，使用首字图标'
    : link.icon === 'fallback' ? '未找到原图标，使用备用图标'
    : '暂时无法获取，稍后重试';
}

// 直接在当前标签页导航到目标 URL，覆盖当前导航页面（体验与地址栏输入网址按 Enter 一致）。
function navigateCurrentTab(url) {
  window.location.assign(url);
}

/* ---------- 轻提示（替代 alert，不打断操作） ---------- */
const undoBtn = document.getElementById('undoBtn');
let undoAction;
function hideToast() {
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  toast.inert = true;
  undoAction = null;
}
function expireToast() {
  clearTimeout(toastTimer);
  if (toast.dataset.tone === 'guide' || (undoAction && toast.matches(':hover,:focus-within'))) return;
  toastTimer = setTimeout(hideToast, undoAction ? 6000 : toast.dataset.tone === 'error' ? 3600 : 2200);
}
function showToast(message, tone = 'success', undo = null) {
  toastText.textContent = message;
  toastIcon.textContent = tone === 'error' ? '!' : tone === 'guide' ? '↔' : '✓';
  toast.dataset.tone = tone;
  undoAction = undo;
  undoBtn.hidden = !undo;
  toast.inert = false;
  toast.classList.add('show');
  expireToast();
}
for (const type of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
  toast.addEventListener(type, () => queueMicrotask(expireToast));
}
undoBtn.onclick = () => {
  const action = undoAction;
  hideToast();
  action?.();
};
document.addEventListener('keydown', e => {
  if (undoAction && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey &&
      e.key.toLowerCase() === 'z' && !e.target.matches('input, textarea, [contenteditable]')) {
    e.preventDefault();
    undoBtn.click();
  }
});

const groupTemplate = document.getElementById('groupTemplate').content.firstElementChild;
const siteTemplate = document.getElementById('siteTemplate').content.firstElementChild;
grid.addEventListener('animationend', e => {
  if (e.animationName === 'arrive') e.target.closest('.site')?.classList.remove('is-new');
});

function createCard(link) {
  const item = siteTemplate.cloneNode(true);
  item.id = 'site-' + link.id;
  item.linkId = link.id;
  item.sourceLink = link;
  const check = validateNavigationUrl(link.url);
  const card = item.querySelector('.card');
  card.href = check.valid ? check.url : '#';
  card.title = link.name + '\n' + (check.valid ? check.url : '无效网址') + '\n分类：' + linkCategory(link);
  if (!check.valid) card.addEventListener('click', e => {
    e.preventDefault();
    showToast(check.reason, 'error');
  });
  drawIcon(item.querySelector('.icon-wrap'), link);
  item.querySelector('.name').textContent = link.name;
  return item;
}

function renderCategoryTabs(ordered, grouped) {
  if (activeCategory && !ordered.includes(activeCategory)) activeCategory = '';
  const entries = ordered.length >= 2
    ? [['', links.length], ...ordered.map(cat => [cat, grouped.get(cat)?.length || 0])]
    : [];
  const buttons = entries.map(([cat, total]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    btn.role = 'tab';
    btn.dataset.category = cat;
    btn.setAttribute('aria-selected', String(activeCategory === cat));
    const label = document.createElement('span');
    label.textContent = cat || '全部';
    const num = document.createElement('span');
    num.className = 'tab-num';
    num.textContent = total;
    btn.append(label, num);
    btn.onclick = () => {
      activeCategory = cat;
      for (const tab of categoryTabs.children) tab.setAttribute('aria-selected', String(tab.dataset.category === activeCategory));
      filterSites();
    };
    if (cat) {
      btn.ondblclick = () => {
        const group = [...grid.children].find(g => g.dataset.category === cat);
        if (group) startCategoryRename(group, cat);
      };
    }
    return btn;
  });
  const addCatBtn = document.createElement('button');
  addCatBtn.type = 'button';
  addCatBtn.id = 'addCatBtn';
  addCatBtn.className = 'cat-tab cat-add';
  addCatBtn.textContent = '+ 分类';
  addCatBtn.onclick = startAddCategory;
  categoryTabs.replaceChildren(...buttons, addCatBtn);
}

function updateGroupWidths() {
  const gridW = grid.clientWidth || Math.max(280, innerWidth - 48);
  const cellW = innerWidth <= 1190 ? 72 : 75;
  const maxCols = Math.max(1, Math.floor((gridW - 20 + 3) / (cellW + 3)));
  for (const group of grid.children) {
    if (group.hidden) continue;
    const count = [...group.querySelector('.category-grid').children].filter(el => !el.hidden).length;
    const cols = Math.max(1, Math.min(count || 1, maxCols));
    group.style.setProperty('--cols', String(cols));
    group.classList.toggle('is-full', !!activeCategory || count > maxCols || links.length > 80);
  }
}

function updateBatchBar() {
  for (const item of grid.querySelectorAll('.site')) {
    if (!links.some(l => l.id === item.linkId)) selectedIds.delete(item.linkId);
    item.classList.toggle('is-selected', batchMode && selectedIds.has(item.linkId));
  }
  const n = selectedIds.size;
  batchCount.textContent = n;
  batchMoveBtn.disabled = n === 0 || !normalizeCategory(batchCatInput.value);
  batchDeleteBtn.disabled = n === 0;
  const visible = [...grid.querySelectorAll('.site:not([hidden])')];
  const allSelected = visible.length > 0 && visible.every(el => selectedIds.has(el.linkId));
  batchSelectAll.textContent = allSelected ? '取消全选' : '全选';
  batchSelectAll.disabled = visible.length === 0;
}

function setBatchMode(on) {
  batchMode = !!on;
  if (!batchMode) selectedIds.clear();
  document.body.classList.toggle('batch-mode', batchMode);
  batchBtn.setAttribute('aria-pressed', String(batchMode));
  batchBar.hidden = !batchMode;
  if (batchMode) {
    populateCategoryControls();
    batchCatInput.value = '';
  }
  updateBatchBar();
}

function startAddCategory() {
  const existingBtn = document.getElementById('addCatBtn');
  if (!existingBtn) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'newCatInput';
  input.className = 'cat-add-input';
  input.maxLength = 40;
  input.placeholder = '输入分类名';
  existingBtn.replaceWith(input);
  input.focus();
  let settled = false;
  const cancel = () => {
    if (settled) return;
    settled = true;
    render();
  };
  const commit = () => {
    if (settled) return;
    settled = true;
    const name = normalizeCategory(input.value);
    if (!name) return render();
    addCategoryBox(name);
  };
  input.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
  });
  input.addEventListener('blur', commit);
}

function addCategoryBox(name) {
  const prevOrder = readCategoryOrder();
  const current = resolveCategoryOrder(groupLinks());
  if (current.includes(name)) {
    activeCategory = '';
    render();
    const target = [...grid.children].find(g => g.dataset.category === name);
    target?.scrollIntoView({ block: 'nearest' });
    showToast('分类「' + name + '」已存在');
    return;
  }
  writeCategoryOrder([...current, name]);
  activeCategory = '';
  render();
  const target = [...grid.children].find(g => g.dataset.category === name);
  target?.scrollIntoView({ block: 'nearest' });
  showToast('已添加分类「' + name + '」', 'success', () => {
    if (prevOrder) writeCategoryOrder(prevOrder);
    else localStorage.removeItem(CATEGORIES_KEY);
    render();
    showToast('已撤销添加分类');
  });
}

function removeEmptyCategory(name) {
  const prevOrder = readCategoryOrder();
  const current = resolveCategoryOrder(groupLinks());
  const next = current.filter(cat => cat !== name);
  writeCategoryOrder(next);
  if (activeCategory === name) activeCategory = '';
  render();
  showToast('已删除空分类「' + name + '」', 'success', () => {
    if (prevOrder) writeCategoryOrder(prevOrder);
    else localStorage.removeItem(CATEGORIES_KEY);
    render();
    showToast('已恢复分类「' + name + '」');
  });
}

function startCategoryRename(group, oldName) {
  const head = group.querySelector('.category-head');
  const titleEl = head.querySelector('.category-name');
  if (!titleEl || head.querySelector('.category-rename-input')) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'category-rename-input';
  input.maxLength = 40;
  input.value = oldName;
  input.setAttribute('aria-label', '重命名分类');
  titleEl.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const cancel = () => {
    if (done) return;
    done = true;
    input.replaceWith(titleEl);
  };
  const commit = async () => {
    if (done) return;
    done = true;
    const nextName = normalizeCategory(input.value);
    if (!nextName || nextName === oldName) {
      input.replaceWith(titleEl);
      return;
    }
    await renameCategory(oldName, nextName);
  };
  input.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  });
  input.addEventListener('blur', commit);
}

async function renameCategory(oldName, nextName) {
  const prevCategories = links.map(l => ({ id: l.id, category: linkCategory(l) }));
  const prevOrder = readCategoryOrder();
  const baseOrder = resolveCategoryOrder(groupLinks());
  const nextOrder = [];
  for (const cat of baseOrder) {
    const mapped = cat === oldName ? nextName : cat;
    if (!nextOrder.includes(mapped)) nextOrder.push(mapped);
  }
  const ok = await updateLinks(list => {
    for (const item of list) {
      if (linkCategory(item) === oldName) item.category = nextName;
    }
  });
  if (!ok) return;
  writeCategoryOrder(nextOrder);
  if (activeCategory === oldName) activeCategory = nextName;
  render();
  showToast('已重命名为「' + nextName + '」', 'success', async () => {
    const prevMap = new Map(prevCategories.map(x => [x.id, x.category]));
    await updateLinks(list => {
      for (const item of list) {
        if (prevMap.has(item.id)) item.category = prevMap.get(item.id);
      }
    }, { silent: true });
    if (prevOrder) writeCategoryOrder(prevOrder);
    else localStorage.removeItem(CATEGORIES_KEY);
    if (activeCategory === nextName) activeCategory = oldName;
    render();
    showToast('已恢复分类名称');
  });
}

function reorderCategories(nextOrder, prevOverride) {
  const prevOrder = prevOverride !== undefined ? prevOverride : readCategoryOrder();
  const boxes = gridMotion.capture({ groupsOnly: true });
  writeCategoryOrder(nextOrder);
  render({ skipMotion: true });
  gridMotion.play(boxes);
  showToast('已调整分类顺序', 'success', () => {
    const undoBoxes = gridMotion.capture({ groupsOnly: true });
    if (prevOrder) writeCategoryOrder(prevOrder);
    else localStorage.removeItem(CATEGORIES_KEY);
    render({ skipMotion: true });
    gridMotion.play(undoBoxes);
    showToast('已恢复分类顺序');
  });
}

function groupLinks() {
  const grouped = new Map();
  for (const link of links) {
    const cat = linkCategory(link);
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(link);
  }
  return grouped;
}

function filterSites() {
  grid.dispatchEvent(new Event('gridchange'));
  gridMotion.stop();
  const query = filterInput.value.trim().toLowerCase();
  let visible = 0;
  for (const group of grid.children) {
    const cat = group.dataset.category;
    const catMatch = !activeCategory || cat === activeCategory;
    let groupVisible = 0;
    const body = group.querySelector('.category-grid');
    for (const item of body.children) {
      const card = item.firstElementChild;
      const matched = catMatch && (!query || card.title.toLowerCase().includes(query));
      if (item.hidden === matched) item.hidden = !matched;
      if (matched) { groupVisible++; visible++; }
    }
    const isEmptyGroup = body.childElementCount === 0;
    const showEmpty = isEmptyGroup && catMatch && !query;
    group.hidden = groupVisible === 0 && !showEmpty;
    group.classList.toggle('is-empty', isEmptyGroup);
    group.querySelector('.category-empty').hidden = !isEmptyGroup;
    group.querySelector('.cat-remove').hidden = !isEmptyGroup;
    group.querySelector('.category-count').textContent = groupVisible;
  }
  updateGroupWidths();
  if (batchMode) updateBatchBar();
  document.getElementById('count').textContent = (query || activeCategory) ? visible + ' / ' + links.length : links.length;
  document.querySelector('.sort-hint').hidden = visible < 2;
  emptyTip.classList.toggle('hidden', visible > 0 || (grid.childElementCount > 0 && !query && !activeCategory));
  emptyTip.textContent = (query || activeCategory) ? '没有匹配的网站，试试其他名称、域名或分类' : '添加第一个网站，或从右上角导入晴铃馆备份。收藏保存在此浏览器。';
}

function render({ highlightId = null, skipMotion = false } = {}) {
  grid.dispatchEvent(new Event('gridchange'));
  const focused = document.activeElement;
  const site = focused.closest('.site');
  const existing = new Map([...grid.querySelectorAll('.site')].map(item => [item.linkId, item]));
  const existingGroups = new Map([...grid.children].map(group => [group.dataset.category, group]));
  const boxes = skipMotion ? new Map() : gridMotion.capture();
  const grouped = groupLinks();
  const ordered = resolveCategoryOrder(grouped);
  const nextGroups = [];
  for (const cat of ordered) {
    const list = grouped.get(cat) || [];
    const group = existingGroups.get(cat) || groupTemplate.cloneNode(true);
    existingGroups.delete(cat);
    group.dataset.category = cat;
    const head = group.querySelector('.category-head');
    if (!head.dataset.wired) {
      head.dataset.wired = '1';
      head.querySelector('.category-name').addEventListener('dblclick', () => startCategoryRename(group, group.dataset.category));
      head.querySelector('.cat-rename').addEventListener('click', e => {
        e.stopPropagation();
        startCategoryRename(group, group.dataset.category);
      });
      head.querySelector('.cat-remove').addEventListener('click', e => {
        e.stopPropagation();
        removeEmptyCategory(group.dataset.category);
      });
    }
    group.querySelector('.category-name').textContent = cat;
    const body = group.querySelector('.category-grid');
    const nextCards = list.map(link => {
      const item = existing.get(link.id);
      const old = item?.sourceLink;
      if (!old || old.name !== link.name || old.url !== link.url || linkCategory(old) !== cat) return createCard(link);
      existing.delete(link.id);
      if (old.icon !== link.icon || old.retryAt !== link.retryAt) drawIcon(item.querySelector('.icon-wrap'), link);
      item.sourceLink = link;
      return item;
    });
    let cursor = body.firstElementChild;
    for (const item of nextCards) {
      if (item.linkId === highlightId) item.classList.add('is-new');
      if (item === cursor) cursor = cursor.nextElementSibling;
      else body.insertBefore(item, cursor);
    }
    nextGroups.push(group);
  }
  for (const node of existing.values()) node.remove();
  for (const oldGroup of existingGroups.values()) oldGroup.remove();
  let groupCursor = grid.firstElementChild;
  for (const group of nextGroups) {
    if (group === groupCursor) groupCursor = groupCursor.nextElementSibling;
    else grid.insertBefore(group, groupCursor);
  }
  grid.classList.toggle('large', links.length > 80);
  renderCategoryTabs(ordered, grouped);
  filterSites();
  if (!skipMotion) gridMotion.play(boxes);
  if (site) {
    const target = document.getElementById(site.id)?.querySelector('.card');
    (target || addBtn).focus({ preventScroll: true });
  }
}

/* ---------- 弹窗 ---------- */
function clearFormError() {
  formError.textContent = '';
  formError.classList.remove('show');
  nameInput.removeAttribute('aria-invalid');
  urlInput.removeAttribute('aria-invalid');
  categoryInput.removeAttribute('aria-invalid');
}

function showFormError(message, field) {
  formError.textContent = message;
  formError.classList.add('show');
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    field.select();
  }
}

function setSaving(on) {
  isSaving = on;
  saveBtn.disabled = on;
  saveBtn.setAttribute('aria-busy', on ? 'true' : 'false');
  saveLabel.textContent = on ? '保存中' : '保存';
  cancelBtn.disabled = removeBtn.disabled = on;
  nameInput.readOnly = on;
  urlInput.readOnly = on;
  categoryInput.readOnly = on;
  for (const chip of categoryChips.children) chip.disabled = on;
}

function knownCategories() {
  const seen = new Set(readCategoryOrder() || []);
  for (const link of links) seen.add(linkCategory(link));
  for (const cat of PRESET_CATEGORIES) seen.add(cat);
  return [...seen];
}

function updateCategoryHint() {
  const autoCat = inferCategory({ name: nameInput.value.trim(), url: urlInput.value.trim() });
  categoryInput.placeholder = '自动：' + autoCat;
}

function syncCategoryChips() {
  const typed = normalizeCategory(categoryInput.value);
  for (const chip of categoryChips.children) {
    chip.setAttribute('aria-pressed', String(chip.dataset.category === typed));
  }
}

function populateCategoryControls() {
  const list = knownCategories();
  categoryOptions.replaceChildren(...list.map(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    return opt;
  }));
  categoryChips.replaceChildren(...list.slice(0, 10).map(cat => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'category-chip';
    btn.dataset.category = cat;
    btn.textContent = cat;
    btn.setAttribute('aria-pressed', 'false');
    btn.onclick = () => {
      if (isSaving) return;
      categoryInput.value = normalizeCategory(categoryInput.value) === cat ? '' : cat;
      updateCategoryHint();
      syncCategoryChips();
    };
    return btn;
  }));
}

function openModal(link, presetCategory = '') {
  clearTimeout(closeTimer);
  lastFocused = document.activeElement;
  hideToast();
  modal.classList.remove('is-closing');
  document.querySelector('main').inert = true;
  document.querySelector('.topbar').inert = true;
  editingId = link ? link.id : null;
  modalTitle.textContent = link ? '编辑网站' : '添加网站';
  nameInput.value = link ? link.name : '';
  urlInput.value = link ? link.url : '';
  categoryInput.value = link ? (normalizeCategory(link.category) || linkCategory(link)) : normalizeCategory(presetCategory);
  populateCategoryControls();
  updateCategoryHint();
  syncCategoryChips();
  clearFormError();
  setSaving(false);
  if (innerWidth > document.documentElement.clientWidth) document.documentElement.style.scrollbarGutter = 'stable';
  modal.classList.remove('hidden');
  originalLink = link;
  removeBtn.hidden = !link;
  updatePreview();
  (link ? nameInput : urlInput).focus();
  if (link) nameInput.select();
}

function closeModal() {
  if (modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
  modal.classList.add('is-closing');
  const finish = () => {
    modal.classList.add('hidden');
    document.documentElement.style.removeProperty('scrollbar-gutter');
    document.querySelector('main').inert = false;
    document.querySelector('.topbar').inert = false;
    modal.classList.remove('is-closing');
    editingId = originalLink = null;
    (lastFocused?.isConnected ? lastFocused : addBtn).focus({ preventScroll: true });
    lastFocused = null;
  };
  const duration = parseFloat(getComputedStyle(modal).transitionDuration) * 1000;
  closeTimer = setTimeout(finish, duration);
}

function unchanged(current) {
  return current && current.name === originalLink.name && current.url === originalLink.url &&
    linkCategory(current) === linkCategory(originalLink);
}

async function removeLink() {
  if (isSaving || !originalLink || !confirm('删除「' + originalLink.name + '」？')) return;
  setSaving(true);
  let deleted, oldIndex;
  const removed = await updateLinks(list => {
    const index = list.findIndex(l => l.id === editingId);
    if (!unchanged(list[index])) return false;
    oldIndex = index;
    [deleted] = list.splice(index, 1);
  });
  setSaving(false);
  if (!removed) {
    showFormError('无法删除，请检查其他标签页的改动或存储空间');
    return;
  }
  render();
  lastFocused = addBtn;
  closeModal();
  showToast('已删除「' + deleted.name + '」', 'success', async () => {
    const ok = await updateLinks(list => {
      if (list.some(l => l.id === deleted.id || validateNavigationUrl(l.url).url === validateNavigationUrl(deleted.url).url)) return false;
      list.splice(oldIndex, 0, deleted);
    }, { silent: true });
    if (!ok) return showToast('未能恢复，请检查重复网址或存储空间', 'error');
    render({ highlightId: deleted.id });
    backfillIcons();
    showToast('已恢复网站');
  });
}

// 查图期间不持有列表写锁。同一条记录同时只允许一个标签页查询。
const queued = new Set();
const jobs = [];
let running = 0;

function queueIcon(link, { force = false, broken = false, manual = false, upgradeUrl = '' } = {}) {
  if (queued.has(link.id) || !validateNavigationUrl(link.url).valid) return;
  queued.add(link.id);
  const job = { link, force, broken, manual, upgradeUrl };
  if (manual) jobs.unshift(job);
  else jobs.push(job);
  runNext();
}

function runNext() {
  if (running >= 3 || !jobs.length) return;
  const { link, force, broken, manual, upgradeUrl } = jobs.shift();
  running++;
  navigator.locks.request('qingling-web:icon:' + link.id, async () => {
    const current = readLinks().find(l => l.id === link.id);
    if (!current || current.url !== link.url || current.icon !== link.icon) return;
    if (upgradeUrl ? current.retryAt > Date.now() : !force && !needsIcon(current)) return;
    const { icon, unavailable, local } = await siteIcons.discover(upgradeUrl || validateNavigationUrl(link.url).url, !!upgradeUrl);
    const ok = await updateLinks(list => {
      const target = list.find(l => l.id === link.id);
      if (!target || target.url !== link.url || target.icon !== current.icon) return false;
      if (icon) {
        target.icon = icon;
        delete target.retryAt;
        delete target.fails;
      } else if (upgradeUrl) {
        target.retryAt = Date.now() + 15 * 60000;
      } else if (local) {
        target.icon = 'local';
        delete target.retryAt;
      } else if (broken || !(isImage(target.icon) || siteIcons.source(target))) {
        target.icon = unavailable ? '' : 'fallback';
        // 连不上时按 15 分钟起逐次翻倍，最长一天，避免对失效站点反复请求。
        target.fails = unavailable ? Math.min((target.fails | 0) + 1, 7) : 0;
        target.retryAt = Date.now() + (unavailable ? Math.min(15 * 60000 * 2 ** (target.fails - 1), 86400000) : 7 * 86400000);
      }
    }, { silent: true, iconsOnly: true });
    if (force && editingId === link.id) {
      if (!ok) showFormError('未能保存图标，请检查本地存储空间');
      else if (!icon) showFormError(unavailable ? '暂时无法连接网站，请稍后重试' : '没有找到可用的新图标');
    }
  }).catch(() => {
    if (force && editingId === link.id) showFormError('暂时无法获取图标，请稍后重试');
  }).finally(() => {
    running--;
    queued.delete(link.id);
    const latest = links.find(l => l.id === link.id);
    if (latest && latest.url !== link.url && needsIcon(latest)) queueIcon(latest);
    if (editingId === link.id) updatePreview();
    runNext();
  });
}

function needsIcon(link) {
  return link.icon !== 'local' && !isImage(link.icon) && !siteIcons.source(link) && !(link.retryAt > Date.now());
}

function backfillIcons() {
  links.filter(needsIcon).forEach(link => queueIcon(link));
}

window.addEventListener('online', () => {
  links.filter(link => !link.icon).forEach(link => queueIcon(link, { force: true }));
});

async function submitLinkForm() {
  if (isSaving || modal.classList.contains('is-closing')) return;
  clearFormError();
  const check = validateNavigationUrl(urlInput.value);
  if (!check.valid) { showFormError(check.reason, urlInput); return; }
  const url = check.url;
  const name = nameInput.value.trim() || hostname(url).replace(/^www\./, '');
  const category = normalizeCategory(categoryInput.value) || inferCategory({ name, url });
  const id = editingId || crypto.randomUUID();
  let error = '';
  setSaving(true);
  const ok = await updateLinks(list => {
    const duplicate = list.find(l => l.id !== id && validateNavigationUrl(l.url).url === url);
    if (duplicate) {
      error = '这个网址已收藏为「' + duplicate.name + '」';
      return false;
    }
    if (editingId) {
      const target = list.find(l => l.id === id);
      if (!unchanged(target)) {
        error = '其他标签页已修改或删除这个网站，请重新打开编辑';
        return false;
      }
      if (validateNavigationUrl(target.url).url !== url) {
        target.icon = '';
        delete target.retryAt;
        delete target.fails;
      }
      Object.assign(target, { name, url, category });
    } else list.push({ id, name, url, icon: '', category });
  }, { silent: true });
  setSaving(false);
  if (!ok) {
    showFormError(error || '无法保存，请检查本地存储空间。填写的内容已保留。', error ? urlInput : null);
    return;
  }
  const query = filterInput.value.trim().toLowerCase();
  if (!(name + '\n' + url + '\n' + category).toLowerCase().includes(query)) filterInput.value = '';
  if (activeCategory && activeCategory !== category) activeCategory = '';
  const storedOrder = readCategoryOrder();
  if (storedOrder && !storedOrder.includes(category)) writeCategoryOrder([...storedOrder, category]);
  render({ highlightId: id });
  lastFocused = document.getElementById('site-' + id).querySelector('.card');
  lastFocused.scrollIntoView({ block: 'nearest' });
  showToast((editingId ? '已保存「' : '已添加「') + name + '」· ' + category);
  closeModal();
  backfillIcons();
}

function exportData() {
  const blob = new Blob([JSON.stringify(links, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '快捷网站备份-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('已导出 ' + links.length + ' 个网站');
}

async function importData(file) {
  try {
    if (file.size > 12 * 1024 * 1024) throw new Error();
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error();
    if (data.length > 2000) {
      showToast('每次最多导入 2,000 条，请拆分备份后重试', 'error');
      return;
    }
    const count = mergeLinks(links.slice(), data);
    if (!count) {
      showToast('没有可添加的网站，请检查重复项或网址格式', 'error');
      return;
    }
    if (!confirm('合并 ' + count + ' 个新网站，跳过 ' + (data.length - count) + ' 个重复或无效条目？现有收藏会保留。\n缺少图标时将访问对应网站，请确认备份来源可信。')) return;
    let added;
    if (!await updateLinks(list => { added = mergeLinks(list, data); })) return;
    filterInput.value = '';
    render();
    showToast('已导入 ' + added + ' 个网站');
    backfillIcons();
  } catch {
    showToast('请选择 12 MB 以内的 JSON 数组备份', 'error');
  }
}

/* ---------- 事件绑定 ---------- */

// 搜索框：输入网址直接当前页跳转，输入关键词在当前页跳 Google 搜索
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (!q) return;
  let target;
  if (/^https?:\/\//i.test(q) || (q.includes('.') && !q.includes(' ')) || /^[a-z0-9.-]+:\d+(?:[/?#]|$)/i.test(q)) {
    const check = validateNavigationUrl(q);
    if (!check.valid) {
      showToast(check.reason, 'error');
      return;
    }
    target = check.url;
  } else {
    target = 'https://www.google.com/search?q=' + encodeURIComponent(q);
  }
  navigateCurrentTab(target);
});

linkForm.addEventListener('submit', (e) => {
  e.preventDefault(); // 绝不让表单刷新页面
  submitLinkForm();
});

linkForm.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  // 输入法组字过程中的 Enter 是"上屏"，不是提交
  if (e.isComposing || e.keyCode === 229) { e.preventDefault(); return; }
  // 按住 Enter 产生的连发不重复提交
  if (e.repeat || isSaving) { e.preventDefault(); return; }
  if (e.target === nameInput || e.target === urlInput || e.target === categoryInput) {
    e.preventDefault();
    submitLinkForm();
  }
});

// 输入时即时清除对应字段的错误态，并刷新自动分类提示
[nameInput, urlInput, categoryInput].forEach(input => {
  input.addEventListener('input', () => {
    if (formError.textContent) clearFormError();
    updateCategoryHint();
    syncCategoryChips();
  });
});

batchBtn.onclick = () => setBatchMode(!batchMode);
batchDoneBtn.onclick = () => setBatchMode(false);
batchCatInput.addEventListener('input', updateBatchBar);
batchCatInput.addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter' && !batchMoveBtn.disabled) {
    e.preventDefault();
    batchMoveBtn.click();
  }
});
batchSelectAll.onclick = () => {
  const visible = [...grid.querySelectorAll('.site:not([hidden])')];
  const allSelected = visible.length > 0 && visible.every(el => selectedIds.has(el.linkId));
  if (allSelected) visible.forEach(el => selectedIds.delete(el.linkId));
  else visible.forEach(el => selectedIds.add(el.linkId));
  updateBatchBar();
};
batchMoveBtn.onclick = async () => {
  const targetCat = normalizeCategory(batchCatInput.value);
  if (!targetCat || !selectedIds.size) return;
  const targets = new Set(selectedIds);
  const prevCats = links.map(l => ({ id: l.id, category: linkCategory(l) }));
  const prevOrder = readCategoryOrder();
  const ok = await updateLinks(list => {
    for (const item of list) if (targets.has(item.id)) item.category = targetCat;
  });
  if (!ok) return;
  const curOrder = readCategoryOrder();
  if (curOrder && !curOrder.includes(targetCat)) writeCategoryOrder([...curOrder, targetCat]);
  selectedIds.clear();
  render();
  showToast('已将 ' + targets.size + ' 个网站移至「' + targetCat + '」', 'success', async () => {
    const map = new Map(prevCats.map(x => [x.id, x.category]));
    await updateLinks(list => {
      for (const item of list) if (map.has(item.id)) item.category = map.get(item.id);
    }, { silent: true });
    if (prevOrder) writeCategoryOrder(prevOrder);
    else localStorage.removeItem(CATEGORIES_KEY);
    render();
    showToast('已撤销批量移动');
  });
};
batchDeleteBtn.onclick = async () => {
  const targets = new Set(selectedIds);
  if (!targets.size || !confirm('确定删除选中的 ' + targets.size + ' 个网站？')) return;
  const snapshot = links.map((l, idx) => ({ idx, item: { ...l } })).filter(x => targets.has(x.item.id));
  const ok = await updateLinks(list => {
    for (let i = list.length - 1; i >= 0; i--) if (targets.has(list[i].id)) list.splice(i, 1);
  });
  if (!ok) return;
  selectedIds.clear();
  render();
  showToast('已删除 ' + snapshot.length + ' 个网站', 'success', async () => {
    const restored = await updateLinks(list => {
      for (const entry of snapshot) {
        if (list.some(l => l.id === entry.item.id)) continue;
        list.splice(Math.min(entry.idx, list.length), 0, entry.item);
      }
    }, { silent: true });
    if (!restored) return;
    render();
    backfillIcons();
    showToast('已恢复删除的网站');
  });
};

grid.addEventListener('click', e => {
  if (!batchMode) return;
  const card = e.target.closest('.card');
  if (card) {
    e.preventDefault();
    const site = card.parentElement;
    if (selectedIds.has(site.linkId)) selectedIds.delete(site.linkId);
    else selectedIds.add(site.linkId);
    updateBatchBar();
    return;
  }
  const head = e.target.closest('.category-head');
  if (head && !e.target.closest('button, input')) {
    const group = head.parentElement;
    const visible = [...group.querySelectorAll('.site:not([hidden])')];
    const allSel = visible.length > 0 && visible.every(el => selectedIds.has(el.linkId));
    if (allSel) visible.forEach(el => selectedIds.delete(el.linkId));
    else visible.forEach(el => selectedIds.add(el.linkId));
    updateBatchBar();
  }
});

window.addEventListener('resize', () => {
  if (grid.childElementCount) updateGroupWidths();
});

addBtn.onclick = () => openModal(null);
removeBtn.onclick = removeLink;
urlInput.addEventListener('input', updatePreview);
retryIcon.onclick = () => {
  clearFormError();
  const link = links.find(l => l.id === editingId);
  if (link) queueIcon(link, { force: true, manual: true });
  updatePreview();
};
filterInput.addEventListener('input', filterSites);
filterInput.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if (e.key === 'Enter') grid.querySelector('.site:not([hidden]) .card')?.focus();
  if (e.key === 'Escape') {
    filterInput.value = '';
    filterSites();
  }
});
document.getElementById('exportBtn').onclick = exportData;
document.getElementById('importBtn').onclick = () => importFile.click();
importFile.onchange = (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; };
cancelBtn.onclick = closeModal;
modal.addEventListener('click', (e) => { if (e.target === modal && !isSaving) closeModal(); });

let lastPointerTouch = false;
window.addEventListener('pointerdown', e => {
  lastPointerTouch = e.pointerType !== 'mouse' && e.button === 0;
}, { capture: true, passive: true });
grid.addEventListener('contextmenu', e => {
  if (e.defaultPrevented || lastPointerTouch || grid.classList.contains('sorting') || batchMode || !modal.classList.contains('hidden')) return;
  const site = e.target.closest('#grid .site');
  if (site && !site.hidden) {
    const current = links.find(row => row.id === site.linkId);
    if (current) {
      e.preventDefault();
      openModal(current);
    }
    return;
  }
  const group = e.target.closest('#grid .category-group');
  if (!group || e.target.closest('button, input')) return;
  const cat = normalizeCategory(group.dataset.category);
  if (!cat) return;
  e.preventDefault();
  openModal(null, cat);
});

document.addEventListener('keydown', (e) => {
  if (modal.classList.contains('hidden')) {
    if (e.key === 'Escape' && batchMode && !e.target.closest('.category-rename-input, #newCatInput')) {
      setBatchMode(false);
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && !e.target.matches('input')) {
      e.preventDefault();
      filterInput.focus();
      filterInput.select();
      return;
    }
    return;
  }
  if (e.key === 'Escape' && !isSaving && !e.isComposing) { closeModal(); return; }
  // 焦点困在弹窗内，Tab 循环不会跑到背后的页面
  if (e.key === 'Tab') {
    const focusables = [...modalBox.querySelectorAll('input, button')].filter(el => !el.disabled && !el.hidden);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  for (const item of grid.querySelectorAll('.site')) {
    const wrap = item.querySelector('.icon-wrap');
    const img = wrap?.querySelector('.icon');
    if (wrap && img?.complete) {
      delete wrap.dataset.fit;
      delete wrap.dataset.ink;
      classifyIcon(wrap, img);
    }
  }
  if (editingId) updatePreview();
});

initialize();
