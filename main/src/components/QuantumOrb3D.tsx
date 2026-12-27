import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useTheme } from '../context/ThemeContext';

export interface QuantumOrb3DProps {
  /** Optional wrapper CSS classes for responsive sizing & placement. */
  className?: string;
  /** Visual scale multiplier for the sculpture assembly. Defaults to 1. */
  scale?: number;
}

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3(0, -0.18, 0);
const _rollAxis = new THREE.Vector3();
const _rollQuat = new THREE.Quaternion();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.72);
const _cursorWorld = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const info = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
  } catch {
    return true;
  }
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Swirled quantum glass marble shader supporting custom color pairs (aqua-cyan & violet-indigo)
const MARBLE_VERT = /* glsl */ `
  varying vec3 vObjPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vObjPos = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MARBLE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform float uPhaseOffset;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uBrightColor;
  varying vec3 vObjPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.35);

    vec3 p = vObjPos;
    float t = uTime * 0.9 + uPhaseOffset;

    vec3 q = p;
    q.x += 0.46 * sin(p.y * 3.8 + p.z * 2.9 + t);
    q.y += 0.44 * cos(p.z * 3.4 - p.x * 3.1 - t * 0.72);
    q.z += 0.39 * sin(p.x * 3.2 + p.y * 3.6 + t * 0.64);

    float s1 = sin(q.x * 4.1 + q.y * 3.2 - q.z * 2.5);
    float s2 = cos(q.z * 4.9 - q.x * 3.6 + q.y * 2.8);
    float band = smoothstep(-0.45, 0.75, s1) * 0.62 + smoothstep(-0.35, 0.85, s2) * 0.38;
    float vein = pow(clamp(1.0 - abs(s1 + 0.25 * s2), 0.0, 1.0), 4.0);

    vec3 specWhite = vec3(0.95, 0.99, 1.0);
    vec3 col = mix(uDeepColor, uMidColor, band);
    col = mix(col, uBrightColor, vein * (0.85 + 0.25 * uPulse));

    vec3 keyDir = normalize(vec3(0.38, 0.84, 0.62));
    vec3 H = normalize(keyDir + V);
    float specSharp = pow(clamp(dot(N, H), 0.0, 1.0), 76.0);
    float specSoft = pow(clamp(dot(N, H), 0.0, 1.0), 14.0);

    col += uBrightColor * fresnel * (0.78 + 0.28 * uPulse);
    col += specWhite * (specSharp * 1.25 + specSoft * 0.24);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Paired color + linear bump textures for the architectural stone/concrete well
function createConcreteMaps(isDark: boolean, size = 512): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const rand = seededRand(isDark ? 3109 : 7121);
    const cx = size / 2;
    const cy = size / 2;

    const grad = cCtx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.5);
    if (isDark) {
      grad.addColorStop(0, '#222836');
      grad.addColorStop(0.62, '#171d28');
      grad.addColorStop(0.88, '#0f131c');
      grad.addColorStop(1, '#080a10');
    } else {
      grad.addColorStop(0, '#b5b8be');
      grad.addColorStop(0.62, '#969aa0');
      grad.addColorStop(0.88, '#72767d');
      grad.addColorStop(1, '#52565c');
    }
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 64; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 56;
      const shade = isDark ? (rand() > 0.5 ? 255 : 0) : (rand() > 0.5 ? 245 : 40);
      const pg = cCtx.createRadialGradient(x, y, 0, x, y, r);
      pg.addColorStop(0, `rgba(${shade},${shade},${shade},${0.03 + rand() * 0.04})`);
      pg.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
      cCtx.fillStyle = pg;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bs = Math.round(92 + rand() * 72);
      const bg = bCtx.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, `rgba(${bs},${bs},${bs},0.28)`);
      bg.addColorStop(1, `rgba(128,128,128,0)`);
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    for (let i = 0; i < 3400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.5 + rand() * 1.75;
      const v = isDark
        ? Math.round(12 + rand() * 44)
        : Math.round(62 + rand() * 130);
      const a = 0.09 + rand() * 0.22;
      cCtx.fillStyle = `rgba(${v},${v},${v + (isDark ? 6 : 0)},${a})`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = Math.round(45 + rand() * 165);
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.32)`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

function createAnodizedShaftBump(width = 256, height = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = seededRand(8831);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y++) {
      const v = Math.round(108 + rand() * 40);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, width, 1);
    }
    for (let i = 0; i < 1100; i++) {
      const v = Math.round(92 + rand() * 72);
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(rand() * width, rand() * height, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.22, cx, cx, size * 0.5);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(size = 256, tint: 'cyan' | 'violet'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.06, cx, cx, size * 0.5);
    if (tint === 'cyan') {
      grad.addColorStop(0, 'rgba(103, 232, 249, 0.84)');
      grad.addColorStop(0.32, 'rgba(6, 182, 212, 0.38)');
      grad.addColorStop(0.66, 'rgba(8, 145, 178, 0.08)');
      grad.addColorStop(1, 'rgba(8, 145, 178, 0)');
    } else {
      grad.addColorStop(0, 'rgba(176, 128, 255, 0.84)');
      grad.addColorStop(0.32, 'rgba(124, 58, 237, 0.36)');
      grad.addColorStop(0.66, 'rgba(99, 102, 241, 0.08)');
      grad.addColorStop(1, 'rgba(99, 102, 241, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sphinx Entangled Pin-Wave Sculpture:
 * A turned concrete & dark-titanium acoustic basin containing 19 sleek CNC-machined
 * cylindrical matte-black pistons with gleaming beveled mirror-chrome caps arranged in a
 * staggered hexagonal lattice. Two phase-locked entangled glass marbles (Aqua-Cyan &
 * Quantum Violet) surf antipodal mirrored paths across the pin field, linked by a subtle
 * arching entanglement filament so every piston motion, glow, and click jump stays synchronized.
 */
export function QuantumOrb3D({ className = '', scale = 1 }: QuantumOrb3DProps) {
  const prefersReducedMotion = useReducedMotion();
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  const reducedMotionRef = useRef(Boolean(prefersReducedMotion));
  const scaleRef = useRef(scale);
  const clickWaveRef = useRef<{ active: number; x: number; z: number; time: number }>({
    active: 0,
    x: 0,
    z: 0,
    time: 0,
  });
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    reducedMotionRef.current = Boolean(prefersReducedMotion);
  }, [prefersReducedMotion]);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let width = container.clientWidth || 460;
    let height = container.clientHeight || 460;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
    camera.position.set(0, 2.25, 6.85);
    camera.lookAt(_lookAt);

    // Zero-dependency procedural studio reflection environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.03);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const isInitialDark = themeRef.current === 'dark';

    const hemi = new THREE.HemisphereLight(
      0xf4f8ff,
      isInitialDark ? 0x101726 : 0x6b7280,
      isInitialDark ? 1.18 : 1.38
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.55);
    keyLight.position.set(3.8, 6.5, 5.0);
    scene.add(keyLight);

    const coolRim = new THREE.DirectionalLight(0xc2dcff, 1.65);
    coolRim.position.set(-4.6, 3.6, 2.5);
    scene.add(coolRim);

    const backRim = new THREE.DirectionalLight(0xdbeafe, 1.45);
    backRim.position.set(0, 4.8, -5.0);
    scene.add(backRim);

    const disposables: Array<{ dispose: () => void }> = [];

    const rootGroup = new THREE.Group();
    rootGroup.scale.setScalar(scaleRef.current);
    rootGroup.position.set(0, 0.18, 0);
    scene.add(rootGroup);

    const FLOOR_Y = -0.95;
    const WELL_RADIUS = 1.96;
    const WELL_DEPTH = 0.22;
    const wellClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y);

    // ── 1. Sleek Turned Architectural Concrete Basin ──
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const concreteLight = createConcreteMaps(false);
    const concreteDark = createConcreteMaps(true);
    concreteLight.colorMap.anisotropy = maxAniso;
    concreteDark.colorMap.anisotropy = maxAniso;
    const contactShadowTex = createContactShadowTexture();
    disposables.push(
      concreteLight.colorMap,
      concreteLight.bumpMap,
      concreteDark.colorMap,
      concreteDark.bumpMap,
      contactShadowTex
    );

    const floorGeo = new THREE.CircleGeometry(WELL_RADIUS + 0.04, 96);
    const floorMat = new THREE.MeshStandardMaterial({
      map: isInitialDark ? concreteDark.colorMap : concreteLight.colorMap,
      bumpMap: isInitialDark ? concreteDark.bumpMap : concreteLight.bumpMap,
      bumpScale: 0.024,
      roughness: 0.92,
      metalness: 0.06,
    });
    const floorDisc = new THREE.Mesh(floorGeo, floorMat);
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = FLOOR_Y;
    rootGroup.add(floorDisc);
    disposables.push(floorGeo, floorMat);

    const rimGeo = new THREE.TorusGeometry(WELL_RADIUS + 0.045, 0.045, 32, 96);
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: isInitialDark ? 0x1c2333 : 0x5c616b,
      metalness: 0.82,
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.4,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = FLOOR_Y + 0.045;
    rootGroup.add(rimMesh);
    disposables.push(rimGeo, rimMat);

    const wellAoGeo = new THREE.RingGeometry(WELL_RADIUS - 0.24, WELL_RADIUS, 72);
    const wellAoMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: isInitialDark ? 0.54 : 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const wellAoMesh = new THREE.Mesh(wellAoGeo, wellAoMat);
    wellAoMesh.rotation.x = -Math.PI / 2;
    wellAoMesh.position.y = FLOOR_Y + 0.002;
    rootGroup.add(wellAoMesh);
    disposables.push(wellAoGeo, wellAoMat);

    // ── 2. 19 Precision Turned Matte-Black Cylinders with Mirror-Chrome Caps ──
    const PIN_R = 0.185;
    const PIN_HEIGHT = 2.0;
    const HEX_SPACING = 0.58;

    const shaftBump = createAnodizedShaftBump();
    shaftBump.anisotropy = maxAniso;
    disposables.push(shaftBump);

    const shaftGeo = new THREE.CylinderGeometry(PIN_R - 0.003, PIN_R - 0.003, PIN_HEIGHT, 32, 1, true);
    const shaftMat = new THREE.MeshPhysicalMaterial({
      color: isInitialDark ? 0x161922 : 0x191b20,
      bumpMap: shaftBump,
      bumpScale: 0.008,
      metalness: 0.34,
      roughness: 0.52,
      clearcoat: 0.22,
      clearcoatRoughness: 0.42,
      clippingPlanes: [wellClipPlane],
      envMapIntensity: 1.0,
    });

    const neckGeo = new THREE.CylinderGeometry(PIN_R - 0.001, PIN_R - 0.001, 0.032, 32);
    const neckMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4252,
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.85,
      clippingPlanes: [wellClipPlane],
      envMapIntensity: 1.45,
    });

    const capProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(PIN_R - 0.02, 0),
      new THREE.Vector2(PIN_R, -0.018),
      new THREE.Vector2(PIN_R - 0.002, -0.024),
    ];
    const capGeo = new THREE.LatheGeometry(capProfile, 32);
    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.99,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.85,
      clippingPlanes: [wellClipPlane],
    });

    const portGeo = new THREE.RingGeometry(PIN_R - 0.005, PIN_R + 0.036, 32);
    const portMat = new THREE.MeshStandardMaterial({
      color: isInitialDark ? 0x090b12 : 0x353942,
      metalness: 0.65,
      roughness: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const shadowGeo = new THREE.PlaneGeometry(PIN_R * 2.9, PIN_R * 2.9);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: isInitialDark ? 0.68 : 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    disposables.push(
      shaftGeo,
      shaftMat,
      neckGeo,
      neckMat,
      capGeo,
      capMat,
      portGeo,
      portMat,
      shadowGeo,
      shadowMat
    );

    const pinCoords: Array<{ x: number; z: number }> = [];
    for (let q = -2; q <= 2; q++) {
      const r1 = Math.max(-2, -q - 2);
      const r2 = Math.min(2, -q + 2);
      for (let r = r1; r <= r2; r++) {
        const x = HEX_SPACING * (q + r * 0.5);
        const z = HEX_SPACING * (r * (Math.sqrt(3) / 2));
        // Exclude the very center couple cylinders so the pin field is less crowded
        if (Math.hypot(x, z) < 0.35) continue;
        pinCoords.push({ x, z });
      }
    }

    const pins: Array<{ group: THREE.Group; x: number; z: number }> = [];
    for (const { x, z } of pinCoords) {
      const baseShadow = new THREE.Mesh(shadowGeo, shadowMat);
      baseShadow.rotation.x = -Math.PI / 2;
      baseShadow.position.set(x, FLOOR_Y + 0.004, z);
      rootGroup.add(baseShadow);

      const pGroup = new THREE.Group();
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.y = -PIN_HEIGHT / 2 - 0.024;
      const neck = new THREE.Mesh(neckGeo, neckMat);
      neck.position.y = -0.04;
      const cap = new THREE.Mesh(capGeo, capMat);
      pGroup.add(shaft, neck, cap);
      pGroup.position.set(x, 0, z);
      rootGroup.add(pGroup);

      pins.push({ group: pGroup, x, z });
    }

    // ── 3. Entangled Pair of Luminous Quantum Glass Marbles (Aqua-Cyan & Quantum Violet) ──
    const MARBLE_R = 0.21;
    const marbleGeo = new THREE.SphereGeometry(MARBLE_R, isSoftwareGl ? 36 : 64, isSoftwareGl ? 36 : 64);

    // Marble A: Deep Teal / Aqua-Cyan (distinct Sphinx palette)
    const marbleMatA = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPhaseOffset: { value: 0.0 },
        uDeepColor: { value: new THREE.Color(0.012, 0.24, 0.32) },
        uMidColor: { value: new THREE.Color(0.025, 0.72, 0.82) },
        uBrightColor: { value: new THREE.Color(0.42, 0.96, 1.0) },
      },
      vertexShader: MARBLE_VERT,
      fragmentShader: MARBLE_FRAG,
    });
    const marbleMeshA = new THREE.Mesh(marbleGeo, marbleMatA);
    rootGroup.add(marbleMeshA);

    const glowTexA = createGlowSpriteTexture(256, 'cyan');
    const glowMatA = new THREE.SpriteMaterial({
      map: glowTexA,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowSpriteA = new THREE.Sprite(glowMatA);
    glowSpriteA.scale.setScalar(MARBLE_R * 3.8);
    marbleMeshA.add(glowSpriteA);

    const lightA = new THREE.PointLight(0x06d6e8, 7.6, 3.8, 1.8);
    rootGroup.add(lightA);

    // Marble B: Quantum Violet-Indigo (anti-correlated entangled twin)
    const marbleMatB = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPhaseOffset: { value: 3.14159 },
        uDeepColor: { value: new THREE.Color(0.18, 0.05, 0.62) },
        uMidColor: { value: new THREE.Color(0.46, 0.22, 0.96) },
        uBrightColor: { value: new THREE.Color(0.76, 0.58, 1.0) },
      },
      vertexShader: MARBLE_VERT,
      fragmentShader: MARBLE_FRAG,
    });
    const marbleMeshB = new THREE.Mesh(marbleGeo, marbleMatB);
    rootGroup.add(marbleMeshB);

    const glowTexB = createGlowSpriteTexture(256, 'violet');
    const glowMatB = new THREE.SpriteMaterial({
      map: glowTexB,
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowSpriteB = new THREE.Sprite(glowMatB);
    glowSpriteB.scale.setScalar(MARBLE_R * 3.8);
    marbleMeshB.add(glowSpriteB);

    const lightB = new THREE.PointLight(0x8b5cf6, 7.4, 3.8, 1.8);
    rootGroup.add(lightB);

    disposables.push(
      marbleGeo,
      marbleMatA,
      glowTexA,
      glowMatA,
      marbleMatB,
      glowTexB,
      glowMatB
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointer = {
      x: 0,
      y: 0,
      sx: 0,
      sy: 0,
      active: false,
      hoverX: 0,
      hoverZ: 0,
      hoverStrength: 0,
    };

    const updatePointerHit = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      _ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      _raycaster.setFromCamera(_ndc, camera);
      if (_raycaster.ray.intersectPlane(_plane, _cursorWorld)) {
        pointer.hoverX = Math.max(-1.6, Math.min(1.6, _cursorWorld.x));
        pointer.hoverZ = Math.max(-1.6, Math.min(1.6, _cursorWorld.z));
      }
    };

    const onMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointer.x = (e.clientX / w) * 2 - 1;
      pointer.y = -(e.clientY / h) * 2 + 1;
      pointer.active = true;
      updatePointerHit(e.clientX, e.clientY);
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onClick = (e: MouseEvent) => {
      updatePointerHit(e.clientX, e.clientY);
      clickWaveRef.current = {
        active: 1.0,
        x: pointer.hoverX,
        z: pointer.hoverZ,
        time: 0,
      };
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    container.addEventListener('click', onClick);

    let frameId = 0;
    let disposed = false;
    let isTabHidden = document.hidden;
    let lastTime = performance.now();
    let elapsed = 0;
    let orbitPhase = 0.35;
    let prevDark = isInitialDark;

    // Non-intersecting dual-lobed orbital path; antipodal twin (-x, -z) is guaranteed >= 0.76 apart
    function getMarbleAXZ(t: number): [number, number] {
      const x = 1.15 * Math.cos(t);
      const z = 0.72 * Math.sin(t) + 0.34 * Math.sin(3 * t);
      return [x, z];
    }

    function evaluateWaveY(
      x: number,
      z: number,
      ax: number,
      az: number,
      bx: number,
      bz: number,
      timeSec: number,
      hoverStr: number,
      hx: number,
      hz: number,
      clickState: { active: number; x: number; z: number; time: number }
    ): number {
      const d2A = (x - ax) * (x - ax) + (z - az) * (z - az);
      const d2B = (x - bx) * (x - bx) + (z - bz) * (z - bz);
      // Twin phase-locked magnetic crests underneath both entangled marbles
      const liftA = 0.52 * Math.exp(-d2A / 0.34);
      const liftB = 0.52 * Math.exp(-d2B / 0.34);

      const swell =
        0.09 * Math.sin(x * 1.4 - z * 1.2 + timeSec * 2.1) +
        0.05 * Math.cos(Math.hypot(x, z) * 2.2 - timeSec * 2.6);

      const d2Cursor = (x - hx) * (x - hx) + (z - hz) * (z - hz);
      const cursorLift = hoverStr * 0.22 * Math.exp(-d2Cursor / 0.4);

      let shockwave = 0;
      if (clickState.active > 0.01) {
        const distClick = Math.hypot(x - clickState.x, z - clickState.z);
        const radius = clickState.time * 3.8;
        const ring = Math.exp(-Math.pow((distClick - radius) / 0.38, 2));
        shockwave = clickState.active * 0.42 * ring * Math.cos((distClick - radius) * 5.0);
      }

      return -0.22 + liftA + liftB + swell + cursorLift + shockwave;
    }

    function syncTheme(isDark: boolean) {
      if (isDark === prevDark) return;
      prevDark = isDark;
      floorMat.map = isDark ? concreteDark.colorMap : concreteLight.colorMap;
      floorMat.bumpMap = isDark ? concreteDark.bumpMap : concreteLight.bumpMap;
      floorMat.needsUpdate = true;
      rimMat.color.setHex(isDark ? 0x1c2333 : 0x5c616b);
      wellAoMat.opacity = isDark ? 0.54 : 0.3;
      portMat.color.setHex(isDark ? 0x090b12 : 0x353942);
      shadowMat.opacity = isDark ? 0.68 : 0.42;
      shaftMat.color.setHex(isDark ? 0x161922 : 0x191b20);
      hemi.groundColor.setHex(isDark ? 0x101726 : 0x6b7280);
      hemi.intensity = isDark ? 1.18 : 1.38;
    }

    function updateScene(dt: number) {
      elapsed += dt;
      syncTheme(themeRef.current === 'dark');

      const damp = 1 - Math.exp(-4.0 * dt);
      pointer.sx += ((pointer.active ? pointer.x : 0) - pointer.sx) * damp;
      pointer.sy += ((pointer.active ? pointer.y : 0) - pointer.sy) * damp;
      pointer.hoverStrength += ((pointer.active ? 1 : 0) - pointer.hoverStrength) * damp;

      const cw = clickWaveRef.current;
      if (cw.active > 0.005) {
        cw.time += dt;
        cw.active *= Math.exp(-1.9 * dt);
      } else {
        cw.active = 0;
      }

      const speedBoost = 1 + cw.active * 1.15;
      const prevPhase = orbitPhase;
      orbitPhase += dt * 1.48 * speedBoost;

      const [ax, az] = getMarbleAXZ(orbitPhase);
      const [prevAx, prevAz] = getMarbleAXZ(prevPhase);

      // Exact antipodal entangled twin (-ax, -az): opposite momentum & mirrored spin
      const bx = -ax;
      const bz = -az;

      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        p.group.position.y = evaluateWaveY(
          p.x,
          p.z,
          ax,
          az,
          bx,
          bz,
          elapsed,
          pointer.hoverStrength * 0.65,
          pointer.hoverX,
          pointer.hoverZ,
          cw
        );
      }

      const crestYA = evaluateWaveY(
        ax,
        az,
        ax,
        az,
        bx,
        bz,
        elapsed,
        pointer.hoverStrength * 0.65,
        pointer.hoverX,
        pointer.hoverZ,
        cw
      );
      const crestYB = evaluateWaveY(
        bx,
        bz,
        ax,
        az,
        bx,
        bz,
        elapsed,
        pointer.hoverStrength * 0.65,
        pointer.hoverX,
        pointer.hoverZ,
        cw
      );

      // Synchronized entangled quantum hop impulse on both marbles simultaneously
      const hop = cw.active * 0.28 * Math.abs(Math.sin(cw.time * 8.0));
      const ay = crestYA + MARBLE_R + 0.02 + hop;
      const by = crestYB + MARBLE_R + 0.02 + hop;

      const dxA = ax - prevAx;
      const dzA = az - prevAz;
      const stepDist = Math.hypot(dxA, dzA);
      if (stepDist > 1e-6) {
        _rollAxis.set(dzA, 0, -dxA).normalize();
        _rollQuat.setFromAxisAngle(_rollAxis, (stepDist / MARBLE_R) * 1.35);
        marbleMeshA.quaternion.premultiply(_rollQuat);

        // Entangled twin rolls in mirrored opposite direction (-dxA, -dzA)
        _rollAxis.set(-dzA, 0, dxA).normalize();
        _rollQuat.setFromAxisAngle(_rollAxis, (stepDist / MARBLE_R) * 1.35);
        marbleMeshB.quaternion.premultiply(_rollQuat);
      }

      marbleMeshA.position.set(ax, ay, az);
      lightA.position.set(ax, ay + 0.14, az + 0.08);
      lightA.intensity = 7.6 + cw.active * 4.0;
      marbleMatA.uniforms.uTime.value = elapsed;
      marbleMatA.uniforms.uPulse.value = cw.active;

      marbleMeshB.position.set(bx, by, bz);
      lightB.position.set(bx, by + 0.14, bz + 0.08);
      lightB.intensity = 7.4 + cw.active * 4.0;
      marbleMatB.uniforms.uTime.value = elapsed;
      marbleMatB.uniforms.uPulse.value = cw.active;



      rootGroup.scale.setScalar(scaleRef.current);
      rootGroup.rotation.y = 0.22 + Math.sin(elapsed * 0.42) * 0.05 + pointer.sx * 0.22;
      rootGroup.rotation.x = pointer.sy * 0.09;

      _camTarget.set(pointer.sx * 0.28, 2.25 + pointer.sy * 0.18, 6.85);
      camera.position.lerp(_camTarget, damp);
      camera.lookAt(_lookAt);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed || isTabHidden) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed || isTabHidden) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!reducedMotionRef.current) {
        updateScene(dt);
      } else {
        syncTheme(themeRef.current === 'dark');
      }
      renderer.render(scene, camera);

      if (reducedMotionRef.current) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
      } else if (!disposed) {
        lastTime = performance.now();
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    updateScene(0.016);
    renderer.render(scene, camera);
    if (!reducedMotionRef.current && !isTabHidden) {
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    const handleResize = () => {
      if (disposed || !container) return;
      width = container.clientWidth || 320;
      height = container.clientHeight || 320;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      if (reducedMotionRef.current || isTabHidden) {
        renderer.render(scene, camera);
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('click', onClick);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      for (const d of disposables) d.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`relative select-none cursor-pointer ${className}`}
      title="Sphinx Quantum Entanglement Matrix — move cursor or click to pulse"
      aria-hidden="true"
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
}
