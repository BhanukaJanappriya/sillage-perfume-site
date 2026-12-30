/* Sillage. Copyright 2026 IdeaBloomLab. All rights reserved. */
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

  /* ---------- Home and About us ---------- */
  const home = $('#home'), about = $('#about');
  let wake = () => {};
  const show = (isAbout) => {
    if (about.hidden !== isAbout) return;
    about.hidden = !isAbout; home.hidden = isAbout;
    document.title = isAbout ? 'About IdeaBloomLab' : 'Sillage perfume';
    scrollTo({ top: 0, behavior: 'instant' });
    if (isAbout) about.querySelector('h1').focus({ preventScroll: true }); else wake();
  };
  const toDay = (behavior) => scrollTo({ top: pin.offsetTop + (pin.offsetHeight - innerHeight) * .3, behavior });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.hash.slice(1);
    if (id === 'sample') return; // the footer belongs to both views
    show(id === 'about');
    // The day plays inside the pinned scene, so its link scrolls to a point in the pin.
    if (id === 'day' && !calm.matches) { e.preventDefault(); toDay('smooth'); }
  });
  addEventListener('hashchange', () => { if (location.hash !== '#sample') show(location.hash === '#about'); });
  if (location.hash === '#about') show(true);
  const photo = $('.about__photo');
  about.addEventListener('pointermove', (e) => {
    photo.style.setProperty('--tx', (e.clientX / innerWidth * 2 - 1).toFixed(3));
    photo.style.setProperty('--ty', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  });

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

  /* ---------- Glass bottle ----------
     Every pixel follows one ray of light through the bottle: into the glass, through the
     liquid, back out, and on to the word behind. That is what bends the letters. */
  const canvas = $('.glass');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return;

  const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec3 uTop, uLow, uInk, uSoak; uniform vec4 uTurn; // turn y, turn x, slosh, light
uniform float uLevel, uScale, uWordW, uRows, uFade, uTime, uAirHalf; uniform vec2 uCell, uLift;
uniform sampler2D uWords, uLabel, uAir;
const float BACK = -2.1;
mat3 spin; vec3 lift;

float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float tube(vec3 p, float r, float h, float e){ vec2 d = vec2(length(p.xz) - r, abs(p.y) - h) + e; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; }
float body(vec3 p){ return box(p - vec3(0., -.36, 0.), vec3(.88, 1.02, .40), .15); }
float well(vec3 p){ return box(p - vec3(0., -.25, 0.), vec3(.69, .76, .235), .13); }
float cap(vec3 p){ return tube(p - vec3(0., 1.13, 0.), .37, .36, .035); }
float collar(vec3 p){ return tube(p - vec3(0., .71, 0.), .27, .07, .015); }
float solid(vec3 p){ return min(body(p), min(cap(p), collar(p))); }
#define NORMAL(F, p) normalize(vec3(F(p + vec3(.002,0.,0.)) - F(p - vec3(.002,0.,0.)), F(p + vec3(0.,.002,0.)) - F(p - vec3(0.,.002,0.)), F(p + vec3(0.,0.,.002)) - F(p - vec3(0.,0.,.002))))

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }

float glyph(vec2 q, float cell){ // q: -1..1 across the word cell
  if (uRows > 1. && cell < 1.5) { float k = floor(q.y / 1.12 + .5); if (abs(k) > 1.5) return 0.; q.y -= k * 1.12; } // long words stack three times on phones
  if (abs(q.x) > .995 || abs(q.y) > .98) return 0.;
  vec2 c = vec2(mod(cell, 2.), floor(cell / 2.));
  vec2 uv = (c + vec2(q.x * .5 + .5, .5 - q.y * .5)) / vec2(2., 4.);
  return texture2D(uWords, uv).r;
}
float word(vec2 p){
  vec2 q = vec2(p.x, p.y - .31) / (uWordW * .5);
  q.y *= 2.;
  if (uFade < .001) return glyph(q, uCell.x);
  // Between two words, the old one drifts apart like smoke while the new one settles.
  float n = noise(p * 3.1 + uTime * .15), m = noise(p * 6.3 - uTime * .1);
  vec2 drift = vec2(n - .5, m - .2) * .5;
  float a = glyph(q - drift * uFade, uCell.x) * (1. - smoothstep(n * .55, n * .55 + .35, uFade));
  float b = glyph(q + drift * (1. - uFade), uCell.y) * smoothstep(.4 + m * .35, .7 + m * .3, uFade);
  return max(a, b);
}
vec3 wall(vec2 p){
  vec3 c = mix(uLow, uTop, smoothstep(-2.6, 2.6, p.y + p.x * .25));
  c += .07 * exp(-dot(p - vec2(-1.2 + uTurn.w, .9), p - vec2(-1.2 + uTurn.w, .9)) * .22);
  // Soft shadow, with a warm pool of light where the liquid focuses it
  vec2 s = (p - vec2(.75 - uTurn.w * .5 + uLift.x * 1.3, -.62 + uLift.y)) / uScale;
  float d = length(max(abs(s) - vec2(.62, .85), 0.));
  c *= 1. - .3 * (1. - smoothstep(0., .95, d));
  c += uSoak * uTop * .28 * exp(-dot(s - vec2(.1, -.35), s - vec2(.1, -.35)) * 2.6);
  return c;
}
vec3 studio(vec3 d){ // what the glass and the cap reflect
  vec3 c = mix(uLow * .55, uTop * 1.05, smoothstep(-.7, .8, d.y));
  float l = uTurn.w * .35;
  c += 1.5 * smoothstep(.09, .0, abs(d.x + .62 - l) - .13) * smoothstep(.1, 0., abs(d.y - .1) - .62) * step(-.45, d.z);
  c += .75 * smoothstep(.05, 0., abs(d.x - .8 - l) - .035) * smoothstep(.1, 0., abs(d.y) - .7) * step(-.45, d.z);
  c += .8 * smoothstep(.75, .95, d.y);
  return c;
}
vec3 behind(vec3 o, vec3 d, vec2 bend){ // o, d in world space
  if (d.z > -.06) return studio(d);
  vec2 p = o.xy + d.xy * (BACK - o.z) / d.z;
  if (dot(p, p) > 60.) return studio(d);
  vec3 c = wall(p);
  if (uAirHalf > 0.) { // drifting petals
    vec2 q = p / vec2(uAirHalf, 3.);
    if (abs(q.x) < 1. && abs(q.y) < 1.) { vec4 s = texture2D(uAir, q * vec2(.5, -.5) + .5); c = c * (1. - s.a) + s.rgb; }
    return c;
  }
  vec3 w = vec3(word(p + bend), word(p), word(p - bend));
  return mix(c, uInk, w);
}

vec3 through(vec3 p, vec3 d, vec3 d0){
  vec3 tint = vec3(1.), n; float m = 1., t, s = uTurn.z; // m: 1 glass, 2 liquid, 3 air inside
  vec3 up = normalize(vec3(-s, 1., 0.));
  for (int i = 0; i < 6; i++) {
    float a, b; t = 0.;
    for (int k = 0; k < 40; k++) {
      float w = well(p), h = dot(p - vec3(0., uLevel, 0.), up);
      if (m < 1.5) { a = -body(p); b = w; } else if (m < 2.5) { a = -w; b = -h; } else { a = -w; b = h; }
      float q = min(a, b); if (q < .0015) break;
      p += d * q; t += q;
    }
    if (m > 1.5 && m < 2.5) tint *= exp(-uSoak * t);
    float next; bool second = b < a;
    if (m < 1.5) { if (second) { n = NORMAL(well, p); next = dot(p - vec3(0., uLevel, 0.), up) < 0. ? 2. : 3.; } else { n = NORMAL(body, p); next = 0.; } }
    else { if (second) { n = up; next = m < 2.5 ? 3. : 2.; } else { n = NORMAL(well, p); next = 1.; } }
    if (dot(n, d) > 0.) n = -n;
    float from = m < 1.5 ? 1.5 : m < 2.5 ? 1.36 : 1., to = next < .5 ? 1. : next < 1.5 ? 1.5 : next < 2.5 ? 1.36 : 1.;
    vec3 r = refract(d, n, from / to);
    if (dot(r, r) < .01) { d = reflect(d, n); p += n * .006; tint *= .97; continue; }
    d = r; p -= n * .007; m = next;
    if (next < .5) { vec3 wd = spin * d; vec3 c = behind(spin * p * uScale + lift, wd, (wd.xy - d0.xy) * .035);
      if (i > 1) c = min(c, uTop * 1.15 + .12); // keep deep reflections from sparkling
      return tint * mix(c, mix(uLow, uTop, .6), i > 3 ? .7 : 0.); }
  }
  return tint * mix(uLow, uTop, .55); // light that rattles around the corners settles to a soft tone
}

void main(){
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y;
  vec3 o = vec3(0., 0., 7.), d = normalize(vec3(uv * .33, -1.));
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y);
  spin = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  lift = vec3(uLift, 0.);
  vec3 col = behind(o, d, vec2(0.));
  vec3 lo = (o - lift) * spin / uScale, ld = d * spin; // into the bottle's own space
  float t = 7. / uScale - 1.7, q = 1.; bool hit = false;
  for (int i = 0; i < 60; i++) { q = solid(lo + ld * t); if (q < .0012) { hit = true; break; } t += q; if (t > 7. / uScale + 1.7) break; }
  if (hit) {
    vec3 p = lo + ld * t, n, c; float bd = body(p), cd = cap(p);
    if (bd < .004) {
      n = NORMAL(body, p);
      float f = .04 + .96 * pow(1. - clamp(-dot(n, ld), 0., 1.), 5.);
      c = through(p - n * .004, refract(ld, n, 1. / 1.5), d);
      if (n.z > .98) { // the name, printed on the front
        vec2 l = (p.xy - vec2(0., -.42)) / vec2(.42, .21);
        if (abs(l.x) < 1. && abs(l.y) < 1.) c = mix(c, uInk, texture2D(uLabel, vec2(l.x * .5 + .5, .5 - l.y * .5)).r * .92);
      }
      c = mix(c, studio(spin * reflect(ld, n)), f);
    } else {
      bool isCap = cd < .004;
      n = isCap ? NORMAL(cap, p) : NORMAL(collar, p);
      vec3 r = studio(spin * reflect(ld, n)); float ndv = clamp(-dot(n, ld), 0., 1.), f = .06 + .94 * pow(1. - ndv, 5.);
      vec3 nn = spin * n; float lit = .35 + .65 * clamp(dot(nn, normalize(vec3(-.5, .6, .7))), 0., 1.);
      c = isCap ? vec3(.19, .025, .055) * lit + r * (f + .1) : r * vec3(.95, .72, .5);
    }
    float edge = smoothstep(0., .14, -dot(n, ld));
    col = mix(col, c, edge);
  }
  col += (hash(gl_FragCoord.xy) - .5) * .012;
  gl_FragColor = vec4(col, 1.);
}`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Bottle shader:', gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(prog, i).name; U[n] = gl.getUniformLocation(prog, n); }
  gl.uniform1i(U.uWords, 0); gl.uniform1i(U.uLabel, 1);

  const texture = (unit, w, h, paint) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; paint(x);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const paintWords = () => {
    const W = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), H = W / 2, cw = W / 2, ch = H / 4;
    texture(0, W, H, (x) => {
      x.textAlign = 'center';
      ['Sillage', 'Bergamot', 'Rose', 'Oud', '30', '50', '100'].forEach((t, i) => {
        x.save(); x.translate((i % 2 + .5) * cw, (Math.floor(i / 2) + .5) * ch); x.scale(1, .5);
        const font = (s) => { x.font = `500 ${s}px "Bodoni Moda", Didot, Georgia, serif`; if ('letterSpacing' in x) x.letterSpacing = -.03 * s + 'px'; };
        font(400);
        let m = x.measureText(t);
        const s = 400 * Math.min(cw * .96 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), ch * 2 * .74 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
        font(s); m = x.measureText(t);
        x.fillText(t, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
        x.restore();
      });
    });
    texture(1, 512, 256, (x) => {
      x.textAlign = 'center';
      x.font = '500 128px "Bodoni Moda", Didot, Georgia, serif'; x.fillText('Sillage', 256, 128);
      x.font = '500 34px "Hanken Grotesk", Arial, sans-serif'; x.fillText('Eau de parfum', 256, 196);
    });
  };

  /* ---------- The day ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // wall top, wall bottom, word, liquid absorption, liquid level, page text
  const states = [
    ['#edcdc9', '#cb8f95', '#7a1c30', [.12, .95, .8], .36, '#3a0d18'],
    ['#f1f2cc', '#c5cc78', '#586213', [.2, .22, 1.7], .12, '#2f370a'],
    ['#c34f69', '#8e1f3e', '#ffd9dc', [.05, .75, .5], -.25, '#ffffff'],
    ['#54262a', '#1c0a0e', '#df9f63', [.15, .8, 1.9], -.68, '#ffe6d3'],
  ].map(([a, b, c, soak, level, ui]) => ({ a: hex(a), b: hex(b), c: hex(c), soak, level, ui: hex(ui) }));
  const lerp3 = (x, y, t) => x.map((v, i) => mix(v, y[i], t));

  const acts = [...document.querySelectorAll('.act')], clockText = $('.clock b'), hero = $('.hero');
  let queued = false, W = 1, H = 1, quality = 1, vis = true, p = 0, last = 0, slow = 0, mx = 0, my = 0, gx = 0, gy = 0, slosh = 0, spinV = 0;

  const paint = (s) => {
    gl.viewport(0, 0, s.w, s.h);
    gl.uniform2f(U.uRes, s.w, s.h);
    gl.uniform3fv(U.uTop, s.a); gl.uniform3fv(U.uLow, s.b); gl.uniform3fv(U.uInk, s.c); gl.uniform3fv(U.uSoak, s.soak);
    gl.uniform4f(U.uTurn, s.ry, s.rx, s.slosh, s.light);
    gl.uniform1f(U.uLevel, s.level); gl.uniform1f(U.uScale, s.scale); gl.uniform2f(U.uLift, s.x || 0, s.lift);
    gl.uniform1f(U.uWordW, s.wordW); gl.uniform1f(U.uRows, s.rows); gl.uniform1f(U.uFade, s.fade); gl.uniform1f(U.uTime, s.time);
    gl.uniform2f(U.uCell, s.from, s.to);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const size = () => {
    const r = Math.max(1.25, Math.min(devicePixelRatio || 1, 1.75)) * quality;
    W = Math.max(2, Math.round(canvas.clientWidth * r)); H = Math.max(2, Math.round(canvas.clientHeight * r));
    canvas.width = W; canvas.height = H;
  };
  const frame = (time) => {
    const still = calm.matches, target = still ? 0 : clamp(-pin.getBoundingClientRect().top / Math.max(1, pin.offsetHeight - innerHeight));
    p += (target - p) * .11; if (Math.abs(target - p) < .0002) p = target;
    const ox = gx; gx += (mx - gx) * .06; gy += (my - gy) * .06;
    spinV = (gx - ox) * 3; slosh += (clamp(spinV, -.25, .25) - slosh) * .12;

    // Each act holds for a while, then gives way to the next.
    const f = ease(.1, .26, p) + ease(.4, .56, p) + ease(.7, .86, p);
    const i = Math.min(2, Math.floor(f)), k = clamp(f - i), A = states[i], B = states[i + 1];
    const aspect = W / H, tall = aspect < 1, wide = 2 * .33 * (7 + 2.1) * aspect;
    paint({
      w: W, h: H, a: lerp3(A.a, B.a, k), b: lerp3(A.b, B.b, k), c: lerp3(A.c, B.c, k), soak: lerp3(A.soak, B.soak, k),
      ry: -.42 + gx * .5 + f * .28, rx: .06 + gy * .14, slosh: slosh + Math.sin(time * .0011) * (still ? 0 : .012), light: gx,
      level: mix(A.level, B.level, k), scale: tall ? Math.min(1, aspect * 1.55) : 1.12, lift: tall ? .22 : .02,
      wordW: wide * .95, rows: tall ? 3 : 1, fade: k, time: still ? 0 : time / 1000, from: i, to: i + 1,
    });
    if (still) { acts.forEach((el) => { el.style.cssText = ''; }); hero.style.removeProperty('--ui'); return; }
    hero.style.setProperty('--ui', `rgb(${lerp3(A.ui, B.ui, ease(.45, .55, k)).map((v) => Math.round(v * 255)).join(' ')})`);
    acts.forEach((el, n) => {
      const o = clamp(1 - Math.abs(f - n) * 3.2);
      el.style.opacity = o; el.style.visibility = o > .01 ? 'visible' : 'hidden';
      el.style.transform = `translateY(${((n - f) * 40).toFixed(1)}px)`;
    });
    // Scroll to time: twenty minutes at the first note, about four hours at the second, a full day at the last.
    const mins = p < .4 ? mix(0, 20, clamp(p / .33)) : p < .7 ? mix(20, 260, (p - .4) / .3) : mix(260, 1440, clamp((p - .7) / .24));
    clockText.textContent = `${Math.floor(mins / 60)}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
  };

  snap = (ml) => {
    const s = sizes[ml], v = $('#sizeView'), st = states[0], c = v.getContext('2d');
    canvas.width = canvas.height = 1100;
    paint({ w: 1100, h: 1100, a: hex('#e8bcbc'), b: hex('#cf8f97'), c: hex('#8c2239'), soak: st.soak, ry: -.5, rx: .07, slosh: 0, light: 0, level: .36, scale: s.scale, lift: .02, wordW: 5.5, rows: 1, fade: 0, time: 0, from: s.cell, to: s.cell });
    c.drawImage(canvas, 0, 0);
    v.setAttribute('aria-label', `Sillage bottle, ${ml} millilitres`);
    size(); frame(performance.now());
  };

  /* ---------- Making: harvest, distil, rest ----------
     The same bottle and shader. Petals are drawn to a small canvas that hangs behind the glass,
     so they bend through it like the words do. */
  const making = $('.making'), stage = $('.making__stage'), sx = stage.getContext('2d');
  const range = $('#making-time'), play = $('.play'), steps = [...document.querySelectorAll('.step')], stops = [...document.querySelectorAll('.making__stops button')];
  const readNum = $('.making__read b'), readText = $('.making__read span');
  const airC = document.createElement('canvas'), air = airC.getContext('2d'); airC.width = 1024; airC.height = 512;
  gl.activeTexture(gl.TEXTURE2);
  const airTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, airTex);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, airC);
  gl.uniform1i(U.uAir, 2);

  const petal = (light, deep, soft) => {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const x = c.getContext('2d'), g = x.createRadialGradient(80, 146, 6, 80, 66, 100);
    g.addColorStop(0, '#f6dcae'); g.addColorStop(.16, deep); g.addColorStop(.72, light); g.addColorStop(1, '#ffe9e4');
    x.fillStyle = g; x.beginPath(); x.moveTo(80, 150);
    x.bezierCurveTo(34, 132, 4, 74, 26, 34); x.bezierCurveTo(42, 4, 70, 8, 86, 15); x.bezierCurveTo(108, 6, 132, 16, 140, 44); x.bezierCurveTo(152, 84, 122, 134, 80, 150); x.fill();
    x.globalCompositeOperation = 'source-atop';
    const h = x.createLinearGradient(20, 20, 140, 120); h.addColorStop(0, 'rgba(255,255,255,.42)'); h.addColorStop(.45, 'rgba(255,255,255,0)'); h.addColorStop(1, 'rgba(70,0,24,.42)');
    x.fillStyle = h; x.fillRect(0, 0, 160, 160);
    x.strokeStyle = 'rgba(120,10,45,.13)'; x.lineWidth = 1.6;
    for (let i = -3; i < 4; i++) { x.beginPath(); x.moveTo(80, 148); x.quadraticCurveTo(80 + i * 26, 90, 80 + i * 17, 24); x.stroke(); }
    if (!soft) return c;
    const s = document.createElement('canvas'); s.width = s.height = 160; // out of focus: many faint copies spread over a disc
    const y = s.getContext('2d'); y.globalCompositeOperation = 'lighter'; y.globalAlpha = 1 / 25;
    for (let i = 0; i < 25; i++) { const a = i * 2.4, q = Math.sqrt(i / 25) * 19; y.drawImage(c, 22 + Math.cos(a) * q, 22 + Math.sin(a) * q, 116, 116); }
    return s;
  };
  const kinds = [['#ec7f95', '#a8203f'], ['#f5a3ad', '#c43d5c'], ['#d9536f', '#8c1734']];
  const sharp = kinds.map(([a, b]) => petal(a, b)), blurry = kinds.map(([a, b]) => petal(a, b, true));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const edge = (i) => i % 2 ? rnd(-1.12, -.8) : rnd(.86, 1.1); // close petals keep to the sides, clear of the bottle
  const petals = Array.from({ length: 54 }, (_, i) => ({ i, near: i > 48, k: i % 3, x: i > 48 ? edge(i) : rnd(-1, 1), y: rnd(-3.4, 3.4), s: i > 48 ? rnd(.9, 1.5) : rnd(.24, .62), r: rnd(0, 7), f: rnd(0, 7), vx: 0, vy: 0, w: rnd(.6, 1.4) }));

  // Scene keys: harvest, distil, rest
  const keys = [
    { a: hex('#3d1b3a'), b: hex('#b5544f'), soak: [.03, .3, 1.1] },
    { a: hex('#b23e5b'), b: hex('#701a38'), soak: [.03, .3, 1.1] },
    { a: hex('#8a4a3a'), b: hex('#2a0d10'), soak: [.04, .42, 1.5] },
  ];
  const label = hex('#ffe9e2');
  let mt = 0, goal = null, playing = !calm.matches, seen = false, turn = -.5, turnV = 0, drag = null, px = 9, py = 9, pvx = 0, pvy = 0, tilt = 0, dirty = true;

  const setStep = () => {
    const i = mt < .5 ? 0 : mt < 1.5 ? 1 : 2;
    steps.forEach((el, n) => el.classList.toggle('on', n === i));
    stops.forEach((el, n) => n === i ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current'));
    if (i === 0) { const m = 270 + Math.round(mt / .5 * 110); readNum.textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; readText.textContent = 'in the rose field'; }
    else if (i === 1) { readNum.textContent = `${Math.round(clamp((mt - .5) / .9) * 100)}%`; readText.textContent = 'filled'; }
    else { readNum.textContent = `Week ${Math.max(1, Math.round((mt - 1.5) / .5 * 8))}`; readText.textContent = 'in the resting room'; }
    range.value = mt; range.style.setProperty('--done', mt / 2 * 100 + '%');
    range.setAttribute('aria-valuetext', `${stops[i].textContent}: ${readNum.textContent} ${readText.textContent}`);
  };
  const setPlay = (on) => { playing = on; play.classList.toggle('paused', !on); play.setAttribute('aria-label', on ? 'Pause the scene' : 'Play the scene'); };
  play.addEventListener('click', () => { goal = null; if (!playing && mt >= 2) mt = 0; setPlay(!playing); });
  range.addEventListener('input', () => { mt = +range.value; goal = null; setPlay(false); setStep(); dirty = true; });
  stops.forEach((el, i) => el.addEventListener('click', () => { setPlay(false); goal = [.12, 1.4, 2][i]; if (calm.matches) { mt = goal; goal = null; setStep(); } dirty = true; }));
  setPlay(playing); setStep();

  stage.addEventListener('pointerdown', (e) => { drag = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect(), nx = ((e.clientX - r.left) / r.width * 2 - 1) * 3 * r.width / r.height, ny = (1 - (e.clientY - r.top) / r.height * 2) * 3;
    if (px < 9) { pvx = clamp(nx - px, -.5, .5); pvy = clamp(ny - py, -.5, .5); }
    px = nx; py = ny;
    if (drag !== null) { turnV = (e.clientX - drag) * .008; turn += turnV; drag = e.clientX; making.classList.add('turned'); dirty = true; }
  });
  ['pointerup', 'pointercancel'].forEach((t) => stage.addEventListener(t, () => { drag = null; }));
  stage.addEventListener('pointerleave', () => { if (drag === null) px = py = 9; });

  const makingFrame = (time, dt) => {
    const still = calm.matches, sec = dt / 1000;
    if (playing) { mt += sec / 8; if (mt >= 2) { mt = 2; setPlay(false); } setStep(); }
    else if (goal !== null) { mt += (goal - mt) * (1 - Math.exp(-sec * 2.6)); if (Math.abs(goal - mt) < .004) { mt = goal; goal = null; } setStep(); }
    if (drag === null) { turn += turnV; turnV *= Math.exp(-sec * 2.4); if (!still) turn += sec * .1; } else turnV *= .8;
    tilt += (clamp(-turnV * 3, -.3, .3) - tilt) * .1;

    const cw = stage.clientWidth, ch = stage.clientHeight, r = Math.min(Math.max(1.1, Math.min(devicePixelRatio || 1, 1.5)) * quality, 1900 / cw);
    const w = Math.max(2, Math.round(cw * r)), h = Math.max(2, Math.round(ch * r)), aspect = w / h, tall = aspect < 1 || cw <= 760, half = 3 * aspect;
    const bx = tall ? 0 : Math.min(aspect * .85, 1.35), by = tall ? .72 : .1, scale = tall ? Math.min(.88, aspect * 1.35) : 1.2;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }

    // Petals fall, are pushed by the pointer, and are drawn in to the bottle while it fills.
    const many = 1 - ease(1.05, 1.45, mt), pull = ease(.4, .75, mt) * many, nx = bx * 1.3, ny = by * 1.3 + 1.35 * scale;
    const move = (q) => {
      const wx = q.x * half, dx = nx - wx, dy = ny - q.y, d = Math.hypot(dx, dy) + .001;
      let ax = Math.sin(time * .0006 * q.w + q.f) * .35, ay = -.5 * q.w - q.vy * .9;
      if (!q.near) { ax += (dx / d * 2.6 + dy / d * 1.5) * pull; ay += (dy / d * 2.9 - dx / d * 1.5) * pull; }
      const gxx = wx - px, gyy = q.y - py, g = Math.exp(-(gxx * gxx + gyy * gyy) * .9);
      q.vx += (ax - q.vx * .9) * sec + pvx * g * 1.1; q.vy += ay * sec + pvy * g * 1.1;
      q.x += q.vx * sec / half; q.y += q.vy * sec; q.r += (q.vx * .9 + .25) * sec; q.f += sec * q.w * 1.3;
      q.in = q.near ? 1 : mix(1, clamp((d - .1) / 1.1), pull);
      if (q.y < -3.7 || q.x < -1.25 || q.x > 1.25 || (pull > .3 && d < .22 && !q.near)) { q.x = q.near ? edge(q.i) : rnd(-1.1, 1.1); q.y = pull > .3 ? rnd(-3.4, 3.6) : 3.6; q.vx = q.vy = 0; q.in = 0; q.born = time; }
    };
    const put = (c, q, W2, H2, sprite) => {
      const s = q.s * H2 / 6 * q.in, a = Math.min(1, (time - (q.born || -9999)) / 700) * many * (q.near ? .9 : 1 - .72 * (tall ? ease(-.1, -.7, q.y) : ease(.02, -.2, q.x) * ease(2, 1.3, Math.abs(q.y)))); if (s < .5 || a <= 0) return;
      c.save(); c.globalAlpha = a; c.translate((q.x + 1) / 2 * W2, (3 - q.y) / 6 * H2); if (c === air) c.scale(W2 / H2 / aspect, 1);
      c.rotate(q.r); c.scale(1, .28 + .72 * Math.abs(Math.cos(q.f))); c.drawImage(sprite, -s, -s, s * 2, s * 2); c.restore();
    };
    air.clearRect(0, 0, 1024, 512);
    petals.forEach((q) => { if (still) q.in = q.in ?? 1; else move(q); if (!q.near) put(air, q, 1024, 512, sharp[q.k]); });
    pvx *= .8; pvy *= .8;
    gl.activeTexture(gl.TEXTURE2); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, airC);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    const dawn = ease(0, .5, mt), one = ease(.4, .8, mt), two = ease(1.3, 1.75, mt), age = ease(1.45, 2, mt);
    const A = keys[0], B = keys[1], C = keys[2], sky = lerp3(A.b, hex('#d0705c'), dawn * .5);
    gl.uniform1f(U.uAirHalf, half);
    paint({
      w, h, a: lerp3(lerp3(A.a, B.a, one), C.a, two), b: lerp3(lerp3(sky, B.b, one), C.b, two), c: label, soak: lerp3(B.soak, C.soak, age),
      ry: turn, rx: .07 + Math.sin(time * .0004) * (still ? 0 : .03), slosh: tilt + Math.sin(time * .0013) * (still ? 0 : .02 + .05 * one * many), light: Math.sin(time * .0003) * (still ? 0 : .6),
      level: mix(-1.06, .34, clamp((mt - .5) / .9)), scale, lift: by, x: bx, wordW: 1, rows: 1, fade: 0, time: 0, from: 7, to: 7,
    });
    gl.uniform1f(U.uAirHalf, 0);
    sx.drawImage(canvas, 0, 0);
    if (!tall) petals.forEach((q) => { if (q.near) put(sx, q, w, h, blurry[q.k]); });
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; dirty = true; if (!seen) wake(); }, { rootMargin: '80px' }).observe(stage);

  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = 0; });
  addEventListener('resize', size);
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; last = 0; if (vis) wake(); }).observe(canvas);
  wake = () => { if (!home.hidden) { size(); queued = false; } };

  // If a device cannot keep up, draw fewer pixels rather than fewer frames.
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (home.hidden || document.hidden || !(vis || seen)) { last = 0; return; }
    if (calm.matches) {
      if (vis && !queued) { queued = true; frame(0); }
      if (seen && !vis && (dirty || drag !== null)) { dirty = false; makingFrame(0, 0); }
      return;
    }
    if (last) { slow = mix(slow, t - last, .08); if (slow > 26 && quality > .5) { quality = Math.max(.5, quality * .85); slow = 16; if (vis) size(); } }
    const dt = last ? Math.min(60, t - last) : 16; last = t;
    if (vis) frame(t); else makingFrame(t, dt);
  };
  addEventListener('resize', () => { queued = false; dirty = true; });
  calm.addEventListener('change', () => { queued = false; });
  const start = () => { document.documentElement.classList.add('glass-on'); paintWords(); size(); snap('50'); requestAnimationFrame(loop); };
  Promise.all([document.fonts.load('500 200px "Bodoni Moda"', 'Sillage'), document.fonts.load('500 34px "Hanken Grotesk"', 'Eau')]).then(start, start);
})();
