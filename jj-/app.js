{
const $ = id => document.getElementById(id), root = document.documentElement, body = document.body;
const all = (q, el = document) => [...el.querySelectorAll(q)];
let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = all('.posters li'), stories = all('.story'), stage = $('stage'), end = items.length - 1;
const sideways = matchMedia('(min-width:900px) and (min-height:620px)');
const BAR = 56;
history.scrollRestoration = 'manual';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let view = 'home', at = 0;                       // which screen, which story

/* ---------- How each poster's moving layer moves ----------
   Returns [move x, move y, turn, stretch x, stretch y] on an 800 x 1080 poster */
const moves = {
  sway: t => [0, 0, .06 * Math.sin(t * 1.6), 1, 1 + .015 * Math.sin(t * 3.2)],
  glow: t => [0, -5 * Math.sin(t * 1.2), .13 * Math.sin(t * .9), 1 + .03 * Math.sin(t * 2.4), 1 + .03 * Math.sin(t * 2.4)],
  scribble: t => [10 * Math.sin(t * 5), 8 * Math.sin(t * 7), .07 * Math.sin(t * 2.4), 1, 1],
  orbit: t => [-160 + 160 * Math.cos(t * .7), -50 + 70 * Math.sin(t * .7), .08 * Math.sin(t), 1, 1],
  bounce: t => [12 * Math.sin(t * .9), -9 * Math.abs(Math.sin(t * 6)), .012 * Math.sin(t * 6), 1, 1],
  spin: t => [0, 0, t * .9, 1, 1],
  float: t => [22 * Math.sin(t * .6), 24 * Math.sin(t), .05 * Math.sin(t * .8), 1, 1],
  flicker: t => [0, 0, .03 * Math.sin(t * 3.1), 1 + .02 * Math.sin(t * 8), 1 + .05 * Math.sin(t * 6.3) + .03 * Math.sin(t * 11)],
  hop: t => { const h = Math.abs(Math.sin(t * 2.6)), s = h < .25 ? (.25 - h) * .5 : 0; return [0, -78 * h, 0, 1 + s, 1 - s]; },
  wobble: t => [0, -5 * Math.abs(Math.sin(t * 4)), .045 * Math.sin(t * 4), 1, 1],
  tumble: t => { const h = Math.abs(Math.sin(t * 1.5)); return [0, -46 * h, .42 * Math.sin(t * 1.5), 1, 1]; }
};
const rest = 0;                                  // the still pose
const pose = (img, t) => {
  const [x, y, r, sx, sy] = moves[img.dataset.move](t);
  img.style.transform = `translate(${x / 8}%,${y / 10.8}%) rotate(${r}rad) scale(${sx},${sy})`;
};
const fronts = all('.front');

/* ---------- The gallery ---------- */
let pos = 0, goal = 0, speed = 0, W = 0, H = 0, pw = 0, ph = 0, gap = 0, mid = 0, shown = [];
function measure() {
  W = stage.clientWidth; H = stage.clientHeight;
  if (!W || view !== 'home') return;
  step = clamp(H * .5, 240, 460); $('deck').style.setProperty('--run', end * step + 'px');
  top0 = $('deck').getBoundingClientRect().top + scrollY - BAR;
  ph = Math.min(H * .66, (W < 700 ? W * .74 : W * .34) * 1.35); pw = ph / 1.35;
  gap = pw * (W < 700 ? 1.1 : 1.24);
  mid = H * .44;
  stage.style.setProperty('--pw', pw + 'px');
  if (gl) { const d = Math.min(devicePixelRatio || 1, 2); canvas.width = W * d; canvas.height = H * d; }
}
function lay() {
  shown = items.map((li, i) => {
    const d = i - pos, s = 1 - .17 * Math.min(1, Math.abs(d)) ** .9;
    const x = W / 2 + d * gap, y = mid;
    li.style.transform = `translate(${x - pw / 2}px,${y - ph / 2}px) scale(${s})`;
    li.style.visibility = Math.abs(d) * gap < W ? 'visible' : 'hidden';
    return { x, y, s, i };
  });
  const n = clamp(Math.round(pos), 0, end);
  if (n !== lay.n) { items.forEach((li, i) => li.classList.toggle('now', i === n)); $('count').textContent = `${n + 1} / ${end + 1}`; lay.n = n; }
}
/* The page scrolls down and the posters move across: every STEP of scrolling brings the next one */
let step = 300, top0 = 0;
const seek = (i, smooth) => scrollTo({ top: top0 + clamp(i, 0, end) * step, behavior: smooth && !calm ? 'smooth' : 'instant' });
const inDeck = () => scrollY > top0 - H * .5;
addEventListener('scroll', () => {
  if (view !== 'home' || (hold && dragged)) return;
  const g = clamp(Math.round((scrollY - top0) / step), 0, end);
  if (g !== goal) { goal = g; if (calm) { pos = goal; paint(0); } }
}, { passive: true });
stage.addEventListener('wheel', e => {
  if (view !== 'home' || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault(); scrollBy({ top: e.deltaX * (e.deltaMode ? 30 : 1), behavior: 'instant' });
}, { passive: false });
let hold = null, dragged = false;
stage.addEventListener('pointerdown', e => {
  if (view !== 'home' || e.button || e.target.closest('.tools-bar')) return;
  hold = { x: e.clientX, from: goal, t: e.timeStamp, last: e.clientX, v: 0 }; dragged = false;
});
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY - (stage.getBoundingClientRect().top || 0); mouse.on = e.pointerType === 'mouse' ? 1 : 0;
  if (!hold) return;
  const dx = e.clientX - hold.x;
  if (Math.abs(dx) > 7) { dragged = true; stage.classList.add('held'); }
  if (!dragged) return;
  hold.v = .6 * hold.v + .4 * (e.clientX - hold.last) / Math.max(1, e.timeStamp - hold.t); hold.last = e.clientX; hold.t = e.timeStamp;
  goal = clamp(hold.from - dx / gap, -.35, end + .35); if (calm) { pos = goal; paint(0); }
});
const drop = () => { if (!hold) return; if (dragged) { goal = Math.round(clamp(goal - hold.v * 220 / gap, 0, end)); if (calm) { pos = goal; paint(0); } seek(goal); } hold = null; stage.classList.remove('held'); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
stage.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
stage.addEventListener('dragstart', e => e.preventDefault());
items.forEach((li, i) => li.querySelector('a').addEventListener('focus', e => { if (e.target.matches(':focus-visible') && view === 'home') { stage.scrollLeft = 0; seek(i); } }));
addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (e.target.matches('input') || $('zoom').open) return;
  if (e.key === 'Escape' && view === 'tale') { location.hash = '#chapters'; return; }
  if (!d) return;
  if (view === 'home') { if (!inDeck()) return; e.preventDefault(); const to = clamp(Math.round(goal) + d, 0, end); seek(to); goal = to; if (calm) { pos = goal; paint(0); } if (document.activeElement.closest('.posters')) items[to].querySelector('a').focus({ preventScroll: true }); }
  else if (view === 'tale' && sideways.matches) { e.preventDefault(); glide(d * innerWidth * .5); }
});

/* ---------- Cloth: the posters drawn as moving paper ---------- */
const canvas = $('cloth'), mouse = { x: -999, y: -999, on: 0 };
let gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }), prog, u = {}, count = 0, tex = [], paper, lift = Array(items.length).fill(0);
const vs = `#version 300 es
in vec2 uv; uniform vec2 at,size,res; uniform float t,v,seed,lift,shade; uniform vec2 mouse; out vec2 q; out float lit;
float wave(vec2 p){return sin(p.x*4.6+t*1.25+seed)*.5+sin(p.y*3.8-t*.9+seed*2.)*.4+sin((p.x+p.y)*6.5+t*.8+seed)*.22;}
void main(){ q=uv; vec2 p=(uv-.5)*size*(1.+lift*.035); float a=size.x*.021;
 float w=wave(uv), e=.02; lit=(wave(uv+vec2(e,0.))-w)/e*.05+(wave(uv+vec2(0.,e))-w)/e*.03;
 p.y+=w*a; p.x+=wave(uv.yx+3.)*a*.55;
 float k=(uv.y-.5)*2.; p.x+=v*k*k*size.x*.16; p.y+=sin(uv.x*6.283)*abs(v)*size.y*.018; lit+=v*cos(uv.x*6.283)*.12;
 vec2 d=mouse-p; float n=exp(-dot(d,d)/(size.x*size.x*.09))*lift; p+=d*n*.13; lit+=n*.18;
 p=at+p+vec2(0.,shade*size.y*.03); p=p/res*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
const fs = `#version 300 es
precision highp float; in vec2 q; in float lit; uniform sampler2D back,front,paper; uniform mat3 m; uniform float shade; out vec4 o;
void main(){
 vec2 g=min(q,1.-q);
 if(shade>.5){ float s=smoothstep(0.,.09,g.x)*smoothstep(0.,.07,g.y); o=vec4(.08,.06,.1,1.)*s*.17; return; }
 vec4 c=texture(back,q); vec2 f=(m*vec3(q*vec2(800.,1080.),1.)).xy/vec2(800.,1080.);
 if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.){vec4 a=texture(front,f); c=a+c*(1.-a.a);}
 float cr=(texture(paper,q).r-.5);
 vec3 r=c.rgb*(1.+lit*.55+min(cr,0.)*.7)+max(cr,0.)*.34+max(lit,0.)*.05;
 vec2 w=fwidth(q)*1.2; float e=smoothstep(0.,w.x,g.x)*smoothstep(0.,w.y,g.y); o=vec4(clamp(r,0.,1.),1.)*e; }`;
function start() {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(prog, 0, 'uv'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('link'); gl.useProgram(prog);
  for (const n of ['at', 'size', 'res', 't', 'v', 'seed', 'lift', 'shade', 'mouse', 'back', 'front', 'paper', 'm']) u[n] = gl.getUniformLocation(prog, n);
  const N = 26, v = [], ix = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) v.push(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); count = ix.length;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(u.back, 0); gl.uniform1i(u.front, 1); gl.uniform1i(u.paper, 2);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const load = img => img.decode().then(() => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  });
  const p = new Image(); p.src = (document.documentElement.dataset.base || '') + 'scene/paper.webp';
  const ready = load(p).then(t => { paper = t; });
  // Each poster switches from plain picture to moving paper once it has loaded
  items.forEach((li, i) => Promise.all([ready, ...all('img', li).map(load)]).then(([, a, b]) => { tex[i] = [a, b]; li.classList.add('gl'); paint(clock); }).catch(plain));
}
const plain = () => { gl = null; tex = []; items.forEach(li => li.classList.remove('gl')); };
if (gl) try { start(); } catch (e) { console.warn(e.message); plain(); }
canvas.addEventListener('webglcontextlost', plain);

function cloth(t) {
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(u.res, W, H); gl.uniform1f(u.t, t); gl.uniform1f(u.v, clamp(speed * .32, -1, 1));
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, paper);
  for (const { x, y, s, i } of shown) {
    if (!tex[i] || Math.abs(x - W / 2) > W / 2 + pw) continue;
    const w = pw * s, h = ph * s, mx = mouse.x - x, my = mouse.y - y, img = fronts[i];
    const over = mouse.on && Math.abs(mx) < w / 2 && Math.abs(my) < h / 2 ? 1 : 0;
    lift[i] += (over - lift[i]) * .12;
    const [tx, ty, r, sx, sy] = moves[img.dataset.move](t), [ox, oy] = img.style.transformOrigin.split(' ').map(parseFloat), px = ox * 8, py = oy * 10.8;
    // Undo the move, so each pixel knows which part of the front layer it shows
    const c = Math.cos(r), n = Math.sin(r), a = c / sx, b = n / sx, d = -n / sy, e = c / sy, X = -px - tx, Y = -py - ty;
    gl.uniformMatrix3fv(u.m, false, [a, d, 0, b, e, 0, a * X + b * Y + px, d * X + e * Y + py, 1]);
    gl.uniform2f(u.at, x, y); gl.uniform1f(u.seed, i * 1.7); gl.uniform1f(u.lift, lift[i]); gl.uniform2f(u.mouse, mx, my);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[i][0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[i][1]);
    gl.uniform2f(u.size, w * 1.1, h * 1.08); gl.uniform1f(u.shade, 1); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    gl.uniform2f(u.size, w, h); gl.uniform1f(u.shade, 0); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }
}

/* ---------- One clock for all movement ---------- */
let clock = rest, last = 0, running = false, slide = null;
function paint(t) {
  if (view === 'home') { if (scrollY + innerHeight < top0) return; lay(); if (gl && paper) cloth(t); if (!gl) items.forEach((li, i) => pose(fronts[i], t)); }
  else visible.forEach(i => pose(i, t));
}
function frame(now) {
  if (calm) { running = false; return; }
  const dt = Math.min(50, now - last) / 1000; last = now; clock += dt;
  if (view === 'home') { const was = pos; pos += (goal - pos) * Math.min(1, dt * 8); speed += ((pos - was) / Math.max(dt, .008) - speed) * .25; }
  if (slide) {
    const el = stories[at], d = slide.to - slide.x;
    if (Math.abs(d) < .6) { el.scrollLeft = slide.to; slide = null; } else { slide.x += d * Math.min(1, dt * 10); el.scrollLeft = slide.x; }
  }
  paint(clock);
  requestAnimationFrame(frame);
}
const visible = new Set();
const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
fronts.filter(f => !f.closest('.posters')).forEach(f => { seen.observe(f); pose(f, rest); });

/* ---------- Stories that read sideways ---------- */
const bar = $('bar').firstElementChild;
function columns() {
  if (view !== 'tale') return;
  all('.text', stories[at]).forEach(x => {
    x.style.width = '';
    if (!sideways.matches) return;
    const n = Math.max(1, Math.round((x.scrollWidth - 56) / 456));
    x.style.width = 56 * 2 + n * 400 + (n - 1) * 56 + 'px';
  });
}
function glide(by) {
  const el = stories[at], max = el.scrollWidth - el.clientWidth;
  if (calm) { el.scrollLeft += by; return; }
  slide = slide || { x: el.scrollLeft, to: el.scrollLeft };
  slide.to = clamp(slide.to + by, 0, max);
}
stories.forEach(s => {
  s.addEventListener('wheel', e => {
    if (view !== 'tale' || !sideways.matches || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { slide = null; return; }
    e.preventDefault(); glide(e.deltaY * (e.deltaMode ? 30 : 1));
  }, { passive: false });
  s.addEventListener('pointerdown', () => { slide = null; });
  s.addEventListener('scroll', () => {
    bar.style.transform = `scaleX(${s.scrollLeft / Math.max(1, s.scrollWidth - s.clientWidth)})`;
  }, { passive: true });
});

/* ---------- Moving between screens ---------- */
function fly(from, box, to) {                    // the poster travels from one screen to the next
  if (calm || !box || !box.width) return;
  const b = to.getBoundingClientRect(), f = document.createElement('div');
  if (!b.width) return;
  f.className = 'fly'; f.innerHTML = from.outerHTML; f.style.width = b.width + 'px'; body.append(f);
  to.style.visibility = 'hidden';
  const done = () => { to.style.visibility = ''; f.remove(); };
  f.animate([{ transform: `translate(${box.left}px,${box.top}px) scale(${box.width / b.width})` }, { transform: `translate(${b.left}px,${b.top}px)` }], { duration: 720, easing: 'cubic-bezier(.65,0,.15,1)' }).finished.then(done, done);
}
const titles = document.title;
function show(name, n = 0) {
  const was = view; view = name; at = n; slide = null;
  root.classList.remove('home', 'tale', 'full'); root.classList.add(name);
  stories.forEach((s, i) => s.classList.toggle('on', name === 'tale' && i === n));
  document.title = name === 'tale' ? stories[n].querySelector('h2').textContent + ', Jonathan Jose Neo' : titles;
  bar.style.background = name === 'tale' ? getComputedStyle(stories[n]).getPropertyValue('--c') : '';
  if (name === 'home') { measure(); paint(clock); }
  if (name === 'tale') columns();
  return was;
}
function openProject(el) {                       // a project unfolds when its card is picked
  const p = el.closest('[data-project]');
  if (!p || p.classList.contains('open')) return;
  all('[data-project]').forEach(s => s.classList.toggle('open', s.dataset.project === p.dataset.project));
  all('.cards a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + p.dataset.project));
  columns();
}
function route(first) {
  const id = location.hash.slice(1), el = id && $(id), story = el && el.closest('.story');
  const active = document.activeElement;
  if (id === 'everything' || (first && !id && (document.documentElement.dataset.view || new URLSearchParams(location.search).get('view')) === 'full')) { show('full'); scrollTo(0, 0); return; }
  if (view === 'full' && el && id !== 'home') { el.scrollIntoView(); return; }
  if (story) {
    const n = stories.indexOf(story), again = view === 'tale' && at === n;
    let src = null;
    if (view === 'home') { const a = items[n].querySelector('.art'), b = a.getBoundingClientRect(); if (inDeck() && b.top < innerHeight && b.bottom > 0) src = a; } else if (view === 'tale' && active) src = active.querySelector('.art');
    const box = src && src.getBoundingClientRect();
    if (!again) { show('tale', n); story.scrollLeft = 0; scrollTo(0, 0); pos = goal = n; bar.style.transform = 'scaleX(0)'; }
    openProject(el);
    const inner = el !== story;
    if (inner) {
      if (sideways.matches) story.scrollLeft = Math.max(0, el.getBoundingClientRect().left + story.scrollLeft - 56); else el.scrollIntoView();
    } else if (!again) {
      if (src) fly(src, box, story.querySelector('.cover .art'));
      if (!calm && !first) all('.track>:not(.cover)', story).slice(0, 3).forEach((p, i) => p.animate(sideways.matches ? [{ transform: 'translateX(60vw)' }, { transform: 'none' }] : [{ transform: 'translateY(40vh)' }, { transform: 'none' }], { duration: 720 + i * 90, easing: 'cubic-bezier(.65,0,.15,1)' }));
    }
    if (!first) story.focus({ preventScroll: true });
    return;
  }
  // The opening page: back to the poster you came from, or to a part of the page
  const n = at, was = view, cover = was === 'tale' ? stories[n].querySelector('.cover .art') : null, box = cover && cover.getBoundingClientRect(), near = box && box.right > 0 && box.bottom > 0;
  if (was !== 'home') show('home'); else measure();
  if (was === 'tale' && (!id || id === 'chapters')) {
    seek(n); pos = goal = n; paint(clock);
    if (near && !calm) { canvas.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], 760); fly(cover, box, items[n].querySelector('.art')); }
    items[n].querySelector('a').focus({ preventScroll: true });
  } else if (el && id !== 'home') el.scrollIntoView();
  else { scrollTo(0, 0); if (!first && id === 'home') $('home').focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => route(false));
document.addEventListener('click', e => {        // choosing the same link twice still works
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(false); }
});
let size;
addEventListener('resize', () => { if (view === 'home') { measure(); paint(clock); } clearTimeout(size); size = setTimeout(columns, 120); });
document.fonts && document.fonts.ready.then(() => { columns(); if (view === 'home') measure(); });

function setCalm(on) {
  calm = on; root.classList.toggle('calm', on);
  $('still').textContent = on ? 'Play motion' : 'Pause motion'; $('still').setAttribute('aria-pressed', on);
  speed = 0;
  if (on) { pos = goal = Math.round(goal); paint(clock); } else if (!running) { running = true; requestAnimationFrame(t => { last = t; frame(t); }); }
}
$('still').onclick = () => setCalm(!calm);
if ($('labels')) $('labels').onclick = () => { const on = body.classList.toggle('labels'); $('labels').textContent = on ? 'Hide labels' : 'Show labels'; $('labels').setAttribute('aria-pressed', on); };

/* ---------- Pictures ---------- */
const zoom = $('zoom'), shots = all('[data-zoom]');
let near = [], spot = 0;                         // pictures in the same grid, and which one is open
function look(i) {
  spot = (i + near.length) % near.length;
  const b = near[spot], s = b.querySelector('img'), z = zoom.querySelector('img');
  zoom.classList.remove('big'); z.src = b.dataset.full || s.src; z.alt = s.alt; zoom.querySelector('p').textContent = b.dataset.full ? s.alt : '';
  all('[data-step]', zoom).forEach(x => { x.hidden = near.length < 2; });
}
shots.forEach(b => b.onclick = () => { near = b.dataset.full ? shots.filter(x => x.dataset.full) : [b]; look(near.indexOf(b)); zoom.showModal(); });
all('[data-step]', zoom).forEach(x => x.onclick = () => look(spot + +x.dataset.step));
zoom.addEventListener('click', e => { if (e.target.tagName === 'IMG') zoom.classList.toggle('big'); else if (e.target === zoom || e.target.closest('[data-close]')) zoom.close(); });
zoom.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && near.length > 1) { e.preventDefault(); look(spot + d); } });
const money = v => 'US$' + v.toFixed(2);
const mil = v => (v < 0 ? '−' : '') + 'US$' + Math.abs(v).toFixed(2) + 'm';
/* ---------- Chapter 1: a forecast opens up ---------- */
const past = [42, 45, 44, 49, 47, 52, 55, 53, 58, 57, 61, 64];
const drawFan = () => {
  const h = +$('hz').value, X = i => 14 + i * 24.8, Y = v => 262 - v * 2.35;
  const mid = k => 64 + 1.9 * k, wide = k => 5.2 * Math.sqrt(k), ks = [...Array(h + 1).keys()];
  const band = m => 'M' + ks.map(k => X(11 + k) + ' ' + Y(mid(k) + m * wide(k))).join('L') + 'L' + [...ks].reverse().map(k => X(11 + k) + ' ' + Y(mid(k) - m * wide(k))).join('L') + 'Z';
  document.querySelector('#fan > svg').innerHTML =
    `<path d="M${X(11)} 20V250" stroke="#211e2b" stroke-dasharray="3 5"/>
     <text x="${X(11) - 8}" y="40" text-anchor="end" font-size="27" fill="#514b57">What happened</text>
     <text x="${X(11) + 8}" y="246" font-size="27" fill="#10508a">What could happen</text>
     <path d="${band(1.25)}" fill="#10508a" opacity=".18"/><path d="${band(.6)}" fill="#10508a" opacity=".25"/>
     <path d="M${ks.map(k => X(11 + k) + ' ' + Y(mid(k))).join('L')}" fill="none" stroke="#10508a" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 10"/>
     <path d="M${past.map((v, i) => X(i) + ' ' + Y(v)).join('L')}" fill="none" stroke="#211e2b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
  $('hzo').textContent = h;
};
$('hz').oninput = drawFan;
drawFan();

/* ---------- Chapter 1: before and after ---------- */
$('go').onclick = () => {
  const lanes = [...document.querySelectorAll('#race .lane')], ends = [45, 6], label = ['45 min', 'under 6 min'];
  const paint = t => lanes.forEach((l, i) => {
    const v = Math.min(t, ends[i]);
    l.querySelector('i').style.width = v / 45 * 100 + '%';
    l.querySelector('span').textContent = v >= ends[i] ? label[i] : Math.floor(v) + ' min';
  });
  if (calm) return paint(45);
  $('go').disabled = true;
  const t0 = performance.now();
  requestAnimationFrame(function tick(now) {
    const t = Math.max(0, now - t0) / 4500 * 45;
    paint(t);
    if (t < 45) requestAnimationFrame(tick);
    else { $('go').disabled = false; $('go').textContent = 'Run again'; }
  });
};

/* ---------- Chapter 2: value a carbon deal (made-up numbers) ---------- */
const deal = () => {
  const share = $('nrb').value / 100, price = +$('px').value, r = $('dr').value / 100;
  const upfront = 2, perYear = .1 * share, years = 7;   // US$ millions, million credits
  const credits = perYear * (1 - (1 + r) ** -years) / r; // present value of the credits
  const cost = upfront / credits, worth = credits * price, npv = worth - upfront;
  $('nrbo').textContent = $('nrb').value + '%';
  $('pxo').textContent = money(price);
  $('dro').textContent = $('dr').value + '%';
  $('lc').textContent = money(cost);
  $('npv').textContent = mil(npv);
  $('mx').textContent = mil(worth);
  $('vd').className = 'verdict' + (npv < 0 ? ' no' : '');
  $('vd').textContent = npv < 0
    ? 'Each credit costs more than it should sell for. Counter with a lower price, or walk away.'
    : 'The deal works on these assumptions. Now question the assumptions.';
};
['nrb', 'px', 'dr'].forEach(i => $(i).oninput = deal);
deal();

/* ---------- Chapter 3: upfront or by milestone ---------- */
const miles = s => {
  const up = (4 - s) * .5, by = s === 4 ? 0 : .5;
  [['u', up], ['m', by]].forEach(([k, v]) => {
    $(k).style.width = v / 2 * 100 + '%';
    $(k + 't').textContent = v ? 'US$' + v.toFixed(1) + 'm lost' : 'Nothing lost';
  });
  document.querySelectorAll('#miles [data-s]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === s));
};
document.querySelectorAll('#miles [data-s]').forEach(b => b.onclick = () => miles(+b.dataset.s));
miles(1);


/* ---------- Project: is this home worth its price? (made-up numbers) ---------- */
const flat = () => {
  const price = $('hp').value * 1000, share = $('hl').value / 100, years = +$('hy').value, g = $('hg').value / 100;
  const r = .026 / 12, n = years * 12, loan = price * share, month = loan * r / (1 - (1 + r) ** -n);
  const duty = [[180e3, .01], [180e3, .02], [640e3, .03], [500e3, .04]].reduce((t, [band, rate], i, all) => t + rate * clamp(price - all.slice(0, i).reduce((s, b) => s + b[0], 0), 0, band), 0);
  const upfront = price - loan + duty + 4000, paid = t => upfront + month * 12 * t;
  // Share of value left after t years, from 73 years of lease. Fitted to the project's own 15, 20 and 25 year values
  const lease = t => 1 - .00511 * t - .0000947 * t * t, worth = t => price * lease(t) * (1 + g) ** t;
  const total = paid(years), end = worth(years), even = ((total / (price * lease(years))) ** (1 / years) - 1) * 100;
  const sgd = v => 'S$' + Math.round(v).toLocaleString('en-SG'), k = v => v >= 1e6 ? 'S$' + (v / 1e6).toFixed(2) + 'm' : 'S$' + Math.round(v / 1000) + 'k';
  $('hpo').textContent = sgd(price); $('hlo').textContent = $('hl').value + '%'; $('hyo').textContent = years; $('hgo').textContent = (+$('hg').value).toFixed(1) + '%';
  $('hm').textContent = sgd(month); $('hu').textContent = k(upfront); $('ht').textContent = k(total); $('hw').textContent = k(end);
  $('hv').className = 'verdict' + (end < total ? ' no' : '');
  $('hv').textContent = end < total
    ? `You would pay ${k(total - end)} more than the home could be worth. It needs ${even.toFixed(1)}% growth a year to break even. Offer less, borrow less or walk away.`
    : `The home could be worth ${k(end - total)} more than you paid. It breaks even at ${even.toFixed(1)}% growth a year. Now question that growth.`;
  const top = Math.max(total, end, price) * 1.2, X = t => 8 + t / years * 424, Y = v => 236 - v / top * 220, ts = [...Array(years + 1).keys()];
  const path = f => 'M' + ts.map(t => X(t).toFixed(1) + ' ' + Y(f(t)).toFixed(1)).join('L');
  document.querySelector('#flat svg').innerHTML = `<path d="M8 236H432" stroke="#211e2b" stroke-width="2"/><path d="${path(worth)}" fill="none" stroke="#2f55e8" stroke-width="5" stroke-linecap="round"/><path d="${path(paid)}" fill="none" stroke="#b0430a" stroke-width="5" stroke-linecap="round"/>
    <text x="14" y="${Math.min(Y(worth(0)), Y(worth(years * .45))) - 14}" font-size="17" font-weight="700" fill="#2747cc">Home could be worth</text><text x="14" y="${Y(upfront) + 26 > 230 ? Y(upfront) - 34 : Y(upfront) + 26}" font-size="17" font-weight="700" fill="#b0430a">Paid so far</text>
    <text x="8" y="260" font-size="16" fill="#514b57">Today</text><text x="432" y="260" font-size="16" fill="#514b57" text-anchor="end">Year ${years}</text>`;
};
['hp', 'hl', 'hy', 'hg'].forEach(i => $(i).oninput = flat);
flat();

measure(); route(true); setCalm(calm);
}
