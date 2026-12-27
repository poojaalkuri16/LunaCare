'use client'

import type { GardenState } from '@/lib/health'
import { cn } from '@/lib/utils'

function leafPath(side: 1 | -1) {
  return side === 1 ? 'M0 0 C 10 -14, 30 -14, 40 0 C 30 12, 10 12, 0 0 Z' : 'M0 0 C -10 -14, -30 -14, -40 0 C -30 12, -10 12, 0 0 Z'
}

function Flower({ x, y, scale = 1, colour = 'var(--terracotta)', centre = 'var(--beige)' }: { x: number; y: number; scale?: number; colour?: string; centre?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx={0} cy={-7} rx={4.2} ry={6.4} fill={colour} opacity={0.9} transform={`rotate(${angle})`} />
      ))}
      <circle r={3.2} fill={centre} />
    </g>
  )
}

export function WellnessGarden({ state, className }: { state: GardenState; className?: string }) {
  const { stage, leaves, flowers, buds, branches, fireflies, hasData } = state
  const baseY = 190
  const height = stage === 0 ? 0 : 34 + stage * 20
  const topY = baseY - height
  const stemX = 130

  const leafPositions = Array.from({ length: Math.min(leaves, 8) }, (_, index) => {
    const t = (index + 0.8) / (Math.min(leaves, 8) + 0.6)
    return {
      y: baseY - 10 - t * Math.max(20, height - 22),
      side: (index % 2 === 0 ? 1 : -1) as 1 | -1,
      scale: 0.72 + t * 0.36,
    }
  })

  const branchPositions = Array.from({ length: Math.min(branches, 3) }, (_, index) => ({
    y: baseY - 34 - index * (Math.max(24, height) / 4),
    side: (index % 2 === 0 ? 1 : -1) as 1 | -1,
  }))

  const flowerSpots = [
    { x: stemX, y: topY - 2 },
    ...branchPositions.map((b) => ({ x: stemX + b.side * 42, y: b.y - 30 })),
  ].slice(0, Math.max(1, flowers))

  return (
    <div className={cn('relative', className)}>
      <svg viewBox="0 0 260 220" className="h-auto w-full" role="img" aria-label={`Wellness garden: ${state.label}`}>
        <defs>
          <radialGradient id="garden-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--sage-soft)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--sage-soft)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="garden-mound" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--beige)" />
            <stop offset="100%" stopColor="var(--blush)" stopOpacity="0.55" />
          </linearGradient>
        </defs>

        <circle cx="130" cy="112" r="96" fill="url(#garden-glow)" />

        {fireflies > 0 && (
          <g className="animate-breathe">
            <circle cx="62" cy="72" r="3" fill="var(--lavender)" opacity="0.9" />
            <circle cx="204" cy="58" r="2.4" fill="var(--blush)" opacity="0.95" />
            {fireflies > 1 && <circle cx="194" cy="116" r="2.2" fill="var(--lavender)" opacity="0.8" />}
          </g>
        )}

        <ellipse cx="130" cy="196" rx="88" ry="16" fill="url(#garden-mound)" />
        <path d="M42 196 C 80 182, 180 182, 218 196 Z" fill="var(--beige)" opacity="0.9" />

        {stage === 0 ? (
          <g>
            <ellipse cx="130" cy="188" rx="9" ry="6" fill="var(--terracotta)" opacity="0.75" />
            <path d="M130 182 C 131 174, 134 170, 138 166" stroke="var(--sage-deep)" strokeWidth="2" strokeLinecap="round" fill="none" />
          </g>
        ) : (
          <g className="garden-sway">
            {/* stem */}
            <path
              d={`M${stemX} ${baseY - 6} C ${stemX - 8} ${baseY - height * 0.4}, ${stemX + 8} ${baseY - height * 0.7}, ${stemX} ${topY}`}
              stroke="var(--sage-deep)"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* leaves */}
            {leafPositions.map((leaf, index) => (
              <g key={index} transform={`translate(${stemX} ${leaf.y}) scale(${leaf.scale})`}>
                <path d={leafPath(leaf.side)} fill={index % 3 === 0 ? 'var(--sage)' : 'var(--sage-deep)'} opacity={0.9} />
                <path d={leafPath(leaf.side)} fill="none" stroke="var(--sage-deep)" strokeWidth="0.8" opacity={0.35} />
              </g>
            ))}
            {/* branches */}
            {branchPositions.map((branch, index) => {
              const endX = stemX + branch.side * 40
              const endY = branch.y - 28
              return (
                <g key={index}>
                  <path
                    d={`M${stemX} ${branch.y} Q ${stemX + branch.side * 20} ${branch.y - 6} ${endX} ${endY}`}
                    stroke="var(--sage-deep)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <g transform={`translate(${endX} ${endY}) scale(0.62)`}>
                    <path d={leafPath(branch.side)} fill="var(--sage)" opacity={0.9} />
                  </g>
                </g>
              )
            })}
            {/* buds */}
            {Array.from({ length: Math.min(buds, 3) }, (_, index) => (
              <circle
                key={index}
                cx={stemX + (index % 2 === 0 ? -13 : 13)}
                cy={baseY - 24 - index * 20}
                r="3.6"
                fill="var(--blush)"
                stroke="var(--terracotta)"
                strokeWidth="1"
              />
            ))}
            {/* flowers */}
            {flowers > 0 &&
              flowerSpots.map((spot, index) => (
                <Flower
                  key={index}
                  x={spot.x}
                  y={spot.y}
                  scale={index === 0 ? 1.05 : 0.85}
                  colour={index % 2 === 0 ? 'var(--terracotta)' : 'var(--lavender)'}
                />
              ))}
          </g>
        )}

        {hasData && flowers === 0 && (
          <g opacity="0.85">
            <circle cx="212" cy="170" r="2.4" fill="var(--terracotta)" />
            <circle cx="52" cy="176" r="2" fill="var(--lavender)" />
          </g>
        )}
      </svg>
      <div className="mt-1 flex items-center justify-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <span
            key={step}
            className={cn('h-1.5 rounded-full transition-all duration-500', stage >= step ? 'w-5 bg-sage' : 'w-2.5 bg-muted')}
          />
        ))}
      </div>
    </div>
  )
}
