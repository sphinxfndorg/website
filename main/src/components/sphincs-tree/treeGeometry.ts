import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Normalizes BufferGeometry attributes for clean merging. */
function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (
      key !== 'position' &&
      key !== 'normal' &&
      key !== 'uv' &&
      key !== 'aProgress' &&
      key !== 'aWarmth'
    ) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

/** Builds a smooth tapered organic tube with `aProgress` (0=root, 1=tip) and `aWarmth` (0=cyan, 1=warm amber/coral). */
export function buildOrganicTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegments: number,
  progressStart: number,
  progressEnd: number,
  warmth: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertsPerRing = radialSegments + 1;
  const ringCount = tubularSegments + 1;
  const positions = new Float32Array(ringCount * vertsPerRing * 3);
  const normals = new Float32Array(ringCount * vertsPerRing * 3);
  const uvs = new Float32Array(ringCount * vertsPerRing * 2);
  const progress = new Float32Array(ringCount * vertsPerRing);
  const warmthAttr = new Float32Array(ringCount * vertsPerRing);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.78));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const pVal = THREE.MathUtils.lerp(progressStart, progressEnd, t);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);

      v.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize();

      const idx = i * vertsPerRing + j;
      positions[idx * 3] = pt.x + v.x * radius;
      positions[idx * 3 + 1] = pt.y + v.y * radius;
      positions[idx * 3 + 2] = pt.z + v.z * radius;

      normals[idx * 3] = v.x;
      normals[idx * 3 + 1] = v.y;
      normals[idx * 3 + 2] = v.z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t;
      progress[idx] = pVal;
      warmthAttr[idx] = warmth;
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * vertsPerRing + j;
      const b = (i + 1) * vertsPerRing + j;
      const c = (i + 1) * vertsPerRing + (j + 1);
      const d = i * vertsPerRing + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
  geo.setAttribute('aWarmth', new THREE.BufferAttribute(warmthAttr, 1));
  geo.setIndex(indices);
  return geo;
}

export interface AttachedLeafAnchor {
  position: THREE.Vector3;
  direction: THREE.Vector3;
  scale: number;
  progress: number;
  warmth: number;
  side: number;
}

export interface SingleElectricTreeData {
  coreGeo: THREE.BufferGeometry;
  filamentGeo: THREE.BufferGeometry;
  leafAnchors: AttachedLeafAnchor[];
  twigTips: THREE.Vector3[];
}

/**
 * Generates ONE iconic, sinuous electric SPHINCS+ Merkle tree closely matching
 * the luminous intertwined neural/circuit reference image:
 * - Tightly braided spiral trunk made of luminous cyan & warm peach-amber energy filaments
 * - Wide sweeping sinuous roots melting into the PCB circuit plane
 * - 4 levels of crooked organic fractal branches forming a wide delicate lace canopy
 * - Exact stem-anchored leaf positions along twigs so leaves stay naturally attached!
 */
export function buildSingleElectricTree(seed = 7331, isLite = false): SingleElectricTreeData {
  const rand = seededRand(seed);
  const coreParts: THREE.BufferGeometry[] = [];
  const filamentParts: THREE.BufferGeometry[] = [];
  const leafAnchors: AttachedLeafAnchor[] = [];
  const twigTips: THREE.Vector3[] = [];

  const trunkHeight = 2.75;

  // 1. Subtle inner sculpted dark core so the braided glowing filaments have crisp 3D volume
  const corePts = [
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0.06, trunkHeight * 0.35, -0.04),
    new THREE.Vector3(-0.08, trunkHeight * 0.72, 0.03),
    new THREE.Vector3(0, trunkHeight, 0),
  ];
  coreParts.push(
    buildOrganicTube(new THREE.CatmullRomCurve3(corePts), isLite ? 14 : 22, 0.36, 0.19, 8, 0.05, 0.36, 0),
  );

  // 2. Intertwined braided glowing trunk strands (10 flowing cyan + warm coral-amber ribbons)
  const strandCount = isLite ? 8 : 11;
  for (let s = 0; s < strandCount; s++) {
    const baseAngle = (s / strandCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const isWarm = s % 3 === 0;
    const pts: THREE.Vector3[] = [];
    const segs = 12;
    const twistTotal = (rand() > 0.25 ? 1 : -0.75) * (Math.PI * (1.55 + rand() * 0.7));
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const twist = baseAngle + t * twistTotal;
      const flareBottom = Math.pow(Math.max(0, 1 - t * 2.5), 2.1) * (0.58 + rand() * 0.22);
      const waist = Math.sin(t * Math.PI) * 0.08;
      const flareTop = Math.pow(Math.max(0, t - 0.62) / 0.38, 1.75) * 0.28;
      const r = 0.18 + flareBottom + flareTop + waist * (0.6 + 0.5 * rand());
      const wobbleX = Math.sin(t * Math.PI * 2.1 + s) * 0.05;
      const wobbleZ = Math.cos(t * Math.PI * 1.8 + s) * 0.04;
      pts.push(new THREE.Vector3(Math.cos(twist) * r + wobbleX, -0.02 + t * trunkHeight, Math.sin(twist) * r + wobbleZ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const radiusStart = isWarm ? 0.048 : 0.058 + rand() * 0.022;
    const radiusEnd = isWarm ? 0.024 : 0.032 + rand() * 0.012;
    filamentParts.push(
      buildOrganicTube(curve, isLite ? 20 : 32, radiusStart, radiusEnd, 5, 0.04, 0.38, isWarm ? 0.92 : 0.05 + rand() * 0.18),
    );
  }

  // 3. Long sweeping sinuous roots + deep cascading downward taproots (balanced gracefully beneath the wider crown)
  const rootCount = isLite ? 16 : 22;
  for (let r = 0; r < rootCount; r++) {
    const angle = (r / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const isDeepTaproot = r % 3 === 0;
    const len = isDeepTaproot ? 2.15 + rand() * 1.45 : 2.35 + rand() * 1.65;
    const isWarm = r % 4 === 1;
    const pts: THREE.Vector3[] = [];
    const segs = 10;
    const plungeDepth = isDeepTaproot ? 1.25 + rand() * 0.85 : 0.28 + rand() * 0.50;
    const startFlareY = 0.68 + rand() * 0.28;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const meander = Math.sin(t * Math.PI * 2.8 + r * 1.9) * (0.24 + t * 0.20) * t;
      const dist = isDeepTaproot
        ? 0.14 + Math.pow(t, 0.92) * len * 0.78
        : 0.16 + Math.pow(t, 0.88) * len;
      const x = Math.cos(angle) * dist - Math.sin(angle) * meander;
      const z = Math.sin(angle) * dist + Math.cos(angle) * meander;

      // Roots hug the circuit plane out of the trunk, then gracefully plunge downward into the deep substrate
      let y: number;
      if (t < 0.38) {
        const localT = t / 0.38;
        y = 0.02 + Math.pow(1 - localT, 2.1) * startFlareY;
      } else {
        const diveT = (t - 0.38) / 0.62;
        const ripple = Math.sin(diveT * Math.PI * 2.2 + r) * 0.07 * (1 - diveT);
        y = 0.02 - Math.pow(diveT, isDeepTaproot ? 1.28 : 1.75) * plungeDepth + ripple;
      }
      pts.push(new THREE.Vector3(x, y, z));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const rootRadiusStart = (isDeepTaproot ? 0.056 : 0.048) + rand() * 0.024;
    filamentParts.push(
      buildOrganicTube(curve, isLite ? 16 : 24, rootRadiusStart, 0.008, 5, 0.0, 0.14, isWarm ? 0.88 : 0.06 + rand() * 0.12),
    );

    // Subtle dark core only along the hefty upper root flares for 3D sculptural depth
    if (r % 2 === 0) {
      const upperPts = [curve.getPointAt(0), curve.getPointAt(0.18), curve.getPointAt(0.36)];
      coreParts.push(
        buildOrganicTube(new THREE.CatmullRomCurve3(upperPts), 8, rootRadiusStart * 0.88, 0.018, 4, 0.04, 0.12, 0),
      );
    }

    // Secondary forked root tendrils branching outward & downward along the main root
    const forkCount = isLite ? 1 : isDeepTaproot ? 3 : 2;
    for (let f = 0; f < forkCount; f++) {
      const forkT = 0.28 + (f / Math.max(1, forkCount)) * 0.48 + rand() * 0.12;
      const origin = curve.getPointAt(Math.min(0.88, forkT));
      const forkSide = (f % 2 === 0 ? 1 : -1) * (rand() > 0.25 ? 1 : -1);
      const forkAng = angle + forkSide * (0.36 + rand() * 0.48);
      const forkLen = 0.72 + rand() * 0.72;
      const forkDrop = isDeepTaproot ? 0.48 + rand() * 0.65 : 0.16 + rand() * 0.36;

      const fMid = new THREE.Vector3(
        origin.x + Math.cos(forkAng) * forkLen * 0.52,
        origin.y - forkDrop * 0.36,
        origin.z + Math.sin(forkAng) * forkLen * 0.52,
      );
      const fEnd = new THREE.Vector3(
        origin.x + Math.cos(forkAng) * forkLen,
        origin.y - forkDrop,
        origin.z + Math.sin(forkAng) * forkLen,
      );
      const forkCurve = new THREE.CatmullRomCurve3([origin.clone(), fMid, fEnd]);
      filamentParts.push(
        buildOrganicTube(forkCurve, 10, 0.028, 0.006, 4, 0.01, 0.09, isWarm ? 0.84 : 0.05 + rand() * 0.12),
      );

      // Fine tertiary hair-root tip on deep/primary forks
      if (!isLite && rand() > 0.35) {
        const subOrigin = forkCurve.getPointAt(0.55 + rand() * 0.2);
        const subAng = forkAng + (rand() > 0.5 ? 1 : -1) * (0.35 + rand() * 0.35);
        const subLen = 0.55 + rand() * 0.55;
        const subEnd = new THREE.Vector3(
          subOrigin.x + Math.cos(subAng) * subLen,
          subOrigin.y - (0.28 + rand() * 0.48),
          subOrigin.z + Math.sin(subAng) * subLen,
        );
        filamentParts.push(
          buildOrganicTube(
            new THREE.CatmullRomCurve3([subOrigin, subEnd]),
            6,
            0.015,
            0.004,
            3,
            0.0,
            0.05,
            rand() > 0.78 ? 0.8 : 0.06,
          ),
        );
      }
    }
  }

  // 4. Sweeping center taproot braid plunging straight down beneath the trunk base
  const centerTapCount = isLite ? 3 : 5;
  for (let c = 0; c < centerTapCount; c++) {
    const baseAng = (c / centerTapCount) * Math.PI * 2;
    const isWarm = c === 1;
    const depth = 1.55 + rand() * 0.78;
    const pts: THREE.Vector3[] = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const twist = baseAng + t * (1.8 + rand() * 0.6);
      const rad = THREE.MathUtils.lerp(0.24, 0.55 + rand() * 0.55, Math.pow(t, 0.85));
      pts.push(
        new THREE.Vector3(
          Math.cos(twist) * rad,
          0.12 - Math.pow(t, 1.05) * depth,
          Math.sin(twist) * rad,
        ),
      );
    }
    filamentParts.push(
      buildOrganicTube(
        new THREE.CatmullRomCurve3(pts),
        isLite ? 12 : 18,
        0.044,
        0.007,
        4,
        0.0,
        0.10,
        isWarm ? 0.90 : 0.08,
      ),
    );
  }

  // 4. Recursive organic sinuous branching (4 levels of filigree twigs & attached leaves)
  function addBranch(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    level: number,
    pStart: number,
    isWarm: boolean,
  ) {
    const pEnd = Math.min(1, pStart + 0.17);
    // Natural crooked oak/electric meander points
    const perpA = new THREE.Vector3(-dir.z, 0.1, dir.x).normalize();
    const perpB = new THREE.Vector3().crossVectors(dir, perpA).normalize();
    const wiggle = (level === 1 ? 0.16 : 0.24) * length;

    const mid1 = origin
      .clone()
      .addScaledVector(dir, length * 0.34)
      .addScaledVector(perpA, (rand() - 0.5) * wiggle)
      .addScaledVector(perpB, (rand() - 0.5) * wiggle * 0.7);
    const mid2 = origin
      .clone()
      .addScaledVector(dir, length * 0.68)
      .addScaledVector(perpA, (rand() - 0.5) * wiggle * 1.15)
      .addScaledVector(perpB, (rand() - 0.5) * wiggle * 0.85);
    const end = origin.clone().addScaledVector(dir, length);
    end.y += (level === 1 ? 0.02 : level === 2 ? 0.0 : -0.02) * length;

    const curve = new THREE.CatmullRomCurve3([origin.clone(), mid1, mid2, end]);
    const endRadius = radius * (level >= 3 ? 0.56 : 0.68);
    const tubSegs = level === 1 ? (isLite ? 10 : 16) : level === 2 ? (isLite ? 8 : 12) : 6;
    const radSegs = level <= 1 ? 6 : 4;

    // Dark core only for hefty primary limbs so branches remain delicate electric filigree
    if (level === 1) {
      coreParts.push(
        buildOrganicTube(curve, tubSegs, radius * 0.9, endRadius * 0.85, 5, pStart, pEnd, 0),
      );
      // Paired glowing twin filament wrapping the primary limb (cyan + warm coral-amber)
      const twinOffset = perpA.clone().multiplyScalar(radius * 0.55);
      const twinCurve = new THREE.CatmullRomCurve3([
        origin.clone().add(twinOffset),
        mid1.clone().sub(twinOffset.clone().multiplyScalar(0.6)),
        mid2.clone().add(twinOffset.clone().multiplyScalar(0.4)),
        end.clone(),
      ]);
      filamentParts.push(
        buildOrganicTube(twinCurve, tubSegs, radius * 0.42, endRadius * 0.45, 4, pStart, pEnd, isWarm ? 0.06 : 0.88),
      );
    }

    filamentParts.push(
      buildOrganicTube(
        curve,
        tubSegs,
        level === 1 ? radius * 0.62 : radius,
        level === 1 ? endRadius * 0.62 : endRadius,
        radSegs,
        pStart,
        pEnd,
        isWarm ? 0.85 : 0.05 + rand() * 0.16,
      ),
    );

    // Attach natural leaves directly along Level 2, Level 3, and Level 4 twigs (strictly anchored at stem base!)
    if (level >= 2) {
      const pairs = level === 2 ? (isLite ? 2 : 3) : level === 3 ? (isLite ? 3 : 4) : (isLite ? 3 : 5);
      for (let k = 0; k < pairs; k++) {
        const t = level === 2 ? 0.55 + (k / pairs) * 0.42 : 0.18 + (k / pairs) * 0.78;
        const anchorPt = curve.getPointAt(Math.min(0.99, t));
        const tang = curve.getTangentAt(Math.min(0.99, t)).normalize();
        const leafSides = level >= 3 ? [-1, 1] : [k % 2 === 0 ? -1 : 1];

        for (const side of leafSides) {
          const outAxis = new THREE.Vector3(-tang.z, 0.25, tang.x);
          if (outAxis.lengthSq() < 0.001) outAxis.set(1, 0.2, 0);
          outAxis.normalize().multiplyScalar(side);

          const leafDir = tang
            .clone()
            .multiplyScalar(0.55 + rand() * 0.35)
            .addScaledVector(outAxis, 0.68 + rand() * 0.35)
            .add(new THREE.Vector3(0, 0.18 + rand() * 0.32, (rand() - 0.5) * 0.28))
            .normalize();

          leafAnchors.push({
            position: anchorPt.clone(),
            direction: leafDir,
            scale: (level === 4 ? 1.04 : level === 3 ? 1.18 : 0.94) * (0.86 + rand() * 0.42),
            progress: THREE.MathUtils.lerp(pStart, pEnd, t),
            warmth: isWarm && rand() > 0.45 ? 0.85 : rand() * 0.35,
            side,
          });
        }
      }

      // Terminal cluster leaf at the very tip of each outer twig
      const tipPt = end.clone();
      const tipTang = curve.getTangentAt(1).normalize();
      leafAnchors.push({
        position: tipPt,
        direction: tipTang.clone(),
        scale: (1.12 + rand() * 0.36) * (level === 4 ? 0.98 : 1.06),
        progress: pEnd,
        warmth: isWarm && rand() > 0.5 ? 0.82 : rand() * 0.25,
        side: 1,
      });
    }

    if (level >= 4 || (level === 3 && isLite)) {
      twigTips.push(end.clone());
      return;
    }

    const endDir = curve.getTangentAt(1).normalize();
    const childCount = level === 1 ? 3 : 2;
    for (let c = 0; c < childCount; c++) {
      const spreadYaw =
        ((c - (childCount - 1) * 0.5) / Math.max(1, childCount - 1)) *
        (level === 1 ? 1.32 : level === 2 ? 1.12 : 0.92);
      const yawAxis = new THREE.Vector3(0, 1, 0);
      const pitchAxis = new THREE.Vector3(-endDir.z, 0, endDir.x);
      if (pitchAxis.lengthSq() < 0.001) pitchAxis.set(1, 0, 0);
      pitchAxis.normalize();

      const childDir = endDir
        .clone()
        .applyAxisAngle(yawAxis, spreadYaw + (rand() - 0.5) * 0.45)
        .applyAxisAngle(pitchAxis, (rand() - 0.25) * (level === 1 ? 0.65 : 0.55));
      // Gently bias branches outward to the sides rather than shooting straight upward
      childDir.y = THREE.MathUtils.clamp(childDir.y - 0.06, 0.02, 0.82);
      childDir.normalize();

      const childIsWarm = c === 0 ? isWarm : rand() < 0.28;
      addBranch(
        end,
        childDir,
        length * (level === 1 ? 0.74 + rand() * 0.14 : 0.70 + rand() * 0.14),
        endRadius * 0.90,
        level + 1,
        pEnd - 0.02,
        childIsWarm,
      );
    }
  }

  // Launch 8 grand sweeping primary limbs creating a broad, majestic dome significantly wider than the roots
  const crownBase = new THREE.Vector3(0, trunkHeight - 0.20, 0);
  const primaryAngles = [0.05, 0.84, 1.62, 2.40, 3.18, 3.96, 4.74, 5.52];
  for (let p = 0; p < primaryAngles.length; p++) {
    const yaw = primaryAngles[p] + (rand() - 0.5) * 0.18;
    const isWide = p % 2 === 0;
    const tilt = isWide ? 1.08 + rand() * 0.16 : 0.72 + rand() * 0.20;
    const dir = new THREE.Vector3(
      Math.cos(yaw) * Math.sin(tilt),
      Math.cos(tilt),
      Math.sin(yaw) * Math.sin(tilt),
    ).normalize();
    const startPt = crownBase.clone().add(
      new THREE.Vector3(Math.cos(yaw) * 0.16, (rand() - 0.5) * 0.24, Math.sin(yaw) * 0.16),
    );
    addBranch(startPt, dir, (isWide ? 2.02 : 1.84) + rand() * 0.30, 0.106, 1, 0.36, p % 3 === 1);
  }
  // Balanced crown spire leaning slightly so the silhouette arches organically
  addBranch(
    crownBase.clone().add(new THREE.Vector3(0, 0.16, 0)),
    new THREE.Vector3(0.14, 0.95, -0.09).normalize(),
    1.62,
    0.095,
    1,
    0.36,
    false,
  );

  const coreGeo = mergeGeometries(coreParts.map(normalizeForMerge), false);
  const filamentGeo = mergeGeometries(filamentParts.map(normalizeForMerge), false);
  for (const g of coreParts) g.dispose();
  for (const g of filamentParts) g.dispose();

  if (!coreGeo || !filamentGeo) {
    throw new Error('Failed to merge single electric SPHINCS+ tree geometry.');
  }

  return { coreGeo, filamentGeo, leafAnchors, twigTips };
}

/**
 * Builds a single natural arched leaf blade with its pivot STRICTLY at the stem base (0,0,0),
 * pointing along +Y so aligning +Y with the twig-outward direction attaches every leaf naturally!
 */
export function buildNaturalLeafGeometry(): THREE.BufferGeometry {
  const segsX = 2;
  const segsY = 6;
  const width = 0.24;
  const length = 0.50;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    // Natural teardrop/almond botanical leaf profile starting with a slender stem
    const profile =
      v < 0.08
        ? 0.06 + v * 0.8
        : Math.sin(Math.pow((v - 0.06) / 0.94, 0.72) * Math.PI);
    const halfW = width * 0.5 * Math.max(0.02, profile);
    const y = v * length;
    // Gentle natural downward droop curve from petiole to pointed tip
    const droopZ = -Math.pow(v, 1.8) * 0.075;

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const x = (u - 0.5) * 2 * halfW;
      // Subtle V-fold along central midrib vein for natural 3D light catch
      const midribFold = Math.abs(u - 0.5) * 2 * 0.022 * Math.sin(v * Math.PI);
      positions.push(x, y, droopZ + midribFold);
      uvs.push(u, v);
    }
  }

  const row = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = (iy + 1) * row + ix;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Paints a crisp natural veined botanical glowing leaf texture (transparent around silhouette). */
export function createLeafVeinTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;

  // Soft translucent luminous botanical leaf fill
  const fillGrad = ctx.createLinearGradient(0, size, 0, 0);
  fillGrad.addColorStop(0, 'rgba(14, 116, 144, 0.92)');
  fillGrad.addColorStop(0.45, 'rgba(34, 211, 238, 0.94)');
  fillGrad.addColorStop(0.88, 'rgba(165, 243, 252, 0.98)');
  fillGrad.addColorStop(1, 'rgba(224, 242, 254, 1.0)');

  ctx.beginPath();
  ctx.moveTo(cx, size - 4);
  ctx.bezierCurveTo(size * 0.98, size * 0.72, size * 0.95, size * 0.28, cx, 4);
  ctx.bezierCurveTo(size * 0.05, size * 0.28, size * 0.02, size * 0.72, cx, size - 4);
  ctx.closePath();
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Crisp glowing inner rim edge
  ctx.strokeStyle = 'rgba(207, 250, 254, 0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Central midrib vein
  ctx.beginPath();
  ctx.moveTo(cx, size - 4);
  ctx.lineTo(cx, 12);
  ctx.strokeStyle = 'rgba(240, 253, 255, 0.92)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Delicate lateral botanical veins branching from the midrib
  ctx.strokeStyle = 'rgba(207, 250, 254, 0.58)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    const y0 = size - (i / 6.2) * (size - 24);
    const span = Math.sin((i / 6.0) * Math.PI) * (size * 0.34);
    const y1 = y0 - size * 0.11;
    ctx.beginPath();
    ctx.moveTo(cx, y0);
    ctx.quadraticCurveTo(cx + span * 0.55, y0 - size * 0.03, cx + span, y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, y0);
    ctx.quadraticCurveTo(cx - span * 0.55, y0 - size * 0.03, cx - span, y1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates a pure transparent PCB circuit floor matching the attached reference image:
 * orthogonal + 45° emerald-green, cyan-blue, and rare warm amber traces radiating from roots
 * with a soft glowing blue/coral reflection core and smooth zero-alpha outer feathering!
 */
export function createCircuitFloorTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(9001);

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft root reflection pool glow (cyan-blue + subtle coral-red center glint like reference)
  const poolGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.28);
  poolGrad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
  poolGrad.addColorStop(0.28, 'rgba(14, 165, 233, 0.26)');
  poolGrad.addColorStop(0.65, 'rgba(16, 185, 129, 0.08)');
  poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, size, size);

  const warmGlint = ctx.createRadialGradient(cx, cy + 16, 2, cx, cy + 16, size * 0.14);
  warmGlint.addColorStop(0, 'rgba(251, 146, 60, 0.42)');
  warmGlint.addColorStop(0.45, 'rgba(244, 63, 94, 0.14)');
  warmGlint.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = warmGlint;
  ctx.fillRect(0, 0, size, size);

  // Crisp orthogonal/45-degree PCB traces radiating cleanly away from root base
  const traceCount = 62;
  for (let i = 0; i < traceCount; i++) {
    const baseAng = (i / traceCount) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    let x = cx + Math.cos(baseAng) * (16 + rand() * 34);
    let y = cy + Math.sin(baseAng) * (16 + rand() * 34);

    const isAmber = i % 10 === 0;
    const isCyan = i % 2 === 0 && !isAmber;
    const strokeColor = isAmber
      ? 'rgba(251, 146, 60, 0.76)'
      : isCyan
        ? 'rgba(34, 211, 238, 0.80)'
        : 'rgba(52, 211, 153, 0.72)';

    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 5 + Math.floor(rand() * 3);
    for (let s = 0; s < steps; s++) {
      const snappedAng = Math.round((baseAng + (rand() - 0.5) * 0.58) / (Math.PI / 4)) * (Math.PI / 4);
      const len = 36 + rand() * 74;
      x += Math.cos(snappedAng) * len;
      y += Math.sin(snappedAng) * len;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d > size * 0.45) {
        x = cx + (dx / d) * size * 0.45;
        y = cy + (dy / d) * size * 0.45;
      }
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isAmber ? 2.6 : 2.0;
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 7;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, isAmber ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = isAmber ? '#fdba74' : isCyan ? '#a5f3fc' : '#6ee7b7';
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Smooth radial destination-in mask ensuring 100% zero alpha before reaching texture borders
  ctx.globalCompositeOperation = 'destination-in';
  const fadeMask = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.47);
  fadeMask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fadeMask.addColorStop(0.58, 'rgba(255, 255, 255, 0.78)');
  fadeMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = fadeMask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Generates a soft radial glowing particle sprite texture for electric sparks / energy motes. */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(165, 243, 252, 0.85)');
  grad.addColorStop(0.62, 'rgba(56, 189, 248, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Regenerates jagged subtle electrical discharge arcs between twig tips. */
export function populateLightningArcs(
  positionArray: Float32Array,
  anchors: THREE.Vector3[],
  arcCount: number,
  segmentsPerArc: number,
  timeSeed: number,
): void {
  if (anchors.length < 2) return;
  const rand = seededRand(Math.floor(timeSeed * 97) + 13);
  let ptr = 0;

  for (let a = 0; a < arcCount; a++) {
    const startIdx = Math.floor(rand() * anchors.length);
    const start = anchors[startIdx];
    let end = anchors[(startIdx + 1) % anchors.length];
    let bestDist = Infinity;
    for (let k = 0; k < 6; k++) {
      const cand = anchors[Math.floor(rand() * anchors.length)];
      if (cand === start) continue;
      const d = start.distanceTo(cand);
      if (d > 0.32 && d < 1.8 && d < bestDist) {
        bestDist = d;
        end = cand;
      }
    }

    let px = start.x;
    let py = start.y;
    let pz = start.z;
    for (let s = 1; s <= segmentsPerArc; s++) {
      const t = s / segmentsPerArc;
      const jitter = s === segmentsPerArc ? 0 : (1 - Math.abs(t - 0.5) * 1.4) * 0.22;
      const nx = THREE.MathUtils.lerp(start.x, end.x, t) + (rand() - 0.5) * jitter;
      const ny = THREE.MathUtils.lerp(start.y, end.y, t) + (rand() - 0.5) * jitter;
      const nz = THREE.MathUtils.lerp(start.z, end.z, t) + (rand() - 0.5) * jitter;

      positionArray[ptr++] = px;
      positionArray[ptr++] = py;
      positionArray[ptr++] = pz;
      positionArray[ptr++] = nx;
      positionArray[ptr++] = ny;
      positionArray[ptr++] = nz;

      px = nx;
      py = ny;
      pz = nz;
    }
  }
}
