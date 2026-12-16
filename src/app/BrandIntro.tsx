import { useLayoutEffect, useId, useState, type CSSProperties } from 'react'
import { ChevronsRight } from 'lucide-react'
import logo from '../assets/sstt.jpeg'
import './brand-intro.css'

type BrandIntroProps = {
  durationMs?: number
  particles?: number
  trails?: boolean
  highlights?: boolean
}

const maximumMs = 3000
const preference = '(prefers-reduced-motion: reduce)'

// A repeatable distribution keeps the composition stable on rerenders and resizes.
function Dust({ count }: { count: number }) {
  return (
    <span className="royal-dust">
      {Array.from({ length: count }, (_, i) => {
        const size = i % 9 === 0 ? 5 : 1 + (i % 3)
        return (
          <i
            key={i}
            style={
              {
                left: ((i * 61.803 + 4) % 100) + '%',
                top: ((i * i * 7.31 + 31 * i + 7) % 100) + '%',
                width: size,
                height: size,
                '--rise': -(16 + ((i * 29) % 94)) + 'px',
                '--drift': ((i * 17) % 46) - 23 + 'px',
                '--spark': 0.25 + ((i * 0.13) % 0.65),
              } as CSSProperties
            }
          />
        )
      })}
    </span>
  )
}

// The strands share a focal point but cross at different depths along the way.
function stream(strand: number) {
  return `M-20 ${408 + strand * 24}
    C145 ${-46 - strand * 15} 240 ${489 + strand * 24} 500 250`
}
function LightTrails({ compact }: { compact: boolean }) {
  const id = useId()
  return (
    <svg className="royal-streams" viewBox="0 0 1000 500" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#9b6629" stopOpacity=".22" />
          <stop offset=".27" stopColor="#efbe70" />
          <stop offset=".54" stopColor="#fff0c6" />
          <stop offset=".78" stopColor="#c58c44" />
          <stop offset="1" stopColor="#fff1c7" />
        </linearGradient>
      </defs>
      {[0, 180].map((angle) => (
        <g
          key={angle}
          transform={'rotate(' + angle + ' 500 250)'}
          stroke={'url(#' + id + ')'}
          strokeLinecap="round"
        >
          {[-4, -3, -2, -1, 1, 2, 3, 4]
            .filter((i) => !compact || Math.abs(i) % 2 === 0)
            .map((i) => (
              <path
                key={i}
                d={stream(i)}
                pathLength={100}
                opacity={0.67 - Math.abs(i) * 0.11}
                className="royal-thread"
                style={{ animationTimingFunction: 'cubic-bezier(.3,' + (0.41 - i * 0.045) + ',.55,.94)' }}
                strokeWidth={Math.abs(i) === 2 ? 1.15 : 0.85}
              />
            ))}
          <path d={stream(0)} pathLength={100} className="royal-thread" strokeWidth="1.45" />
          {[36, 23, 14, 8, 4].map((width, i) => (
            <path
              key={width}
              d={stream(0)}
              pathLength={100}
              className="royal-tip"
              stroke="#ffe4a3"
              strokeWidth={width}
              opacity={[0.026, 0.05, 0.1, 0.28, 1][i]}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

function Halo() {
  const id = useId()
  return (
    <svg viewBox="-250 -250 500 500" className="royal-halo" fill="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#daa85a" stopOpacity=".12" />
          <stop offset=".22" stopColor="#ffe8ab" />
          <stop offset=".46" stopColor="#ba8035" stopOpacity=".14" />
          <stop offset=".77" stopColor="#f4cf82" />
          <stop offset="1" stopColor="#dea757" stopOpacity=".18" />
        </linearGradient>
      </defs>
      <g stroke={'url(#' + id + ')'} strokeWidth=".7">
        <circle r="227" />
        <circle r="231" opacity=".45" />
        <circle r="238" strokeDasharray=".8 5.43" opacity=".78" />
      </g>
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={'rotate(' + angle + ')'} fill="#fad797">
          <path d="M0 -241 L3 -231 L0 -221 L-3 -231Z" />
          <path d="M-29 -229 Q-12 -230 -6 -232 L-6 -230Z M29 -229 Q12 -230 6 -232 L6 -230Z" />
        </g>
      ))}
    </svg>
  )
}

/** The Royal Awakening. A single CSS timeline shared by all four phases. */
export function BrandIntro({
  durationMs = maximumMs,
  particles = 36,
  trails = true,
  highlights = true,
}: BrandIntroProps) {
  const duration = Number.isFinite(durationMs) ? Math.min(maximumMs, durationMs) : maximumMs
  const [active, setActive] = useState(
    () => duration > 0 && !!window.matchMedia && !window.matchMedia(preference).matches,
  )
  const [compact] = useState(() => window.innerWidth < 700 || navigator.hardwareConcurrency <= 4)
  useLayoutEffect(() => {
    if (!active) return
    const finish = () => setActive(false)
    const motion = window.matchMedia(preference)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') finish()
    }
    // The curtain is transparent at 98%. Allow the final frame for cleanup even if CSS is cancelled.
    const timer = window.setTimeout(finish, duration * 0.98)
    motion.addEventListener?.('change', finish)
    window.addEventListener('keydown', key)
    window.addEventListener('pagehide', finish)
    if (motion.matches) finish()
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener?.('change', finish)
      window.removeEventListener('keydown', key)
      window.removeEventListener('pagehide', finish)
    }
  }, [active, duration])

  if (!active) return null
  return (
    <button
      type="button"
      autoFocus
      aria-label="Skip introduction"
      className="intro"
      style={{ '--royal-time': duration + 'ms' } as CSSProperties}
      onClick={() => setActive(false)}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setActive(false)
      }}
    >
      <span aria-hidden="true" className="royal-scene">
        <span className="royal-aura" />
        <Dust count={Math.max(0, Math.min(compact ? 16 : 56, particles))} />
        {trails && <LightTrails compact={compact} />}
        <span className="royal-flare" />
      </span>
      <span className="royal-stage" aria-hidden="true">
        <Halo />
        <span className="royal-mark">
          <span className="royal-plate">
            <img alt="SSTT" src={logo} fetchPriority="high" onError={() => setActive(false)} />
            {highlights && <span className="royal-sheen" />}
          </span>
          {highlights && <span className="royal-crown" />}
        </span>
      </span>
      <span className="royal-skip">
        Skip <ChevronsRight size={15} />
      </span>
    </button>
  )
}
