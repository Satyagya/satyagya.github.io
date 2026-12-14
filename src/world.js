// "Ride the graph": the road is a metric line, the hills are other series.
// Two counts are literal: 30,000 dashboard tiles and 288,202 query dots.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Vector3, Group, Mesh, Line, Points, InstancedMesh,
  BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, PlaneGeometry, BoxGeometry, SphereGeometry, TorusGeometry,
  CylinderGeometry, CapsuleGeometry, ConeGeometry, TorusKnotGeometry, IcosahedronGeometry, TubeGeometry, CatmullRomCurve3,
  MeshBasicMaterial, MeshStandardMaterial, LineBasicMaterial, ShaderMaterial, HemisphereLight, DirectionalLight, SpotLight,
  CanvasTexture, SRGBColorSpace, DoubleSide, BackSide, AdditiveBlending, Object3D, Plane, EdgesGeometry, LineSegments
} from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wob = (d, s) => Math.sin(d * 0.031 + s) + 0.6 * Math.sin(d * 0.083 + s * 2.3) + 0.35 * Math.sin(d * 0.19 + s * 4.1);

// The road's height is the story: calm, a climb to the 18-minute overload, the index, calm again.
export function H(d) {
  const spike = 34 * ss(95, 205, d) * (1 - ss(262, 330, d));
  const jit = ss(120, 180, d) * (1 - ss(255, 290, d)) * 0.5 * Math.sin(d * 0.35);
  return spike + jit + 1.6 * wob(d, 1.2) * (1 - 0.75 * ss(95, 160, d) * (1 - ss(300, 340, d)));
}
export const X = d => 13 * Math.sin(d / 95) + 5 * Math.sin(d / 41);
export const END = 1240;

const TIMES = [ // d, sky top, sky low, hill top, hill low, line, light
  [0,    '#0c0b2e', '#3a2459', '#2a2152', '#130f33', '#8f7bff', .35],
  [300,  '#15164a', '#8a3f6f', '#3c2a63', '#1a1440', '#ff9d7a', .5],
  [470,  '#2f3f86', '#f08a5d', '#5b3f78', '#2b2355', '#ffd1a1', .85],
  [700,  '#4f8fc9', '#ffd39a', '#3f6f82', '#274a66', '#fff0cf', 1.3],
  [1000, '#3f9bd6', '#d9f0f2', '#2f7f74', '#1f5560', '#f4fff4', 1.8],
  [1240, '#2f86c9', '#ffe9b8', '#34806a', '#1d5358', '#ffffff', 1.9]
].map(t => [t[0], ...t.slice(1, 6).map(c => new Color(c)), t[6]]);

function sign(lines, { w = 512, h = 256, bg = '#0b6b43', fg = '#fff', size = 92, radius = 22 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill();
  g.strokeStyle = fg; g.lineWidth = 7; g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, radius - 8); g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = `800 ${l.s || size}px Overpass, sans-serif`; g.fillText(l.t || l, w / 2, h * (i + 1) / (lines.length + 1) + 6); });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function stone(top, num) { // Indian highway kilometre stone
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d');
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#f7b500'; g.fillRect(0, 0, 256, 150);
  g.fillStyle = '#16161c'; g.textAlign = 'center'; g.font = '800 58px Overpass, sans-serif'; g.fillText(top, 128, 108, 230);
  g.font = '900 116px Overpass, sans-serif'; g.fillText(num, 128, 292, 230);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function makeBike(paint, jacket, plate = 'REV') {
  const g = new Group(), M = (c, o = {}) => new MeshStandardMaterial({ color: c, roughness: .55, metalness: .25, flatShading: true, ...o });
  const dark = M('#17181f'), steel = M('#aab0bd', { metalness: .7, roughness: .3 }), body = M(paint, { roughness: .35 }), cloth = M(jacket, { metalness: 0, roughness: .95 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const tyre = new TorusGeometry(.43, .12, 8, 22), rim = new TorusGeometry(.3, .025, 6, 18), spokes = new CylinderGeometry(.012, .012, .6, 4);
  g.wheels = [-.95, .85].map(z => { const w = new Group(); w.add(new Mesh(tyre, dark), new Mesh(rim, steel)); for (let i = 0; i < 4; i++) { const s = new Mesh(spokes, steel); s.rotation.z = i * Math.PI / 4; w.add(s); } const h = new Group(); h.position.set(0, .55, z); h.rotation.y = Math.PI / 2; h.add(w); g.add(h); return w; });
  add(new BoxGeometry(.34, .42, .62), steel, 0, .68, 0);                         // engine
  add(new CapsuleGeometry(.23, .42, 4, 8), body, 0, 1.12, -.22, Math.PI / 2 - .12); // tank
  add(new BoxGeometry(.36, .12, .85), dark, 0, 1.08, .52, .08);                   // seat
  add(new BoxGeometry(.26, .16, .34), body, 0, 1.14, 1.02, .3);                   // tail
  add(new CylinderGeometry(.04, .04, 1.05, 6), steel, .14, .95, -.8, -.42); add(new CylinderGeometry(.04, .04, 1.05, 6), steel, -.14, .95, -.8, -.42);
  add(new CylinderGeometry(.025, .025, .86, 6), dark, 0, 1.42, -.56, 0, 0, Math.PI / 2);
  add(new CylinderGeometry(.07, .09, .95, 8), steel, .28, .58, .6, Math.PI / 2 - .12);
  add(new SphereGeometry(.15, 12, 8), new MeshBasicMaterial({ color: '#fff3cf' }), 0, 1.22, -.82);
  g.tail = add(new BoxGeometry(.22, .07, .05), new MeshBasicMaterial({ color: '#ff3b30' }), 0, 1.13, 1.2);
  add(new BoxGeometry(.2, .26, .5), dark, .3, .92, .78); add(new BoxGeometry(.2, .26, .5), dark, -.3, .92, .78); // side bags
  add(new BoxGeometry(.34, .05, .5), dark, 0, .98, 1.12, -.5);                     // mudguard
  [1, -1].forEach(s => { add(new CylinderGeometry(.012, .012, .3, 5), steel, s * .36, 1.56, -.56, 0, 0, -s * .5); add(new SphereGeometry(.085, 10, 8), steel, s * .45, 1.7, -.55).scale.z = .35; add(new BoxGeometry(.07, .05, .05), new MeshBasicMaterial({ color: '#ff9d1f' }), s * .24, 1.12, 1.16); });
  const c = document.createElement('canvas'); c.width = 256; c.height = 84; const k = c.getContext('2d'); k.fillStyle = '#f7b500'; k.fillRect(0, 0, 256, 84); k.fillStyle = '#16161c'; k.font = '900 62px Overpass, sans-serif'; k.textAlign = 'center'; k.fillText(plate, 128, 66, 240);
  const pt = new CanvasTexture(c); pt.colorSpace = SRGBColorSpace; add(new PlaneGeometry(.46, .15), new MeshBasicMaterial({ map: pt }), 0, .93, 1.36, -.2);
  const r = new Group(); g.add(r); g.rider = r;
  const radd = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); r.add(o); return o; };
  const smooth = { flatShading: false, metalness: 0, roughness: .8 }, J = M(jacket, smooth), T = M('#39415c', smooth), lit = new MeshBasicMaterial({ color: '#ffe9a6' });
  const limb = (a, b, ra, rb, m) => { const A = new Vector3(...a), B = new Vector3(...b), o = new Mesh(new CylinderGeometry(rb, ra, A.distanceTo(B), 10), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), B.clone().sub(A).normalize()); r.add(o); const e = new Mesh(new SphereGeometry(rb, 10, 8), m); e.position.copy(B); r.add(e); };
  const torso = radd(new CylinderGeometry(.27, .2, .62, 14), J, 0, 1.54, .22, -.32); torso.scale.x = 1.25;
  const sh = radd(new SphereGeometry(.27, 16, 10), J, 0, 1.83, .12); sh.scale.set(1.3, .5, .8);
  radd(new SphereGeometry(.23, 14, 10), T, 0, 1.22, .34).scale.set(1.15, .75, 1);       // hips
  const band = radd(new CylinderGeometry(.272, .262, .07, 14, 1, true), lit, 0, 1.69, .172, -.32); band.scale.x = 1.26; // reflective stripe
  radd(new SphereGeometry(.2, 20, 14), M('#f6f4ee', { roughness: .25, flatShading: false }), 0, 2.13, .02).scale.set(.95, 1.02, 1.12);
  radd(new BoxGeometry(.09, .03, .36), M('#f7b500'), 0, 2.32, .04);
  radd(new SphereGeometry(.17, 14, 10), M('#11131a', { roughness: .1, flatShading: false }), 0, 2.12, -.08);
  [1, -1].forEach(s => {
    limb([s * .3, 1.82, .12], [s * .5, 1.56, -.16], .105, .085, J); limb([s * .5, 1.56, -.16], [s * .37, 1.45, -.52], .085, .065, J); radd(new SphereGeometry(.075, 10, 8), dark, s * .37, 1.45, -.55);
    limb([s * .15, 1.22, .34], [s * .36, 1.02, -.16], .145, .11, T); limb([s * .36, 1.02, -.16], [s * .3, .52, .2], .11, .08, T); radd(new BoxGeometry(.13, .13, .34), dark, s * .3, .44, .12);
  });
  return g;
}

export function start(canvas, opt = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.shot });
  renderer.localClippingEnabled = true;
  const scene = new Scene(), cam = new PerspectiveCamera(52, 1, .1, 900);
  scene.fog = new Fog('#3a2459', 30, 330);
  const hemi = new HemisphereLight('#b9b4ff', '#1b1438', .6), sun = new DirectionalLight('#ffd9a8', 1); scene.add(hemi, sun, sun.target);
  const small = innerWidth < 760;

  // sky
  const skyU = { top: { value: new Color() }, low: { value: new Color() }, sunY: { value: -.2 }, stars: { value: 1 }, t: { value: 0 } };
  const sky = new Mesh(new SphereGeometry(700, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,low; uniform float sunY,stars,t; varying vec3 p;
      float h(vec3 v){ return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453); }
      void main(){ vec3 n=normalize(p); vec3 c=mix(low,top,smoothstep(-.02,.55,n.y));
        vec3 s=normalize(vec3(.28,sunY,-1.)); float a=dot(n,s);
        c+=vec3(1.,.62,.3)*pow(max(a,0.),14.)*.45*smoothstep(-.25,.05,sunY); c=mix(c,vec3(1.,.93,.74),smoothstep(.9975,.9981,a)*smoothstep(-.12,0.,sunY));
        vec3 g=floor(n*210.); float st=step(.994,h(g))*smoothstep(.34,.08,length(fract(n*210.)-.5)); c+=st*stars*smoothstep(.05,.3,n.y)*(.55+.45*sin(t*2.+h(g+1.)*40.));
        gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
      }` })); scene.add(sky);

  // curtains: a filled area under a line, like an area chart
  const hills = [], STEP = 3, D0 = -140, D1 = END + 420, n = Math.floor((D1 - D0) / STEP);
  function curtain(xf, yf, base, uniforms, lineMat) {
    const pos = [], idx = [], lp = [], k = [];
    for (let i = 0; i <= n; i++) { const d = D0 + i * STEP, x = xf(d), y = yf(d); pos.push(x, y, -d, x, base, -d); k.push(1, 0); lp.push(x, y + .06, -d); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('k', new Float32BufferAttribute(k, 1)); g.setIndex(idx);
    const m = new Mesh(g, new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader: 'attribute float k; varying float v,z; void main(){ v=k; vec4 q=modelViewMatrix*vec4(position,1.); z=-q.z; gl_Position=projectionMatrix*q; }',
      fragmentShader: 'uniform vec3 a,b,f; uniform float far; varying float v,z; void main(){ vec3 c=mix(b,a,smoothstep(.0,1.,v)); c=mix(c,f,clamp((z-20.)/far,0.,.93)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
    m.frustumCulled = false; const l = new Line(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lp, 3)), lineMat); l.frustumCulled = false; scene.add(m, l); hills.push(m); return m;
  }
  const hillU = { a: { value: new Color() }, b: { value: new Color() }, f: { value: new Color() }, far: { value: 300 } };
  const hillLine = new LineBasicMaterial({ color: '#fff', transparent: true, opacity: .75 });
  [26, 46, 72, 106, 150].forEach((off, i) => [-1, 1].forEach(s => {
    const seed = i * 7.3 + s * 3.1, amp = 3 + i * 4.2;
    curtain(d => X(d) * .7 + s * (off + 5 * Math.sin(d / 60 + seed)), d => {
      const peak = Math.pow(Math.max(0, Math.sin(d * .027 + seed)), 9) * amp * 1.5, open = 1 - .55 * ss(330, 350, d) * (1 - ss(470, 490, d)) * (i < 2 ? 1 : 0);
      return (-5 + i * 3.4 + amp * .5 * wob(d * .8, seed) + peak) * open + H(d) * .45 * (1 - i / 7);
    }, -46, hillU, hillLine);
  }));

  // road ribbon + centre line + glowing metric lines on its edges
  const roadMat = new MeshStandardMaterial({ color: '#34343f', roughness: .95, side: DoubleSide });
  function ribbon(w, off, lift, mat, from = D0, to = D1, dash = 0) {
    const pos = [], idx = []; let vi = 0;
    for (let d = from; d < to; d += 2) {
      if (dash && Math.floor(d / dash) % 2) continue;
      [d, d + 2].forEach(q => { const y = H(q) + lift; pos.push(X(q) + off - w / 2, y, -q, X(q) + off + w / 2, y, -q); });
      idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2); vi += 4;
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new Mesh(g, mat); m.frustumCulled = false; scene.add(m); return m;
  }
  ribbon(8, 0, 0, roadMat); ribbon(.16, 0, .03, new MeshBasicMaterial({ color: '#ffc72c', side: DoubleSide }), D0, D1, 6);
  const edge = new MeshBasicMaterial({ color: '#fff', side: DoubleSide }); ribbon(.13, -3.7, .04, edge); ribbon(.13, 3.7, .04, edge);
  const roadU = { a: { value: new Color() }, b: { value: new Color() }, f: hillU.f, far: hillU.far }, roadLine = new LineBasicMaterial({ color: '#fff' });
  [-4, 4].forEach(o => curtain(d => X(d) + o, d => H(d) - .02, -46, roadU, roadLine));
  // gridline posts down the area chart
  const at = (o, d, x = 0, y = 0) => { o.position.set(X(d) + x, H(d) + y, -d); return o; };
  const add = (o) => (scene.add(o), o);
  const std = (c, o = {}) => new MeshStandardMaterial({ color: c, roughness: .6, ...o });

  // guard rails
  const post = new InstancedMesh(new BoxGeometry(.12, .8, .12), std('#e9e7df'), 560), O = new Object3D(); let pi = 0;
  for (let d = -20; d < 1380 && pi < 560; d += 5) [-4.3, 4.3].forEach(x => { if (pi < 560) { O.position.set(X(d) + x, H(d) + .3, -d); O.updateMatrix(); post.setMatrixAt(pi++, O.matrix); } }); add(post);
  ribbon(.06, -4.3, .62, edge); ribbon(.06, 4.3, .62, edge);

  // kilometre stones
  (opt.stones || []).forEach(([d, a, b]) => { const t = stone(a, b), g = new Group(), f = new MeshStandardMaterial({ map: t, roughness: .9 }), y = std('#f7b500'), w = std('#f6f4ee');
    const box = new Mesh(new BoxGeometry(1.3, 1.7, .4), [w, w, w, w, f, w]); box.position.y = .85; const cap = new Mesh(new CylinderGeometry(.65, .65, .4, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), y); cap.position.y = 1.7;
    g.add(box, cap); at(g, d, 5.6, -.1); g.rotation.y = -.25; scene.add(g); });

  // 288,202 queries from one pod to one replica, then one index
  const Q = 288202, r = new Float32Array(Q * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
  const qg = new BufferGeometry(); qg.setAttribute('position', new Float32BufferAttribute(new Float32Array(Q * 3), 3)); qg.setAttribute('r', new Float32BufferAttribute(r, 4));
  const qU = { t: { value: 0 }, burst: { value: 0 }, calm: { value: 0 }, A: { value: new Vector3() }, B: { value: new Vector3() }, px: { value: 1 } };
  const PD = 238; qU.A.value.set(X(PD) - 15, H(PD) + 7, -PD); qU.B.value.set(X(PD + 12) + 17, H(PD + 12) + 9, -PD - 12);
  const swarm = new Points(qg, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: qU,
    vertexShader: `attribute vec4 r; uniform float t,burst,calm,px; uniform vec3 A,B; varying float o,k;
      void main(){ float u=fract(r.x+t*(.05+.09*r.y)); vec3 p=mix(A,B,u); float arch=sin(u*3.14159);
        float an=r.z*6.2832+u*5.+t*.3; float rad=(1.5+13.*pow(r.w,.6))*arch*(1.-calm)+.05;
        p.y+=arch*(7.+rad*sin(an)*.8)*mix(1.,.55,calm); p.x+=0.; p.z+=rad*cos(an)*1.3;
        vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q;
        o=step(r.y,burst)*mix(1.,step(r.w,.004),calm); k=r.z; gl_PointSize=px*clamp(46./-q.z,1.,3.4)*mix(1.,2.2,calm); if(o<.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'uniform float calm; varying float o,k; void main(){ vec3 c=mix(mix(vec3(1.,.24,.16),vec3(1.,.66,.2),k),vec3(.35,1.,.72),calm); gl_FragColor=vec4(c,mix(.2,.9,calm)); }' }));
  swarm.frustumCulled = false; add(swarm);
  const pod = add(new Mesh(new IcosahedronGeometry(2, 0), std('#4a7dff', { emissive: '#2040a0', flatShading: true }))); pod.position.copy(qU.A.value);
  const repMat = std('#2c2f45', { emissive: '#ff2a1a', emissiveIntensity: 0 }), rep = add(new Group()); rep.position.copy(qU.B.value); for (let i = 0; i < 3; i++) { const c = new Mesh(new CylinderGeometry(2.5, 2.5, 1.2, 24), repMat); c.position.y = (i - 1) * 1.5; rep.add(c); }

  // 30,000 dashboards, each a tiny panel that flips from the old source to the new one
  const N = 30000, dg = new PlaneGeometry(.66, .46), dash = new InstancedMesh(dg, null, N), seed = new Float32Array(N), dd = new Float32Array(N);
  const C0 = 352, CL = 122, cols = 250, rows = N / 2 / cols;
  for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, j = i >> 1, c = j % cols, ro = Math.floor(j / cols), d = C0 + c / cols * CL, a = ro / rows; // valley walls
    const x = X(d) + s * (7.5 + 30 * Math.pow(a, 1.25)), y = H(d) - 3 + 33 * Math.pow(a, .85); O.position.set(x, y, -d); O.lookAt(X(d) + s * 1.5, H(d) + 6 + a * 8, -d + 22); O.updateMatrix(); dash.setMatrixAt(i, O.matrix); seed[i] = Math.random(); dd[i] = d + ro * .12 + Math.random() * 5; }
  dg.setAttribute('seed', new InstancedBufferAttribute(seed, 1)); dg.setAttribute('dd', new InstancedBufferAttribute(dd, 1));
  const dU = { front: { value: 0 }, t: qU.t, f: hillU.f, far: hillU.far };
  dash.material = new ShaderMaterial({ side: DoubleSide, uniforms: dU,
    vertexShader: `attribute float seed,dd; uniform float front; varying vec2 u; varying float s,m,z; void main(){ u=uv; s=seed; m=smoothstep(-6.,6.,front-dd); float a=m*3.14159; vec3 p=position; p.y=position.y*abs(cos(a))+.0; p.z+=sin(a)*.5; vec4 q=modelViewMatrix*instanceMatrix*vec4(p,1.); z=-q.z; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform vec3 f; uniform float t,far; varying vec2 u; varying float s,m,z; void main(){ float k=s*40.; float y=.45+.16*sin(u.x*9.+k)+.1*sin(u.x*23.+k*2.)+.22*pow(max(0.,sin(u.x*3.+k*3.)),12.);
      vec3 bg=mix(vec3(.20,.10,.07),vec3(.05,.12,.17),step(.5,m)), ln=mix(vec3(1.,.55,.16),vec3(.36,.95,.85),step(.5,m)); float w=.05+z*.0012; float l=smoothstep(w,0.,abs(u.y-y)); float fill=step(u.y,y)*.28; float b=step(.04,u.x)*step(u.x,.96)*step(.06,u.y)*step(u.y,.94);
      vec3 c=mix(bg,ln,max(l,fill))*b+ln*.12*(1.-b); c+=ln*.5*(1.-abs(m*2.-1.)); c=mix(c,f,clamp((z-40.)/far,0.,.7)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  dash.frustumCulled = false; add(dash);

  // 7 services leave the old cable bundle for the new one, one after another
  const K0 = 520, cables = []; for (let i = 0; i < 7; i++) { const sw = K0 + 22 + i * 12, pts = []; for (let d = K0 - 14; d <= K0 + 124; d += 6) { const k = ss(sw, sw + 16, d); pts.push(new Vector3(X(d) + mix(-9 - (i % 3) * .9, 9 + (i % 3) * .9, k), H(d) + 7 + Math.floor(i / 3) * .9 + 2.5 * Math.sin(k * Math.PI), -d)); }
    const u = { t: qU.t, i: { value: i }, k: { value: (sw + 8 - K0 + 14) / 138 }, f: hillU.f }; const m = add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 90, .13, 6), new ShaderMaterial({ uniforms: u, vertexShader: 'varying float x,z; void main(){ x=uv.x; vec4 q=modelViewMatrix*vec4(position,1.); z=-q.z; gl_Position=projectionMatrix*q; }',
      fragmentShader: 'uniform float t,i,k; uniform vec3 f; varying float x,z; void main(){ vec3 c=mix(vec3(1.,.48,.1),vec3(.1,.75,1.),smoothstep(k-.05,k+.05,x)); float p=smoothstep(.9,1.,fract(x*7.-t*.6+i*.37)); c=c*.75+p*vec3(1.); c=mix(c,f,clamp((z-60.)/260.,0.,.8)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }))); cables.push(m); }
  const pole = (d, x, h, c = '#d9d6cc') => { const p = at(new Mesh(new CylinderGeometry(.16, .22, h, 8), std(c)), d, x, h / 2 - .5); scene.add(p); return p; };
  [[K0 - 6, -10.5, 'Kafka', '#a24a12'], [K0 + 116, 10.5, 'Pub/Sub', '#1257b8']].forEach(([d, x, t, bg]) => { pole(d, x, 11); const b = at(new Mesh(new PlaneGeometry(5.4, 2.1), new MeshBasicMaterial({ map: sign([t], { w: 640, h: 250, bg, size: 128 }), side: DoubleSide })), d, x, 12); b.position.z += .4; scene.add(b); });

  // toll gantry: GET is the only open lane
  function gantry(d, signs, span = 8.4) { pole(d, -span, 8.6); pole(d, span, 8.6); const bar = at(new Mesh(new BoxGeometry(span * 2, .28, .28), std('#d9d6cc')), d, 0, 7.6); scene.add(bar);
    signs.forEach(([x, w, h, map]) => { const m = at(new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map })), d, x, 7); m.position.z += .3; scene.add(m); }); }
  gantry(722, [[-5.4, 4.6, 2.3, sign(['POST', { t: 'closed', s: 62 }], { bg: '#b3261e' })], [0, 5.4, 2.7, sign(['GET', { t: 'read only', s: 62 }], { size: 110 })], [5.4, 4.6, 2.3, sign(['DELETE', { t: 'closed', s: 62 }], { bg: '#b3261e' })]]);

  // approval barrier
  const B = 838, arm = new Group(), st = document.createElement('canvas'); st.width = 256; st.height = 16; { const g = st.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#e03024'; g.fillRect(i * 32, 0, 32, 16); } }
  const stT = new CanvasTexture(st); stT.colorSpace = SRGBColorSpace; const armM = new Mesh(new BoxGeometry(7.2, .22, .16), new MeshBasicMaterial({ map: stT })); armM.position.x = 3.6; arm.add(armM); at(arm, B, -4.4, 1.5); scene.add(arm); pole(B, -4.4, 2.6, '#f7b500');
  let approved = 0, armA = 0;
  const gateSign = at(new Mesh(new PlaneGeometry(3.6, 1.8), new MeshBasicMaterial({ map: sign(['Waiting for', 'your approval'], { size: 70, bg: '#7a4b00' }) })), B, 6.6, 3.2); scene.add(gateSign); pole(B + .2, 6.6, 3); const waitT = gateSign.material.map, okT = sign(['Approved', 'by you'], { size: 78 });

  // midnight between 30 Nov and 1 Dec
  gantry(946, [[-3.9, 5.2, 2.6, sign(['30 Nov', { t: '23:59:59', s: 62 }], { size: 104, bg: '#1d2a6b' })], [3.9, 5.2, 2.6, sign(['1 Dec', { t: '00:00:00', s: 62 }], { size: 104 })]]);

  // JARVIS, FormVerse, REV riders, Praakritikk
  const core = add(new Group()); at(core, 1022, 12, 7); core.add(new Mesh(new IcosahedronGeometry(2.3, 1), std('#ffc72c', { emissive: '#b86b00', emissiveIntensity: .7, flatShading: true }))); const workers = []; for (let i = 0; i < 6; i++) { const w = new Mesh(new IcosahedronGeometry(.5, 0), std('#ffffff', { emissive: '#3a9dff', emissiveIntensity: .5 })); core.add(w); workers.push(w); }
  const fv = add(new Group()); at(fv, 1090, -14, 7); const kg = new TorusKnotGeometry(3, .95, 150, 18), clip = new Plane(new Vector3(0, -1, 0), 0); fv.add(new Mesh(kg, std('#1f5cff', { roughness: .25, metalness: .3, clippingPlanes: [clip], side: DoubleSide })), new Mesh(kg, new MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: .28 })));
  const bam = new InstancedMesh(new CylinderGeometry(.16, .19, 13, 7), std('#7fae3a'), 360), leaf = new InstancedMesh(new ConeGeometry(.9, 2.6, 5), std('#4f8f34', { flatShading: true }), 360); for (let i = 0; i < 360; i++) { const d = 1128 + Math.random() * 78, s = i % 2 ? 1 : -1; O.rotation.set((Math.random() - .5) * .16, 0, (Math.random() - .5) * .2); O.position.set(X(d) + s * (7 + Math.random() * 15), H(d) + 3, -d); O.updateMatrix(); bam.setMatrixAt(i, O.matrix); O.position.y += 6.5; O.updateMatrix(); leaf.setMatrixAt(i, O.matrix); } O.rotation.set(0, 0, 0); add(bam); add(leaf);
  const pack = [], cl = ['#d7263d', '#f7b500', '#1f7a8c', '#e9e7df', '#5d3fd3', '#f26419']; for (let i = 0; i < (small ? 5 : 9); i++) { const b = makeBike(cl[i % 6], ['#4a5578', '#8a4560', '#3f7d6b'][i % 3]); scene.add(b); pack.push(b); }

  // the rider
  const bike = add(makeBike('#f7b500', '#c9372c', 'SATYA'));
  const lamp = new SpotLight('#ffeec2', 0, 70, .42, .6, 1.2), lt = new Object3D(); bike.add(lamp, lt); lamp.position.set(0, 1.3, -.9); lt.position.set(0, -.6, -16); lamp.target = lt;
  const beam = new Mesh(new ConeGeometry(3.4, 15, 28, 1, true), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float k; void main(){ k=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float o; varying float k; void main(){ gl_FragColor=vec4(1.,.9,.65,o*k*k*.3); }' }));
  beam.rotation.x = Math.PI / 2 - .07; beam.position.set(0, .75, -8.3); bike.add(beam);

  let W = 0, HH = 0, d = opt.d || 0, target = d, side = 1, sideT = 1, t = 0, last = 0, lx = X(d), mx = 0, my = 0, cmx = 0, cmy = 0, running = true, lean = 0, slow = 0, thin = false, dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.8);
  const look = new Vector3(), cp = new Vector3(), c1 = new Color(), base = new Vector3(), fx = new Vector3(), fxT = new Vector3(), op = new Vector3();
  let orbOn = false, orb = 0, yaw = 0, pitch = .22, dist = 12, distT = 12;
  function size() { W = innerWidth; HH = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, HH, false); cam.aspect = W / HH; cam.fov = W < HH ? 66 : 52; qU.px.value = dpr; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  addEventListener('pointermove', e => { mx = e.clientX / W * 2 - 1; my = e.clientY / HH * 2 - 1; }, { passive: true });

  function place(b, q, off, dt, v) { const a = .6, x = X(q) + off, y = H(q), dx = (X(q + a) - X(q - a)) / (2 * a), dy = (H(q + a) - H(q - a)) / (2 * a); b.position.set(x, y + .03, -q); b.rotation.set(Math.atan(dy), -Math.atan(dx), 0, 'YXZ'); b.wheels.forEach(w => { w.rotation.z += v * dt / .5; }); return dx; }

  function frame(now, force) {
    if (!running && !force) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; t += dt; qU.t.value = t;
    const before = d; d += (target - d) * (force ? 1 : 1 - Math.exp(-dt * 4.2)); const v = (d - before) / dt;
    // go round the barrier if nobody approved
    armA += ((approved ? 1.35 : 0) - armA) * (1 - Math.exp(-dt * 4)); arm.rotation.z = armA;
    const dodge = approved ? 0 : 3.3 * Math.exp(-Math.pow((d - B) / 11, 2));
    place(bike, d, 1.5 * side + dodge, dt, v); const curve = X(d + 5) - 2 * X(d) + X(d - 5); lean += (clamp(-curve * .5 * clamp(Math.abs(v) / 40, .4, 1.4) - cmx * .12, -.55, .55) - lean) * .08; bike.rotation.z = lean; bike.rider.position.y = Math.sin(t * 9) * .012;
    pack.forEach((b, i) => { const on = ss(1085, 1120, d) * (1 - .0), q = d - 60 * (1 - on) + [6, 11, 22, 14, 9, 19, 17, 26, 30][i]; b.visible = on > .02; if (b.visible) { place(b, q, [-2.6, 2.6, -1.4, -.4, 0, 2, -2.8, -1.8, .6][i], dt, v); b.rotation.z = lean * .8; } });

    // time of day
    let i = 0; while (i < TIMES.length - 2 && d > TIMES[i + 1][0]) i++; const A = TIMES[i], Z = TIMES[i + 1], k = clamp((d - A[0]) / (Z[0] - A[0]), 0, 1), col = j => c1.copy(A[j]).lerp(Z[j], k);
    skyU.top.value.copy(col(1)); skyU.low.value.copy(col(2)); scene.fog.color.copy(c1); hillU.f.value.copy(c1); hillU.a.value.copy(col(3)); hillU.b.value.copy(col(4)); hillLine.color.copy(col(5)); edge.color.copy(c1);
    const hot = ss(170, 225, d) * (1 - ss(268, 300, d)); roadU.a.value.set('#3b4fd8').lerp(c1.set('#ff3b24'), hot).lerp(c1.set('#14a37f'), ss(268, 320, d)); roadU.b.value.copy(hillU.b.value); roadLine.color.copy(roadU.a.value).lerp(c1.set('#ffffff'), .45);
    const L = mix(A[6], Z[6], k); hemi.intensity = 1.1 + L * .8; hemi.color.copy(skyU.top.value).lerp(c1.set('#ffffff'), .5); sun.intensity = L * 1.5; sun.position.set(X(d) + 30, H(d) + 25 + L * 20, -d - (40 - L * 60)); sun.target.position.set(X(d), H(d), -d);
    skyU.sunY.value = mix(-.3, .34, ss(330, 1000, d)); skyU.stars.value = 1 - ss(260, 480, d); skyU.t.value = t; const night = 1 - ss(420, 640, d); lamp.intensity = night * 260; beam.material.uniforms.o.value = night;

    // events on the road
    qU.burst.value = ss(120, 215, d); qU.calm.value = ss(272, 300, d); swarm.visible = d < 345; repMat.emissiveIntensity = 1.4 * ss(170, 230, d) * (1 - ss(272, 296, d)) * (.75 + .25 * Math.sin(t * 9)); pod.rotation.y = t * .7; pod.rotation.x = t * .3;
    dU.front.value = d + 26; dash.visible = d > 190 && d < 520;
    core.rotation.y += dt * .5 * (1 - orb); workers.forEach((w, j) => { const a = t * (.5 + j * .07) + j * 1.05; w.position.set(Math.cos(a) * 4.4, Math.sin(a * 1.4 + j) * 1.7, Math.sin(a) * 4.4); });
    fv.rotation.y += dt * .35 * (1 - orb); clip.constant = fv.position.y - 4.4 + 8.8 * ss(1010, 1075, d);

    // camera
    cmx += (mx - cmx) * .05; cmy += (my - cmy) * .05; side += (sideT - side) * (1 - Math.exp(-dt * 3)); const back = W < HH ? 9.4 : 6.9, boost = clamp(v / 90, 0, 1);
    cp.set(mix(X(d - back), bike.position.x, .55) + cmx * 1.3 + side * .9, Math.max(H(d - back), H(d) - 3) + 3.25 - cmy * .7 + 1.2 * hot, -(d - back - boost * 2)); lx = X(d + 13); base.lerp(cp, force ? 1 : 1 - Math.exp(-dt * 9)); { const gap = base.distanceTo(cp); if (gap > 2.2) base.lerp(cp, 1 - 2.2 / gap); } cam.position.copy(base); look.set(mix(lx, bike.position.x, .4), H(d + 11) * .7 + H(d) * .3 + 2.1, -d - 12); orb += ((orbOn ? 1 : 0) - orb) * (force ? 1 : 1 - Math.exp(-dt * 5));
    if (orb > .001) { // look around: orbit the nearest model, or the rider
      if (d > 1038 && d < 1098) { fv.getWorldPosition(fxT); } else if (d > 982 && d < 1038) { core.getWorldPosition(fxT); } else { fxT.copy(bike.position); fxT.y += 1.1; }
      fx.lerp(fxT, orb < .02 ? 1 : .15); dist += (distT - dist) * .2;
      op.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(fx);
      cam.position.lerp(op, orb); look.lerp(fx, orb);
    }
    cam.lookAt(look); cam.rotateZ(lean * .12 * (1 - orb)); sky.position.copy(cam.position);
    const wide = W > 980; const tall = HH > W * 1.15; cam.setViewOffset(W, HH, (wide ? -side * W * .2 : 0) * (1 - orb), (wide ? 0 : HH * mix(mix(-.2, tall ? .3 : .1, ss(24, 50, d)), -.16, ss(1205, 1236, d))) * (1 - orb), W, HH);
    renderer.render(scene, cam);
    if (!force) { // step resolution down on slow machines
      if (dt > .034) slow++; else slow = Math.max(0, slow - .5); if (slow > 50) { slow = 0; if (dpr > .8) { dpr = Math.max(.8, dpr * .75); size(); } else if (!thin) { thin = true; qg.setDrawRange(0, 60000); if (opt.onThin) opt.onThin(); } }
      requestAnimationFrame(frame);
    }
  }
  if (!opt.shot) requestAnimationFrame(frame);
  return {
    go(x) { target = clamp(x, 0, END); },
    look(on) { orbOn = !!on; if (on) { const m = d > 982 && d < 1098; yaw = 0; pitch = m ? .18 : .3; distT = dist = m ? 13 : 6.5; } },
    orbit(dx, dy) { yaw -= dx * .008; pitch = clamp(pitch + dy * .006, -.15, 1.35); },
    zoom(f) { distT = clamp(distT * f, 3.5, 40); }, side(s) { sideT = s; }, approve(v) { approved = v ? 1 : 0; gateSign.material.map = v ? okT : waitT; }, get d() { return d; },
    pause(p) { if (p) running = false; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
    still(x, s = 1) { target = d = x; side = sideT = s; t = 14; for (let i = 0; i < 4; i++) frame(i * 16, true); },
    renderer
  };
}
