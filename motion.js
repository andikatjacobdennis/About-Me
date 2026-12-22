// Page motion. Everything is readable without this file, and with reduced motion
// the page stays still.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  /* Hero: messages travelling through a network of services */
  const hero = document.querySelector('.hero');
  const canvas = hero.querySelector('canvas');
  const toggle = hero.querySelector('.pause');
  const ctx = canvas.getContext('2d');
  const LINK = 190;
  const portrait = hero.querySelector('.portrait');
  const photo = portrait.querySelector('img');
  const aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  let w = 0, h = 0, nodes = [], messages = [], pointer = null;
  let visible = true, paused = false, frame = 0, last = 0, nextSend = 0;

  function build() {
    const box = hero.getBoundingClientRect();
    if (Math.abs(box.width - w) < 1 && Math.abs(box.height - h) < 1) return;
    w = box.width;
    h = box.height;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // One node per grid cell, moved off centre, so the spread is even but not regular.
    const cell = w < 700 ? 105 : 125;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    nodes = [];
    messages = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        nodes.push({
          ox: (c + .15 + Math.random() * .7) * (w / cols),
          oy: (r + .15 + Math.random() * .7) * (h / rows),
          phase: Math.random() * 6.28,
          speed: .25 + Math.random() * .3,
          depth: .35 + Math.random() * .65,
          size: Math.random() < .2 ? 4.6 : 2.6,
          glow: 0, x: 0, y: 0, links: []
        });
      }
    }
    nodes.forEach((a, i) => {
      nodes.map((b, j) => ({ j, d: Math.hypot(a.ox - b.ox, a.oy - b.oy) }))
        .filter(o => o.j !== i && o.d < LINK)
        .sort((p, q) => p.d - q.d)
        .slice(0, 3)
        .forEach(({ j }) => {
          if (!a.links.includes(j)) a.links.push(j);
          if (!nodes[j].links.includes(i)) nodes[j].links.push(i);
        });
    });
    draw(last);
  }

  function send(from, hops) {
    const links = nodes[from].links;
    if (!links.length || messages.length > 40) return;
    messages.push({ from, to: links[Math.floor(Math.random() * links.length)], t: 0, hops });
    nodes[from].glow = 1;
  }

  function step(now, dt) {
    if (now > nextSend) {
      send(Math.floor(Math.random() * nodes.length), 5);
      nextSend = now + (w < 700 ? 650 : 330);
    }
    messages = messages.filter(m => {
      const a = nodes[m.from], b = nodes[m.to];
      m.t += dt * 130 / Math.max(40, Math.hypot(a.x - b.x, a.y - b.y));
      if (m.t < 1) return true;
      b.glow = 1;
      const onward = b.links.filter(j => j !== m.from);
      if (m.hops < 1 || !onward.length) return false;
      m.from = m.to;
      m.to = onward[Math.floor(Math.random() * onward.length)];
      m.t = 0;
      m.hops--;
      return true;
    });
    nodes.forEach(n => { n.glow = Math.max(0, n.glow - dt * 1.3); });
  }

  function draw(now) {
    ctx.clearRect(0, 0, w, h);
    const s = now / 1000;
    nodes.forEach(n => {
      // Nearer nodes shift further as the pointer moves, which gives the network depth.
      n.x = n.ox + Math.cos(s * n.speed + n.phase) * 10 - look.x * 46 * n.depth;
      n.y = n.oy + Math.sin(s * n.speed * 1.2 + n.phase) * 10 - look.y * 34 * n.depth;
      n.near = pointer ? clamp(1 - Math.hypot(n.x - pointer.x, n.y - pointer.y) / 190, 0, 1) : 0;
    });
    ctx.lineWidth = 1;
    nodes.forEach((a, i) => a.links.forEach(j => {
      if (j < i) return;
      const b = nodes[j];
      ctx.strokeStyle = `rgba(143,190,235,${.1 + .2 * a.depth * b.depth + .5 * Math.max(a.near, b.near)})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }));
    nodes.forEach(n => {
      const lit = Math.max(n.glow, n.near);
      if (n.glow > 0) {
        ctx.strokeStyle = `rgba(207,228,247,${n.glow * .6})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.size + (1 - n.glow) * 16, 0, 6.29);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(170,208,243,${.55 * n.depth + (1 - .55 * n.depth) * lit})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.size * (.5 + n.depth * .7) + lit * 1.6, 0, 6.29);
      ctx.fill();
    });
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#fff';
    messages.forEach(m => {
      const a = nodes[m.from], b = nodes[m.to], tail = Math.max(0, m.t - .16);
      ctx.beginPath();
      ctx.moveTo(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail);
      ctx.lineTo(a.x + (b.x - a.x) * m.t, a.y + (b.y - a.y) * m.t);
      ctx.stroke();
    });
  }

  /* Technologies circling the portrait */
  const ringBack = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const ringFront = ringBack.cloneNode();
  const TILT = -.16;
  let rx = 0, ry = 0, drop = 0, spin = .35;
  [ringBack, ringFront].forEach((svg, i) => {
    svg.setAttribute('class', i ? 'ring front' : 'ring');
    svg.setAttribute('width', 1);
    svg.setAttribute('height', 1);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
    portrait.append(svg);
  });
  const techs = ['.NET 10', 'Azure', 'SQL Server', 'RabbitMQ', 'Docker', 'Kubernetes'].map(name => {
    const el = document.createElement('span');
    el.className = 'tech';
    el.textContent = name;
    el.setAttribute('aria-hidden', 'true');
    portrait.append(el);
    return el;
  });
  const onRing = a => {
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT) + drop];
  };
  function sizeRing() {
    const size = portrait.offsetWidth;
    rx = size * .6;
    ry = size * .15;
    drop = size * .27;
    const deg = TILT * 180 / Math.PI;
    const [ax, ay] = onRing(0), [bx, by] = onRing(Math.PI);
    ringFront.firstChild.setAttribute('d', `M${ax} ${ay}A${rx} ${ry} ${deg} 0 1 ${bx} ${by}`);
    ringBack.firstChild.setAttribute('d', `M${bx} ${by}A${rx} ${ry} ${deg} 0 1 ${ax} ${ay}`);
    orbit();
  }
  function orbit() {
    techs.forEach((el, i) => {
      const a = spin + i * Math.PI * 2 / techs.length;
      const [x, y] = onRing(a);
      const near = (Math.sin(a) + 1) / 2;
      el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(.68 + near * .36).toFixed(3)})`;
      el.style.zIndex = Math.sin(a) > 0 ? 4 : 1;
      el.style.backgroundColor = `color-mix(in srgb, #cfe4f7 ${Math.round(45 + near * 55)}%, #0c2136)`;
    });
  }
  new ResizeObserver(sizeRing).observe(portrait);

  let clock = 0;
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    clock += dt * 1000;
    look.x += (aim.x - look.x) * Math.min(1, dt * 5);
    look.y += (aim.y - look.y) * Math.min(1, dt * 5);
    spin += dt * .32;
    orbit();
    step(clock, dt);
    draw(clock);
    frame = requestAnimationFrame(tick);
  }

  function run() {
    cancelAnimationFrame(frame);
    frame = 0;
    toggle.hidden = calm.matches;
    if (visible && !paused && !calm.matches && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.textContent = paused ? 'Play animation' : 'Pause animation';
    run();
  });
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const box = hero.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    if (!frame) return;
    aim.x = pointer.x / box.width * 2 - 1;
    aim.y = pointer.y / box.height * 2 - 1;
    photo.style.setProperty('--ty', `${(aim.x * 9).toFixed(1)}deg`);
    photo.style.setProperty('--tx', `${(-aim.y * 7).toFixed(1)}deg`);
  });
  hero.addEventListener('pointerleave', () => {
    pointer = null;
    aim.x = aim.y = 0;
    photo.style.setProperty('--ty', '0deg');
    photo.style.setProperty('--tx', '0deg');
  });
  hero.addEventListener('pointerdown', e => {
    if (!frame || e.target.closest('a, button')) return;
    const box = hero.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    let best = 0;
    nodes.forEach((n, i) => {
      if (Math.hypot(n.x - x, n.y - y) < Math.hypot(nodes[best].x - x, nodes[best].y - y)) best = i;
    });
    for (let i = 0; i < 6; i++) send(best, 6);
  });
  new ResizeObserver(build).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  build();
  run();

  /* One mark for each lesson, and skills arriving one at a time */
  document.querySelectorAll('[data-count]').forEach(el => {
    const word = isNaN(el.dataset.count);
    const marks = document.createElement('span');
    marks.className = word ? 'marks word' : 'marks';
    marks.setAttribute('aria-hidden', 'true');
    [...(word ? el.dataset.count : Array(Number(el.dataset.count)).fill(''))].forEach((letter, n) => {
      const mark = document.createElement('i');
      mark.textContent = letter;
      mark.style.setProperty('--n', n);
      marks.append(mark);
    });
    el.append(marks);
  });
  document.querySelectorAll('.skills dd').forEach(dd => {
    const items = dd.textContent.split(', ');
    dd.textContent = '';
    items.forEach((item, n) => {
      const span = document.createElement('span');
      span.className = 'skill';
      span.textContent = n < items.length - 1 ? `${item},` : item;
      span.style.setProperty('--n', n);
      dd.append(span, ' ');
    });
  });

  /* A short recording played over the ClickTrail picture: three clicks, three steps */
  const shot = document.querySelector('.shot');
  if (!calm.matches && shot.animate) {
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7 19 3-8 8-3z" fill="#fff" stroke="#0c2136" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    shot.append(cursor);
    // Points in the picture: the Profile menu item, the Name box and the Owner class.
    const stops = [[51.4, 39.7], [63.4, 46], [82, 56.8]].map(([x, y], i) => {
      const make = (name, text) => {
        const el = document.createElement('span');
        el.className = name;
        el.textContent = text;
        el.style.left = `${x}%`;
        el.style.top = `${y}%`;
        el.setAttribute('aria-hidden', 'true');
        shot.append(el);
        return el;
      };
      return { x, y, step: make('step', i + 1), ripple: make('ripple', '') };
    });
    let playing = false;
    const play = () => {
      if (playing) return;
      playing = true;
      const at = (x, y) => `translate(${shot.clientWidth * x / 100}px,${shot.clientHeight * y / 100}px)`;
      const total = 4600, start = 900, gap = 1050;
      const path = [
        { offset: 0, opacity: 0, transform: at(30, 88) },
        { offset: 500 / total, opacity: 1, transform: at(30, 88), easing: 'cubic-bezier(.5,0,.2,1)' }
      ];
      stops.forEach((s, i) => {
        const hit = start + 250 + i * gap;
        path.push({ offset: hit / total, opacity: 1, transform: at(s.x, s.y) });
        path.push({ offset: (hit + 330) / total, opacity: 1, transform: at(s.x, s.y), easing: 'cubic-bezier(.5,0,.2,1)' });
        s.ripple.animate([{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.5)' }], { delay: hit, duration: 650, easing: 'ease-out' });
        s.step.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { delay: hit + 60, duration: 350, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
      });
      path.push({ offset: 1, opacity: 0, transform: at(88, 80) });
      cursor.animate(path, total).finished.then(() => {
        stops.forEach(s => s.step.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { delay: 1500, duration: 300, fill: 'forwards' }));
        setTimeout(() => { playing = false; }, 2000);
      }, () => { playing = false; });
    };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); }, { threshold: .7 }).observe(shot);
    shot.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(); });
  }

  /* Content arriving as it is scrolled to. Only things below the first screen are ever hidden. */
  const groups = [
    '.facts .wrap > div', 'section h2', '.job > div', '.feature > *', '.lessons > h3', '.lessons > p',
    '.rows > div', '.skills > div', '.three li', '.contact p', '.links a'
  ];
  const reveal = new IntersectionObserver(entries => {
    let order = 0;
    entries.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      e.target.style.setProperty('--wait', `${Math.min(order++, 6) * 70}ms`);
      e.target.classList.add('in');
      reveal.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  if (!calm.matches) {
    document.querySelectorAll(groups.join(',')).forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('arrive');
      reveal.observe(el);
    });
  }

  /* Years of experience counting up */
  const years = document.querySelector('.count');
  const total = Number(years.textContent);
  if (!calm.matches) {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      (function count(now) {
        const t = clamp((now - start) / 1100, 0, 1);
        years.textContent = Math.round(total * (1 - (1 - t) ** 3));
        if (t < 1) requestAnimationFrame(count);
      })(start);
      setTimeout(() => { years.textContent = total; }, 1500);
    });
    seen.observe(years);
  }

  /* Career line filling in, and the current section in the menu */
  const jobs = [...document.querySelectorAll('.job')];
  const links = [...document.querySelectorAll('.top nav a')];
  const sections = [...document.querySelectorAll('main > section')];
  root.classList.add('track');
  let queued = false;
  function onScroll() {
    queued = false;
    const line = innerHeight * .6;
    jobs.forEach(job => {
      const box = job.getBoundingClientRect();
      const done = clamp((line - box.top) / box.height, 0, 1);
      job.style.setProperty('--done', done.toFixed(3));
      job.classList.toggle('reached', line > box.top + 40);
    });
    const atEnd = scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 4;
    const now = atEnd ? sections.at(-1)
      : sections.filter(s => s.getBoundingClientRect().top < innerHeight * .4).at(-1);
    links.forEach(a => {
      if (now && a.hash === `#${now.id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  onScroll();
})();
