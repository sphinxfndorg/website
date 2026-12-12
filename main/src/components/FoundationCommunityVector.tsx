import { motion, useReducedMotion } from 'motion/react';

interface FoundationCommunityVectorProps {
  className?: string;
}

const OUTER_MEMBERS = [
  { id: 'n1', cx: 112, cy: 92, accent: '#22d3ee', scale: 0.86 },
  { id: 'n2', cx: 448, cy: 92, accent: '#38bdf8', scale: 0.86 },
  { id: 'n3', cx: 84, cy: 196, accent: '#8b5cf6', scale: 0.82 },
  { id: 'n4', cx: 476, cy: 196, accent: '#22d3ee', scale: 0.82 },
  { id: 'n5', cx: 158, cy: 282, accent: '#38bdf8', scale: 0.86 },
  { id: 'n6', cx: 402, cy: 282, accent: '#8b5cf6', scale: 0.86 },
];

const MESH_LINKS: Array<[number, number, number, number, string]> = [
  [112, 92, 224, 166, '#22d3ee'],
  [112, 92, 280, 146, '#38bdf8'],
  [448, 92, 336, 166, '#38bdf8'],
  [448, 92, 280, 146, '#22d3ee'],
  [84, 196, 224, 166, '#8b5cf6'],
  [84, 196, 158, 282, '#8b5cf6'],
  [476, 196, 336, 166, '#22d3ee'],
  [476, 196, 402, 282, '#38bdf8'],
  [158, 282, 224, 166, '#38bdf8'],
  [158, 282, 280, 214, '#22d3ee'],
  [402, 282, 336, 166, '#8b5cf6'],
  [402, 282, 280, 214, '#8b5cf6'],
  [112, 92, 448, 92, '#22d3ee'],
  [158, 282, 402, 282, '#38bdf8'],
];

function PersonGlyph({
  cx,
  cy,
  scale = 1,
  color = '#22d3ee',
  elevated = false,
}: {
  cx: number;
  cy: number;
  scale?: number;
  color?: string;
  elevated?: boolean;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      <circle
        cx="0"
        cy="0"
        r={elevated ? 28 : 22}
        fill="var(--bg-elevated)"
        stroke={color}
        strokeOpacity={elevated ? 0.7 : 0.45}
        strokeWidth="1.25"
      />
      {/* Head */}
      <circle
        cx="0"
        cy="-7"
        r="5.5"
        fill="none"
        stroke={color}
        strokeWidth="1.75"
      />
      {/* Shoulders silhouette */}
      <path
        d="M -11 11 C -11 3.5 -6 0 0 0 C 6 0 11 3.5 11 11"
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </g>
  );
}

export function FoundationCommunityVector({
  className = 'h-72 sm:h-96',
}: FoundationCommunityVectorProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] bg-protocol-grid ${className}`}
    >
      {/* Subtle radial illumination */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(34, 211, 238, 0.12), rgba(139, 92, 246, 0.06) 45%, transparent 72%)',
        }}
      />

      <svg
        viewBox="0 0 560 360"
        className="relative z-10 w-full h-full"
        role="img"
        aria-label="Vector illustration of an open-source community of researchers, developers, and participants connected through Sphinx Foundation"
      >
        {/* Outer governance and consensus rings */}
        <circle
          cx="280"
          cy="180"
          r="142"
          fill="none"
          stroke="var(--border-strong)"
          strokeOpacity="0.65"
          strokeDasharray="4 6"
          strokeWidth="1"
        />
        <circle
          cx="280"
          cy="180"
          r="94"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Inter-community peer connections */}
        {MESH_LINKS.map(([x1, y1, x2, y2, color], idx) => (
          <g key={idx}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeOpacity="0.28"
              strokeWidth="1.15"
            />
            {!prefersReducedMotion && (
              <motion.circle
                r="2.2"
                fill={color}
                initial={{ cx: x1, cy: y1, opacity: 0.25 }}
                animate={{
                  cx: [x1, x2, x1],
                  cy: [y1, y2, y1],
                  opacity: [0.2, 0.9, 0.2],
                }}
                transition={{
                  duration: 5.5 + (idx % 4) * 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: (idx % 5) * 0.45,
                }}
              />
            )}
          </g>
        ))}

        {/* Core community trio links */}
        <line
          x1="224"
          y1="166"
          x2="280"
          y2="146"
          stroke="#22d3ee"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <line
          x1="336"
          y1="166"
          x2="280"
          y2="146"
          stroke="#22d3ee"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <line
          x1="224"
          y1="166"
          x2="336"
          y2="166"
          stroke="#8b5cf6"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />

        {/* Peripheral contributors & community nodes */}
        {OUTER_MEMBERS.map((member) => (
          <PersonGlyph
            key={member.id}
            cx={member.cx}
            cy={member.cy}
            scale={member.scale}
            color={member.accent}
          />
        ))}

        {/* Central collaborative community group */}
        <PersonGlyph cx={224} cy={170} scale={1} color="#38bdf8" elevated />
        <PersonGlyph cx={336} cy={170} scale={1} color="#8b5cf6" elevated />
        <PersonGlyph cx={280} cy={148} scale={1.14} color="#22d3ee" elevated />

        {/* Subtle shared sovereignty base arc under central people */}
        <path
          d="M 206 214 Q 280 232 354 214"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.45"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>

      {/* Clean corner specification captions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-between px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 backdrop-blur-sm font-mono text-[11px] text-[var(--text-muted)]">
        <span>OPEN CONTRIBUTORS · PUBLIC RESEARCH</span>
        <span className="text-[var(--accent-cyan)]">MIT GOVERNANCE</span>
      </div>
    </div>
  );
}
