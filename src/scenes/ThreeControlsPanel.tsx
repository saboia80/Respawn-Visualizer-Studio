import type { SceneLayer, LayerType } from '../visualizerScene'
import type { ParticleFormation } from './ParticleDance3D'
import type { Scene3DMode } from './scene3DTypes'

type Props = {
  mode3D: boolean
  mode: Scene3DMode
  formation: ParticleFormation
  count: number
  speed: number
  depth: number
  ringSpeed: number
  ringScale: number
  terrainSpeed: number
  terrainAmplitude: number
  layers: SceneLayer[]
  onAddElement: (type: LayerType) => void
  onRemoveElement: (id: string) => void
  onModeChange: (value: Scene3DMode) => void
  onFormation: (value: ParticleFormation) => void
  onCount: (value: number) => void
  onSpeed: (value: number) => void
  onDepth: (value: number) => void
  onRingSpeed: (value: number) => void
  onRingScale: (value: number) => void
  onTerrainSpeed: (value: number) => void
  onTerrainAmplitude: (value: number) => void
}

export default function ThreeControlsPanel({
  mode3D,
  mode,
  formation,
  count,
  speed,
  depth,
  ringSpeed,
  ringScale,
  terrainSpeed,
  terrainAmplitude,
  layers,
  onAddElement,
  onRemoveElement,
  onModeChange,
  onFormation,
  onCount,
  onSpeed,
  onDepth,
  onRingSpeed,
  onRingScale,
  onTerrainSpeed,
  onTerrainAmplitude,
}: Props) {
  return (
    <aside
      className={mode3D ? 'three-controls' : 'three-controls two-d-elements-panel'}
      aria-label={mode3D ? 'Controles das cenas 3D' : 'Elementos 2D'}
    >
      {!mode3D && (
        <>
          <section className="three-control-section selected">
            <h2 className="three-controls-title">ELEMENTOS 2D</h2>
            <div className="two-d-element-list">
              {([
                ['circular-spectrum', 'Circular Spectrum'],
                ['spectrum-bars', 'Spectrum Bars'],
                ['waveform', 'Waveform'],
                ['particles', 'Particles'],
              ] as [LayerType, string][]).map(([type, label]) => (
                <button
                  className="two-d-element-add"
                  key={type}
                  type="button"
                  onClick={() => onAddElement(type)}
                >
                  <span>{label}</span>
                  <span aria-hidden="true">+</span>
                </button>
              ))}
            </div>
          </section>
          <section className="three-control-section">
            <h2 className="three-controls-title">NA CENA · {layers.length}</h2>
            {layers.length === 0
              ? <p className="two-d-empty-state">Nenhum elemento adicionado.</p>
              : (
                <div className="two-d-layer-list">
                  {layers.map((layer) => (
                    <div className="two-d-layer-item" key={layer.id}>
                      <span>{({
                        'circular-spectrum': 'Circular Spectrum',
                        'spectrum-bars': 'Spectrum Bars',
                        waveform: 'Waveform',
                        particles: 'Particles',
                      })[layer.type]}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveElement(layer.id)}
                        aria-label={`Remover elemento ${layer.type}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
          </section>
        </>
      )}
      {mode3D && <section className={mode === 'rings' ? 'three-control-section selected' : 'three-control-section'}>
        <button
          className="three-controls-title"
          type="button"
          aria-pressed={mode === 'rings'}
          onClick={() => onModeChange('rings')}
        >
          NEON EQUALIZER RINGS
        </button>
        <label>
          Ring scale
          <input
            type="range"
            min=".7"
            max="1.8"
            step=".05"
            value={ringScale}
            onChange={(event) => onRingScale(Number(event.target.value))}
          />
        </label>
        <label>
          Rotation
          <input
            type="range"
            min=".25"
            max="3"
            step=".05"
            value={ringSpeed}
            onChange={(event) => onRingSpeed(Number(event.target.value))}
          />
        </label>
      </section>}

      {mode3D && <section className={mode === 'particles' ? 'three-control-section selected' : 'three-control-section'}>
        <button
          className="three-controls-title"
          type="button"
          aria-pressed={mode === 'particles'}
          onClick={() => onModeChange('particles')}
        >
          PARTICLE DANCE 3D
        </button>
        <label>
          Formation
          <select value={formation} onChange={(event) => onFormation(event.target.value as ParticleFormation)}>
            <option value="galaxy">Galaxy</option>
            <option value="sphere">Sphere</option>
            <option value="wave">Wave</option>
            <option value="vortex">Vortex</option>
          </select>
        </label>
        <label>
          Particles
          <input
            type="range"
            min="300"
            max="45000"
            step="500"
            value={count}
            onChange={(event) => onCount(Number(event.target.value))}
          />
        </label>
        <label>
          Speed
          <input
            type="range"
            min=".25"
            max="3"
            step=".05"
            value={speed}
            onChange={(event) => onSpeed(Number(event.target.value))}
          />
        </label>
        <label>
          Depth
          <input
            type="range"
            min=".7"
            max="1.8"
            step=".05"
            value={depth}
            onChange={(event) => onDepth(Number(event.target.value))}
          />
        </label>
      </section>}
      {mode3D && <section className={mode === 'terrain' ? 'three-control-section selected' : 'three-control-section'}>
        <button
          className="three-controls-title"
          type="button"
          aria-pressed={mode === 'terrain'}
          onClick={() => onModeChange('terrain')}
        >
          NEON TERRAIN
        </button>
        <p className="three-control-description">Malha neon que ondula com o grave.</p>
        <label>
          Wave speed
          <input
            type="range"
            min=".25"
            max="3"
            step=".05"
            value={terrainSpeed}
            onChange={(event) => onTerrainSpeed(Number(event.target.value))}
          />
        </label>
        <label>
          Bass response
          <input
            type="range"
            min=".2"
            max="2.5"
            step=".05"
            value={terrainAmplitude}
            onChange={(event) => onTerrainAmplitude(Number(event.target.value))}
          />
        </label>
      </section>}
    </aside>
  )
}
