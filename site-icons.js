// 普通网页没有扩展的跨域读取权限。只加载目标站公开的图片，不传收藏路径或查询参数。
const siteIcons = (() => {
  function originOf(address) {
    let url;
    try { url = new URL(address); } catch { return ''; }
    const host = url.hostname.replace(/\.$/, '');
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !host.includes('.') || /^\d+(?:\.\d+){3}$/.test(host) ||
        /\.(localhost|local|lan|internal|home\.arpa)$/.test(host)) return '';
    return url.origin;
  }

  function paths(origin) {
    return origin === 'https://news.ycombinator.com'
      ? ['y18.svg', 'favicon.ico']
      : ['apple-touch-icon.png', 'favicon.ico'];
  }

  function source(link) {
    if (!link.icon || link.icon.length > 32) return '';
    const origin = originOf(link.url);
    return origin && paths(origin).includes(link.icon) ? origin + '/' + link.icon : '';
  }

  function canDisplay(src) {
    return new Promise(resolve => {
      const img = new Image();
      const timer = setTimeout(() => finish(false), 4000);
      function finish(ok) {
        clearTimeout(timer);
        img.onload = img.onerror = null;
        resolve(ok);
      }
      img.onload = () => finish(img.naturalWidth >= 16 && img.naturalHeight >= 16);
      img.onerror = () => finish(false);
      img.referrerPolicy = 'no-referrer';
      img.src = src;
    });
  }

  async function discover(address, upgrade) {
    const origin = originOf(address);
    if (!origin) return { icon: '', local: true };
    for (const path of paths(origin)) {
      if (upgrade && path !== 'y18.svg') continue;
      if (await canDisplay(origin + '/' + path)) return { icon: path };
    }
    return { icon: '', unavailable: !navigator.onLine };
  }

  return { discover, source };
})();
