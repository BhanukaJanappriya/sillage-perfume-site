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
uniform float uLevel, uScale, uLift, uWordW, uRows, uFade, uTime; uniform vec2 uCell;
uniform sampler2D uWords, uLabel;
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
  vec2 s = (p - vec2(.75 - uTurn.w * .5, -.62 + uLift)) / uScale;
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
  vec3 c = wall(p), w = vec3(word(p + bend), word(p), word(p - bend));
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
      return tint * mix(c, mix(uLow, uTop, .6), i > 3 ? .7 : 0.); }
  }
  return tint * mix(uLow, uTop, .55); // light that rattles around the corners settles to a soft tone
}

void main(){
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y;
  vec3 o = vec3(0., 0., 7.), d = normalize(vec3(uv * .33, -1.));
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y);
  spin = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  lift = vec3(0., uLift, 0.);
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
  let W = 1, H = 1, quality = 1, vis = true, p = 0, last = 0, slow = 0, mx = 0, my = 0, gx = 0, gy = 0, slosh = 0, spinV = 0;

  const paint = (s) => {
    gl.viewport(0, 0, s.w, s.h);
    gl.uniform2f(U.uRes, s.w, s.h);
    gl.uniform3fv(U.uTop, s.a); gl.uniform3fv(U.uLow, s.b); gl.uniform3fv(U.uInk, s.c); gl.uniform3fv(U.uSoak, s.soak);
    gl.uniform4f(U.uTurn, s.ry, s.rx, s.slosh, s.light);
    gl.uniform1f(U.uLevel, s.level); gl.uniform1f(U.uScale, s.scale); gl.uniform1f(U.uLift, s.lift);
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

  // Until the two close-up photos exist, the shader makes its own close-ups of the bottle.
  const closeUp = (sel, n, turn, lift, w, h) => {
    const box = $(sel), img = box.querySelector('img');
    if (img.complete && img.naturalWidth) return;
    const c = document.createElement('canvas'), s = states[n];
    c.width = canvas.width = w; c.height = canvas.height = h;
    paint({ w, h, a: s.a, b: s.b, c: s.c, soak: s.soak, ry: turn, rx: .16, slosh: .03, light: .2, level: n === 2 ? -.12 : -.42, scale: 2.5, lift, wordW: 6.4, rows: 1, fade: 0, time: 0, from: n, to: n });
    c.getContext('2d').drawImage(canvas, 0, 0);
    box.prepend(c);
  };

  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = 0; });
  addEventListener('resize', size);
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; last = 0; }).observe(canvas);

  // If a device cannot keep up, draw fewer pixels rather than fewer frames.
  let queued = false;
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (!vis || document.hidden) { last = 0; return; }
    if (calm.matches) { if (!queued) { queued = true; frame(0); } return; }
    if (last) { slow = mix(slow, t - last, .08); if (slow > 26 && quality > .5) { quality = Math.max(.5, quality * .85); slow = 16; size(); } }
    last = t; frame(t);
  };
  addEventListener('resize', () => { queued = false; });
  calm.addEventListener('change', () => { queued = false; });
  const start = () => { document.documentElement.classList.add('glass-on'); paintWords(); size(); closeUp('.photo--petals', 2, -.62, .7, 1200, 960); closeUp('.photo--resin', 3, .5, 1.1, 880, 1100); snap('50'); requestAnimationFrame(loop); };
  Promise.all([document.fonts.load('500 200px "Bodoni Moda"', 'Sillage'), document.fonts.load('500 34px "Hanken Grotesk"', 'Eau')]).then(start, start);
})();
