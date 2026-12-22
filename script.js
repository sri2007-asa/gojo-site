const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loaderEl = document.getElementById('loader');
let loaderHidden = false;
function hideLoader() {
if (loaderHidden) return;
loaderHidden = true;
try { sessionStorage.setItem('gojo-seen', '1'); } catch (e) {}
if (loaderEl) {
const lv = loaderEl.querySelector('video');
if (lv) { try { lv.pause(); } catch (e) {} }
loaderEl.classList.add('done');
}
}
let seenThisSession = false;
try { seenThisSession = !!sessionStorage.getItem('gojo-seen'); } catch (e) {}
setTimeout(hideLoader, (REDUCED || seenThisSession) ? 300 : 2000);
window.addEventListener('error', hideLoader);

// Reduced motion: freeze every scroll-driven meter at its final value
if (REDUCED) {
document.querySelectorAll('.power-bar').forEach((bar) => {
const fill = bar.querySelector('.bar-fill');
const val = bar.querySelector('.bar-value');
if (fill && fill.dataset.width) fill.style.width = fill.dataset.width + '%';
if (val && val.dataset.target) val.textContent = val.dataset.target;
});
const ceF = document.getElementById('ce-fill'); if (ceF) ceF.style.width = '98%';
const ceT = document.getElementById('ce-text'); if (ceT) ceT.textContent = '98%';
const lf = document.querySelector('#loader .loader-fill'); if (lf) lf.style.width = '100%';
}

try {
if (typeof THREE === 'undefined') throw new Error('THREE failed to load');
gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('particles-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 0, 46);

function createGlowTexture(c1, c2) {
const c = document.createElement('canvas');
c.width = 64; c.height = 64;
const ctx = c.getContext('2d');
const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, c1);
grad.addColorStop(0.25, c2);
grad.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 64, 64);
return new THREE.CanvasTexture(c);
}
const blueGlow = createGlowTexture('rgba(0,212,255,1)', 'rgba(0,110,255,0.45)');
const purpleGlow = createGlowTexture('rgba(139,92,246,1)', 'rgba(90,50,210,0.45)');
const redGlow = createGlowTexture('rgba(255,50,85,1)', 'rgba(200,30,60,0.45)');

const palette = [0x00d4ff, 0x0066ff, 0x8b5cf6, 0xff3355, 0xffffff];

const gc = new THREE.Group();
scene.add(gc);

const lights = {};
lights.key = new THREE.PointLight(0x00d4ff, 2.4, 140);
lights.key.position.set(16, 20, 24);
scene.add(lights.key);
lights.rim = new THREE.PointLight(0x8b5cf6, 1.9, 120);
lights.rim.position.set(-20, 6, 12);
scene.add(lights.rim);
lights.fill = new THREE.PointLight(0x0066ff, 0.9, 100);
lights.fill.position.set(0, -14, 20);
scene.add(lights.fill);
scene.add(new THREE.AmbientLight(0x223344, 0.6));

// 3D Gojo toy removed - replaced by the CSS 3D figure in the hero (#hero-figure)

const skyMat = new THREE.ShaderMaterial({
transparent: true,
depthWrite: false,
side: THREE.BackSide,
blending: THREE.AdditiveBlending,
uniforms: { uTime: { value: 0 } },
vertexShader: `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
fragmentShader: `
varying vec2 vUv;
uniform float uTime;
float stars(vec2 uv,float t){
vec2 g = floor(uv*160.0);
float h = fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453);
float tw = 0.55+0.45*sin(t*1.6+h*40.0);
return step(0.997,h)*tw;
}
void main(){
float d = distance(vUv,vec2(0.5,0.5));
float glow = smoothstep(0.5,0.0,d)*0.14;
float s = stars(vUv,uTime)*smoothstep(0.5,0.15,d);
vec3 col = vec3(0.0,0.55,0.95)*glow + vec3(0.85,0.95,1.0)*s;
gl_FragColor = vec4(col,glow+s*0.9);
}`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 40, 40), skyMat);
scene.add(sky);

const gridMat = new THREE.ShaderMaterial({
transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
uniforms: { uTime: { value: 0 } },
vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
fragmentShader: `
varying vec2 vUv; uniform float uTime;
float lineMask(float v,float w){ return 1.0-smoothstep(w,w+0.012,abs(fract(v)-0.5)); }
void main(){
float fade=1.0-vUv.x;
float t=uTime*0.06;
float lx=lineMask(vUv.x*22.0+t,0.006);
float lz=lineMask(vUv.y*14.0,0.006);
float fadeY=smoothstep(0.0,0.35,vUv.y);
vec3 blue=vec3(0.0,0.8,1.0); vec3 purple=vec3(0.55,0.35,1.0);
vec3 col=mix(blue,purple,vUv.y)* (lx+lz)*fadeY*0.32*fade;
gl_FragColor=vec4(col,(lx+lz)*fadeY*0.32*fade);
}`
});
const grid = new THREE.Mesh(new THREE.PlaneGeometry(260, 130), gridMat);
grid.rotation.x = -Math.PI / 2;
grid.position.set(0, -16, -40);
scene.add(grid);

const particleCount = 2400;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(particleCount * 3);
const pCol = new Float32Array(particleCount * 3);
const pVel = [];
const tmpColor = new THREE.Color();
for (let i = 0; i < particleCount; i++) {
const i3 = i * 3;
const r = 14 + Math.random() * 75;
const th = Math.random() * Math.PI * 2;
const ph = Math.acos(2 * Math.random() - 1);
pPos[i3] = r * Math.sin(ph) * Math.cos(th);
pPos[i3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
pPos[i3 + 2] = r * Math.cos(ph) - 34;
tmpColor.setHex(palette[Math.floor(Math.random() * palette.length)]);
pCol[i3] = tmpColor.r; pCol[i3 + 1] = tmpColor.g; pCol[i3 + 2] = tmpColor.b;
pVel.push({ x: (Math.random() - 0.5) * 0.016, y: (Math.random() - 0.5) * 0.016, z: (Math.random() - 0.5) * 0.016 });
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, sizeAttenuation: true, map: blueGlow });
const particles = new THREE.Points(pGeo, pMat);
scene.add(particles);

const orbs = [];
for (let i = 0; i < 34; i++) {
const orbMat = new THREE.MeshBasicMaterial({ color: palette[Math.floor(Math.random() * palette.length)], transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending });
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.7, 18, 18), orbMat);
const r = 18 + Math.random() * 42;
const th = Math.random() * Math.PI * 2;
orb.position.set(Math.cos(th) * r, Math.sin(th) * r * 0.5, -20 + Math.random() * 45);
orb.userData = { r, th, y0: orb.position.y, speed: 0.002 + Math.random() * 0.005, ph: Math.random() * 6.28 };
scene.add(orb);
orbs.push(orb);
}

const rings = [];
for (let i = 0; i < 6; i++) {
const rc = [0x00d4ff, 0x8b5cf6, 0xff3355, 0x00d4ff, 0xffffff, 0x0066ff][i];
const ring = new THREE.Mesh(
new THREE.TorusGeometry(16 + i * 7, 0.06, 10, 128),
new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0.14 - i * 0.015, blending: THREE.AdditiveBlending })
);
ring.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.45;
ring.rotation.y = (Math.random() - 0.5) * 0.3;
ring.position.z = -26;
ring.userData = { rs: (Math.random() - 0.5) * 0.0025, tilt: (Math.random() - 0.5) * 0.0004 };
scene.add(ring);
rings.push(ring);
}

const barrierMat = new THREE.ShaderMaterial({
transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
uniforms: { uTime: { value: 0 } },
vertexShader: `varying vec3 vN; varying vec3 vView;
void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vView=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
fragmentShader: `varying vec3 vN; varying vec3 vView; uniform float uTime;
void main(){
float f = pow(1.0-abs(dot(vN,vView)),2.6);
float pulse = 0.85+0.15*sin(uTime*1.8);
vec3 gold=vec3(0.0,0.83,1.0); vec3 deep=vec3(0.0,0.4,1.0);
vec3 col=mix(deep,gold,f*pulse);
gl_FragColor=vec4(col,f*0.24*pulse);
}`
});
const barrier = new THREE.Mesh(new THREE.SphereGeometry(19, 64, 64), barrierMat);
barrier.position.z = -26;
scene.add(barrier);
const barrierWire = new THREE.Mesh(
new THREE.SphereGeometry(19, 20, 14),
new THREE.MeshBasicMaterial({ color: 0x00d4ff, wireframe: true, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending })
);
barrierWire.position.z = -26;
scene.add(barrierWire);

const eyeGroup = new THREE.Group();
const eyeRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.1, 64), new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
eyeGroup.add(eyeRing);
const eyeInner = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
eyeGroup.add(eyeInner);
const eyePupil = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ color: 0x0066ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
eyeGroup.add(eyePupil);
const eyeCore = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }));
eyeGroup.add(eyeCore);
eyeGroup.position.set(0, 5.5, -18);
scene.add(eyeGroup);

const gojoOverlay = document.getElementById('gojo-overlay');
const gojoQuotes = ['五条悟', '無下限呪術', '六眼', '無量空処', '蒼', '赫', '茈', '無限', '最強', '反転術式', '呪力', '領域展開'];
if (!REDUCED) gojoQuotes.forEach((q, i) => {
const el = document.createElement('div');
el.className = 'floating-quote';
el.textContent = q;
el.style.top = (8 + i * 8) + '%';
el.style.animationDuration = (22 + i * 5) + 's';
el.style.animationDelay = (i * 3) + 's';
gojoOverlay.appendChild(el);
});

let mx = 0, my = 0, rx = 0, ry = 0, scrollY = 0;
document.addEventListener('mousemove', (e) => {
mx = (e.clientX / window.innerWidth - 0.5) * 2;
my = (e.clientY / window.innerHeight - 0.5) * 2;
});
window.addEventListener('scroll', () => { scrollY = window.scrollY; });

let t = 0;
function animate() {
requestAnimationFrame(animate);
t += 0.01;

rx += (my * 0.06 - rx) * 0.05;
ry += (mx * 0.09 - ry) * 0.05;

const sp = pGeo.attributes.position.array;
for (let i = 0; i < particleCount; i++) {
const i3 = i * 3;
sp[i3] += pVel[i].x; sp[i3 + 1] += pVel[i].y; sp[i3 + 2] += pVel[i].z;
const d = Math.sqrt(sp[i3] ** 2 + sp[i3 + 1] ** 2 + sp[i3 + 2] ** 2);
if (d > 90 || d < 8) { pVel[i].x *= -1; pVel[i].y *= -1; pVel[i].z *= -1; }
}
pGeo.attributes.position.needsUpdate = true;

orbs.forEach(o => {
o.userData.th += o.userData.speed;
o.position.x = Math.cos(o.userData.th) * o.userData.r;
o.position.y = o.userData.y0 + Math.sin(t + o.userData.th) * 5;
o.material.opacity = 0.3 + Math.sin(t * 2 + o.userData.ph) * 0.2;
o.scale.setScalar(1 + Math.sin(t * 3 + o.userData.ph) * 0.3);
});

rings.forEach(r => { r.rotation.z += r.userData.rs; r.rotation.x += r.userData.tilt; });

barrier.rotation.y += 0.0015;
barrierWire.rotation.y -= 0.002;
barrierWire.rotation.x += 0.0008;
barrierMat.uniforms.uTime.value = t;

eyeGroup.rotation.z = Math.sin(t * 0.3) * 0.12;
eyeGroup.rotation.y = mx * 0.15;
eyeRing.material.opacity = 0.45 + Math.sin(t * 2) * 0.3;
eyeInner.material.opacity = 0.7 + Math.sin(t * 3) * 0.25;

const vh = window.innerHeight;

sky.rotation.y = t * 0.004 + ry * 0.15;
skyMat.uniforms.uTime.value = t;
grid.rotation.z = ry * 0.05;
grid.position.y = -16 + scrollY * 0.004;
gridMat.uniforms.uTime.value = t;

particles.rotation.y += 0.0006;
particles.rotation.x = rx * 0.05;
particles.rotation.y += ry * 0.02;

camera.position.x = ry * 2.2;
camera.position.y = -rx * 1.2 + scrollY * 0.011;
camera.position.z = 46 - scrollY * 0.004;
camera.lookAt(0, Math.min(scrollY * 0.010, 6), -20);

lights.key.position.x = 16 + mx * 6;
lights.key.position.y = 20 + my * 4;
lights.rim.intensity = 1.7 + Math.sin(t * 1.4) * 0.35;

renderer.render(scene, camera);
}
if (REDUCED) renderer.render(scene, camera); else animate();

window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
} catch (e) {
console.warn('WebGL scene skipped:', e.message);
const c = document.getElementById('particles-canvas');
if (c) c.style.display = 'none';
}

if (typeof gsap === 'undefined') {
document.querySelectorAll('.reveal,.skill-card,.person-card,.vs-card,.power-section,.hero-title span,.hero-tag,.hero-japanese,.hero-line,.hero-subtitle,.hero-quote,.hero-scroll,.section-idx,.section-label,.section-title,.section-divider,.mono-tag,.subsection-title,.power-bar .bar-fill').forEach(el => {
el.style.opacity = 1;
el.style.transform = 'none';
el.style.width = el.classList.contains('hero-line') ? '300px' : '';
});
// loader stays visible with the GIF for 2s (handled by the global timeout)
} else {
gsap.registerPlugin(ScrollTrigger);

if (!REDUCED) {
const cursor = document.getElementById('cursor');
const cursorDot = document.getElementById('cursor-dot');
const cursorTrail = document.getElementById('cursor-trail');
let cx = 0, cy = 0, ttx = 0, tty = 0;
document.addEventListener('mousemove', (e) => {
cx = e.clientX; cy = e.clientY;
cursor.style.left = cx + 'px'; cursor.style.top = cy + 'px';
cursorDot.style.left = cx + 'px'; cursorDot.style.top = cy + 'px';
});
(function ac() {
requestAnimationFrame(ac);
ttx += (cx - ttx) * 0.15; tty += (cy - tty) * 0.15;
cursorTrail.style.left = ttx + 'px'; cursorTrail.style.top = tty + 'px';
})();

document.querySelectorAll('a, .hud, .skill-card, .person-card, .origin-card').forEach(el => {
el.addEventListener('mouseenter', () => cursor.classList.add('hovering'));
el.addEventListener('mouseleave', () => cursor.classList.remove('hovering'));
});

document.querySelectorAll('.skill-card, .person-card').forEach(card => {
card.addEventListener('mousemove', (e) => {
const r = card.getBoundingClientRect();
const px = e.clientX - r.left, py = e.clientY - r.top;
const rx2 = (py - r.height / 2) / (r.height / 2) * -7;
const ry2 = (px - r.width / 2) / (r.width / 2) * 7;
card.style.transform = `perspective(1000px) rotateX(${rx2}deg) rotateY(${ry2}deg) translateY(-6px)`;
});
card.addEventListener('mouseleave', () => { card.style.transform = ''; });
});
}

const titleChars = 'THE HONORED ONE'.split('');
const titleEl = document.querySelector('.hero-title');
titleEl.innerHTML = titleChars.map(c => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
gsap.to('.hero-title span', { opacity: 1, duration: 0.9, stagger: 0.05, delay: 0.6, ease: 'power3.out' });

gsap.timeline({ defaults: { ease: 'power3.out' } })
.to('.hero-tag', { opacity: 1, duration: 0.8, delay: 0.2 })
.to('.hero-japanese', { opacity: 1, duration: 1, delay: 0.4 })
.to('.hero-line', { width: 300, opacity: 1, duration: 0.8, delay: 1.4 })
.to('.hero-subtitle', { opacity: 1, duration: 0.8, delay: 1.6 })
.to('.hero-quote', { opacity: 1, duration: 0.8, delay: 1.9 })
.to('.hero-scroll', { opacity: 1, duration: 0.8, delay: 2.2 });

document.querySelectorAll('.reveal').forEach(el => {
gsap.to(el, {
opacity: 1, y: 0, duration: 0.85, ease: 'power3.out',
scrollTrigger: { trigger: el, start: 'top 88%', once: true }
});
});

document.querySelectorAll('.skill-card').forEach((card, i) => {
gsap.to(card, {
opacity: 1, y: 0, duration: 0.6, delay: i * 0.1, ease: 'power3.out',
scrollTrigger: { trigger: card, start: 'top 92%', once: true }
});
});

document.querySelectorAll('.person-card').forEach((card, i) => {
gsap.to(card, {
opacity: 1, y: 0, duration: 0.6, delay: (i % 6) * 0.08, ease: 'power3.out',
scrollTrigger: { trigger: card, start: 'top 92%', once: true }
});
});

document.querySelectorAll('.power-bar').forEach(bar => {
const fill = bar.querySelector('.bar-fill');
const valEl = bar.querySelector('.bar-value');
const target = parseInt(valEl.dataset.target);
const w = fill.dataset.width;
ScrollTrigger.create({
trigger: bar, start: 'top 88%', once: true,
onEnter: () => {
gsap.to(fill, { width: w + '%', duration: 1.6, ease: 'power3.out' });
gsap.to({ v: 0 }, {
v: target, duration: 1.6, ease: 'power3.out',
onUpdate: function () { valEl.textContent = Math.round(this.targets()[0].v); }
});
}
});
});

// Skill cards rotation (cycle through techniques)
const skillCards = document.querySelectorAll('.skill-card');
if (skillCards.length) {
let at = 0;
setInterval(() => {
skillCards[at].classList.remove('active');
at = (at + 1) % skillCards.length;
skillCards[at].classList.add('active');
}, 3000);
}

gsap.to('#ce-fill', { width: '98%', duration: 3, ease: 'power2.out', delay: 1 });
gsap.to({ v: 0 }, {
v: 98, duration: 3, ease: 'power2.out', delay: 1,
onUpdate: function () { document.getElementById('ce-text').textContent = Math.round(this.targets()[0].v) + '%'; }
});

gsap.to('#loader .loader-fill', {
width: '100%', duration: 2, ease: 'power2.inOut',
onComplete: hideLoader
});

gsap.from('.figure-img', { opacity: 0, y: 40, duration: 1.4, delay: 0.8, ease: 'power3.out' });



// Gojo figure travels across the whole page as you scroll
(() => {
const travel = document.querySelector('.figure-travel');
if (!travel || REDUCED) return;
const isMobile = window.matchMedia('(max-width: 768px)').matches;
const path = [
{ x: 0, y: 0, scale: 1, rotation: 0 },
{ x: isMobile ? '16vw' : '32vw', y: '6vh', scale: 0.8, rotation: 7 },
{ x: isMobile ? '-16vw' : '-34vw', y: '-4vh', scale: 0.7, rotation: -8 },
{ x: isMobile ? '14vw' : '30vw', y: '5vh', scale: 0.78, rotation: 6 },
{ x: isMobile ? '-14vw' : '-30vw', y: '-3vh', scale: 0.68, rotation: -7 },
{ x: 0, y: '16vh', scale: 0.95, rotation: 0 }
];
gsap.to(travel, {
keyframes: path.map((p) => ({ x: p.x, y: p.y, scale: p.scale, rotation: p.rotation, ease: 'none' })),
scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.2 }
});
})();
}

// Gojo figure - mouse responsive 3D tilt + scroll-driven walk cycle
(() => {
const figure = document.getElementById('gojo-figure');
if (!figure || REDUCED) return;
const stage = figure.querySelector('.figure-stage');
const floatEl = figure.querySelector('.figure-float');
const walkImg = figure.querySelector('#walk-img');
const travelEl = figure.querySelector('.figure-travel');
const frameSrcs = [];
for (let i = 0; i < 47; i++) {
const s = 'walk/frame-' + String(i).padStart(2, '0') + '.png';
frameSrcs.push(s);
const pre = new Image();
pre.src = s;
}
let curFrame = -1, flip = 1, lastCenterX = null;
let tx = 0, ty = 0, cx = 0, cy = 0;
window.addEventListener('mousemove', (e) => {
tx = (e.clientX / window.innerWidth - 0.5) * 2;
ty = (e.clientY / window.innerHeight - 0.5) * 2;
});
let lastScroll = window.scrollY, phase = 0, amp = 0;
(function tilt() {
requestAnimationFrame(tilt);
cx += (tx - cx) * 0.06;
cy += (ty - cy) * 0.06;
stage.style.setProperty('--ry', (cx * 16).toFixed(2) + 'deg');
stage.style.setProperty('--rx', (-cy * 12).toFixed(2) + 'deg');
// Walk cycle: stride advances with scroll distance, eases to a standstill when idle
const delta = window.scrollY - lastScroll;
lastScroll = window.scrollY;
phase += Math.abs(delta) * 0.016;
const targetAmp = Math.abs(delta) > 0.3 ? 1 : 0;
amp += (targetAmp - amp) * 0.08;
const s = Math.sin(phase);
// Step through the cut-out walking frames as the stride advances
const idx = amp > 0.04 ? Math.floor(((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 47) % 47 : 0;
if (walkImg && idx !== curFrame) {
curFrame = idx;
walkImg.src = frameSrcs[idx];
}
// Face the direction of travel
if (travelEl && walkImg) {
const rect = travelEl.getBoundingClientRect();
const centerX = rect.left + rect.width / 2;
if (lastCenterX !== null && Math.abs(centerX - lastCenterX) > 0.4) {
const next = centerX > lastCenterX ? 1 : -1;
if (next !== flip) {
flip = next;
walkImg.style.transform = 'scaleX(' + flip + ')';
}
}
lastCenterX = centerX;
}
if (floatEl) floatEl.style.transform = 'translateY(' + (-Math.abs(Math.sin(phase)) * 9 * amp).toFixed(2) + 'px) rotateX(' + (-4 * amp).toFixed(2) + 'deg) rotateZ(' + (s * 2 * amp).toFixed(2) + 'deg)';
})();
})();

// === EXTREME FAN UPGRADES ===
(() => {
// Scroll progress bar + back-to-top visibility
const bar = document.getElementById('progress-bar');
const toTop = document.getElementById('to-top');
window.addEventListener('scroll', () => {
const max = document.documentElement.scrollHeight - window.innerHeight;
const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
if (bar) bar.style.width = pct + '%';
if (toTop) toTop.classList.toggle('show', window.scrollY > 600);
}, { passive: true });
if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// Active section highlighting in nav + scroll HUD
const links = document.querySelectorAll('nav ul a, #scroll-hud a');
if ('IntersectionObserver' in window && links.length) {
const map = {};
links.forEach((a) => { map[a.getAttribute('href')] = map[a.getAttribute('href')] || []; map[a.getAttribute('href')].push(a); });
const obs = new IntersectionObserver((entries) => {
entries.forEach((en) => {
if (en.isIntersecting) {
links.forEach((a) => a.classList.remove('active'));
(map['#' + en.target.id] || []).forEach((a) => a.classList.add('active'));
}
});
}, { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll('section[id]').forEach((s) => obs.observe(s));
}

// Domain Expansion overlay (button or press D)
const domainBtn = document.getElementById('domain-btn');
const domainOverlay = document.getElementById('domain-overlay');
let domainTimer = null;
function primeDomainVideo() {
const vid = domainOverlay && domainOverlay.querySelector('.domain-gif');
if (vid && vid.tagName === 'VIDEO' && vid.readyState === 0) {
try { vid.load(); } catch (e) {}
}
}
function triggerDomain() {
if (!domainOverlay) return;
// Restart the Domain video from the beginning on every activation
const vid = domainOverlay.querySelector('.domain-gif');
if (vid && vid.tagName === 'VIDEO') {
if (vid.readyState === 0) { try { vid.load(); } catch (e) {} }
try { vid.currentTime = 0; } catch (e) {}
const p = vid.play();
if (p && p.catch) p.catch(() => {});
}
domainOverlay.classList.add('active');
clearTimeout(domainTimer);
// Close when the video actually finishes (fallback in case playback stalls)
domainTimer = setTimeout(() => closeDomain(), 11000);
}
function closeDomain() {
clearTimeout(domainTimer);
if (domainOverlay) domainOverlay.classList.remove('active');
}
if (domainOverlay) {
const vid = domainOverlay.querySelector('.domain-gif');
if (vid && vid.tagName === 'VIDEO') vid.addEventListener('ended', closeDomain);
}
// The 3.5 MB Domain video loads on demand: primed on hover/focus of the DOMAIN
// button, fetched on click/keypress otherwise — never on page load
if (domainBtn) {
domainBtn.addEventListener('mouseenter', primeDomainVideo);
domainBtn.addEventListener('focus', primeDomainVideo);
domainBtn.addEventListener('click', triggerDomain);
}
window.addEventListener('keydown', (e) => {
if (e.key.toLowerCase() === 'd' && !e.metaKey && !e.ctrlKey) triggerDomain();
});
if (domainOverlay) domainOverlay.addEventListener('click', closeDomain);

// Technique click flash (each skill card fires its own color)
const flash = document.getElementById('technique-flash');
const techColors = [
'radial-gradient(ellipse at center, rgba(0,212,255,0.28), transparent 65%)',
'radial-gradient(ellipse at center, rgba(0,150,255,0.30), transparent 65%)',
'radial-gradient(ellipse at center, rgba(255,51,85,0.30), transparent 65%)',
'radial-gradient(ellipse at center, rgba(139,92,246,0.34), transparent 65%)',
'radial-gradient(ellipse at center, rgba(0,212,255,0.22), transparent 65%)',
'radial-gradient(ellipse at center, rgba(139,92,246,0.30), transparent 65%)',
'radial-gradient(ellipse at center, rgba(0,255,220,0.24), transparent 65%)',
'radial-gradient(ellipse at center, rgba(0,255,157,0.26), transparent 65%)'
];

// Lightbox shared by person cards (portrait) and skill cards (technique dossier)
const lightbox = document.getElementById('lightbox');
const lbCard = lightbox ? lightbox.querySelector('.lb-card') : null;
const lbImg = document.getElementById('lb-img');
const lbName = document.getElementById('lb-name');
const lbRole = document.getElementById('lb-role');
const lbDesc = document.getElementById('lb-desc');
function closeLb() { if (lightbox) lightbox.classList.remove('open'); }

document.querySelectorAll('.skill-card').forEach((card, i) => {
card.addEventListener('click', () => {
if (flash) {
flash.style.background = techColors[i % techColors.length];
flash.classList.remove('show');
void flash.offsetWidth;
flash.classList.add('show');
}
if (!lightbox) return;
if (lbCard) lbCard.classList.add('no-img');
if (lbImg) { lbImg.removeAttribute('src'); lbImg.alt = ''; }
const h3 = card.querySelector('h3');
if (lbName) lbName.textContent = h3 ? h3.textContent : '';
const jp = card.querySelector('.jp');
const tag = card.querySelector('.tag');
if (lbRole) lbRole.textContent = [jp && jp.textContent, tag && tag.textContent].filter(Boolean).join('  //  ');
const p = card.querySelector('p');
const extra = card.getAttribute('data-extra');
if (lbDesc) lbDesc.textContent = (p ? p.textContent : '') + (extra ? ' ' + extra : '');
lightbox.classList.add('open');
});
});

document.querySelectorAll('.person-card').forEach((card) => {
card.addEventListener('click', () => {
if (!lightbox) return;
if (lbCard) lbCard.classList.remove('no-img');
const img = card.querySelector('img');
if (img && lbImg) { lbImg.src = img.src; lbImg.alt = img.alt; }
const name = card.querySelector('h4');
if (name) lbName.textContent = name.textContent;
const role = card.querySelector('.role');
if (role) lbRole.textContent = role.textContent;
const desc = card.querySelector('p');
if (desc) lbDesc.textContent = desc.textContent;
lightbox.classList.add('open');
});
});

if (lightbox) {
document.getElementById('lb-close').addEventListener('click', closeLb);
lightbox.querySelector('.lb-backdrop').addEventListener('click', closeLb);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });
}

// Quote Vault — click any card to copy his lines
document.querySelectorAll('.quote-card').forEach((card) => {
const copyLabel = card.querySelector('.q-copy');
const originalLabel = copyLabel ? copyLabel.textContent : '';
function markCopied() {
card.classList.add('copied');
if (copyLabel) copyLabel.textContent = '// Copied ✦';
setTimeout(() => {
card.classList.remove('copied');
if (copyLabel) copyLabel.textContent = originalLabel;
}, 1600);
}
async function copyQuote() {
const textEl = card.querySelector('.quote-text');
const text = ((textEl && (textEl.dataset.copy || textEl.textContent)) || '').trim();
try {
await navigator.clipboard.writeText(text);
markCopied();
} catch (e) {
// Fallback for browsers without clipboard permission
const ta = document.createElement('textarea');
ta.value = text;
ta.style.position = 'fixed';
ta.style.opacity = '0';
document.body.appendChild(ta);
ta.select();
try { document.execCommand('copy'); markCopied(); } catch (e2) {}
document.body.removeChild(ta);
}
}
card.addEventListener('click', copyQuote);
card.addEventListener('keydown', (e) => {
if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copyQuote(); }
});
});
})();