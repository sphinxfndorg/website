import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useTheme } from '../../context/ThemeContext';
import {
  buildNaturalLeafGeometry,
  buildSingleElectricTree,
  createCircuitFloorTexture,
  createGlowSpriteTexture,
  createLeafVeinTexture,
  populateLightningArcs,
  seededRand,
} from './treeGeometry';

export interface SphincsTree3DProps {
  /** Optional wrapper CSS classes for responsive sizing & placement. */
  className?: string;
  /** When true, fixes the canvas across the viewport so the tree follows page scroll and grows larger toward the bottom. */
  followScroll?: boolean;
}

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3(0, 1.95, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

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

// Shared wind displacement function so twigs and stem-anchored leaves sway TOGETHER seamlessly
const WIND_CHUNK = /* glsl */ `
  vec3 applyTreeWind(vec3 worldP, float progress, float time, float strength, float dirX, float dirZ) {
    float flexMask = smoothstep(0.28, 0.98, progress);
    float gust = sin(time * 1.15 + worldP.x * 0.52 + worldP.z * 0.45) * 0.55
               + sin(time * 2.15 + worldP.y * 0.85) * 0.22;
    vec3 outP = worldP;
    outP.x += gust * 0.14 * flexMask * dirX * strength;
    outP.z += (gust * 0.14 * dirZ + cos(time * 1.05 + worldP.x * 0.4) * 0.04) * flexMask * strength;
    outP.y += sin(time * 1.6 + worldP.x * 0.7) * 0.025 * flexMask * strength;
    return outP;
  }
`;

const CORE_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindDirX;
  uniform float uWindDirZ;
  varying vec3 vNormal;
  varying float vProgress;
  ${WIND_CHUNK}
  void main() {
    vProgress = aProgress;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldP = modelMatrix * vec4(position, 1.0);
    worldP.xyz = applyTreeWind(worldP.xyz, aProgress, uTime, uWindStrength, uWindDirX, uWindDirZ);
    gl_Position = projectionMatrix * viewMatrix * worldP;
  }
`;

const CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIsDark;
  varying vec3 vNormal;
  varying float vProgress;
  void main() {
    float rim = pow(1.0 - abs(vNormal.z), 2.4);
    vec3 darkBody = vec3(0.02, 0.05, 0.13);
    vec3 darkRim = vec3(0.08, 0.62, 0.92);
    vec3 lightBody = vec3(0.08, 0.14, 0.24);
    vec3 lightRim = vec3(0.04, 0.48, 0.68);
    vec3 col = mix(mix(lightBody, darkBody, uIsDark), mix(lightRim, darkRim, uIsDark), rim * 0.85);
    gl_FragColor = vec4(col, 0.94);
  }
`;

const FILAMENT_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  attribute float aWarmth;
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindDirX;
  uniform float uWindDirZ;
  varying float vProgress;
  varying float vWarmth;
  varying vec3 vNormal;
  ${WIND_CHUNK}
  void main() {
    vProgress = aProgress;
    vWarmth = aWarmth;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldP = modelMatrix * vec4(position, 1.0);
    worldP.xyz = applyTreeWind(worldP.xyz, aProgress, uTime, uWindStrength, uWindDirX, uWindDirZ);
    gl_Position = projectionMatrix * viewMatrix * worldP;
  }
`;

const FILAMENT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform float uIsDark;
  varying float vProgress;
  varying float vWarmth;
  varying vec3 vNormal;

  void main() {
    // Traveling electric current packets climbing from root circuits (0) to twigs (1)
    float flowA = fract(vProgress * 2.0 - uTime * 0.38);
    float pulseA = smoothstep(0.68, 0.96, flowA) * smoothstep(1.0, 0.96, flowA);

    float flowB = fract(vProgress * 3.5 - uTime * 0.62 + vWarmth * 0.45);
    float pulseB = smoothstep(0.76, 0.96, flowB) * smoothstep(1.0, 0.96, flowB);

    float surgeWave = exp(-pow((vProgress - fract(uSurge * 1.15)) * 7.5, 2.0)) * step(0.01, uSurge);

    // Reference palette: electric ice-cyan ribbons intertwined with delicate warm coral-amber inner veins
    vec3 darkCool = vec3(0.08, 0.68, 0.98);
    vec3 darkIce = vec3(0.68, 0.95, 1.0);
    vec3 darkWarm = vec3(1.0, 0.62, 0.40);

    vec3 lightCool = vec3(0.02, 0.42, 0.68);
    vec3 lightIce = vec3(0.04, 0.68, 0.88);
    vec3 lightWarm = vec3(0.84, 0.36, 0.14);

    vec3 coolCol = mix(lightCool, darkCool, uIsDark);
    vec3 iceCol = mix(lightIce, darkIce, uIsDark);
    vec3 warmCol = mix(lightWarm, darkWarm, uIsDark);

    float fresnel = pow(1.0 - abs(vNormal.z), 1.6);
    vec3 baseCol = mix(coolCol, warmCol, vWarmth);
    baseCol = mix(baseCol, iceCol, clamp(0.28 + fresnel * 0.38 + pulseA * 0.62, 0.0, 1.0));
    baseCol += iceCol * (pulseB * 0.45 + surgeWave * 1.25);

    gl_FragColor = vec4(baseCol, 0.96);
  }
`;

const LEAF_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aWarmth;
  attribute float aProgress;
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uWindDirX;
  uniform float uWindDirZ;
  uniform float uSurge;

  varying vec2 vUv;
  varying float vWarmth;
  varying float vPulse;
  varying float vShimmer;
  ${WIND_CHUNK}

  void main() {
    vUv = uv;
    vWarmth = aWarmth;

    // 1. Displace leaf tip relative to its stem pivot (0,0,0) so leaf ALWAYS stays attached to its twig!
    vec3 localPos = position;
    float tipFlex = smoothstep(0.04, 1.0, uv.y);
    float breeze = sin(uTime * 2.1 + aPhase + uv.y * 1.6) * 0.048
                 + sin(uTime * 4.4 + aPhase * 2.3) * 0.022;
    localPos.x += breeze * tipFlex * uWindStrength * 1.15;
    localPos.z += cos(uTime * 2.6 + aPhase * 1.7 + uv.y * 2.0) * 0.055 * tipFlex * uWindStrength;

    // 2. Transform into world space and apply the EXACT SAME twig wind sway at anchor (aProgress)
    vec4 anchorWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 swayedAnchor = applyTreeWind(anchorWorld.xyz, aProgress, uTime, uWindStrength, uWindDirX, uWindDirZ);
    vec4 leafWorld = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
    leafWorld.xyz += (swayedAnchor - anchorWorld.xyz);

    float wave = fract(aProgress * 2.0 - uTime * 0.38 + aPhase * 0.05);
    float spark = smoothstep(0.72, 0.96, wave) * smoothstep(1.0, 0.96, wave);
    float surge = exp(-pow((aProgress - fract(uSurge * 1.15)) * 6.5, 2.0)) * step(0.01, uSurge);

    vPulse = clamp(spark * 0.9 + surge * 1.35, 0.0, 1.8);
    vShimmer = 0.5 + 0.5 * sin(uTime * 2.4 + aPhase);

    gl_Position = projectionMatrix * viewMatrix * leafWorld;
  }
`;

const LEAF_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uLeafMap;
  uniform float uIsDark;
  varying vec2 vUv;
  varying float vWarmth;
  varying float vPulse;
  varying float vShimmer;

  void main() {
    vec4 tex = texture2D(uLeafMap, vUv);
    if (tex.a < 0.22) discard;

    // Reference palette: crisp luminous cyan-aqua botanical leaves with subtle ice-blue & warm tip glow
    vec3 darkTint = mix(vec3(0.28, 0.90, 1.0), vec3(0.68, 0.95, 1.0), 0.35 + 0.3 * vShimmer);
    darkTint = mix(darkTint, vec3(1.0, 0.78, 0.56), vWarmth * 0.28);

    vec3 lightTint = mix(vec3(0.02, 0.56, 0.76), vec3(0.08, 0.74, 0.88), 0.35 + 0.3 * vShimmer);
    lightTint = mix(lightTint, vec3(0.82, 0.42, 0.22), vWarmth * 0.22);

    vec3 tint = mix(lightTint, darkTint, uIsDark);
    vec3 col = tex.rgb * tint * (0.82 + 0.22 * vShimmer);
    col += mix(vec3(0.06, 0.78, 0.95), vec3(0.65, 0.97, 1.0), uIsDark) * vPulse * 0.55;

    gl_FragColor = vec4(col, tex.a * (0.90 + 0.08 * uIsDark));
  }
`;

export function SphincsTree3D({ className = '', followScroll = false }: SphincsTree3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  const reducedMotion = useReducedMotion();
  const reducedMotionRef = useRef(Boolean(reducedMotion));

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    reducedMotionRef.current = Boolean(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let width = container.clientWidth || (followScroll ? window.innerWidth : 560);
    let height = container.clientHeight || (followScroll ? window.innerHeight : 560);

    // 100% transparent WebGL canvas — premultipliedAlpha matches Three.js NormalBlending
    // so glowing traces and leaves blend seamlessly onto the grid with zero dark fringe
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = null;

    // Generous framing margin so long cascading roots, branches, leaves, and PCB traces fit cleanly
    const baseCamDist = followScroll ? 13.6 : 13.8;
    const baseCamY = followScroll ? 2.65 : 2.65;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(0.0, baseCamY, baseCamDist);
    camera.lookAt(_lookAt);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // ── 1. Feathered Transparent PCB Circuit Base (zero visible box or hard edge) ──
    const circuitGeo = new THREE.PlaneGeometry(7.8, 7.8, 1, 1);
    circuitGeo.rotateX(-Math.PI / 2);
    const circuitTex = createCircuitFloorTexture(maxAniso);
    const circuitMat = new THREE.MeshBasicMaterial({
      map: circuitTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const circuitMesh = new THREE.Mesh(circuitGeo, circuitMat);
    circuitMesh.position.y = 0.01;
    scene.add(circuitMesh);
    disposables.push(circuitGeo, circuitTex, circuitMat);

    // ── 2. Single Iconic Electric SPHINCS+ Tree ──
    const treeData = buildSingleElectricTree(7331, isSoftwareGl);
    const treeGroup = new THREE.Group();
    treeGroup.scale.setScalar(followScroll ? 0.54 : 0.54);
    scene.add(treeGroup);

    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uWindDirX: { value: 0.85 },
        uWindDirZ: { value: 0.52 },
        uIsDark: { value: 1 },
      },
      vertexShader: CORE_VERTEX_SHADER,
      fragmentShader: CORE_FRAGMENT_SHADER,
      transparent: true,
    });
    const coreMesh = new THREE.Mesh(treeData.coreGeo, coreMat);
    treeGroup.add(coreMesh);

    const filamentMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uWindDirX: { value: 0.85 },
        uWindDirZ: { value: 0.52 },
        uSurge: { value: 0 },
        uIsDark: { value: 1 },
      },
      vertexShader: FILAMENT_VERTEX_SHADER,
      fragmentShader: FILAMENT_FRAGMENT_SHADER,
      transparent: true,
    });
    const filamentMesh = new THREE.Mesh(treeData.filamentGeo, filamentMat);
    treeGroup.add(filamentMesh);
    disposables.push(treeData.coreGeo, treeData.filamentGeo, coreMat, filamentMat);

    // ── 3. Stem-Anchored Natural Botanical Leaves (100% attached to twigs, swaying in sync!) ──
    const leafGeo = buildNaturalLeafGeometry();
    const leafTex = createLeafVeinTexture(maxAniso);
    const leafCount = treeData.leafAnchors.length;
    const leafPhases = new Float32Array(leafCount);
    const leafWarmths = new Float32Array(leafCount);
    const leafProgress = new Float32Array(leafCount);

    const leafMat = new THREE.ShaderMaterial({
      uniforms: {
        uLeafMap: { value: leafTex },
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uWindDirX: { value: 0.85 },
        uWindDirZ: { value: 0.52 },
        uSurge: { value: 0 },
        uIsDark: { value: 1 },
      },
      vertexShader: LEAF_VERTEX_SHADER,
      fragmentShader: LEAF_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafInst.frustumCulled = false;
    const lRand = seededRand(4207);

    for (let i = 0; i < leafCount; i++) {
      const anchor = treeData.leafAnchors[i];
      _dummy.position.copy(anchor.position);
      _quat.setFromUnitVectors(_up, anchor.direction);
      _rollQuat.setFromAxisAngle(anchor.direction, (lRand() - 0.5) * 1.15);
      _quat.premultiply(_rollQuat);
      _dummy.quaternion.copy(_quat);
      const s = anchor.scale * (0.92 + lRand() * 0.24);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      leafInst.setMatrixAt(i, _dummy.matrix);

      leafPhases[i] = lRand() * 6.2831;
      leafWarmths[i] = anchor.warmth;
      leafProgress[i] = anchor.progress;
    }
    leafGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(leafPhases, 1));
    leafGeo.setAttribute('aWarmth', new THREE.InstancedBufferAttribute(leafWarmths, 1));
    leafGeo.setAttribute('aProgress', new THREE.InstancedBufferAttribute(leafProgress, 1));
    leafInst.instanceMatrix.needsUpdate = true;
    treeGroup.add(leafInst);
    disposables.push(leafGeo, leafTex, leafMat);

    // ── 4. Subtle Electrical Discharge Arcs Between Outer Twig Tips ──
    const arcCount = isSoftwareGl ? 4 : 7;
    const segmentsPerArc = 5;
    const arcPositions = new Float32Array(arcCount * segmentsPerArc * 2 * 3);
    populateLightningArcs(arcPositions, treeData.twigTips, arcCount, segmentsPerArc, 1);

    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
    });
    const arcLines = new THREE.LineSegments(arcGeo, arcMat);
    treeGroup.add(arcLines);
    disposables.push(arcGeo, arcMat);

    // ── 5. Soft Radial Electric Motes (Strictly inside tree canopy — zero box clipping) ──
    const glowTex = createGlowSpriteTexture();
    const moteCount = isSoftwareGl ? 28 : 56;
    const motePos = new Float32Array(moteCount * 3);
    const moteColors = new Float32Array(moteCount * 3);
    const moteMeta = new Float32Array(moteCount * 3);
    const mRand = seededRand(31415);
    for (let i = 0; i < moteCount; i++) {
      const ang = mRand() * Math.PI * 2;
      const rad = 0.4 + mRand() * 2.15;
      motePos[i * 3] = Math.cos(ang) * rad;
      motePos[i * 3 + 1] = 1.0 + mRand() * 3.2;
      motePos[i * 3 + 2] = Math.sin(ang) * rad * 0.8;

      if (mRand() < 0.78) _color.setHex(0x67e8f9);
      else _color.setHex(0xfdba74);
      moteColors[i * 3] = _color.r;
      moteColors[i * 3 + 1] = _color.g;
      moteColors[i * 3 + 2] = _color.b;

      moteMeta[i * 3] = 0.18 + mRand() * 0.32;
      moteMeta[i * 3 + 1] = mRand() * Math.PI * 2;
      moteMeta[i * 3 + 2] = rad;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.13,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);
    disposables.push(glowTex, moteGeo, moteMat);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ── Interaction & Scroll State ──
    let targetYaw = 0;
    let targetPitch = 0;
    let smoothYaw = 0;
    let smoothPitch = 0;
    let darkBlend = themeRef.current === 'dark' ? 1 : 0;
    let surgeProgress = 0;
    let scrollPulseBoost = 0;
    let elapsed = 0;
    let lastArcRefresh = 0;
    let frameId = 0;
    let disposed = false;
    let isTabHidden = document.hidden;
    let lastTime = performance.now();

    const readScrollProgress = () => {
      if (!followScroll) return 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    };
    let targetScroll = readScrollProgress();
    let smoothScroll = targetScroll;

    const onScroll = () => {
      if (!followScroll) return;
      targetScroll = readScrollProgress();
      if (reducedMotionRef.current && !disposed) {
        smoothScroll = targetScroll;
        applyScrollTransform(smoothScroll);
        renderer.render(scene, camera);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1.6, 1.6);
      const ny = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1.6, 1.6);
      targetYaw = nx * (followScroll ? 0.28 : 0.42);
      targetPitch = -ny * (followScroll ? 0.14 : 0.18);
    };
    const onPointerLeave = () => {
      targetYaw = 0;
      targetPitch = 0;
    };
    const onContainerClick = () => {
      surgeProgress = 0.02;
    };
    const onBackgroundClick = (e: MouseEvent) => {
      if (!followScroll) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, summary, [role="button"], [role="link"]')) {
        return;
      }
      surgeProgress = 0.02;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    if (followScroll) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('click', onBackgroundClick);
    } else {
      container.addEventListener('click', onContainerClick);
    }

    function applyScrollTransform(s: number) {
      if (!container) return;
      if (!followScroll) {
        treeGroup.position.set(0, 0.35, 0);
        circuitMesh.position.set(0, 0.35, 0);
        motes.position.set(0, 0.35, 0);
        container.style.opacity = '1';
        return;
      }

      // Compute horizontal hero-right alignment on desktop so the tree sits cleanly beside the hero headline at scroll=0
      const aspect = width / Math.max(1, height);
      const visHalfW = baseCamDist * Math.tan(THREE.MathUtils.degToRad(38 * 0.5)) * aspect;
      const heroColFrac = THREE.MathUtils.clamp((Math.min(width, 1280) * 0.245) / Math.max(1, width * 0.5), 0.14, 0.35);
      const desktopWeight = THREE.MathUtils.smoothstep(width, 960, 1200);
      const heroOffsetX = visHalfW * heroColFrac * desktopWeight;

      const centerBlend = THREE.MathUtils.smoothstep(s, 0.0, 0.24);
      const posX = THREE.MathUtils.lerp(heroOffsetX, 0, centerBlend);

      // Grow continuously larger from hero (0.54x) all the way to the bottom of the page (1.78x!)
      const scaleCurve = Math.pow(s, 0.88);
      const treeScale = THREE.MathUtils.lerp(0.54, 1.78, scaleCurve);
      const circuitScale = THREE.MathUtils.lerp(0.84, 1.25, s);
      const moteScale = THREE.MathUtils.lerp(0.84, 1.80, s);

      // Dive UP into the lush canopy of leaves as we scroll down so the roots descend cleanly
      // beneath the bottom edge of the viewport while the grand wide crown fills the view.
      const posY = THREE.MathUtils.lerp(0.22, -6.65, Math.pow(s, 0.85));
      const motePosY = THREE.MathUtils.lerp(0.28, -2.95, s);

      treeGroup.position.set(posX, posY, 0);
      treeGroup.scale.setScalar(treeScale);
      circuitMesh.position.set(posX, posY + 0.01, 0);
      circuitMesh.scale.setScalar(circuitScale);
      motes.position.set(posX, motePosY, 0);
      motes.scale.setScalar(moteScale);

      // Smoothly recede the floor PCB circuit glow as the camera rises into the leaves
      const isDark = themeRef.current === 'dark';
      circuitMat.opacity = (isDark ? 0.92 : 0.72) * (1 - THREE.MathUtils.smoothstep(s, 0.05, 0.35));

      // Smooth CSS layer opacity (prevents internal tube X-ray overlap while keeping scrolled text effortless to read)
      const heroAlpha = desktopWeight > 0.5 ? (isDark ? 1.0 : 0.95) : (isDark ? 0.52 : 0.36);
      const scrollAlpha = isDark ? 0.62 : 0.42;
      const targetOpacity = THREE.MathUtils.lerp(heroAlpha, scrollAlpha, THREE.MathUtils.smoothstep(s, 0.02, 0.28));
      container.style.opacity = targetOpacity.toFixed(3);
    }

    function syncTheme(isDark: boolean, lerpAmt = 1) {
      const target = isDark ? 1 : 0;
      darkBlend += (target - darkBlend) * lerpAmt;
      coreMat.uniforms.uIsDark.value = darkBlend;
      filamentMat.uniforms.uIsDark.value = darkBlend;
      leafMat.uniforms.uIsDark.value = darkBlend;
      circuitMat.opacity = isDark ? 0.92 : 0.72;
      moteMat.opacity = isDark ? 0.78 : 0.52;
    }

    function updateScene(dt: number) {
      elapsed += dt;
      syncTheme(themeRef.current === 'dark', 1 - Math.exp(-6 * dt));

      // Smoothly damp scroll progress & boost electric pulse flow while scrolling
      if (followScroll) {
        const scrollDamp = 1 - Math.exp(-5.0 * dt);
        const prevScroll = smoothScroll;
        smoothScroll += (targetScroll - smoothScroll) * scrollDamp;
        const vel = Math.abs(smoothScroll - prevScroll) / Math.max(0.001, dt);
        scrollPulseBoost += (THREE.MathUtils.clamp(vel * 0.45, 0, 0.55) - scrollPulseBoost) * (1 - Math.exp(-6 * dt));
      }
      applyScrollTransform(smoothScroll);

      if (surgeProgress > 0) {
        surgeProgress += dt * 0.92;
        if (surgeProgress >= 1.0) surgeProgress = 0;
      }

      const activeSurge = Math.max(surgeProgress, scrollPulseBoost);
      const windGust = 1.0 + Math.sin(elapsed * 0.72) * 0.34 + Math.sin(elapsed * 1.5) * 0.15 + activeSurge * 0.75;
      const windDirX = Math.cos(0.28 + smoothYaw * 0.45);
      const windDirZ = Math.sin(0.28 + smoothYaw * 0.45);

      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uWindStrength.value = windGust;
      coreMat.uniforms.uWindDirX.value = windDirX;
      coreMat.uniforms.uWindDirZ.value = windDirZ;

      filamentMat.uniforms.uTime.value = elapsed;
      filamentMat.uniforms.uWindStrength.value = windGust;
      filamentMat.uniforms.uWindDirX.value = windDirX;
      filamentMat.uniforms.uWindDirZ.value = windDirZ;
      filamentMat.uniforms.uSurge.value = activeSurge;

      leafMat.uniforms.uTime.value = elapsed;
      leafMat.uniforms.uWindStrength.value = windGust;
      leafMat.uniforms.uWindDirX.value = windDirX;
      leafMat.uniforms.uWindDirZ.value = windDirZ;
      leafMat.uniforms.uSurge.value = activeSurge;

      // Subtle intermittent electric arcs between twig tips
      const arcInterval = activeSurge > 0.15 ? 0.09 : 0.38;
      if (elapsed - lastArcRefresh > arcInterval) {
        lastArcRefresh = elapsed;
        populateLightningArcs(arcPositions, treeData.twigTips, arcCount, segmentsPerArc, elapsed);
        (arcGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      }
      const flicker = 0.18 + 0.48 * Math.pow(Math.max(0, Math.sin(elapsed * 8.8 + Math.sin(elapsed * 2.7) * 3.8)), 3.6);
      arcMat.opacity = Math.min(0.95, flicker + activeSurge * 0.75);
      arcMat.color.setHex(
        surgeProgress > 0.18
          ? 0xf0f9ff
          : themeRef.current === 'dark'
            ? 0x7dd3fc
            : 0x0284c7,
      );

      // Gentle circular canopy motes (stay well within canopy radius)
      const mAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const sp = moteMeta[i * 3];
        const ph = moteMeta[i * 3 + 1];
        const rad = moteMeta[i * 3 + 2];
        const ang = ph + elapsed * sp * 0.38;
        motePos[i * 3] = Math.cos(ang) * rad;
        motePos[i * 3 + 1] += Math.sin(elapsed * 1.1 + ph) * dt * 0.14;
        motePos[i * 3 + 2] = Math.sin(ang) * rad * 0.8;
        if (motePos[i * 3 + 1] > 4.25) motePos[i * 3 + 1] = 1.05;
        if (motePos[i * 3 + 1] < 0.95) motePos[i * 3 + 1] = 4.15;
      }
      mAttr.needsUpdate = true;

      // Smooth camera parallax + scroll-linked gentle 3D rotation
      const damp = 1 - Math.exp(-3.8 * dt);
      smoothYaw += (targetYaw - smoothYaw) * damp;
      smoothPitch += (targetPitch - smoothPitch) * damp;

      const orbitYaw = Math.sin(elapsed * 0.16) * 0.22 + smoothYaw + (followScroll ? smoothScroll * 0.72 : 0);
      if (followScroll) {
        // Rotate the tree itself gently so hero offset X remains aligned straight across the viewport
        treeGroup.rotation.y = orbitYaw;
        circuitMesh.rotation.y = orbitYaw * 0.35;
        motes.rotation.y = orbitYaw * 0.65;
        _camTarget.set(
          smoothYaw * 0.65,
          THREE.MathUtils.clamp(baseCamY + smoothPitch * 1.45 + Math.cos(elapsed * 0.22) * 0.08, 1.55, 4.45),
          baseCamDist,
        );
      } else {
        treeGroup.rotation.y = 0;
        circuitMesh.rotation.y = 0;
        motes.rotation.y = 0;
        _camTarget.set(
          Math.sin(orbitYaw) * baseCamDist,
          THREE.MathUtils.clamp(baseCamY + smoothPitch * 1.85 + Math.cos(elapsed * 0.22) * 0.09, 1.75, 4.95),
          Math.cos(orbitYaw) * baseCamDist,
        );
      }
      camera.position.lerp(_camTarget, 1 - Math.exp(-4.5 * dt));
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
        syncTheme(themeRef.current === 'dark', 1);
        applyScrollTransform(smoothScroll);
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

    syncTheme(themeRef.current === 'dark', 1);
    applyScrollTransform(smoothScroll);
    updateScene(0.016);
    renderer.render(scene, camera);
    if (!reducedMotionRef.current && !isTabHidden) {
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    const handleResize = () => {
      if (disposed || !container) return;
      width = container.clientWidth || (followScroll ? window.innerWidth : 320);
      height = container.clientHeight || (followScroll ? window.innerHeight : 320);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      applyScrollTransform(smoothScroll);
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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      if (followScroll) {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('click', onBackgroundClick);
      } else {
        container.removeEventListener('click', onContainerClick);
      }
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      for (const d of disposables) d.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [followScroll]);

  if (followScroll) {
    return (
      <div
        className={`fixed inset-0 z-0 pointer-events-none select-none bg-protocol-grid ${className}`}
        aria-hidden="true"
      >
        <div ref={mountRef} className="w-full h-full" />
      </div>
    );
  }

  return (
    <div
      className={`relative select-none cursor-pointer ${className}`}
      title="SPHINCS+ Cryptographic Tree — move cursor to tilt, click to discharge electric hash surge"
      aria-hidden="true"
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
}
