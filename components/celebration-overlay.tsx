'use client'

import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

interface Petal {
  id: number
  left: number
  size: number
  color: string
  delay: number
  duration: number
  drift: number
  spin: number
  radius: string
}

const COLOURS = ['var(--blush)', 'var(--lavender)', 'var(--sage)', 'var(--terracotta)', '#f1dcc9']

export function CelebrationOverlay() {
  const [petals, setPetals] = useState<Petal[]>([])

  useEffect(() => {
    let timeout: number | undefined
    const handler = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const now = Date.now()
      const next: Petal[] = Array.from({ length: 16 }, (_, index) => ({
        id: now + index,
        left: 4 + Math.random() * 90,
        size: 9 + Math.random() * 11,
        color: COLOURS[index % COLOURS.length],
        delay: Math.random() * 0.7,
        duration: 2.6 + Math.random() * 1.2,
        drift: (Math.random() - 0.5) * 180,
        spin: 160 + Math.random() * 320,
        radius: index % 3 === 0 ? '60% 40% 55% 45%' : index % 3 === 1 ? '50%' : '70% 30% 65% 35%',
      }))
      setPetals(next)
      window.clearTimeout(timeout)
      timeout = window.setTimeout(() => setPetals([]), 4200)
    }
    window.addEventListener('luna:celebrate', handler)
    return () => {
      window.removeEventListener('luna:celebrate', handler)
      window.clearTimeout(timeout)
    }
  }, [])

  if (petals.length === 0) return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {petals.map((petal) => (
        <span
          key={petal.id}
          className="petal"
          style={
            {
              left: `${petal.left}%`,
              width: petal.size,
              height: petal.size * 0.72,
              backgroundColor: petal.color,
              opacity: 0.85,
              borderRadius: petal.radius,
              '--drift': `${petal.drift}px`,
              '--spin': `${petal.spin}deg`,
              '--dur': `${petal.duration}s`,
              '--delay': `${petal.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
