{
const $ = s => document.querySelector(s), byId = Object.fromEntries(BRAIN.repos.map(r => [r.id, r]));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const repoUrl = r => r.repo && `https://github.com/${r.owner || 'alejandropastorrubio'}/${r.repo}`;
const region = id => BRAIN.regions.find(x => x.id === id);
const linksOf = id => BRAIN.links.filter(l => l.a === id || l.b === id).map(l => ({ to: l.a === id ? l.b : l.a, via: l.via }));

// ------------------------------------------------------------ text layer (works without WebGL)
$('#stops').innerHTML = BRAIN.repos.map(r => `<section class="stop" id="${r.id}" data-stop="${r.id}"><div class="copy pair"><div class="words">
  <p class="where">${region(r.region).lobe}: ${region(r.region).name.toLowerCase()}</p>
  <h2>${esc(r.name)}</h2>${r.award ? `<div class="award">${esc(r.award)}</div>` : ''}
  <p class="say">${esc(r.text)}</p><p>${esc(r.fact)}</p><p class="stack">${r.stack.map(esc).join(', ')}</p>
  <ul class="syn" aria-label="Connected projects">${linksOf(r.id).map(l => `<li><a href="#${l.to}"><b>${esc(byId[l.to].name)}</b><span>${l.via.length ? esc(l.via.join(', ')) : 'closest description'}</span></a></li>`).join('')}</ul>
  <p class="go">${r.repo ? `<a class="btn" href="${repoUrl(r)}">Code</a>` : '<span>Code not public</span>'}${r.link ? `<a href="${r.link.url}">${esc(r.link.label)}</a>` : ''}${r.demo ? `<a href="${r.demo}">Live demo</a>` : ''}</p></div>
  <figure><button type="button" class="zoom" data-zoom="${r.id}" aria-label="Enlarge the picture of ${esc(r.name)}"><img src="${r.image.src}" width="${r.image.w}" height="${r.image.h}" alt="${esc(r.image.alt)}"></button><figcaption>${esc(r.image.caption)}</figcaption></figure></div></section>`).join('');
$('#regions').innerHTML = BRAIN.regions.map(g => `<a href="#${BRAIN.repos.find(r => r.region === g.id).id}" data-region="${g.id}">${g.name}</a>`).join('') + '<a href="#contact">Contact</a>';
$('#labels').innerHTML = BRAIN.repos.map(r => `<a href="#${r.id}" data-id="${r.id}">${esc(r.name)}</a>`).join('');
$('#ideas').innerHTML = ['voice agents', 'payment fraud', 'forecasting', 'research paper', 'hackathons he won'].map(t => `<button type="button">${t}</button>`).join('');

const big = $('#big');
$('#stops').addEventListener('click', e => {
  const b = e.target.closest('[data-zoom]'); if (!b) return;
  const m = byId[b.dataset.zoom].image, i = big.querySelector('img');
  i.src = m.src; i.alt = m.alt; i.width = m.w; i.height = m.h; big.querySelector('p').textContent = m.caption; big.showModal();
});
big.addEventListener('click', e => { if (e.target === big || e.target.closest('button')) big.close(); });

const stops = [...document.querySelectorAll('.stop')], ids = stops.map(s => s.dataset.stop);
// jumping scrolls at once; the camera then flies there on its own
function go(id) { const s = document.getElementById(id === 'home' ? 'top' : id === 'end' ? 'contact' : id); if (s) scrollTo(0, id === 'home' ? 0 : s.offsetTop + (s.offsetHeight - innerHeight) / 2); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  e.preventDefault(); const id = a.getAttribute('href').slice(1);
  go(id === 'top' ? 'home' : id === 'contact' ? 'end' : id);
});
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || big.open) return;
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault(); go(ids[Math.min(ids.length - 1, Math.max(0, Math.round(where().f) + d))]);
});
function where() {                                  // fractional index of the stop at mid-screen
  const y = scrollY + innerHeight / 2; let i = 0;
  const c = k => stops[k].offsetTop + stops[k].offsetHeight / 2;
  while (i < stops.length - 2 && y >= c(i + 1)) i++;
  return { i, f: Math.min(stops.length - 1, Math.max(0, i + (y - c(i)) / (c(i + 1) - c(i)))) };
}

// ------------------------------------------------------------ agent loop
const heat = Object.fromEntries(BRAIN.repos.map(r => [r.id, 0]));   // how strongly each neuron answers the query
let run = 0, wave = null;
const pause = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
const cut = s => s.length > 150 ? s.slice(0, s.lastIndexOf(' ', 148)) + '…' : s;
async function ask(query) {
  const me = ++run, steps = $('#steps'), box = $('#trace'); if (!query.trim()) return;
  const add = (name, html, cls = '') => { steps.querySelector('.now')?.classList.remove('now'); steps.insertAdjacentHTML('beforeend', `<li class="now ${cls}"><i hidden></i><b>${name}</b><span>${html}</span></li>`); box.scrollTop = 1e4; };
  steps.innerHTML = ''; $('#answer').textContent = ''; box.hidden = false; $('#ideas').hidden = true; $('#ideas').style.display = 'none';
  for (const k in heat) heat[k] = 0;
  const p = Search.plan(query);
  add('Plan', p.own.length ? `look for <b>${p.own.map(esc).join(', ')}</b>${p.extra.length ? ', also ' + p.extra.slice(0, 5).map(esc).join(', ') : ''}` : 'nothing to search for in that question');
  await pause(700); if (me !== run) return;
  const ranked = Search.rank(p).filter(x => x.score > .12);
  if (!ranked.length) { add('Retrieve', `0 of ${BRAIN.repos.length} projects match`, 'fail'); add('Answer', 'none'); $('#answer').textContent = 'Nothing in the READMEs answers that, so I will not guess. Try voice, payments, volatility or privacy.'; return; }
  go('home'); for (const x of ranked) heat[x.id] = Math.min(1, x.score / ranked[0].score);
  add('Retrieve', `${ranked.length} of ${BRAIN.repos.length} projects match: ${ranked.slice(0, 3).map(x => `<b>${esc(x.r.name)}</b> ${x.score.toFixed(2)}`).join(', ')}`);
  await pause(1500); if (me !== run) return;
  for (const x of ranked) {
    add('Act', `open <b>${esc(x.r.name)}</b>`); go(x.id);
    await pause(1300); if (me !== run) return;
    const ev = Search.evidence(p, x);
    if (!ev) { add('Verify', 'no sentence backs it, back to the plan', 'fail'); await pause(700); if (me !== run) return; continue; }
    add('Verify', `its text says “${esc(cut(ev.text))}”`);
    await pause(900); if (me !== run) return;
    add('Answer', `<b>${esc(x.r.name)}</b>${ranked[1] && ranked[1] !== x ? `, then ${esc(ranked[1].r.name)}` : ''}`);
    $('#answer').innerHTML = `${esc(x.r.text)} ${x.r.repo ? `<a href="${repoUrl(x.r)}">Open the code</a>` : 'Its code is not public.'}`; box.scrollTop = 1e4; return;
  }
}
$('#ask').addEventListener('submit', e => { e.preventDefault(); $('#q').blur(); ask($('#q').value); });
$('#ideas').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') { $('#q').value = e.target.textContent; ask(e.target.textContent); } });
$('#close').addEventListener('click', () => { run++; $('#trace').hidden = true; $('#ideas').hidden = false; $('#ideas').style.display = ''; for (const k in heat) heat[k] = 0; });

// ------------------------------------------------------------ scene
const canvas = $('#view');
let gl; try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { canvas.hidden = true; }
if (gl) {
const V = (a) => new THREE.Vector3(...a), small = innerWidth < 760, R = BrainShape.rng(77);
gl.setClearColor(0x0f1729);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .02, 30);
const U = { uT: { value: 0 }, uForm: { value: still ? 1 : 0 }, uPx: { value: 1 }, uDim: { value: 1 }, uWave: { value: new THREE.Vector4(0, 0, 0, 9) }, uHot: { value: BRAIN.repos.map(() => 0) } };
const attr = (g, o) => { for (const k in o) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(o[k][0]), o[k][1])); return g; };
const COL = `const vec3 NIGHT=vec3(.2,.27,.42),BLUE=vec3(.42,.52,.74),IVORY=vec3(.95,.93,.89),GOLD=vec3(.86,.71,.36);`;
const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'uniform float uT,uForm,uPx,uDim;uniform vec4 uWave;uniform float uHot[' + BRAIN.repos.length + '];' + COL + vs, fragmentShader: 'uniform float uT,uDim;' + COL + fs, transparent: true, depthWrite: false, ...o });
const add = { blending: THREE.AdditiveBlending };

// cortex, cerebellum and stem: lit points that scatter in and settle
{
  const k = small ? .6 : 1, pts = [...BrainShape.sample('cortex', 40000 * k, 1, .02, .0098), ...BrainShape.sample('cerebellum', 4200 * k, 2, .06, .011), ...BrainShape.sample('stem', 800 * k, 3, 0, .016)];
  const o = { position: [[], 3], nrm: [[], 3], info: [[], 2], from: [[], 3] };
  for (const q of pts) {
    o.position[0].push(...q.p); o.nrm[0].push(...q.n); o.info[0].push(q.f, R());
    const a = R() * 6.28, b = Math.acos(2 * R() - 1), r = 1.5 + R() * 2.2;
    o.from[0].push(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r);
  }
  const m = new THREE.Points(attr(new THREE.BufferGeometry(), o), mat(`attribute vec3 nrm,from;attribute vec2 info;varying float vA;varying vec3 vC;
  void main(){float k=clamp(uForm*1.7-info.y*.7,0.,1.);k=1.-pow(1.-k,4.);vec3 p=mix(from,position,k);vec4 mv=modelViewMatrix*vec4(p,1.);
  vec3 n=normalize(normalMatrix*nrm);float f=dot(n,normalize(-mv.xyz)),front=smoothstep(-.02,.35,f),lit=clamp(dot(n,normalize(vec3(-.4,.55,.85))),0.,1.);
  float rim=pow(1.-abs(f),3.)*front,d=distance(position,uWave.xyz)-uWave.w,ring=exp(-d*d*70.)*smoothstep(2.4,.2,uWave.w);
  float tw=.82+.18*sin(uT*1.6+info.y*60.),near=smoothstep(.3,1.1,-mv.z);
  vA=((.03+front*(.04+.96*info.x*info.x)*(.12+.88*lit*lit)+rim*.35)*tw*uDim+ring*.85*front)*near;
  vC=mix(mix(BLUE,IVORY,clamp(lit*info.x*1.25,0.,1.)),GOLD,clamp(ring*1.4,0.,1.));
  gl_Position=projectionMatrix*mv;gl_PointSize=min(uPx*(.0052+.0052*info.x)/-mv.z,uPx*.012);}`,
  `varying float vA;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(vC,vA*smoothstep(.5,.32,r));}`));
  scene.add(m);
}
// sulci, as fine lines
{
  const p = [], n = [], t = [];
  for (const l of BrainShape.traceSulci(small ? 120 : 200, 5)) for (let i = 1; i < l.length; i++) for (const q of [l[i - 1], l[i]]) { p.push(...q.p); n.push(...q.n); t.push(i / l.length); }
  scene.add(new THREE.LineSegments(attr(new THREE.BufferGeometry(), { position: [p, 3], nrm: [n, 3], at: [t, 1] }), mat(`attribute vec3 nrm;attribute float at;varying float vA;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float f=dot(normalize(normalMatrix*nrm),normalize(-mv.xyz));vA=smoothstep(.0,.4,f)*.62*smoothstep(.75,1.,uForm)*uDim*smoothstep(.3,1.1,-mv.z);gl_Position=projectionMatrix*mv;}`,
  `varying float vA;void main(){gl_FragColor=vec4(BLUE,vA);}`)));
}
// white matter: fibre bundles you only notice from inside
{
  const p = [], t = [], ends = BrainShape.sample('cortex', small ? 260 : 460, 21, 0);
  for (let i = 0; i + 1 < ends.length; i += 2) {
    const a = V(ends[i].p).multiplyScalar(.93), b = V(ends[i + 1].p).multiplyScalar(.93), kind = i % 6;
    const c1 = a.clone().multiplyScalar(.45), c2 = b.clone().multiplyScalar(.45);
    if (kind < 2) { b.set((R() - .5) * .12, -.8, -.36); c1.lerp(V([0, .05, -.1]), .6); c2.set((R() - .5) * .2, -.1, -.16); }
    else { c1.y += .1; c2.y += .1; }
    const pts = new THREE.CubicBezierCurve3(a, c1, c2, b).getPoints(26), s = R();
    for (let j = 1; j < pts.length; j++) { p.push(...pts[j - 1].toArray(), ...pts[j].toArray()); t.push((j - 1) / 26, s, j / 26, s); }
  }
  scene.add(new THREE.LineSegments(attr(new THREE.BufferGeometry(), { position: [p, 3], at: [t, 2] }), mat(`attribute vec2 at;varying vec2 vT;varying float vN;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vT=at;vN=smoothstep(.1,.5,-mv.z)*smoothstep(3.4,.6,-mv.z)*smoothstep(.8,1.,uForm);gl_Position=projectionMatrix*mv;}`,
  `varying vec2 vT;varying float vN;void main(){float d=fract(uT*.12+vT.y)*1.4-.2-vT.x,p=exp(-d*d*260.);gl_FragColor=vec4(mix(BLUE,IVORY,p),(.13+.75*p)*vN);}`, add)));
}

// neurons and synapses: tapered tubes with a rim light, one mesh
const nodes = BRAIN.repos.map(r => ({ ...r, v: V(r.pos) }));
{
  const pos = [], nrm = [], info = [], idx = [], SEG = 16;
  function tube(pts, r0, r1, id, d0, d1, sides = 6) {
    const base = pos.length / 3; let up = new THREE.Vector3(.31, .8, .51).normalize();
    pts.forEach((p, i) => {
      const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      const u = up.clone().sub(t.clone().multiplyScalar(up.dot(t))).normalize(), w = t.clone().cross(u); up = u;
      const k = i / (pts.length - 1), r = r0 + (r1 - r0) * Math.pow(k, .7);
      for (let s = 0; s < sides; s++) {
        const a = s / sides * 6.2832, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
        pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nrm.push(n.x, n.y, n.z); info.push(id, d0 + (d1 - d0) * k);
        if (i) { const q = base + i * sides, o = q - sides, z = (s + 1) % sides; idx.push(o + s, q + s, o + z, o + z, q + s, q + z); }
      }
    });
  }
  function ball(c, r, id, d, lump) {
    const g = new THREE.SphereGeometry(1, 40, 28), base = pos.length / 3, a = g.attributes.position, v = new THREE.Vector3(), e = .02;
    const swell = (x, y, z) => 1 + lump * BrainShape.noise(x * 1.5 + id * 3 + .3, y * 1.5 + .2, z * 1.5 + .7);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i); const h = swell(v.x, v.y, v.z), k = r * h;
      const m = new THREE.Vector3(v.x - (swell(v.x + e, v.y, v.z) - h) / e, v.y - (swell(v.x, v.y + e, v.z) - h) / e, v.z - (swell(v.x, v.y, v.z + e) - h) / e).normalize();
      pos.push(c.x + v.x * k, c.y + v.y * k, c.z + v.z * k); nrm.push(m.x, m.y, m.z); info.push(id, d);
    }
    for (const i of g.index.array) idx.push(base + i);
  }
  function branch(p, dir, len, r, id, d, depth) {
    const pts = [p.clone()], q = p.clone(), v = dir.clone();
    for (let i = 0; i < 7; i++) { v.add(new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(.42)).normalize(); q.addScaledVector(v, len / 7); pts.push(q.clone()); }
    tube(pts, r, r * .55, id, d, d + len);
    if (depth) for (let i = 0; i < 2 + (R() < .35); i++) {
      const w = v.clone().add(new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.5)).normalize();
      branch(q, w, len * (.6 + R() * .3), r * .55, id, d + len, depth - 1);
    }
  }
  nodes.forEach((n, id) => {
    ball(n.v, .026, id, 0, .5);
    const roots = 7;
    for (let i = 0; i < roots; i++) {               // even directions, jittered
      const y = 1 - 2 * (i + .5) / roots, a = i * 2.4 + id, s = Math.sqrt(1 - y * y);
      const d = new THREE.Vector3(Math.cos(a) * s + (R() - .5) * .4, y + (R() - .5) * .4, Math.sin(a) * s + (R() - .5) * .4).normalize();
      branch(n.v.clone().addScaledVector(d, .018), d, .055 + R() * .035, .0085, id, 0, small ? 2 : 3);
    }
  });
  for (const l of BRAIN.links) {
    const a = nodes.findIndex(n => n.id === l.a), b = nodes.findIndex(n => n.id === l.b), A = nodes[a].v, B = nodes[b].v;
    const m = A.clone().add(B).multiplyScalar(.36), c = new THREE.QuadraticBezierCurve3(A, m, B), pts = c.getPoints(64);
    tube(pts, .0042, .0042, a, 1, 1 + SEG, 6);                    // d >= 1 marks an axon, one unit per myelin segment
  }
  const g = attr(new THREE.BufferGeometry(), { position: [pos, 3], nrm: [nrm, 3], info: [info, 2] }); g.setIndex(idx);
  scene.add(new THREE.Mesh(g, mat(`attribute vec3 nrm;attribute vec2 info;varying vec3 vN,vE;varying float vD,vH,vF;
  void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*nrm);vE=normalize(-mv.xyz);vD=info.y;vH=uHot[int(info.x+.5)];vF=smoothstep(.03,.2,-mv.z)*smoothstep(.7,1.,uForm);gl_Position=projectionMatrix*mv;}`,
  `varying vec3 vN,vE;varying float vD,vH,vF;void main(){float f=1.-abs(dot(normalize(vN),normalize(vE))),rim=pow(f,1.6);
  bool ax=vD>=1.;float k=(vD-1.)/16.,p=ax?exp(-pow((k-fract(uT*.22)*1.3+.15)*13.,2.)):exp(-pow((vD-fract(uT*.42)*.8)*26.,2.));
  float gap=ax?smoothstep(0.,.12,.5-abs(fract(vD)-.5)):1.;
  vec3 c=GOLD*(.13+.17*vH)+mix(GOLD,IVORY,.3)*rim*(.42+.42*vH)+IVORY*p*(ax?.7:.22+.3*vH);
  c*=mix(.35,1.,gap);c+=GOLD*exp(-vD*30.)*(.12+.2*vH);gl_FragColor=vec4(c,(.55+.45*vH)*vF);}`, { depthWrite: true })));
}
// halo of each neuron, visible through the cortex
const halos = nodes.map((n, i) => {
  const u = { uH: { value: 0 }, uA: { value: 1 } }, s = new THREE.Points(attr(new THREE.BufferGeometry(), { position: [n.v.toArray(), 3] }), new THREE.ShaderMaterial({
    uniforms: { ...U, ...u }, transparent: true, depthWrite: false, depthTest: false, ...add,
    vertexShader: `uniform float uPx,uH,uForm;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uPx*(.075+.09*uH)/-mv.z,14.,uPx*.16)*uForm;}`,
    fragmentShader: `uniform float uH,uA;${COL}void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float g=pow(1.-r,2.6),k=smoothstep(.2,.08,r);gl_FragColor=vec4(mix(GOLD,IVORY,k*.8),(g*.75+k*.8)*(.5+.5*uH)*uA);}` }));
  s.frustumCulled = false; scene.add(s); return u;
});

// ------------------------------------------------------------ camera
let W, H, wide, home;
const near = (a, b) => b + Math.round((a - b) / (2 * Math.PI)) * 2 * Math.PI;   // same angle, closest turn
let views = [];
function layout() {
  W = innerWidth; H = innerHeight; wide = W >= 900;
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false);
  cam.aspect = W / H; U.uPx.value = H * Math.min(devicePixelRatio || 1, 2) / (2 * Math.tan(cam.fov * Math.PI / 360));
  const tan = Math.tan(cam.fov * Math.PI / 360), r = Math.max(1.16 / (tan * cam.aspect * (wide ? .6 : .94)), .98 / (tan * (wide ? .84 : .56)));
  home = { t: V([0, -.05, -.02]), th: Math.PI / 2 - .5, ph: 1.36, r, fx: wide ? .68 : .5, fy: wide ? .48 : .6 };
  let last = home.th;
  views = ids.map(id => {
    if (id === 'home') return home;
    if (id === 'end') return { ...home, th: near(-Math.PI / 2 + .55, last), ph: 1.2, ...(wide ? {} : { fy: .75, r: home.r * 1.25 }) };
    const n = nodes.find(x => x.id === id), d = n.v.clone().sub(V([0, .05, 0])).normalize(); d.y = d.y * .55 + .12; d.normalize();
    const th = near(Math.atan2(d.x, d.z) + .35, last); last = th;
    return { t: n.v, th, ph: Math.acos(d.y), r: wide ? .62 : .8, fx: wide ? .84 : .5, fy: wide ? .42 : .17 };
  });
}
const now = {}, drag = { th: 0, ph: 0, on: false }, L = (a, b, k) => a + (b - a) * k;
function target(time) {
  const { i, f } = where(), u = f - i, e = THREE.MathUtils.smoothstep(u, .22, .78), a = views[i], b = views[i + 1] || a, out = {};
  for (const k of ['th', 'ph', 'r', 'fx', 'fy']) out[k] = L(a[k], b[k], e);
  out.t = a.t.clone().lerp(b.t, e);
  const hop = Math.sin(Math.PI * e); if (i > 0 && i < ids.length - 2) out.r += hop * .75;   // pull back between neurons
  out.inside = i === 0 ? e : i === ids.length - 2 ? 1 - e : 1; out.hop = hop;
  out.at = Math.round(f); out.settled = 1 - hop;
  out.th += drag.th + (still ? 0 : Math.sin(time * .17) * L(.42, .07, out.inside)); out.ph = Math.min(2.6, Math.max(.35, out.ph + drag.ph));
  return out;
}
let px, py, moved = 0;
canvas.addEventListener('pointerdown', e => { drag.on = true; px = e.clientX; py = e.clientY; moved = 0; canvas.classList.add('grab'); });
addEventListener('pointermove', e => {
  if (drag.on) { const dx = e.clientX - px, dy = e.clientY - py; moved += Math.abs(dx) + Math.abs(dy); drag.th -= dx * .006; if (e.pointerType === 'mouse') drag.ph -= dy * .004; px = e.clientX; py = e.clientY; }
  else if (e.target === canvas) canvas.classList.toggle('hit', !!pick(e.clientX, e.clientY));
});
addEventListener('pointerup', e => { if (drag.on && moved < 6 && e.target === canvas) { const n = pick(e.clientX, e.clientY); if (n) go(n.id); } drag.on = false; canvas.classList.remove('grab'); });
addEventListener('pointercancel', () => { drag.on = false; canvas.classList.remove('grab'); });
const spot = n => { const v = n.v.clone().project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; };
const pick = (x, y) => nodes.map(n => ({ n, s: spot(n) })).filter(o => o.s.z < 1 && Math.hypot(o.s.x - x, o.s.y - y) < 30).sort((a, b) => a.s.z - b.s.z)[0]?.n;

// ------------------------------------------------------------ frame
const tags = [...document.querySelectorAll('#labels a')], navs = [...document.querySelectorAll('nav a')];
let sizes = [], current = -1, t0 = performance.now(), prev = t0;
function labels(at, inside, settled) {
  const id = ids[at], linked = new Set(linksOf(id).map(l => l.to)), taken = [], blocks = [stops[at].querySelector('.copy').getBoundingClientRect(), $('#agent').getBoundingClientRect()];
  nodes.map((n, i) => ({ n, i, s: spot(n) })).sort((a, b) => heat[b.n.id] - heat[a.n.id] || a.s.z - b.s.z).forEach(({ n, i, s }) => {
    const [w, h] = sizes[i], x = Math.min(W - w - 6, Math.max(6, s.x + 12 + w > W ? s.x - w - 12 : s.x + 10)), y = s.y - h / 2;
    const box = { left: x, right: x + w, top: y, bottom: y + h }, hits = b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top;
    const ok = s.z < 1 && s.x > 0 && s.x < W && y > 60 && y < H - 40 && U.uForm.value > .95 && (inside < .5 ? true : linked.has(n.id) && settled > .5) && !taken.some(hits) && !blocks.some(hits);
    tags[i].classList.toggle('on', ok);
    if (ok) { taken.push(box); tags[i].style.transform = `translate(${x}px,${y}px)`; }
  });
}
function frame(ms) {
  const dt = Math.min(.05, (ms - prev) / 1000), time = (ms - t0) / 1000; prev = ms;
  const g = target(time), k = still ? 1 : 1 - Math.exp(-dt * 3.1);
  if (!drag.on) { const back = Math.exp(-dt * (g.at === current ? .25 : 2.5)); drag.th *= back; drag.ph *= back; }
  if (!now.t) { Object.assign(now, g, { t: g.t.clone(), r: g.r * (still ? 1 : 1.35) }); }
  now.t.lerp(g.t, k); for (const q of ['th', 'ph', 'r', 'fx', 'fy', 'inside']) now[q] = L(now[q], g[q], k);
  cam.position.setFromSphericalCoords(now.r, now.ph, now.th).add(now.t); cam.lookAt(now.t);
  cam.setViewOffset(W, H, (.5 - now.fx) * W, (.5 - now.fy) * H, W, H); cam.updateMatrixWorld();
  U.uT.value = still ? 1.2 : time;
  if (!still) { U.uForm.value = Math.min(1, time / 2.6); }
  U.uDim.value = L(1, .34, now.inside);
  if (g.at !== current) {
    current = g.at; document.body.classList.toggle('away', ids[g.at] !== 'home'); const n = nodes.find(x => x.id === ids[g.at]); if (n) wave = { v: n.v, t: time };
    navs.forEach(a => n && a.dataset.region === n.region ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  if (wave) U.uWave.value.set(wave.v.x, wave.v.y, wave.v.z, still ? 9 : (time - wave.t) * .9);
  nodes.forEach((n, i) => {
    const want = Math.max(ids[g.at] === n.id ? 1 : 0, heat[n.id]), v = U.uHot.value[i] = L(U.uHot.value[i], want, still ? 1 : 1 - Math.exp(-dt * 5));
    halos[i].uH.value = v + (still ? 0 : .12 * Math.sin(time * 2 + i * 1.7)); halos[i].uA.value = L(1, ids[g.at] === n.id ? .16 : .7, now.inside);
  });
  gl.render(scene, cam); labels(g.at, now.inside, g.settled);
  requestAnimationFrame(frame);
}
const measure = () => { sizes = tags.map(a => [a.offsetWidth, a.offsetHeight]); };
addEventListener('resize', () => { layout(); measure(); });
document.fonts?.ready.then(measure);
layout(); measure();
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; });
requestAnimationFrame(ms => { t0 = prev = ms; frame(ms); });
window.__brain = { ready: true };
}
}
