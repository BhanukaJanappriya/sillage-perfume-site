(() => {
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Page controls ---------- */
  const burger = $('.burger'), menu = $('#menu'), pin = $('.pin');
  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  // The day plays inside the pinned scene, so its link scrolls to a point in the pin.
  document.querySelectorAll('a[href="#day"]').forEach((a) => a.addEventListener('click', (e) => {
    if (calm.matches) return;
    e.preventDefault();
    scrollTo({ top: pin.offsetTop + (pin.offsetHeight - innerHeight) * .3 });
  }));

  // An image that has not been added yet leaves the drawn surface behind it on show.
  document.querySelectorAll('.photo img').forEach((img) => {
    const hide = () => img.classList.add('missing');
    if (img.complete && !img.naturalWidth) hide();
    img.addEventListener('error', hide);
  });

  $('.sample').addEventListener('submit', (e) => {
    e.preventDefault();
    e.target.reset();
    $('.sample p').textContent = 'This form is a demo, so nothing was sent.';
  });

  /* ---------- Hour by hour ---------- */
  const notes = [ // name, first hour, last hour, colour
    ['Bergamot', 0, 1, '#8d9a1f'], ['Pink pepper', 0, 2.5, '#d9545c'], ['Fig leaf', 0, 4, '#4f7a3c'],
    ['Damask rose', .25, 10, '#b8274c'], ['Iris', .75, 12, '#6b4a94'], ['Black pepper', 1, 8, '#4d3a3a'],
    ['Labdanum', 3, 20, '#a85a16'], ['Oud', 4, 24, '#4a1c10'],
  ];
  const bars = $('#bars'), hour = $('#hour');
  notes.forEach(([name, a, b, c]) => {
    const li = document.createElement('li'), s = document.createElement('span'), d = document.createElement('div'), i = document.createElement('i');
    s.textContent = name;
    i.style.cssText = `--from:${a / 24 * 100}%;--len:${(b - a) / 24 * 100}%;--c:${c}`;
    d.append(i); li.append(s, d); bars.append(li);
  });
  const scrub = () => {
    const h = +hour.value, on = notes.filter((n, i) => {
      const yes = h >= n[1] && h <= n[2]; bars.children[i].classList.toggle('on', yes); return yes;
    }).map((n, i) => i ? n[0][0].toLowerCase() + n[0].slice(1) : n[0]);
    $('.chart').style.setProperty('--at', h / 24);
    const min = Math.round(h * 60), when = !min ? 'As you spray' : min < 60 ? `After ${min} minutes` : `After ${h} hour${h === 1 ? '' : 's'}`;
    const b = document.createElement('b'); b.textContent = when;
    $('#present').replaceChildren(b, on.length > 1 ? `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}.` : `${on[0]}.`);
    hour.setAttribute('aria-valuetext', when);
  };
  hour.addEventListener('input', scrub); scrub();

  /* ---------- Sizes ---------- */
  const sizes = {
    30: { price: '€98', refill: '€64', lasts: '2½ months at four sprays a day', scale: .8, cell: 4 },
    50: { price: '€140', refill: '€92', lasts: '4 months at four sprays a day', scale: .95, cell: 5 },
    100: { price: '€210', refill: '€138', lasts: '8 months at four sprays a day', scale: 1.13, cell: 6 },
  };
  let snap = () => {};
  document.querySelectorAll('[name=size]').forEach((r) => r.addEventListener('change', () => {
    const s = sizes[r.value];
    $('#price').textContent = s.price; $('#refill').textContent = s.refill; $('#lasts').textContent = s.lasts;
    snap(r.value);
  }));

})();
