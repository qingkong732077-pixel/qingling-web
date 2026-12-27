// 支持三层拖拽：1) 网站卡片（同组 GPU 让位 / 跨组含空分类移入）；2) 分类框实时让位重排；3) 顶部筛选胶囊标签拖动排序。
(() => {
  const status = document.getElementById('sortStatus');
  let pending, drag, saving = false, suppressClick = false;
  const clamp = (n, max) => Math.max(0, Math.min(max, n));
  const steps = { ArrowLeft: -1, ArrowRight: 1 };
  const motion = () => !document.documentElement.classList.contains('still');
  const moveNode = (parent, node, ref) =>
    typeof parent.moveBefore === 'function' ? parent.moveBefore(node, ref) : parent.insertBefore(node, ref);

  function layout(item) {
    const sourceEl = item.closest('.category-group');
    if (!sourceEl) return;
    const groups = [];
    const flat = [];
    let sourceGroup = null;
    for (const gEl of grid.children) {
      if (gEl.hidden) continue;
      const body = gEl.querySelector('.category-grid');
      const items = [...body.children].filter(el => !el.hidden);
      const css = getComputedStyle(body);
      const tracks = css.gridTemplateColumns.split(' ');
      const columns = Math.max(1, tracks.length);
      const box = body.getBoundingClientRect();
      const gBox = gEl.getBoundingClientRect();
      const gap = parseFloat(css.columnGap) || 0;
      const trackW = parseFloat(tracks[0]) || ((box.width - gap * (columns - 1)) / columns);
      const dx = trackW + gap;
      const height = items[0]?.getBoundingClientRect().height || 92;
      const dy = height + (parseFloat(css.rowGap) || 0);
      const info = {
        el: gEl, body, category: gEl.dataset.category, items, columns, dx, dy,
        width: dx - gap, height, left: box.left, top: box.top + scrollY,
        gLeft: gBox.left, gRight: gBox.right, gTop: gBox.top + scrollY, gBottom: gBox.bottom + scrollY
      };
      const startFlat = flat.length;
      info.startFlat = startFlat;
      for (let i = 0; i < items.length; i++) flat.push({ item: items[i], group: info, index: i });
      groups.push(info);
      if (gEl === sourceEl) sourceGroup = info;
    }
    if (!sourceGroup || (flat.length < 2 && groups.length < 2)) return;
    const from = sourceGroup.items.indexOf(item);
    if (from < 0) return;
    return {
      mode: 'item', item, groups, flat, sourceGroup, targetGroup: sourceGroup,
      from, to: from, targetIndex: from,
      columns: sourceGroup.columns, dx: sourceGroup.dx, dy: sourceGroup.dy,
      width: sourceGroup.width, height: sourceGroup.height,
      left: sourceGroup.left, top: sourceGroup.top, items: sourceGroup.items,
      fromFlat: sourceGroup.startFlat + from, toFlat: sourceGroup.startFlat + from,
      order: links.map(link => ({ id: link.id, category: linkCategory(link) })),
      moved: new Set(), frame: 0
    };
  }

  function measureGroupBoxes(groups) {
    return groups.map(g => {
      const r = g.getBoundingClientRect();
      return {
        el: g, category: g.dataset.category,
        left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY,
        cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2 + scrollY
      };
    });
  }

  function groupLayout(groupEl) {
    const groups = [...grid.children].filter(g => !g.hidden && g.dataset.category);
    if (groups.length < 2) return;
    const from = groups.indexOf(groupEl);
    if (from < 0) return;
    const boxes = measureGroupBoxes(groups);
    return {
      mode: 'group', item: groupEl, groups, boxes, from,
      prevStoredOrder: readCategoryOrder(),
      fromOrder: resolveCategoryOrder(groupLinks()),
      width: boxes[from].right - boxes[from].left,
      height: boxes[from].bottom - boxes[from].top,
      justSwapped: null, swapX: 0, swapY: 0, cooldown: 0, frame: 0
    };
  }

  function measureTabBoxes(tabs) {
    return tabs.map(t => {
      const r = t.getBoundingClientRect();
      return { el: t, category: t.dataset.category, left: r.left, right: r.right, top: r.top, bottom: r.bottom, cx: (r.left + r.right) / 2 };
    });
  }

  function tabLayout(pillEl) {
    const tabs = [...categoryTabs.children].filter(el => el.dataset.category);
    if (tabs.length < 2) return;
    const from = tabs.indexOf(pillEl);
    if (from < 0) return;
    const boxes = measureTabBoxes(tabs);
    return {
      mode: 'tab', item: pillEl, tabs, boxes, from,
      prevStoredOrder: readCategoryOrder(),
      fromOrder: resolveCategoryOrder(groupLinks()),
      width: boxes[from].right - boxes[from].left,
      height: boxes[from].bottom - boxes[from].top,
      justSwapped: null, swapX: 0, cooldown: 0, frame: 0
    };
  }

  function position(d, i) {
    return { x: d.left + (i % d.columns) * d.dx, y: d.top + Math.floor(i / d.columns) * d.dy - scrollY };
  }

  function shift(d, i, dest) {
    const site = d.items[i];
    if (i === dest) {
      site.style.removeProperty('transform');
      d.moved.delete(site);
      return;
    }
    const a = position(d, i), b = position(d, dest);
    site.style.transform = 'translate3d(' + (b.x - a.x) + 'px,' + (b.y - a.y) + 'px,0)';
    d.moved.add(site);
  }

  function clearTargetHighlight(d) {
    for (const g of d.groups) g.el?.classList.remove('drop-target');
  }

  function resetSourceShifts(d) {
    for (const node of d.moved) node.style.removeProperty('transform');
    d.moved.clear();
    d.to = d.from;
  }

  function preview(d, to) {
    if (d.to === to) return;
    for (let i = Math.min(d.to, to); i <= Math.max(d.to, to); i++) {
      if (i === d.from) continue;
      const delta = i > d.from && i <= to ? -1 : i < d.from && i >= to ? 1 : 0;
      shift(d, i, i + delta);
    }
    d.to = to;
    shift(d, d.from, to);
  }

  function setTargetGroup(d, g) {
    if (d.targetGroup !== g) {
      clearTargetHighlight(d);
      d.targetGroup = g;
      if (g !== d.sourceGroup) {
        resetSourceShifts(d);
        g.el.classList.add('drop-target');
      }
    }
  }

  function findGroupAt(d, px, pyDoc) {
    for (const g of d.groups) {
      if (px >= g.gLeft - 6 && px <= g.gRight + 6 && pyDoc >= g.gTop - 6 && pyDoc <= g.gBottom + 6) return g;
    }
    return d.targetGroup || d.sourceGroup;
  }

  function placeGroup(d) {
    const x = clamp(d.x - d.ox, document.documentElement.clientWidth - d.width);
    const y = clamp(d.y - d.oy, innerHeight - d.height);
    d.ghost.style.translate = x + 'px ' + y + 'px';
    const py = d.y + scrollY;
    if (d.justSwapped && Math.hypot(d.x - d.swapX, py - d.swapY) > 28) d.justSwapped = null;
    const kids = [...grid.children];
    const slotIdx = kids.indexOf(d.item);
    if (slotIdx < 0) return;

    let anchorEl = null;
    let ref = null;
    const hit = d.boxes.find(b => b.el !== d.item && d.x >= b.left && d.x <= b.right && py >= b.top && py <= b.bottom);
    if (hit) {
      if (hit.el === d.justSwapped) return;
      const targetIdx = kids.indexOf(hit.el);
      if (targetIdx < 0 || targetIdx === slotIdx) return;
      anchorEl = hit.el;
      ref = targetIdx < slotIdx ? hit.el : hit.el.nextElementSibling;
    } else {
      // Allow dropping into open space to the left/right of or between boxes on the same visual row.
      const rowSibs = d.boxes.filter(b => b.el !== d.item && py >= b.top - 10 && py <= b.bottom + 10);
      if (!rowSibs.length) return;
      if (d.x > rowSibs.at(-1).right) {
        anchorEl = rowSibs.at(-1).el;
        ref = anchorEl.nextElementSibling;
      } else if (d.x < rowSibs[0].left) {
        anchorEl = rowSibs[0].el;
        ref = anchorEl;
      } else {
        const before = rowSibs.find(b => d.x < b.cx);
        anchorEl = before ? before.el : rowSibs.at(-1).el;
        ref = before ? before.el : anchorEl.nextElementSibling;
      }
      if (anchorEl === d.justSwapped || ref === d.item || ref === d.item.nextElementSibling) return;
    }

    const flip = gridMotion.capture({ groupsOnly: true });
    gridMotion.stop();
    moveNode(grid, d.item, ref);
    d.groups = [...grid.children].filter(g => !g.hidden && g.dataset.category);
    d.boxes = measureGroupBoxes(d.groups);
    gridMotion.play(flip);
    d.justSwapped = anchorEl;
    d.swapX = d.x;
    d.swapY = py;
  }

  function placeTab(d) {
    const x = clamp(d.x - d.ox, document.documentElement.clientWidth - d.width);
    const y = clamp(d.y - d.oy, innerHeight - d.height);
    d.ghost.style.translate = x + 'px ' + y + 'px';
    if (d.justSwapped && Math.abs(d.x - d.swapX) > 20) d.justSwapped = null;
    const hit = d.boxes.find(b => b.el !== d.item && d.x >= b.left && d.x <= b.right && d.y >= b.top - 14 && d.y <= b.bottom + 14);
    if (!hit || hit.el === d.justSwapped) return;
    const flip = gridMotion.capture({ tabsOnly: true });
    gridMotion.stop();
    const kids = [...categoryTabs.children];
    const slotIdx = kids.indexOf(d.item);
    const targetIdx = kids.indexOf(hit.el);
    if (slotIdx < 0 || targetIdx < 0 || slotIdx === targetIdx) return;
    moveNode(categoryTabs, d.item, targetIdx < slotIdx ? hit.el : hit.el.nextElementSibling);
    d.tabs = [...categoryTabs.children].filter(el => el.dataset.category);
    d.boxes = measureTabBoxes(d.tabs);
    gridMotion.play(flip);
    d.justSwapped = hit.el;
    d.swapX = d.x;
  }

  function place(d) {
    if (d.mode === 'group') return placeGroup(d);
    if (d.mode === 'tab') return placeTab(d);
    const x = clamp(d.x - d.ox - d.padX, d.limitX) + d.padX;
    const y = clamp(d.y - d.oy - d.padY, d.limitY) + d.padY;
    d.ghost.style.translate = x + 'px ' + y + 'px';
    const g = findGroupAt(d, d.x, d.y + scrollY);
    setTargetGroup(d, g);
    if (!g.items.length) {
      d.targetIndex = 0;
      return;
    }
    const col = clamp(Math.floor((d.x - g.left + (g.dx - g.width) / 2) / g.dx), g.columns - 1);
    const row = Math.max(0, Math.floor((d.y + scrollY - g.top + (g.dy - g.height) / 2) / g.dy));
    if (g === d.sourceGroup) {
      const to = Math.min(row * g.columns + col, g.items.length - 1);
      d.targetIndex = to;
      preview(d, to);
    } else {
      d.targetIndex = Math.min(row * g.columns + col, g.items.length);
    }
  }

  function moveFrame(now) {
    const d = drag;
    d.frame = 0;
    const edge = Math.min(72, innerHeight * .15);
    const speed = clamp((d.y - innerHeight + edge) / edge, 1) - clamp((edge - d.y) / edge, 1);
    const elapsed = Math.min(32, now - (d.last || now - 16));
    const before = scrollY;
    if (speed && d.mode !== 'tab') window.scrollBy(0, Math.sign(speed) * Math.ceil(speed ** 2 * elapsed * 1.1));
    d.last = now;
    place(d);
    if (scrollY !== before) d.frame = requestAnimationFrame(moveFrame);
  }

  function startGroup(groupEl, pointer) {
    const d = groupLayout(groupEl);
    if (!d) return;
    hideToast();
    drag = d;
    gridMotion.stop();
    grid.dispatchEvent(new Event('sortstart'));
    grid.classList.add('sorting');
    groupEl.classList.add('group-slot');
    suppressClick = true;
    d.id = pointer.id;
    d.x = pointer.x;
    d.y = pointer.y;
    d.ox = pointer.startX - pointer.box.left;
    d.oy = pointer.startY - pointer.box.top;
    d.ghost = groupEl.cloneNode(true);
    d.ghost.inert = true;
    d.ghost.classList.add('drag-copy');
    d.ghost.style.width = d.width + 'px';
    d.ghost.style.height = d.height + 'px';
    document.body.append(d.ghost);
    grid.setPointerCapture(d.id);
    placeGroup(d);
    d.frame = requestAnimationFrame(moveFrame);
  }

  function startTab(pillEl, pointer) {
    const d = tabLayout(pillEl);
    if (!d) return;
    hideToast();
    drag = d;
    gridMotion.stop();
    pillEl.classList.add('tab-slot');
    suppressClick = true;
    d.id = pointer.id;
    d.x = pointer.x;
    d.y = pointer.y;
    d.ox = pointer.startX - pointer.box.left;
    d.oy = pointer.startY - pointer.box.top;
    d.ghost = pillEl.cloneNode(true);
    d.ghost.inert = true;
    d.ghost.classList.add('drag-copy');
    d.ghost.style.width = d.width + 'px';
    d.ghost.style.height = d.height + 'px';
    document.body.append(d.ghost);
    categoryTabs.setPointerCapture(d.id);
    placeTab(d);
    d.frame = requestAnimationFrame(moveFrame);
  }

  function start(item, pointer) {
    const d = layout(item);
    if (!d) return;
    hideToast();
    drag = d;
    d.keyboard = !pointer;
    gridMotion.stop();
    grid.dispatchEvent(new Event('sortstart'));
    grid.classList.add('sorting');
    item.classList.add(d.keyboard ? 'picked' : 'slot');
    if (pointer) {
      suppressClick = true;
      d.id = pointer.id;
      d.x = pointer.x;
      d.y = pointer.y;
      d.ox = pointer.startX - pointer.box.left;
      d.oy = pointer.startY - pointer.box.top;
      const extra = motion() ? .025 : 0;
      d.padX = d.ox * extra;
      d.padY = d.oy * extra;
      d.limitX = document.documentElement.clientWidth - d.width * (1 + extra);
      d.limitY = innerHeight - d.height * (1 + extra);
      d.ghost = item.querySelector('.card').cloneNode(true);
      d.ghost.removeAttribute('href');
      d.ghost.inert = true;
      d.ghost.classList.add('drag-copy');
      d.ghost.style.transformOrigin = d.ox + 'px ' + d.oy + 'px';
      d.ghost.style.width = d.width + 'px';
      d.ghost.style.height = d.height + 'px';
      document.body.append(d.ghost);
      item.setPointerCapture(d.id);
      place(d);
      d.frame = requestAnimationFrame(moveFrame);
    } else {
      status.textContent = '已选中「' + d.sourceGroup.category + '」第 ' + (d.from + 1) + ' 项，方向键移动，回车放下，Esc 取消';
      showToast('方向键调整顺序或跨分类移动，回车放下，Esc 取消', 'guide');
    }
  }

  function snapshot(d) {
    const boxes = motion() ? gridMotion.capture() : new Map();
    if (motion() && d.item.isConnected) boxes.set(d.item, (d.ghost || d.item).getBoundingClientRect());
    return boxes;
  }

  function settle(d, order) {
    const boxes = d.item.isConnected ? snapshot(d) : new Map();
    gridMotion.stop();
    d.ghost?.remove();
    clearTargetHighlight(d);
    grid.classList.remove('sorting');
    d.item.classList.remove('picked', 'slot');
    for (const node of d.moved) node.style.removeProperty('transform');
    if (order) {
      render();
      if (d.keyboard || d.refocus) {
        const nextCard = document.getElementById(d.item.id)?.querySelector('.card');
        nextCard?.focus({ preventScroll: true });
        nextCard?.scrollIntoView({ block: 'nearest' });
      }
    }
    if (!order && d.keyboard) d.item.scrollIntoView({ block: 'nearest' });
    gridMotion.play(boxes);
  }

  const sameState = (list, expected) =>
    list.length === expected.length &&
    list.every((row, i) => row.id === expected[i].id && linkCategory(row) === expected[i].category);

  async function save(d, expected, nextOrder, movedCrossCategory = false, undo = false) {
    saving = true;
    let conflict = false;
    const ok = await updateLinks(list => {
      if (!sameState(list, expected)) { conflict = true; return false; }
      const current = new Map(list.map(row => [row.id, row]));
      nextOrder.forEach((entry, i) => {
        const row = current.get(entry.id);
        row.category = entry.category;
        list[i] = row;
      });
    }, { silent: true });
    saving = false;
    if (ok && sameState(links, nextOrder)) {
      if (d.item.isConnected) settle(d, nextOrder);
      else settle(d);
      if (undo) return showToast('已恢复原顺序');
      const message = movedCrossCategory
        ? '已移入「' + d.targetGroup.category + '」'
        : d.flat.length < nextOrder.length
          ? '已调整当前筛选顺序'
          : '已移至「' + d.targetGroup.category + '」第 ' + (d.targetIndex + 1) + ' 位';
      showToast(message, 'success', () => {
        const node = document.getElementById(d.item.id);
        if (!node || !sameState(links, nextOrder)) return showToast('列表已变更，无法撤销本次排序', 'error');
        const current = layout(node);
        const back = current || { item: node, groups: [], flat: [], moved: new Set(), sourceGroup: { category: '' }, targetGroup: { category: '' }, targetIndex: 0 };
        back.refocus = document.activeElement === undoBtn && !node.hidden;
        return save(back, nextOrder, expected, movedCrossCategory, true);
      });
    } else {
      settle(d);
      syncLinks();
      showToast(conflict || ok ? '其他标签页已更新列表，请重新调整' : '排序未保存，已恢复原位', 'error');
    }
  }

  function buildOrder(d) {
    const movedId = d.item.linkId;
    if (d.targetGroup === d.sourceGroup) {
      if (d.from === d.to) return null;
      const ids = d.sourceGroup.items.map(item => item.linkId);
      const visible = new Set(ids);
      ids.splice(d.to, 0, ids.splice(d.from, 1)[0]);
      let idx = 0;
      return d.order.map(entry => visible.has(entry.id)
        ? { id: ids[idx++], category: entry.category }
        : entry);
    }
    const targetCategory = d.targetGroup.category;
    const withoutMoved = d.order.filter(entry => entry.id !== movedId);
    const targetItems = d.targetGroup.items;
    let insertAt;
    if (!targetItems.length) {
      insertAt = withoutMoved.length;
    } else if (d.targetIndex < targetItems.length) {
      const anchorId = targetItems[d.targetIndex].linkId;
      insertAt = withoutMoved.findIndex(entry => entry.id === anchorId);
    } else {
      const lastId = targetItems[targetItems.length - 1].linkId;
      insertAt = withoutMoved.findIndex(entry => entry.id === lastId) + 1;
    }
    if (insertAt < 0) insertAt = withoutMoved.length;
    withoutMoved.splice(insertAt, 0, { id: movedId, category: targetCategory });
    return withoutMoved;
  }

  function resetPending() {
    clearTimeout(pending?.timer);
    pending = null;
  }

  function finishGroup(commit) {
    resetPending();
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    if (d.id != null && grid.hasPointerCapture(d.id)) grid.releasePointerCapture(d.id);
    d.ghost?.remove();
    grid.classList.remove('sorting');
    d.item.classList.remove('group-slot');
    const visibleCats = [...grid.children].filter(g => !g.hidden && g.dataset.category).map(g => g.dataset.category);
    const hiddenCats = d.fromOrder.filter(c => !visibleCats.includes(c));
    const nextOrder = [...visibleCats, ...hiddenCats];
    if (!commit || nextOrder.every((c, i) => c === d.fromOrder[i])) {
      render();
      status.textContent = '分类顺序未变';
      return;
    }
    reorderCategories(nextOrder, d.prevStoredOrder);
  }

  function finishTab(commit) {
    resetPending();
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    if (d.id != null && categoryTabs.hasPointerCapture(d.id)) categoryTabs.releasePointerCapture(d.id);
    d.ghost?.remove();
    d.item.classList.remove('tab-slot');
    const tabCats = [...categoryTabs.children].map(el => el.dataset.category).filter(Boolean);
    const hiddenCats = d.fromOrder.filter(c => !tabCats.includes(c));
    const nextOrder = [...tabCats, ...hiddenCats];
    if (!commit || nextOrder.every((c, i) => c === d.fromOrder[i])) {
      render();
      status.textContent = '分类顺序未变';
      return;
    }
    reorderCategories(nextOrder, d.prevStoredOrder);
  }

  function finish(commit) {
    if (drag?.mode === 'group') return finishGroup(commit);
    if (drag?.mode === 'tab') return finishTab(commit);
    resetPending();
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    if (d.id != null && d.item.hasPointerCapture(d.id)) d.item.releasePointerCapture(d.id);
    if (d.keyboard) hideToast();
    const nextOrder = commit ? buildOrder(d) : null;
    if (!nextOrder) {
      settle(d);
      status.textContent = commit ? '顺序未变' : '已取消排序';
      return;
    }
    save(d, d.order, nextOrder, d.targetGroup !== d.sourceGroup);
  }
  function cancel() { finish(false); }

  grid.addEventListener('dragstart', e => e.preventDefault());
  categoryTabs.addEventListener('dragstart', e => e.preventDefault());
  window.addEventListener('pointerdown', e => {
    if (pending || drag) { cancel(); return; }
    suppressClick = false;
    if (saving || !e.isPrimary || e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const pill = e.target.closest('#categoryTabs .cat-tab[data-category]:not([data-category=""])');
    if (pill) {
      pending = {
        mode: 'tab', item: pill, box: pill.getBoundingClientRect(), id: e.pointerId,
        touch: e.pointerType !== 'mouse', startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY
      };
      if (pending.touch) pending.timer = setTimeout(pick, 340);
      return;
    }
    const groupEl = e.target.closest('#grid .category-group');
    if (groupEl && !e.target.closest('.card, button, input')) {
      pending = {
        mode: 'group', item: groupEl, box: groupEl.getBoundingClientRect(), id: e.pointerId,
        touch: e.pointerType !== 'mouse', startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY
      };
      if (pending.touch) pending.timer = setTimeout(pick, 340);
      return;
    }
    if (document.body.classList.contains('batch-mode')) return;
    const item = e.target.closest('#grid .card')?.parentElement;
    if (!item) return;
    pending = {
      mode: 'item', item, box: item.getBoundingClientRect(), id: e.pointerId,
      touch: e.pointerType !== 'mouse', startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY
    };
    if (pending.touch) pending.timer = setTimeout(pick, 340);
  }, true);

  function pick() {
    const p = pending;
    resetPending();
    if (!p?.item.isConnected) return;
    if (p.mode === 'group') startGroup(p.item, p);
    else if (p.mode === 'tab') startTab(p.item, p);
    else start(p.item, p);
  }

  window.addEventListener('pointermove', e => {
    if (pending?.id === e.pointerId) {
      pending.x = e.clientX;
      pending.y = e.clientY;
      if (Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY) < (pending.touch ? 8 : 6)) return;
      if (pending.touch) resetPending();
      else pick();
    }
    if (drag?.id !== e.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.frame) drag.frame = requestAnimationFrame(moveFrame);
  }, { passive: true });

  grid.addEventListener('touchmove', e => {
    if (drag && !drag.keyboard && e.cancelable) e.preventDefault();
  }, { passive: false });
  grid.addEventListener('contextmenu', e => {
    if (pending?.touch || (drag && !drag.keyboard)) e.preventDefault();
  });
  window.addEventListener('pointerup', e => {
    if (pending?.id === e.pointerId) resetPending();
    if (drag?.id !== e.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    place(drag);
    finish(e.clientX >= 0 && e.clientX < innerWidth && e.clientY >= 0 && e.clientY < innerHeight);
  });
  window.addEventListener('click', e => {
    if (!suppressClick || !e.detail) return;
    suppressClick = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  for (const type of ['pointercancel','lostpointercapture']) window.addEventListener(type, e => {
    if (e.pointerId === drag?.id || e.pointerId === pending?.id) cancel();
  });
  for (const type of ['blur','pagehide','resize']) window.addEventListener(type, cancel);
  window.addEventListener('scroll', () => {
    if (drag && !drag.keyboard && !drag.frame) drag.frame = requestAnimationFrame(moveFrame);
  }, { passive: true });
  document.addEventListener('visibilitychange', cancel);
  grid.addEventListener('gridchange', cancel);

  function moveKeyboard(d, key) {
    const slot = d.flat[d.toFlat];
    let nextFlat = d.toFlat;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      nextFlat = clamp(d.toFlat + steps[key], d.flat.length - 1);
    } else {
      const g = slot.group;
      const inGroup = slot.index + (key === 'ArrowUp' ? -g.columns : g.columns);
      if (inGroup >= 0 && inGroup < g.items.length) {
        nextFlat = g.startFlat + inGroup;
      } else {
        const gIdx = d.groups.indexOf(g) + (key === 'ArrowUp' ? -1 : 1);
        if (gIdx >= 0 && gIdx < d.groups.length) {
          const adj = d.groups[gIdx];
          const col = slot.index % g.columns;
          const rowTarget = key === 'ArrowUp' ? adj.items.length - 1 : Math.min(col, adj.items.length - 1);
          nextFlat = adj.startFlat + rowTarget;
        } else {
          nextFlat = key === 'ArrowUp' ? g.startFlat : g.startFlat + g.items.length - 1;
        }
      }
    }
    if (nextFlat === d.toFlat) return;
    d.toFlat = nextFlat;
    const dest = d.flat[nextFlat];
    setTargetGroup(d, dest.group);
    if (dest.group === d.sourceGroup) {
      d.targetIndex = dest.index;
      preview(d, dest.index);
    } else {
      d.targetIndex = (key === 'ArrowUp' && dest.index === dest.group.items.length - 1) ? dest.group.items.length : dest.index;
    }
    const y = dest.group.top + Math.floor(dest.index / dest.group.columns) * dest.group.dy - scrollY;
    const margin = Math.min(88, (innerHeight - d.height) / 2);
    if (y < 12) window.scrollBy(0, y - 12);
    else if (y + d.height > innerHeight - margin) window.scrollBy(0, y + d.height - innerHeight + margin);
    status.textContent = '「' + dest.group.category + '」第 ' + (dest.index + 1) + ' 位';
  }

  document.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const head = e.target.closest('#grid .category-head');
    if (head && !e.target.closest('input, button')) {
      const arrow = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key);
      if (arrow && e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const cat = head.parentElement.dataset.category;
        const visibleCats = [...grid.children].filter(g => !g.hidden && g.dataset.category).map(g => g.dataset.category);
        const idx = visibleCats.indexOf(cat);
        const delta = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
        const nextIdx = clamp(idx + delta, visibleCats.length - 1);
        if (idx >= 0 && nextIdx !== idx) {
          visibleCats.splice(nextIdx, 0, visibleCats.splice(idx, 1)[0]);
          const full = resolveCategoryOrder(groupLinks());
          const hiddenCats = full.filter(c => !visibleCats.includes(c));
          reorderCategories([...visibleCats, ...hiddenCats]);
          [...grid.children].find(g => g.dataset.category === cat)?.querySelector('.category-head')?.focus({ preventScroll: true });
        }
        return;
      }
    }
    const item = e.target.closest('#grid .card')?.parentElement;
    const arrow = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key);
    const quick = arrow && e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey;
    const pickup = e.key === ' ' && e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey;
    if (!drag && (!item || (!quick && !pickup))) return;
    if (e.key === 'Tab') return cancel();
    if (!drag && !quick && !pickup && (e.ctrlKey || e.metaKey || e.altKey)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (saving) return;
    if (e.key === 'Escape') return cancel();
    if (drag && !drag.keyboard) return;
    if (!drag) {
      if (e.repeat && !quick) return;
      start(item);
      if (!quick || !drag) return;
    }
    if (arrow) {
      moveKeyboard(drag, e.key);
      if (quick) finish(true);
    } else if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) finish(true);
  }, true);
})();
