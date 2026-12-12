import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { VISUAL_ASSETS } from '../config/brand';

interface QuantumParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  orbitSpeed: number;
  hue: 'cyan' | 'violet' | 'ice';
}

export function HeroQuantumBackground() {
  const prefersReducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hostSection = wrapper.parentElement;
    const pointer = { x: 0, y: 0, active: false };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = wrapper.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handleMouseLeave = () => {
      pointer.active = false;
    };

    hostSection?.addEventListener('mousemove', handleMouseMove, { passive: true });
    hostSection?.addEventListener('mouseleave', handleMouseLeave);

    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const particleCount = 54;
    const particles: QuantumParticle[] = [];

    const initSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 1280;
      height = rect.height || 520;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seedParticles = () => {
      particles.length = 0;
      const hues: QuantumParticle['hue'][] = ['cyan', 'cyan', 'ice', 'violet'];
      for (let i = 0; i < particleCount; i++) {
        const angle = (i / particleCount) * Math.PI * 2;
        const speed = 0.2 + (i % 5) * 0.07;
        particles.push({
          x: ((i * 73) % 100) * 0.01 * width,
          y: ((i * 41) % 100) * 0.01 * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.3 + (i % 3) * 0.65,
          phase: i * 0.45,
          orbitSpeed: 0.014 + (i % 4) * 0.004,
          hue: hues[i % hues.length],
        });
      }
    };

    initSize();
    seedParticles();

    let tick = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.62;
      const cy = height * 0.5;
      const t = tick * 0.014;

      const rings = [
        { rx: Math.min(width * 0.28, 320), ry: Math.min(height * 0.34, 150), rot: 0.24 + t * 0.09, color: 'rgba(34, 211, 238, 0.14)' },
        { rx: Math.min(width * 0.24, 270), ry: Math.min(height * 0.28, 124), rot: -0.42 - t * 0.07, color: 'rgba(139, 92, 246, 0.14)' },
        { rx: Math.min(width * 0.16, 180), ry: Math.min(height * 0.38, 175), rot: 1.1 + t * 0.06, color: 'rgba(56, 189, 248, 0.11)' },
      ];

      for (const ring of rings) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1;
        ctx.stroke();

        const waveAngle = t * 1.05 + ring.rot * 2;
        const px = Math.cos(waveAngle) * ring.rx;
        const py = Math.sin(waveAngle) * ring.ry;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.65)';
        ctx.fill();
        ctx.restore();
      }

      const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 220);
      coreGlow.addColorStop(0, 'rgba(34, 211, 238, 0.12)');
      coreGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.05)');
      coreGlow.addColorStop(1, 'rgba(7, 8, 13, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 220, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.phase += p.orbitSpeed;
          p.x += p.vx + Math.sin(p.phase) * 0.16;
          p.y += p.vy + Math.cos(p.phase) * 0.16;

          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 12 && dist < 160) {
              p.x += (dx / dist) * 0.25;
              p.y += (dy / dist) * 0.25;
            }
          }

          if (p.x < -16) p.x = width + 16;
          if (p.x > width + 16) p.x = -16;
          if (p.y < -16) p.y = height + 16;
          if (p.y > height + 16) p.y = -16;
        }
      }

      const maxLinkDist = 128;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLinkDist) {
            const alpha = (1 - dist / maxLinkDist) * 0.24;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle =
              a.hue === 'violet' || b.hue === 'violet'
                ? `rgba(139, 92, 246, ${alpha})`
                : `rgba(34, 211, 238, ${alpha})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        const pulse = prefersReducedMotion ? 1 : 0.72 + 0.28 * Math.sin(p.phase * 1.8);
        const fill =
          p.hue === 'violet'
            ? `rgba(167, 139, 250, ${0.65 * pulse})`
            : p.hue === 'ice'
              ? `rgba(224, 242, 254, ${0.65 * pulse})`
              : `rgba(34, 211, 238, ${0.75 * pulse})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
      }

      tick += 1;
      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    const handleResize = () => {
      initSize();
      seedParticles();
      if (prefersReducedMotion) {
        drawFrame();
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      hostSection?.removeEventListener('mousemove', handleMouseMove);
      hostSection?.removeEventListener('mouseleave', handleMouseLeave);
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [prefersReducedMotion]);

  return (
    <div ref={wrapperRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        src={VISUAL_ASSETS.heroLattice}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover opacity-15 dark:opacity-20"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg-canvas)]/40 via-transparent to-[var(--bg-canvas)]/90" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
