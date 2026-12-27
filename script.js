(() => {
  'use strict';
  const S = window.SITE;
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ───────── Подстановка из config.js ───────── */

  const cssNames = { bg: '--bg', bg2: '--bg2', text: '--text', muted: '--muted', footer: '--footer', accent: '--accent' };
  for (const k in cssNames) if (S.colors[k]) root.style.setProperty(cssNames[k], S.colors[k]);
  document.querySelector('meta[name=theme-color]').content = S.colors.bg;
  document.title = S.seo.title;
  document.querySelector('meta[name=description]').content = S.seo.description;

  all('[data-t]').forEach((n) => {
    const v = n.dataset.t.split('.').reduce((o, k) => (o ? o[k] : ''), S);
    if (!v) n.hidden = true;
    else if (n.textContent !== v) n.textContent = v;
  });

  // 'work-1' это четыре готовых файла, 'foto.jpg' это один файл как есть
  const isFile = (n) => /\.\w{3,4}$/.test(n);
  const fullSrc = (n) => 'images/' + (isFile(n) ? n : n + '.jpg');

  function picture(name, alt, phoneName) {
    const p = el('picture');
    p.dataset.photo = name;
    const add = (srcset, type, media) => {
      const s = el('source');
      if (media) s.media = media;
      if (type) s.type = type;
      s.srcset = srcset;
      p.append(s);
    };
    const phone = '(max-width:700px)';
    const small = phoneName || name;
    if (isFile(small)) { if (phoneName) add('images/' + small, '', phone); }
    else {
      add(`images/${small}-900.webp`, 'image/webp', phone);
      add(`images/${small}-900.jpg`, '', phone);
    }
    if (!isFile(name)) add(`images/${name}.webp`, 'image/webp');
    const img = el('img');
    img.alt = alt || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = fullSrc(name);
    p.append(img);
    return p;
  }

  all('[data-img]').forEach((p) => {
    const key = p.dataset.img;
    const name = S.photos[key];
    const phone = key === 'hero' ? S.photos.heroPhone : '';
    if (!name || (name === p.dataset.photo && !phone)) return;
    const fresh = picture(name, p.querySelector('img').alt, phone);
    if (key === 'hero') fresh.querySelector('img').loading = 'eager';
    p.replaceWith(fresh);
  });

  all('[data-logo]').forEach((n) => {
    n.textContent = '';
    if (S.logo) {
      const i = el('img');
      i.src = 'images/' + S.logo;
      i.alt = S.name;
      n.append(i);
    } else n.textContent = S.name;
  });

  /* ───────── Окна: закрытие крестиком, по Esc и нажатием мимо ───────── */

  function openDialog(d) {
    d.returnTo = document.activeElement;
    d.showModal();
  }
  all('dialog').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
    d.addEventListener('close', () => {
      const back = d.returnTo;
      if (back && back.isConnected) back.focus({ preventScroll: true });
    });
  });

  /* Меню: карточка под кнопкой. Закрывается кнопкой, по Esc, нажатием мимо, выбором ссылки и прокруткой */
  const menu = $('menu'), menuBtn = $('menuBtn');
  let menuY = 0;
  const menuOpen = () => menu.classList.contains('is-open');
  function toggleMenu(on, refocus) {
    if (on === menuOpen()) return;
    menu.classList.toggle('is-open', on);
    menuBtn.setAttribute('aria-expanded', String(on));
    menuY = scrollY;
    if (refocus) menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener('click', () => toggleMenu(!menuOpen()));
  all('nav a', menu).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen()) toggleMenu(false, true); });
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target) && !menuBtn.contains(e.target)) toggleMenu(false); });
  menu.addEventListener('focusout', (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== menuBtn) toggleMenu(false); });
  addEventListener('scroll', () => { if (menuOpen() && Math.abs(scrollY - menuY) > 6) toggleMenu(false); }, { passive: true });

  /* ───────── WhatsApp ─────────
     Номер есть: открываем чат с готовым текстом. Номера нет: показываем пример заявки. */

  const waNumber = String(S.whatsapp || '').replace(/\D/g, '');
  function sendWhatsapp(text) {
    if (waNumber) {
      window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      return;
    }
    $('waText').textContent = text.replace(/(\d) (?=\d{3}|₸)/g, '$1\u00a0');
    openDialog($('wa'));
  }
  all('[data-wa]').forEach((b) => b.addEventListener('click', () => {
    if (menu.contains(b)) toggleMenu(false, true);
    sendWhatsapp(S.whatsappText);
  }));

  /* ───────── Фото грузим за два экрана до того, как до них докрутят ───────── */

  const hurry = (i) => { i.loading = 'eager'; };
  // Спрятанные фото (другие образцы, работы под кнопкой) идут по одному, чтобы не отнимать канал у видимых
  let queue = Promise.resolve();
  const loaded = (i) => new Promise((done) => {
    if (i.complete && i.naturalWidth) return done();
    i.addEventListener('load', done, { once: true });
    i.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
  });
  const quiet = (i) => { queue = queue.then(() => { i.fetchPriority = 'low'; hurry(i); return loaded(i); }); };
  const ahead = 'IntersectionObserver' in window
    ? new IntersectionObserver((l) => l.forEach((e) => {
      if (!e.isIntersecting) return;
      ahead.unobserve(e.target);
      hurry(e.target);
    }), { rootMargin: '200% 0px' }) : null;
  const watch = (box) => all('img[loading=lazy]', box).forEach((i) => (ahead ? ahead.observe(i) : hurry(i)));

  /* ───────── Работы ───────── */

  const grid = $('worksGrid'), moreBox = $('worksMore');
  let shown = S.works.list, expanded = false;

  // Фото идут парами: большое и маленькое, потом наоборот. Вертикальное всегда маленькое.
  function slots(list) {
    const out = [];
    for (let i = 0, row = 0; i < list.length; i += 2, row++) {
      const a = list[i], b = list[i + 1];
      if (!b) { out.push(a.vertical ? 'solo' : row % 2 ? 'br' : 'bl'); break; }
      let bigFirst = row % 2 === 0;
      if (a.vertical && !b.vertical) bigFirst = false;
      if (b.vertical && !a.vertical) bigFirst = true;
      if (a.vertical && b.vertical) out.push('sl', 'solo');
      else out.push(...(bigFirst ? ['bl', 'sr'] : ['sl', 'br']));
    }
    return out;
  }

  const opener = 'IntersectionObserver' in window && !calm.matches
    ? new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.remove('is-far');
      opener.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px' }) : null;

  function drawWorks() {
    const place = slots(shown);
    const limit = shown === S.works.list && !expanded ? S.works.first || shown.length : shown.length;
    grid.replaceChildren(...shown.map((w, i) => {
      const li = el('li', `work s-${place[i]}${w.vertical ? ' is-vertical' : ''}`);
      const b = el('button', 'work__open');
      b.type = 'button';
      const frame = el('span', 'work__frame');
      frame.append(picture(w.photo, w.title));
      const cap = el('span', 'work__cap');
      cap.append(el('span', '', w.title), el('span', 'work__type', w.type));
      b.append(frame, cap);
      b.addEventListener('click', () => openViewer(i, frame));
      li.append(b);
      li.hidden = i >= limit;
      if (opener) { li.classList.add('is-far'); opener.observe(li); }
      return li;
    }));
    moreBox.hidden = limit >= shown.length;
    watch(grid);
  }
  drawWorks();

  // Спрятанные фото догружаем, когда кнопка уже близко, чтобы они открылись сразу
  if (ahead) {
    const soon = new IntersectionObserver((l) => {
      if (!l.some((e) => e.isIntersecting)) return;
      soon.disconnect();
      all('.work[hidden] img', grid).forEach(quiet);
    }, { rootMargin: '100% 0px' });
    soon.observe(moreBox);
  }
  moreBox.querySelector('button').addEventListener('click', () => {
    expanded = true;
    const extra = all('.work[hidden]', grid);
    extra.forEach((li) => { li.hidden = false; all('img', li).forEach(hurry); });
    moreBox.hidden = true;
    if (extra[0]) extra[0].querySelector('button').focus({ preventScroll: true });
  });

  function swapWorks(list, then) {
    grid.classList.add('is-off');
    setTimeout(() => {
      shown = list;
      if (then) then();
      drawWorks();
      grid.classList.remove('is-off');
    }, calm.matches ? 0 : 220);
  }

  // Ряд кнопок, в котором всегда нажата одна
  function filterRow(names, pick) {
    const row = names.map((name, i) => {
      const b = el('button', '', name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-pressed') === 'true') return;
        row.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        pick(i, name, b);
      });
      return b;
    });
    return row;
  }

  // Второй ряд: группы внутри выбранного вида мебели (в config.js works.groups и tags у работ)
  const subRow = $('filtersSub');
  function drawGroups(type, list) {
    const has = (g) => (w) => (w.tags || []).includes(g);
    const names = ((S.works.groups || {})[type] || []).filter((g) => list.some(has(g)));
    subRow.hidden = !names.length;
    subRow.setAttribute('aria-label', `${type}: какие показать`);
    subRow.replaceChildren(...filterRow([S.works.all, ...names], (i, g, b) => {
      // На телефоне ряд листается вбок: выбранную кнопку подвигаем к середине, когда точка у неё уже раскрылась
      setTimeout(() => {
        const a = subRow.getBoundingClientRect(), c = b.getBoundingClientRect();
        subRow.scrollBy({ left: c.left + c.width / 2 - a.left - a.width / 2, behavior: calm.matches ? 'auto' : 'smooth' });
      }, 320);
      swapWorks(i ? list.filter(has(g)) : list);
    }));
    subRow.scrollLeft = 0;
  }

  const kinds = [S.works.all, ...S.works.filters.filter((f) => S.works.list.some((w) => w.type === f))];
  $('filters').append(...filterRow(kinds, (i, f) => {
    const list = i ? S.works.list.filter((w) => w.type === f) : S.works.list;
    swapWorks(list, () => drawGroups(i ? f : '', list));
  }));

  /* ───────── Просмотр на весь экран ───────── */

  const viewer = $('viewer'), vImg = $('viewerImg'), vStage = $('viewerStage');
  let at = 0;

  function showWork(i, dir) {
    at = (i + shown.length) % shown.length;
    const w = shown[at];
    vImg.src = isFile(w.photo) ? fullSrc(w.photo) : `images/${w.photo}.webp`;
    vImg.alt = w.title;
    $('viewerCap').textContent = w.title;
    $('viewerNum').textContent = `${at + 1} из ${shown.length}`;
    if (dir && !calm.matches) {
      vImg.animate([{ opacity: 0, transform: `translateX(${dir * 48}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(.22,.7,.2,1)' });
    }
    const n = shown[(at + 1) % shown.length];
    if (!isFile(n.photo)) new Image().src = `images/${n.photo}.webp`;
  }

  async function openViewer(i, frame) {
    showWork(i);
    openDialog(viewer);
    if (calm.matches || !vImg.animate) return;
    try { await vImg.decode(); } catch (e) { return; }
    // Фото вырастает из той карточки, на которую нажали
    const a = frame.getBoundingClientRect(), b = vImg.getBoundingClientRect();
    if (!b.width) return;
    const k = Math.max(a.width / b.width, a.height / b.height);
    const x = a.left + a.width / 2 - (b.left + b.width / 2);
    const y = a.top + a.height / 2 - (b.top + b.height / 2);
    const cx = Math.max(0, (b.width - a.width / k) / 2), cy = Math.max(0, (b.height - a.height / k) / 2);
    vImg.animate([
      { transform: `translate(${x}px,${y}px) scale(${k})`, clipPath: `inset(${cy}px ${cx}px)` },
      { transform: 'none', clipPath: 'inset(0px 0px)' }
    ], { duration: 560, easing: 'cubic-bezier(.22,.7,.2,1)' });
  }

  $('viewerPrev').addEventListener('click', () => showWork(at - 1, -1));
  $('viewerNext').addEventListener('click', () => showWork(at + 1, 1));
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showWork(at - 1, -1);
    if (e.key === 'ArrowRight') showWork(at + 1, 1);
  });
  vStage.addEventListener('click', (e) => { if (e.target === vStage) viewer.close(); });

  let sx = 0, sy = 0, dragging = false;
  vStage.addEventListener('touchstart', (e) => {
    dragging = e.touches.length === 1;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  vStage.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) dragging = false;
    if (dragging) vImg.style.transform = `translateX(${(e.touches[0].clientX - sx) * 0.7}px)`;
  }, { passive: true });
  const endSwipe = (e) => {
    vImg.style.transform = '';
    if (!dragging || !e.changedTouches.length) return;
    dragging = false;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) showWork(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  };
  vStage.addEventListener('touchend', endSwipe);
  vStage.addEventListener('touchcancel', () => { dragging = false; vImg.style.transform = ''; });

  /* ───────── Материалы ───────── */

  const matFrame = $('matFrame'), matList = $('matList');
  let matAt = 0;
  const matButtons = S.materials.list.map((m, i) => {
    const b = el('button', 'mat');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === 0));
    b.append(el('span', 'mat__name', m.name), el('span', 'mat__text', m.text));
    b.addEventListener('click', () => pickMaterial(i, true));
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pickMaterial(i); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pickMaterial(i); });
    return b;
  });
  matList.replaceChildren(...matButtons.map((b) => { const li = el('li'); li.append(b); return li; }));
  const matPics = S.materials.list.map((m) => picture(m.photo, 'Образец: ' + m.name.toLowerCase()));
  matFrame.replaceChildren(matPics[0]);
  $('matText').textContent = S.materials.list[0].text;

  function pickMaterial(i, tapped) {
    if (tapped && matList.scrollWidth > matList.clientWidth) {
      const li = matButtons[i].parentElement;
      matList.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(matList).paddingLeft), behavior: calm.matches ? 'auto' : 'smooth' });
    }
    if (i === matAt) return;
    matAt = i;
    matButtons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    $('matText').textContent = S.materials.list[i].text;
    const pic = matPics[i], img = pic.querySelector('img');
    const put = () => {
      if (matAt !== i) return;
      img.classList.remove('is-new');
      matFrame.append(pic);
      void img.offsetWidth;
      img.classList.add('is-new');
      while (matFrame.children.length > 3) matFrame.firstElementChild.remove();
    };
    img.loading = 'eager';
    if (img.complete && img.naturalWidth) put();
    else { matFrame.append(pic); img.decode().then(put, put); }
  }
  // Остальные образцы догружаем заранее, когда блок уже близко
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver((l) => {
      if (!l.some((e) => e.isIntersecting)) return;
      near.disconnect();
      const box = el('div', 'sr');
      box.setAttribute('aria-hidden', 'true');
      queue = queue.then(() => loaded(matPics[0].querySelector('img')));
      matPics.forEach((p, i) => { if (i) { quiet(p.querySelector('img')); box.append(p); } });
      matFrame.after(box);
    }, { rootMargin: '200% 0px' });
    near.observe(matFrame);
  }

  /* ───────── Шаги ───────── */

  $('stepList').replaceChildren(...S.steps.list.map((s, i) => {
    const li = el('li', 'step'), d = el('div');
    d.append(el('h3', '', s.name), el('p', '', s.text));
    li.append(el('span', 'step__n', i + 1), d);
    return li;
  }));

  /* ───────── Расчёт ───────── */

  const C = S.calc;
  const state = { item: 0, front: Math.min(1, C.fronts.length - 1), dm: clamp(Math.round(C.startLength * 10), 15, 60) };
  const len = $('len');
  const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const metres = (dm) => (dm % 10 ? `${Math.floor(dm / 10)},${dm % 10}` : String(dm / 10));
  const hard = (s) => s.replace(/ /g, '\u00a0');
  const rangeText = ([a, b]) => `${money(a)} – ${money(b)} ₸`;

  // длина в дециметрах × цена за метр, минус и плюс 10%, округление до 10 000
  function range() {
    const base = state.dm * C.items[state.item].prices[state.front];
    return [Math.round(base * 9 / 1e6) * 10000, Math.round(base * 11 / 1e6) * 10000];
  }

  function radios(box, name, labels, value, onPick) {
    box.replaceChildren(...labels.map((t, i) => {
      const l = el('label', 'opt'), r = el('input');
      r.type = 'radio'; r.name = name; r.value = i; r.checked = i === value;
      r.addEventListener('change', () => onPick(i));
      l.append(r, el('span', '', t[0].toUpperCase() + t.slice(1)));
      return l;
    }));
  }
  radios($('pickWhat'), 'what', C.items.map((i) => i.name), state.item, (i) => { state.item = i; update(); });
  radios($('pickFronts'), 'fronts', C.fronts, state.front, (i) => { state.front = i; update(); });

  let seen = null, tween = 0, say = 0;
  function paintPrice(v) { $('price').textContent = hard(rangeText(v)); }
  function animatePrice(to) {
    cancelAnimationFrame(tween);
    if (!seen || calm.matches) { seen = to; paintPrice(to); return; }
    const from = seen, t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / 420), k = 1 - Math.pow(1 - t, 3);
      seen = to.map((v, i) => Math.round(mix(from[i], v, k) / 1000) * 1000);
      if (t < 1) { paintPrice(seen); tween = requestAnimationFrame(step); }
      else { seen = to; paintPrice(to); }
    };
    tween = requestAnimationFrame(step);
  }

  function update() {
    const m = metres(state.dm);
    len.value = state.dm;
    len.style.setProperty('--p', (state.dm - 15) / 45 * 100 + '%');
    len.setAttribute('aria-valuetext', m + ' м');
    $('lenOut').textContent = m + '\u00a0м';
    $('lenMinus').disabled = state.dm <= 15;
    $('lenPlus').disabled = state.dm >= 60;
    drawPlan();
    const r = range();
    animatePrice(r);
    clearTimeout(say);
    say = setTimeout(() => { $('priceLive').textContent = `Примерно от ${money(r[0])} до ${money(r[1])} тенге`; }, 500);
  }

  len.addEventListener('input', () => { state.dm = +len.value; update(); });
  const bump = (d) => { state.dm = clamp(state.dm + d, 15, 60); update(); };
  $('lenMinus').addEventListener('click', () => bump(-1));
  $('lenPlus').addEventListener('click', () => bump(1));

  /* Чертёж спереди: 100 единиц это метр, меняется вместе с длиной и фасадами */
  const NS = 'http://www.w3.org/2000/svg';
  const plan = $('plan');
  function drawPlan() {
    const L = state.dm * 10, x0 = 4, floor = 226;
    const css = getComputedStyle(root);
    const ink = css.getPropertyValue('--text'), acc = css.getPropertyValue('--accent');
    const nodes = [];
    const add = (tag, a) => {
      const n = document.createElementNS(NS, tag);
      for (const k in a) n.setAttribute(k, a[k]);
      nodes.push(n);
    };
    const line = (x1, y1, x2, y2, o = 1, w = 1) => add('path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: ink, 'stroke-opacity': o, 'stroke-width': w, fill: 'none' });
    const box = (x, y, w, h, fill, o = 1) => add('rect', { x, y, width: w, height: h, fill, 'fill-opacity': o, stroke: ink, 'stroke-width': 1 });
    const front = (x, y, w, h, handle) => {
      if (state.front === 2) {
        box(x, y, w, h, acc, .3);
        for (let i = 1; i < w / 7; i++) {
          const gx = x + i * 7;
          add('path', { d: `M${gx} ${y + 2}Q${gx + (i % 3 - 1) * 2.4} ${y + h / 2} ${gx} ${y + h - 2}`, stroke: acc, 'stroke-opacity': .5, 'stroke-width': 1, fill: 'none' });
        }
      } else {
        box(x, y, w, h, '#fff', state.front ? .75 : .4);
        if (state.front === 1 && w > 16 && h > 16) add('rect', { x: x + 6, y: y + 6, width: w - 12, height: h - 12, fill: 'none', stroke: ink, 'stroke-opacity': .4, 'stroke-width': 1 });
      }
      if (handle) line(...handle, 1, 2);
    };
    const kind = C.items[state.item].draw;
    if (kind === 'kitchen') {
      const tall = L >= 240 ? 60 : 0, run = L - tall, n = Math.max(2, Math.round(run / 60)), w = run / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * w;
        if (i % 3 === 1) {
          front(x, floor - 82, w, 24, [x + w / 2 - 8, floor - 72, x + w / 2 + 8, floor - 72]);
          front(x, floor - 58, w, 50, [x + w / 2 - 8, floor - 48, x + w / 2 + 8, floor - 48]);
        } else front(x, floor - 82, w, 74, [x + w / 2 - 8, floor - 72, x + w / 2 + 8, floor - 72]);
        front(x, floor - 214, w, 70);
      }
      box(x0, floor - 88, run, 6, ink);
      line(x0 + 4, floor - 139, x0 + run - 4, floor - 139, .25, 3);
      const s = x0 + w * 1.5;
      add('path', { d: `M${s} ${floor - 88}v-22q0 -8 8 -8t8 8v3`, stroke: ink, 'stroke-width': 1.5, fill: 'none' });
      if (tall) {
        const x = x0 + run;
        front(x, floor - 214, tall, 62);
        box(x, floor - 152, tall, 58, ink, .86);
        line(x + 10, floor - 140, x + tall - 10, floor - 140, 0);
        add('path', { d: `M${x + 10} ${floor - 142}h${tall - 20}`, stroke: '#fff', 'stroke-width': 1.5, fill: 'none' });
        front(x, floor - 94, tall, 86, [x + tall / 2 - 8, floor - 84, x + tall / 2 + 8, floor - 84]);
      }
      line(x0 + 4, floor - 8, x0 + L - 4, floor - 8);
    } else {
      let from = x0;
      if (kind === 'hall') {
        const b = Math.min(110, L * .4);
        box(x0, floor - 218, b, 212, '#fff', .25);
        for (let i = 1; i < b / 9; i++) line(x0 + i * 9, floor - 218, x0 + i * 9, floor - 50, .22);
        front(x0, floor - 46, b, 40);
        box(x0, floor - 52, b, 7, ink);
        for (let i = 0; i < 3; i++) { const hx = x0 + b * (i + 1) / 4; line(hx, floor - 160, hx, floor - 148, 1, 2.5); }
        from += b;
      }
      const run = x0 + L - from, n = Math.max(2, Math.round(run / 50)), w = run / n;
      for (let i = 0; i < n; i++) {
        const x = from + i * w, h = i % 2 ? x + 6 : x + w - 6;
        front(x, floor - 218, w, 212, [h, floor - 122, h, floor - 98]);
      }
      line(x0 + 4, floor - 6, x0 + L - 4, floor - 6);
    }
    line(0, floor, 640, floor, .35);
    const dy = floor + 22;
    line(x0, dy, x0 + L, dy, .8);
    line(x0, dy - 7, x0, dy + 7, .8);
    line(x0 + L, dy - 7, x0 + L, dy + 7, .8);
    plan.replaceChildren(...nodes);
    const lab = $('planLabel');
    lab.textContent = metres(state.dm) + '\u00a0м';
    lab.style.left = (x0 + L / 2) / 6.4 + '%';
  }
  update();

  $('calcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('cname').value.replace(/\s+/g, ' ').trim();
    sendWhatsapp([
      'Здравствуйте!',
      name && `Меня зовут ${name}.`,
      'Хочу записаться на замер.',
      `${C.items[state.item].phrase}, длина ${metres(state.dm)} м, фасады ${C.fronts[state.front]}.`,
      `На сайте вышло примерно ${rangeText(range())}.`
    ].filter(Boolean).join(' '));
  });

  /* ───────── Отзывы ───────── */

  if (S.reviews.list.length) {
    $('reviewsFull').hidden = false;
    $('reviewsEmpty').hidden = true;
    $('reviewsList').replaceChildren(...S.reviews.list.map((r) => {
      const li = el('li', 'review'), f = el('footer', '', r.name);
      if (r.date) f.append(el('small', '', r.date));
      li.append(el('p', '', r.text), f);
      return li;
    }));
    const note = $('reviewsNote');
    if (S.gis) {
      const a = el('a', 'link');
      a.href = S.gis; a.target = '_blank'; a.rel = 'noopener';
      a.append(el('i', 'dot'), el('span', '', S.reviews.link));
      note.append(a);
    }
  } else if (!S.demo) $('reviews').hidden = true;

  /* ───────── Контакты ───────── */

  const contacts = $('contactsList');
  const contact = (label, text, href) => {
    if (!text) return;
    const d = el('div'), dd = el('dd');
    if (href) {
      const a = el('a', '', text);
      a.href = href;
      if (/^https/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
      dd.append(a);
    } else dd.textContent = text;
    d.append(el('dt', '', label), dd);
    contacts.append(d);
  };
  contact('Телефон', S.phone, 'tel:' + String(S.phone).replace(/[^\d+]/g, ''));
  contact('Адрес', S.address, S.gis || '');
  contact('Часы работы', S.hours);
  contact('Instagram', S.instagram && '@' + S.instagram, 'https://www.instagram.com/' + S.instagram);
  $('demoNote').hidden = !S.demo;

  /* ───────── Прокрутка ───────── */

  const head = $('head'), bar = $('bar'), heroPhoto = $('heroPhoto'), heroPin = $('heroPin'), heroShade = $('heroShade');
  const grow = $('grow'), growMain = grow.querySelector('.grow__main');
  const sideL = grow.querySelector('.grow__side--l'), sideR = grow.querySelector('.grow__side--r');
  const growText = grow.querySelector('.grow__text'), growShade = grow.querySelector('.grow__shade');
  const steps = $('steps'), stepsLine = steps.querySelector('.steps__line');
  const drifts = all('[data-drift]').map((n) => ({ n, k: +n.dataset.drift }));
  const M = {};
  let live = false, vw = 0, vh = 0, smooth = scrollY, lastY = scrollY, running = false, prev = 0;

  // Растущее фото ещё и раскодируем заранее, чтобы не дёрнулось. Первый экран важнее, поэтому после загрузки страницы
  all('img', grow).forEach((i) => { i.fetchPriority = 'low'; });
  const startWatch = () => {
    watch(document);
    if (!ahead) return;
    // Из меню прыгают сразу к работам и материалам: их первые фото готовим, как только страница открылась
    [...all('img', grid).slice(0, 2), matPics[0].querySelector('img')].forEach(quiet);
    const early = new IntersectionObserver((l) => {
      if (!l.some((e) => e.isIntersecting)) return;
      early.disconnect();
      all('img', grow).forEach((i) => { hurry(i); if (i.decode) i.decode().catch(() => {}); });
    }, { rootMargin: '200% 0px' });
    early.observe(grow);
  };
  if (document.readyState === 'complete') startWatch(); else addEventListener('load', startWatch, { once: true });

  const top = (n) => n.getBoundingClientRect().top + scrollY;

  function measure() {
    live = !calm.matches;
    grow.classList.toggle('is-live', live);
    root.style.setProperty('--lock-h', Math.ceil($('lock').offsetHeight) + 'px');
    vw = root.clientWidth;
    const stage = grow.querySelector('.grow__stage');
    vh = live ? stage.offsetHeight : innerHeight;
    M.photoTop = top(heroPin); M.heroEnd = M.photoTop + heroPin.offsetHeight;
    M.pin = heroPin.offsetHeight - heroPhoto.offsetHeight;
    if (!live) heroShade.style.opacity = '';
    M.growTop = top(grow); M.growRun = Math.max(1, grow.offsetHeight - vh);
    M.calcTop = top($('calc')); M.calcEnd = M.calcTop + $('calc').offsetHeight;
    M.stepsTop = top(steps); M.stepsH = steps.offsetHeight;
    drifts.forEach((d) => { d.n.style.transform = ''; d.mid = top(d.n) + d.n.offsetHeight / 2; });
    if (live) {
      const phone = vw <= 700;
      M.w0 = phone ? vw * .79 : Math.min(vw * .4, vh * .62);
      M.h0 = phone ? Math.min(vh * .62, vw * 1.35) : vh * .7;
      M.gap = phone ? vw * .025 : vw * .032;
      const sw = phone ? vw * .46 : Math.min(vw * .2, vh * .4), sh = sw * 1.45;
      const edge = (vw - M.w0) / 2 - M.gap;
      [[sideL, edge - sw, phone ? 0 : .07], [sideR, vw - edge, phone ? 0 : -.07]].forEach(([n, x, dy]) => {
        n.style.width = sw + 'px'; n.style.height = sh + 'px'; n.style.aspectRatio = 'auto';
        n.style.left = x + 'px'; n.style.top = (vh - sh) / 2 + dy * vh + 'px';
      });
    } else {
      [growMain, sideL, sideR, growText, growShade].forEach((n) => n.removeAttribute('style'));
      stepsLine.style.transform = '';
    }
    wake();
  }

  function paintGrow(y) {
    const p = clamp((y - M.growTop) / M.growRun);
    const g = clamp(p / .74);
    const e = g * g * (3 - 2 * g) * .5 + g * .5; // мягкий разгон, но фото всегда идёт за пальцем
    const w = mix(M.w0, vw, e), h = mix(M.h0, vh, e);
    const s0 = Math.max(M.w0 / vw, M.h0 / vh), s = mix(s0, 1, e);
    const ix = Math.max(0, (vw - w / s) / 2), iy = Math.max(0, (vh - h / s) / 2);
    growMain.style.transform = `scale(${s.toFixed(5)})`;
    growMain.style.clipPath = `inset(${iy.toFixed(2)}px ${ix.toFixed(2)}px)`;
    const push = ((w - M.w0) / 2) * 1.12;
    sideL.style.transform = `translate3d(${(-push).toFixed(2)}px,0,0)`;
    sideR.style.transform = `translate3d(${push.toFixed(2)}px,0,0)`;
    const t = clamp((p - .72) / .14);
    growText.style.opacity = growShade.style.opacity = t.toFixed(3);
    growText.style.transform = `translate3d(0,${((1 - t) * 22).toFixed(1)}px,0)`;
  }

  function frame(now) {
    const y = scrollY, dt = Math.min(64, now - prev || 16);
    prev = now;
    // колесо мыши идёт ступеньками, поэтому догоняем плавно; одинаково на 60 и 120 Гц
    smooth += (y - smooth) * (1 - Math.exp(-dt / 70));
    if (Math.abs(y - smooth) < .3 || Math.abs(y - smooth) > vh * 2) smooth = y;

    if (live) {
      // Затемнение набирается, пока фото поднимается, и полностью готово, когда оно закрыло экран
      heroShade.style.opacity = clamp(smooth / M.photoTop).toFixed(3);
      if (smooth > M.growTop - vh * 1.2 && smooth < M.growTop + M.growRun + vh * 1.2) paintGrow(smooth);
      drifts.forEach((d) => {
        const off = smooth + vh / 2 - d.mid;
        if (Math.abs(off) < vh * 1.4) d.n.style.transform = `translate3d(0,${(off * d.k * (vw < 700 ? .6 : 1)).toFixed(2)}px,0)`;
      });
      stepsLine.style.transform = `scaleY(${clamp((smooth + vh * .72 - M.stepsTop) / M.stepsH).toFixed(4)})`;
    }

    // Середина закрепления: фото стоит, поэтому смена привязки заголовка не видна
    heroPhoto.classList.toggle('is-let', live && y > M.photoTop + M.pin / 2);

    const inHero = y < M.heroEnd - 60;
    const inGrow = live && y > M.growTop - 40 && y < M.growTop + M.growRun;
    head.classList.toggle('on-photo', inHero && y > M.photoTop - 34);
    head.classList.toggle('is-solid', !inHero);
    if (Math.abs(y - lastY) > 4 || y < 80) {
      head.classList.toggle('is-away', (y > lastY && y > M.photoTop * .5) || (inGrow && y > lastY));
      lastY = y;
    }
    bar.classList.toggle('is-off', y < M.heroEnd - vh * .5 || inGrow || (y + vh * .75 > M.calcTop && y + vh * .3 < M.calcEnd));

    if (smooth !== y) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    if (running) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }

  addEventListener('scroll', wake, { passive: true });
  let lastW = 0;
  const remeasure = () => { lastW = innerWidth; measure(); };
  // На телефоне панель браузера прячется и меняет высоту окна: из-за неё не пересчитываем
  addEventListener('resize', () => { if (innerWidth !== lastW || !matchMedia('(pointer:coarse)').matches) remeasure(); });
  calm.addEventListener('change', remeasure);
  new ResizeObserver(() => remeasure()).observe(document.querySelector('main'));
  if (document.fonts) document.fonts.ready.then(remeasure);
  remeasure();
})();
