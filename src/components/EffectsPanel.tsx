export type Effects = {
  audio: boolean
  particles: boolean
  glow: boolean
  neon: boolean
  symmetry: boolean
  reflection: boolean
  parallax: boolean
  camera: boolean
}

export type EffectKey = keyof Effects

type EffectsPanelProps = {
  effects: Effects
  onToggle: (key: EffectKey) => void
}

const effectNames: [EffectKey, string][] = [
  ['audio', 'Audio Reactive'],
  ['symmetry', 'Symmetry'],
  ['particles', 'Particles'],
  ['reflection', 'Reflection'],
  ['glow', 'Glow'],
  ['parallax', 'Depth / Parallax'],
  ['neon', 'Neon Lights'],
  ['camera', 'Camera Move'],
]

export default function EffectsPanel({ effects, onToggle }: EffectsPanelProps) {
  return (
    <section className="card effects">
      <div className="card-heading"><span>EFFECTS &amp; ELEMENTS</span></div>
      {effectNames.map(([key, label]) => (
        <label key={key}>
          {label}
          <button
            className={effects[key] ? 'toggle on' : 'toggle'}
            onClick={() => onToggle(key)}
            aria-label={`${label}: ${effects[key] ? 'ativado' : 'desativado'}`}
            aria-pressed={effects[key]}
          >
            {effects[key] ? '✓' : ''}
          </button>
        </label>
      ))}
    </section>
  )
}
