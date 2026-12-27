import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { useTheme } from '../context/ThemeContext';

const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3(0.4, 0, 0);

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

function hashRoute(route: string): number {
  let h = 2166136261;
  for (let i = 0; i < route.length; i++) {
    h ^= route.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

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

// Sculpted solid obsidian/porcelain quantum marble with flowing liquid-silk ribbons,
// crisp dual studio softbox reflections, and integrated grazing edge sheen.
const MARBLE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIsDark;
  uniform float uPulse;
  varying vec3 vObjPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  float ridge(float v, float power) {
    return pow(clamp(1.0 - abs(v), 0.0, 1.0), power);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.0);

    // 3D object-space coordinates rotated slightly over time for living marble swirl
    vec3 p = vObjPos;
    float t = uTime * 0.42;

    // Smooth domain warping for liquid magnetic ribbons wrapping seamlessly around the sphere
    vec3 q = p;
    q.x += 0.34 * sin(p.y * 3.1 + p.z * 2.4 + t);
    q.y += 0.32 * cos(p.z * 2.8 - p.x * 2.2 - t * 0.85);
    q.z += 0.30 * sin(p.x * 2.9 + p.y * 2.6 + t * 0.72);

    vec3 w = q;
    w.x += 0.22 * sin(q.z * 4.6 - q.y * 3.8 + t * 1.15);
    w.y += 0.20 * cos(q.x * 4.2 + q.z * 3.6 - t * 0.92);

    // Primary luminous flowing bands + fine secondary silk threads
    float fieldA = sin(w.x * 3.4 + w.y * 2.6 + w.z * 1.9 + t * 0.6);
    float fieldB = cos(w.y * 4.1 - w.z * 3.2 + w.x * 2.3 - t * 0.55);
    float fieldC = sin(w.z * 5.2 + w.x * 3.1 - w.y * 2.8 + t * 0.8);

    float bandSoft = smoothstep(-0.35, 0.85, fieldA) * 0.55 + smoothstep(-0.2, 0.9, fieldB) * 0.45;
    float ribbonA = ridge(fieldA, 5.5);
    float ribbonB = ridge(fieldB, 7.5);
    float fineSilk = ridge(fieldC, 12.0);

    // Studio lighting directions (crisp key + cool rim + subtle bottom bounce)
    vec3 keyDir = normalize(vec3(0.55, 0.72, 0.68));
    vec3 fillDir = normalize(vec3(-0.75, 0.22, -0.35));
    vec3 backDir = normalize(vec3(0.25, -0.78, 0.32));

    float keyDiff = clamp(dot(N, keyDir), 0.0, 1.0);
    float fillDiff = clamp(dot(N, fillDir), 0.0, 1.0);
    float backDiff = clamp(dot(N, backDir), 0.0, 1.0);

    vec3 H1 = normalize(keyDir + V);
    float specSharp = pow(clamp(dot(N, H1), 0.0, 1.0), 92.0);
    float specBroad = pow(clamp(dot(N, H1), 0.0, 1.0), 18.0);

    vec3 H2 = normalize(normalize(vec3(-0.68, 0.58, 0.55)) + V);
    float specSide = pow(clamp(dot(N, H2), 0.0, 1.0), 64.0);

    // Dark theme palette: sculpted obsidian glass marble with cyan, sapphire & violet silk veins
    vec3 dBase = vec3(0.024, 0.036, 0.075);
    vec3 dMid = vec3(0.065, 0.145, 0.32);
    vec3 dCyan = vec3(0.14, 0.83, 0.94);
    vec3 dIndigo = vec3(0.45, 0.36, 0.96);
    vec3 dSpec = vec3(0.92, 0.97, 1.0);

    vec3 dCol = mix(dBase, dMid, bandSoft * (0.45 + 0.55 * keyDiff));
    dCol += dIndigo * ribbonB * (0.55 + 0.45 * (1.0 - ndv));
    dCol += dCyan * ribbonA * (0.72 + 0.35 * uPulse);
    dCol += dSpec * fineSilk * 0.42;
    dCol += vec3(0.08, 0.25, 0.48) * fillDiff * 0.45;
    dCol += vec3(0.28, 0.18, 0.55) * backDiff * 0.28;
    dCol += mix(dIndigo, dCyan, clamp(N.y * 0.5 + 0.5, 0.0, 1.0)) * fresnel * 0.95;
    dCol += dSpec * (specSharp * 1.15 + specBroad * 0.16 + specSide * 0.42);

    // Light theme palette: polished porcelain-ice marble with deep teal, cobalt & indigo ribbons
    vec3 lBase = vec3(0.87, 0.91, 0.96);
    vec3 lMid = vec3(0.68, 0.80, 0.95);
    vec3 lCyan = vec3(0.02, 0.55, 0.78);
    vec3 lIndigo = vec3(0.32, 0.26, 0.78);
    vec3 lSpec = vec3(1.0, 1.0, 1.0);

    vec3 lCol = mix(lBase, lMid, bandSoft * 0.7);
    lCol = mix(lCol, lIndigo, ribbonB * 0.46);
    lCol = mix(lCol, lCyan, ribbonA * 0.58);
    lCol = mix(lCol, vec3(0.10, 0.22, 0.44), fineSilk * 0.35);
    lCol *= (0.72 + 0.36 * keyDiff + 0.14 * fillDiff);
    lCol += mix(lIndigo, lCyan, clamp(N.y * 0.5 + 0.5, 0.0, 1.0)) * fresnel * 0.42;
    lCol += lSpec * (specSharp * 0.95 + specBroad * 0.14 + specSide * 0.35);

    vec3 finalCol = mix(lCol, dCol, uIsDark);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

interface HeroQuantumBackgroundProps {
  routeKey?: string;
}

export function HeroQuantumBackground({ routeKey = '/' }: HeroQuantumBackgroundProps) {
  const prefersReducedMotion = useReducedMotion();
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  const reducedMotionRef = useRef(Boolean(prefersReducedMotion));
  const routeKeyRef = useRef(routeKey);
  const routeImpulseRef = useRef(0);
  const targetAnchorRef = useRef(new THREE.Vector3(5.65, 0.1, -1.0));
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    reducedMotionRef.current = Boolean(prefersReducedMotion);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (routeKeyRef.current !== routeKey) {
      routeKeyRef.current = routeKey;
      routeImpulseRef.current = 1.0;

      if (routeKey === '/' || routeKey === '') {
        targetAnchorRef.current.set(5.65, 0.1, -1.0);
      } else {
        const h = hashRoute(routeKey);
        const normY = ((h % 1000) / 1000) * 2 - 1;
        const normX = (((h >>> 10) % 1000) / 1000);
        // Keep the single marble gracefully positioned in the far-right margin across all pages
        targetAnchorRef.current.set(5.55 + normX * 0.85, normY * 1.15, -1.35 - normX * 0.6);
      }
    }
  }, [routeKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;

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
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
    camera.position.set(0, 0, 14.5);
    camera.lookAt(_lookAt);

    const disposables: Array<{ dispose: () => void }> = [];

    const marbleGroup = new THREE.Group();
    const baseRadius = 2.08;
    marbleGroup.scale.setScalar(baseRadius);
    marbleGroup.position.copy(targetAnchorRef.current);
    scene.add(marbleGroup);

    const sphereGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 48 : 96, isSoftwareGl ? 48 : 96);
    const isInitialDark = themeRef.current === 'dark';

    const marbleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIsDark: { value: isInitialDark ? 1.0 : 0.0 },
        uPulse: { value: 0 },
      },
      vertexShader: MARBLE_VERT,
      fragmentShader: MARBLE_FRAG,
    });
    const marbleMesh = new THREE.Mesh(sphereGeo, marbleMat);
    marbleGroup.add(marbleMesh);

    // Two wafer-thin precision orbital arcs hugging the single marble
    const ringGeoA = new THREE.TorusGeometry(1.16, 0.0045, 12, 128);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: isInitialDark ? 0x38bdf8 : 0x0284c7,
      transparent: true,
      opacity: isInitialDark ? 0.34 : 0.24,
      depthWrite: false,
    });
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.set(1.18, 0.42, 0.18);
    marbleGroup.add(ringA);

    const ringGeoB = new THREE.TorusGeometry(1.26, 0.003, 12, 128);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: isInitialDark ? 0x818cf8 : 0x4f46e5,
      transparent: true,
      opacity: isInitialDark ? 0.22 : 0.16,
      depthWrite: false,
    });
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.set(0.68, -0.58, 0.9);
    marbleGroup.add(ringB);

    disposables.push(sphereGeo, marbleMat, ringGeoA, ringMatA, ringGeoB, ringMatB);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointer = { x: 0, y: 0, sx: 0, sy: 0, active: false };
    const scrollState = {
      progress: 0,
      smoothProgress: 0,
      velocity: 0,
      lastY: window.scrollY || 0,
    };

    const readScrollProgress = () => {
      const y = window.scrollY || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const nextProgress = Math.max(0, Math.min(1, y / maxScroll));
      const deltaY = y - scrollState.lastY;
      scrollState.lastY = y;
      scrollState.progress = nextProgress;
      scrollState.velocity = Math.max(-3.5, Math.min(3.5, scrollState.velocity + deltaY * 0.009));
    };

    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      pointer.y = -(e.clientY / (window.innerHeight || 1)) * 2 + 1;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('scroll', readScrollProgress, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    readScrollProgress();

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let shaderTime = 0;
    let darkBlend = isInitialDark ? 1.0 : 0.0;
    const currentAnchor = targetAnchorRef.current.clone();

    function step(dt: number) {
      elapsed += dt;
      const ptrDamp = 1 - Math.exp(-2.8 * dt);
      const scrollDamp = 1 - Math.exp(-4.0 * dt);
      const routeDamp = 1 - Math.exp(-2.4 * dt);

      const targetDark = themeRef.current === 'dark' ? 1.0 : 0.0;
      darkBlend += (targetDark - darkBlend) * Math.min(1, dt * 6);
      marbleMat.uniforms.uIsDark.value = darkBlend;

      ringMatA.color.setHex(targetDark > 0.5 ? 0x38bdf8 : 0x0284c7);
      ringMatA.opacity = targetDark > 0.5 ? 0.34 : 0.24;
      ringMatB.color.setHex(targetDark > 0.5 ? 0x818cf8 : 0x4f46e5);
      ringMatB.opacity = targetDark > 0.5 ? 0.22 : 0.16;

      pointer.sx += ((pointer.active ? pointer.x : 0) - pointer.sx) * ptrDamp;
      pointer.sy += ((pointer.active ? pointer.y : 0) - pointer.sy) * ptrDamp;

      scrollState.smoothProgress += (scrollState.progress - scrollState.smoothProgress) * scrollDamp;
      scrollState.velocity *= Math.exp(-3.4 * dt);
      routeImpulseRef.current *= Math.exp(-2.0 * dt);

      const sp = scrollState.smoothProgress;
      const energyBoost = Math.abs(scrollState.velocity) * 1.9 + routeImpulseRef.current * 2.8;
      shaderTime += dt * (1.0 + energyBoost * 0.65);
      marbleMat.uniforms.uTime.value = shaderTime;
      marbleMat.uniforms.uPulse.value = Math.min(1.0, energyBoost * 0.45);

      currentAnchor.lerp(targetAnchorRef.current, routeDamp);

      // Keep the single marble gliding smoothly along the right edge as the user scrolls
      marbleGroup.position.set(
        currentAnchor.x + Math.sin(elapsed * 0.28) * 0.12 + Math.sin(sp * Math.PI) * 0.35,
        currentAnchor.y + Math.cos(elapsed * 0.36) * 0.16 + (0.5 - sp) * 1.9,
        currentAnchor.z - Math.sin(sp * Math.PI) * 0.65
      );

      // Continuous sculptural rotation accelerated softly by scrolling and route transitions
      const scrollDir = scrollState.velocity >= 0 ? 1 : -1;
      marbleMesh.rotation.y += dt * (0.24 + energyBoost * 0.42);
      marbleMesh.rotation.x += dt * (0.09 + Math.abs(scrollState.velocity) * 0.28 * scrollDir + routeImpulseRef.current * 0.35);

      ringA.rotation.z += dt * (0.14 + energyBoost * 0.22);
      ringB.rotation.z -= dt * (0.11 + energyBoost * 0.18);

      _camTarget.set(pointer.sx * 0.45, pointer.sy * 0.3, 14.5);
      camera.position.lerp(_camTarget, ptrDamp);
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
        if (disposed) {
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
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!reducedMotionRef.current) step(dt);
      renderer.render(scene, camera);

      if (reducedMotionRef.current) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    step(0.016);
    tick();

    const handleResize = () => {
      if (disposed) return;
      width = window.innerWidth || 1280;
      height = window.innerHeight || 720;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      readScrollProgress();
      if (reducedMotionRef.current) renderer.render(scene, camera);
    };
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', readScrollProgress);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 80% 50%, rgba(34,211,238,0.12) 0%, rgba(99,102,241,0.06) 30%, rgba(7,8,13,0) 58%)'
              : 'radial-gradient(circle at 80% 50%, rgba(14,165,233,0.10) 0%, rgba(99,102,241,0.05) 30%, rgba(246,247,251,0) 58%)',
        }}
      />
      <div ref={mountRef} className="w-full h-full" />
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(90deg, rgba(7,8,13,0.76) 0%, rgba(7,8,13,0.52) 48%, rgba(7,8,13,0.10) 82%, rgba(7,8,13,0) 100%)'
              : 'linear-gradient(90deg, rgba(246,247,251,0.82) 0%, rgba(246,247,251,0.56) 48%, rgba(246,247,251,0.12) 82%, rgba(246,247,251,0) 100%)',
        }}
      />
    </div>
  );
}
