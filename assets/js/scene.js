// WHAY 舞台:Three.js 星空 / 彩虹渐变球 / 玻璃体 / 光束
import * as THREE from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = matchMedia('(max-width: 820px)').matches;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.6));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 11);

  // 鼠标 / 滚动状态(外部每帧读取)
  const state = { mx: 0, my: 0, tx: 0, ty: 0, scroll: 0, t: 0 };

  // ---------- 环境贴图(给玻璃用):渐变天球 + 几块发光板 ----------
  const envScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = normalize(vP).y * 0.5 + 0.5;
        vec3 top = vec3(1.0, 0.62, 0.35);
        vec3 mid = vec3(0.42, 0.36, 0.98);
        vec3 bot = vec3(0.03, 0.06, 0.2);
        vec3 c = mix(bot, mid, smoothstep(0.0, 0.55, h));
        c = mix(c, top, smoothstep(0.55, 1.0, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), skyMat));
  const panel = (color, intensity, pos, scale) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos); m.scale.set(scale[0], scale[1], 1); m.lookAt(0, 0, 0); envScene.add(m);
  };
  panel('#ffffff', 6, new THREE.Vector3(4, 6, 4), [6, 2]);
  panel('#7c3aed', 3, new THREE.Vector3(-6, 2, -2), [5, 3]);
  panel('#38bdf8', 3, new THREE.Vector3(5, -3, -3), [4, 4]);
  panel('#fb7185', 2.5, new THREE.Vector3(-3, -5, 3), [5, 2]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  envScene.traverse(o => { if (o.material) o.material.dispose(); });

  // ---------- 星空 ----------
  const starCount = isMobile ? 900 : 2200;
  const pos = new Float32Array(starCount * 3), sz = new Float32Array(starCount), ph = new Float32Array(starCount), tint = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 14 + Math.random() * 22, a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2;
    pos[i * 3] = Math.cos(a) * r * Math.sqrt(1 - y * y * 0.6);
    pos[i * 3 + 1] = y * r * 0.8;
    pos[i * 3 + 2] = -6 - Math.random() * 20;
    sz[i] = 0.5 + Math.pow(Math.random(), 4) * 2.4;
    ph[i] = Math.random() * Math.PI * 2;
    const k = Math.random(); // 冷暖微差
    tint[i * 3] = 0.8 + k * 0.2; tint[i * 3 + 1] = 0.85 + (1 - k) * 0.1; tint[i * 3 + 2] = 1.0;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  starGeo.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uDim: { value: 1 } },
    vertexShader: `attribute float aSize; attribute float aPhase; attribute vec3 aTint;
      uniform float uTime; uniform float uPR; uniform float uDim; varying float vA; varying vec3 vT;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aPhase) * 1.4) + aPhase * 7.0);
        vA = tw; vT = aTint;
        gl_PointSize = aSize * uPR * tw * (300.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uDim; varying float vA; varying vec3 vT;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        float a = smoothstep(0.5, 0.0, r); a *= a;
        // 十字光芒
        float cross = (1.0 - smoothstep(0.0, 0.08, abs(d.x))) * (1.0 - smoothstep(0.0, 0.5, abs(d.y)))
                    + (1.0 - smoothstep(0.0, 0.08, abs(d.y))) * (1.0 - smoothstep(0.0, 0.5, abs(d.x)));
        gl_FragColor = vec4(vT, (a + cross * 0.18) * vA * uDim);
      }`,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // ---------- 彩虹渐变球 ----------
  const orbVert = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
  const orbFrag = `uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uTime; uniform float uSeed; uniform float uDim;
    varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){
      // 三段渐变:沿视空间 y 方向
      float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
      float band = 0.5 + 0.5 * sin(h * 3.14159 * 2.0 + uTime * 0.25 + uSeed);
      vec3 base = mix(uA, uB, smoothstep(0.0, 0.55, h));
      base = mix(base, uC, smoothstep(0.5, 1.0, h) * (0.6 + 0.4 * band));
      float fres = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
      float rim = pow(1.0 - max(dot(vN, vV), 0.0), 6.0);
      vec3 col = base * (0.75 + 0.5 * max(dot(vN, normalize(vec3(0.4, 0.8, 0.6))), 0.0));
      col += vec3(1.0, 0.95, 0.9) * fres * 0.35;
      col += mix(uB, uC, 0.5) * rim * 0.9;
      float alpha = smoothstep(0.0, 0.08, 1.0 - abs(dot(vN, vV))) ;
      gl_FragColor = vec4(col * 0.82 * uDim, 0.92);
    }`;
  const orbDefs = [
    { a: '#ffb36b', b: '#ff6aa2', c: '#7c6bff', r: 1.15, p: [1.9, 2.9, -1.6], depth: 0.9 },
    { a: '#7ff0d4', b: '#6a8dff', c: '#a96bff', r: 1.3, p: [4.6, 2.2, -6], depth: 0.5 },
    { a: '#ffd27a', b: '#ff8a5c', c: '#5aa7ff', r: 0.8, p: [-6.6, 1.4, -3], depth: 0.7 },
    { a: '#9ad8ff', b: '#4ea1ff', c: '#ff8fc0', r: 1.9, p: [5.6, -3.4, -9], depth: 0.35 },
    { a: '#c9b3ff', b: '#8b5cf6', c: '#3b2a8f', r: 0.7, p: [-5.2, -2.8, -4], depth: 0.6 },
  ];
  const orbs = orbDefs.map((d, i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: orbVert, fragmentShader: orbFrag,
      uniforms: { uA: { value: new THREE.Color(d.a) }, uB: { value: new THREE.Color(d.b) }, uC: { value: new THREE.Color(d.c) }, uTime: { value: 0 }, uSeed: { value: i * 1.7 }, uDim: { value: 1 } },
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(d.r, 64, 64), mat);
    m.position.set(...d.p); m.userData = { base: new THREE.Vector3(...d.p), depth: d.depth, seed: i * 2.3, r: d.r };
    scene.add(m);
    return m;
  });

  // ---------- 玻璃体 ----------
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfe8ff, transmission: 0.85, roughness: 0.05, metalness: 0, ior: 1.5, thickness: 1.4,
    transparent: true, opacity: 0.62, depthWrite: false,
    iridescence: 1.0, iridescenceIOR: 1.6, iridescenceThicknessRange: [160, 560],
    clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.2, specularIntensity: 1.4,
    attenuationColor: new THREE.Color('#9fb8ff'), attenuationDistance: 4,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 0.28, 1, 1, 1), glassMat);
  // 倒角:用 RoundedBox 近似 —— 通过多段细分 + 顶点收缩实现小圆角
  {
    const g = glass.geometry, p = g.attributes.position, eps = 0.045;
    const pos2 = p.array.slice();
    const hx = 0.85 - eps, hy = 1.2 - eps, hz = 0.14 - eps;
    for (let i = 0; i < p.count; i++) {
      const x = pos2[i * 3], y = pos2[i * 3 + 1], z = pos2[i * 3 + 2];
      const cx = Math.max(-hx, Math.min(hx, x)), cy = Math.max(-hy, Math.min(hy, y)), cz = Math.max(-hz, Math.min(hz, z));
      const dx = x - cx, dy = y - cy, dz = z - cz, l = Math.hypot(dx, dy, dz) || 1;
      p.setXYZ(i, cx + dx / l * eps, cy + dy / l * eps, cz + dz / l * eps);
    }
    g.computeVertexNormals();
  }
  glass.position.set(1.7, 1.9, 2.2); glass.scale.setScalar(0.86);
  glass.rotation.set(0.25, -0.6, 0.18);
  scene.add(glass);

  // ---------- 光束 ----------
  const beamMat = (c1, c2) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
      void main(){
        float x = vUv.x, y = vUv.y - 0.5;
        float core = exp(-y * y * 900.0);
        float glow = exp(-y * y * 40.0) * 0.55;
        float ends = smoothstep(0.0, 0.25, x) * smoothstep(1.0, 0.75, x);
        float pulse = 0.75 + 0.25 * sin(uTime * 0.8 + x * 6.0);
        vec3 col = mix(uC1, uC2, x) * glow + vec3(1.0) * core;
        float a = (core + glow) * ends * pulse * 0.9;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const beamA = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.4), beamMat('#ffb36b', '#7c6bff'));
  beamA.position.set(-3.4, 3.0, 1.5); beamA.rotation.z = -0.42; scene.add(beamA);
  const beamB = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.3), beamMat('#5eead4', '#4ea1ff'));
  beamB.position.set(5.2, -1.2, 0.5); beamB.rotation.z = -0.42; scene.add(beamB);

  // ---------- 交互 ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  const clock = new THREE.Clock();
  let running = true, raf = 0;

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!running) return;
    const t = clock.getElapsedTime();
    state.t = t;
    state.tx = lerp(state.tx, state.mx, 0.05);
    state.ty = lerp(state.ty, state.my, 0.05);

    starMat.uniforms.uTime.value = t;
    stars.rotation.y = t * 0.006 + state.tx * 0.03;
    stars.rotation.x = state.ty * 0.02;
    stars.position.y = state.scroll * 0.6;

    orbs.forEach(o => {
      const u = o.userData;
      o.material.uniforms.uTime.value = t;
      o.position.x = u.base.x + Math.sin(t * 0.3 + u.seed) * 0.35 + state.tx * 0.9 * u.depth;
      o.position.y = u.base.y + Math.cos(t * 0.22 + u.seed) * 0.4 - state.ty * 0.6 * u.depth + state.scroll * 2.2 * u.depth;
      o.rotation.y = t * 0.05 + u.seed;
    });

    glass.rotation.y = -0.6 + Math.sin(t * 0.25) * 0.25 + state.tx * 0.35;
    glass.rotation.x = 0.25 + Math.cos(t * 0.2) * 0.12 - state.ty * 0.3;
    glass.position.y = 1.9 + Math.sin(t * 0.5) * 0.18 - state.ty * 0.25 + state.scroll * 3.2;
    glass.position.x = 1.7 + state.tx * 0.6;

    beamA.material.uniforms.uTime.value = t; beamB.material.uniforms.uTime.value = t;
    beamA.position.y = 3.0 + Math.sin(t * 0.4) * 0.15 + state.scroll * 1.2;
    beamB.position.y = -1.2 + Math.cos(t * 0.35) * 0.15 + state.scroll * 0.8;

    camera.position.x = state.tx * 0.5;
    camera.position.y = -state.ty * 0.35;
    camera.lookAt(0, 0, 0);

    const dim = Math.max(0.3, 1 - state.scroll * 1.2);
    orbs.forEach(o => o.material.uniforms.uDim.value = dim);
    starMat.uniforms.uDim.value = Math.max(0.55, 1 - state.scroll * 0.6);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    starMat.uniforms.uPR.value = renderer.getPixelRatio();
  }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) clock.getDelta(); });

  if (reduced) {
    // 静态一帧
    state.t = 0; starMat.uniforms.uTime.value = 0; renderer.render(scene, camera);
    return { state, setReduced: () => {} };
  }
  frame();
  return { state };
}
