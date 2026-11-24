import type { SceneLayer, LayerType, ParticleDirection } from '../visualizerScene'
import type { ParticleFormation, SpherePalette, VortexPalette, WavePalette } from './ParticleDance3D'
import type { Scene3DMode } from './scene3DTypes'
import type { SaturnPalette } from './SaturnRings3D'
import type { RingPalette } from './ThreeSceneParts'
import type { TerrainPalette } from './NeonTerrain'

type Props = {
  mode3D: boolean
  mode: Scene3DMode
  formation: ParticleFormation
  positionX: number
  positionY: number
  count: number
  speed: number
  depth: number
  ringPalette: RingPalette
  ringSensitivity: number
  ringHeightScale: number
  ringParticleSize: number
  ringCrispness: number
  ringRotationSpeed: number
  ringsVisible: boolean
  terrainPalette: TerrainPalette
  terrainSensitivity: number
  terrainHeight: number
  terrainSpeed: number
  terrainCrispness: number
  terrainDustVisible: boolean
  saturnPalette: SaturnPalette
  saturnSensitivity: number
  saturnShockwave: number
  saturnParticleSize: number
  saturnCrispness: number
  saturnSpeed: number
  saturnAsteroids: boolean
  vortexPalette: VortexPalette
  vortexSensitivity: number
  vortexFunnelStrength: number
  vortexParticleSize: number
  vortexCrispness: number
  vortexVisible: boolean
  wavePalette: WavePalette
  waveSensitivity: number
  waveStrength: number
  waveParticleSize: number
  waveCrispness: number
  waveVisible: boolean
  galaxySensitivity: number
  spherePalette: SpherePalette
  sphereSensitivity: number
  sphereWaveStrength: number
  sphereParticleSize: number
  sphereCrispness: number
  sphereRingsVisible: boolean
  onRouteLayer?: (id:string)=>void
  layers: SceneLayer[]
  onAddElement: (type: LayerType) => void
  onRemoveElement: (id: string) => void
  onParticleDirection: (id: string, direction: ParticleDirection) => void
  onModeChange: (value: Scene3DMode) => void
  onPositionX: (value: number) => void
  onPositionY: (value: number) => void
  onFormation: (value: ParticleFormation) => void
  onCount: (value: number) => void
  onSpeed: (value: number) => void
  onDepth: (value: number) => void
  onRingPalette: (value: RingPalette) => void
  onRingSensitivity: (value: number) => void
  onRingHeightScale: (value: number) => void
  onRingParticleSize: (value: number) => void
  onRingCrispness: (value: number) => void
  onRingRotationSpeed: (value: number) => void
  onRingsVisible: (value: boolean) => void
  onTerrainPalette: (value: TerrainPalette) => void
  onTerrainSensitivity: (value: number) => void
  onTerrainHeight: (value: number) => void
  onTerrainSpeed: (value: number) => void
  onTerrainCrispness: (value: number) => void
  onTerrainDustVisible: (value: boolean) => void
  onSaturnPalette: (value: SaturnPalette) => void
  onSaturnSensitivity: (value: number) => void
  onSaturnShockwave: (value: number) => void
  onSaturnParticleSize: (value: number) => void
  onSaturnCrispness: (value: number) => void
  onSaturnSpeed: (value: number) => void
  onSaturnAsteroids: (value: boolean) => void
  onVortexPalette: (value: VortexPalette) => void
  onVortexSensitivity: (value: number) => void
  onVortexFunnelStrength: (value: number) => void
  onVortexParticleSize: (value: number) => void
  onVortexCrispness: (value: number) => void
  onVortexVisible: (value: boolean) => void
  onWavePalette: (value: WavePalette) => void
  onWaveSensitivity: (value: number) => void
  onWaveStrength: (value: number) => void
  onWaveParticleSize: (value: number) => void
  onWaveCrispness: (value: number) => void
  onWaveVisible: (value: boolean) => void
  onGalaxySensitivity: (value: number) => void
  onSpherePalette: (value: SpherePalette) => void
  onSphereSensitivity: (value: number) => void
  onSphereWaveStrength: (value: number) => void
  onSphereParticleSize: (value: number) => void
  onSphereCrispness: (value: number) => void
  onSphereRingsVisible: (value: boolean) => void
}

export default function ThreeControlsPanel({
  mode3D,
  mode,
  formation,
  positionX,
  positionY,
  count,
  speed,
  depth,
  ringPalette,
  ringSensitivity,
  ringHeightScale,
  ringParticleSize,
  ringCrispness,
  ringRotationSpeed,
  terrainPalette,
  terrainSensitivity,
  terrainHeight,
  terrainSpeed,
  terrainCrispness,
  terrainDustVisible,
  saturnPalette,
  saturnSensitivity,
  saturnShockwave,
  saturnParticleSize,
  saturnCrispness,
  saturnSpeed,
  saturnAsteroids,
  vortexPalette,
  vortexSensitivity,
  vortexFunnelStrength,
  vortexParticleSize,
  vortexCrispness,
  wavePalette,
  waveSensitivity,
  waveStrength,
  waveParticleSize,
  waveCrispness,
  galaxySensitivity,
  spherePalette,
  sphereSensitivity,
  sphereWaveStrength,
  sphereParticleSize,
  sphereCrispness,
  sphereRingsVisible,
  layers,
  onAddElement,
  onRemoveElement,
  onParticleDirection,
  onRouteLayer,
  onModeChange,
  onPositionX,
  onPositionY,
  onFormation,
  onCount,
  onSpeed,
  onDepth,
  onRingPalette,
  onRingSensitivity,
  onRingHeightScale,
  onRingParticleSize,
  onRingCrispness,
  onRingRotationSpeed,
  onTerrainPalette,
  onTerrainSensitivity,
  onTerrainHeight,
  onTerrainSpeed,
  onTerrainCrispness,
  onTerrainDustVisible,
  onSaturnPalette,
  onSaturnSensitivity,
  onSaturnShockwave,
  onSaturnParticleSize,
  onSaturnCrispness,
  onSaturnSpeed,
  onSaturnAsteroids,
  onVortexPalette,
  onVortexSensitivity,
  onVortexFunnelStrength,
  onVortexParticleSize,
  onVortexCrispness,
  onWavePalette,
  onWaveSensitivity,
  onWaveStrength,
  onWaveParticleSize,
  onWaveCrispness,
  onGalaxySensitivity,
  onSpherePalette,
  onSphereSensitivity,
  onSphereWaveStrength,
  onSphereParticleSize,
  onSphereCrispness,
  onSphereRingsVisible,
}: Props) {
  return (
    <aside
      className={mode3D ? 'three-controls' : 'three-controls two-d-elements-panel'}
      aria-label={mode3D ? 'Controles das cenas 3D' : 'Elementos 2D'}
    >
      {mode3D && (
        <section className="three-control-section selected">
          <h2 className="three-controls-title">MODEL POSITION</h2>
          <label>
            Position X
            <input
              type="range"
              min="0"
              max="100"
              value={positionX}
              onChange={(event) => onPositionX(Number(event.target.value))}
            />
          </label>
          <label>
            Position Y
            <input
              type="range"
              min="0"
              max="100"
              value={positionY}
              onChange={(event) => onPositionY(Number(event.target.value))}
            />
          </label>
          <button
            className="three-position-reset"
            type="button"
            onClick={() => {
              onPositionX(50)
              onPositionY(50)
            }}
          >
            Reset position
          </button>
        </section>
      )}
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
                  className={`two-d-element-add${layers.some((layer) => layer.type === type) ? ' added' : ''}`}
                  key={type}
                  type="button"
                  disabled={layers.some((layer) => layer.type === type)}
                  aria-pressed={layers.some((layer) => layer.type === type)}
                  onClick={() => onAddElement(type)}
                >
                  <span>{label}</span>
                  <span aria-hidden="true">{layers.some((layer) => layer.type === type) ? '✓' : '+'}</span>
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
                    <div key={layer.id}>
                      <div className="two-d-layer-item">
                        <span>{layer.name||({
                          'circular-spectrum': 'Circular Spectrum',
                          'spectrum-bars': 'Spectrum Bars',
                          waveform: 'Waveform',
                          particles: 'Particles',
                        })[layer.type]}</span>
                        {onRouteLayer&&<button type="button" title="Audio Routing" onClick={()=>onRouteLayer(layer.id)}>Audio Routing</button>}
                        <button
                          type="button"
                          onClick={() => onRemoveElement(layer.id)}
                          aria-label={`Remover elemento ${layer.type}`}
                        >
                          ×
                        </button>
                      </div>
                      {layer.type === 'particles' && (
                        <label className="two-d-particle-direction">
                          Direção das partículas
                          <select
                            aria-label="Direção das partículas"
                            value={layer.animationSettings.direction ?? 'bottom-to-top'}
                            onChange={(event) => onParticleDirection(layer.id, event.target.value as ParticleDirection)}
                          >
                            <option value="top-to-bottom">De cima para baixo</option>
                            <option value="bottom-to-top">De baixo para cima</option>
                          </select>
                        </label>
                      )}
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
        <div className="ring-palette-list" aria-label="Paleta de cores dos anéis">
          {([
            ['cosmic', 'Cósmica', '#a855f7'],
            ['cyber', 'Cyberpunk', '#facc15'],
            ['emerald', 'Esmeralda', '#34d399'],
            ['solar', 'Solar', '#f97316'],
          ] as [RingPalette, string, string][]).map(([palette, label, swatch]) => (
            <button
              className={ringPalette === palette ? 'selected' : ''}
              key={palette}
              type="button"
              aria-pressed={ringPalette === palette}
              onClick={() => onRingPalette(palette)}
            >
              <span style={{ backgroundColor: swatch }} />
              {label}
            </button>
          ))}
        </div>
        <label>
          Pixel crispness
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={ringCrispness}
            onChange={(event) => onRingCrispness(Number(event.target.value))}
          />
        </label>
        <label>
          Equalizer bar height
          <input
            type="range"
            min=".2"
            max="3"
            step=".1"
            value={ringHeightScale}
            onChange={(event) => onRingHeightScale(Number(event.target.value))}
          />
        </label>
        <label>
          Particle size
          <input
            type="range"
            min=".01"
            max=".15"
            step=".005"
            value={ringParticleSize}
            onChange={(event) => onRingParticleSize(Number(event.target.value))}
          />
        </label>
        <label>
          Audio sensitivity
          <input
            type="range"
            min=".5"
            max="4"
            step=".1"
            value={ringSensitivity}
            onChange={(event) => onRingSensitivity(Number(event.target.value))}
          />
        </label>
        <label>
          Rotation speed
          <input
            type="range"
            min="0"
            max="3"
            step=".1"
            value={ringRotationSpeed}
            onChange={(event) => onRingRotationSpeed(Number(event.target.value))}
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
        {formation === 'galaxy' && <p className="three-control-description">Galáxia espiral com partículas reativas às frequências do áudio.</p>}
        {formation === 'sphere' && <p className="three-control-description">Esfera de partículas com ondas de áudio e anéis orbitais.</p>}
        {formation === 'vortex' && <p className="three-control-description">Funil de partículas com movimento e brilho reativos ao áudio.</p>}
        {formation === 'wave' && <p className="three-control-description">Oceano de partículas com ondas concêntricas reativas ao áudio.</p>}
        <label>
          Particles
          <input
            type="range"
            min="300"
            max="45000"
            step="100"
            value={count}
            onChange={(event) => onCount(Number(event.target.value))}
          />
        </label>
        <label>
          Speed
          <input
            type="range"
            min={formation === 'vortex' || formation === 'wave' ? '0' : formation === 'galaxy' ? '.1' : '.25'}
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
{mode3D && mode === 'particles' && formation === 'galaxy' && (
        <div className="formation-settings">
          <label>
            Audio sensitivity
            <input
              type="range"
              min=".5"
              max="3"
              step=".1"
              value={galaxySensitivity}
              onChange={(event) => onGalaxySensitivity(Number(event.target.value))}
            />
          </label>
        </div>
      )}
      {mode3D && mode === 'particles' && formation === 'sphere' && (
        <div className="formation-settings">
          <div className="sphere-palette-list" aria-label="Paleta de cores da esfera">
            {([
              ['cosmic', 'Cósmica', '#9333ea'],
              ['cyber', 'Cyberpunk', '#ec4899'],
              ['emerald', 'Esmeralda', '#10b981'],
              ['solar', 'Solar', '#ef4444'],
            ] as [SpherePalette, string, string][]).map(([palette, label, swatch]) => (
              <button
                className={spherePalette === palette ? 'selected' : ''}
                key={palette}
                type="button"
                aria-pressed={spherePalette === palette}
                onClick={() => onSpherePalette(palette)}
              >
                <span style={{ backgroundColor: swatch }} />
                {label}
              </button>
            ))}
          </div>
          <label>
            Audio sensitivity
            <input
              type="range"
              min=".5"
              max="3.5"
              step=".1"
              value={sphereSensitivity}
              onChange={(event) => onSphereSensitivity(Number(event.target.value))}
            />
          </label>
          <label>
            Wave strength
            <input
              type="range"
              min=".2"
              max="3"
              step=".1"
              value={sphereWaveStrength}
              onChange={(event) => onSphereWaveStrength(Number(event.target.value))}
            />
          </label>
          <label>
            Particle size
            <input
              type="range"
              min=".01"
              max=".12"
              step=".005"
              value={sphereParticleSize}
              onChange={(event) => onSphereParticleSize(Number(event.target.value))}
            />
          </label>
          <label>
            Pixel crispness
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={sphereCrispness}
              onChange={(event) => onSphereCrispness(Number(event.target.value))}

            />
          </label>
          <label className="sphere-rings-toggle">
            Exibir anéis orbitais
            <input
              type="checkbox"
              checked={sphereRingsVisible}
              onChange={(event) => onSphereRingsVisible(event.target.checked)}
            />
          </label>

        </div>
      )}
      {mode3D && mode === 'particles' && formation === 'vortex' && (
        <div className="formation-settings">
          <div className="vortex-palette-list" aria-label="Paleta de cores do vórtice">
            {([
              ['cosmic', 'Cósmica', '#a855f7'],
              ['cyber', 'Cyberpunk', '#facc15'],
              ['emerald', 'Esmeralda', '#34d399'],
              ['solar', 'Solar', '#f97316'],
            ] as [VortexPalette, string, string][]).map(([palette, label, swatch]) => (
              <button
                className={vortexPalette === palette ? 'selected' : ''}
                key={palette}
                type="button"
                aria-pressed={vortexPalette === palette}
                onClick={() => onVortexPalette(palette)}
              >
                <span style={{ backgroundColor: swatch }} />
                {label}
              </button>
            ))}
          </div>
          <label>
            Audio sensitivity
            <input
              type="range"
              min=".5"
              max="4"
              step=".1"
              value={vortexSensitivity}
              onChange={(event) => onVortexSensitivity(Number(event.target.value))}
            />
          </label>
          <label>
            Funnel strength
            <input
              type="range"
              min=".2"
              max="3"
              step=".1"
              value={vortexFunnelStrength}
              onChange={(event) => onVortexFunnelStrength(Number(event.target.value))}
            />
          </label>
          <label>
            Particle size
            <input
              type="range"
              min=".01"
              max=".15"
              step=".005"
              value={vortexParticleSize}
              onChange={(event) => onVortexParticleSize(Number(event.target.value))}
            />
          </label>
          <label>
            Pixel crispness
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={vortexCrispness}
              onChange={(event) => onVortexCrispness(Number(event.target.value))}
            />
          </label>

        </div>
      )}
      {mode3D && mode === 'particles' && formation === 'wave' && (
        <div className="formation-settings">
          <div className="wave-palette-list" aria-label="Paleta de cores da onda">
            {([
              ['cosmic', 'Cósmica', '#9333ea'],
              ['cyber', 'Cyberpunk', '#ec4899'],
              ['emerald', 'Esmeralda', '#10b981'],
              ['solar', 'Solar', '#ef4444'],
            ] as [WavePalette, string, string][]).map(([palette, label, swatch]) => (
              <button
                className={wavePalette === palette ? 'selected' : ''}
                key={palette}
                type="button"
                aria-pressed={wavePalette === palette}
                onClick={() => onWavePalette(palette)}
              >
                <span style={{ backgroundColor: swatch }} />
                {label}
              </button>
            ))}
          </div>
          <label>
            Audio sensitivity
            <input
              type="range"
              min=".5"
              max="4"
              step=".1"
              value={waveSensitivity}
              onChange={(event) => onWaveSensitivity(Number(event.target.value))}
            />
          </label>
          <label>
            Wave strength
            <input
              type="range"
              min=".2"
              max="3"
              step=".1"
              value={waveStrength}
              onChange={(event) => onWaveStrength(Number(event.target.value))}
            />
          </label>
          <label>
            Particle size
            <input
              type="range"
              min=".01"
              max=".15"
              step=".005"
              value={waveParticleSize}
              onChange={(event) => onWaveParticleSize(Number(event.target.value))}
            />
          </label>
          <label>
            Pixel crispness
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={waveCrispness}
              onChange={(event) => onWaveCrispness(Number(event.target.value))}
            />
          </label>

        </div>
      )}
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
        <p className="three-control-description">Montanhas synthwave, sol retrô e poeira neon reativos ao áudio.</p>
        <div className="terrain-palette-list" aria-label="Paleta de cores do terreno">
          {([
            ['cosmic', 'Cósmica', '#ec4899'],
            ['cyber', 'Cyberpunk', '#06b6d4'],
            ['emerald', 'Esmeralda', '#10b981'],
            ['solar', 'Solar', '#f97316'],
          ] as [TerrainPalette, string, string][]).map(([palette, label, swatch]) => (
            <button
              className={terrainPalette === palette ? 'selected' : ''}
              key={palette}
              type="button"
              aria-pressed={terrainPalette === palette}
              onClick={() => onTerrainPalette(palette)}
            >
              <span style={{ backgroundColor: swatch }} />
              {label}
            </button>
          ))}
        </div>
        <label>
          Pixel crispness
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={terrainCrispness}
            onChange={(event) => onTerrainCrispness(Number(event.target.value))}
          />
        </label>
        <label>
          Mountain height
          <input
            type="range"
            min=".2"
            max="3.5"
            step=".1"
            value={terrainHeight}
            onChange={(event) => onTerrainHeight(Number(event.target.value))}
          />
        </label>
        <label>
          Audio sensitivity
          <input
            type="range"
            min=".5"
            max="4"
            step=".1"
            value={terrainSensitivity}
            onChange={(event) => onTerrainSensitivity(Number(event.target.value))}
          />
        </label>
        <label>
          Displacement speed
          <input
            type="range"
            min="0"
            max="3"
            step=".1"
            value={terrainSpeed}
            onChange={(event) => onTerrainSpeed(Number(event.target.value))}
          />
        </label>
        <label className="terrain-dust-toggle">
          Show neon dust
          <input
            type="checkbox"
            checked={terrainDustVisible}
            onChange={(event) => onTerrainDustVisible(event.target.checked)}
          />
        </label>
      </section>}
      {mode3D && <section className={mode === 'saturn' ? 'three-control-section selected' : 'three-control-section'}>
        <button
          className="three-controls-title"
          type="button"
          aria-pressed={mode === 'saturn'}
          onClick={() => onModeChange('saturn')}
        >
          SATURN RINGS AUDIO REACTOR
        </button>
        <p className="three-control-description">Planeta central e campo orbital reativo ao áudio.</p>
        <div className="saturn-palette-list" aria-label="Paleta de cores">
          {([
            ['cosmic', 'Cósmica', '#a855f7'],
            ['cyber', 'Cyberpunk', '#facc15'],
            ['emerald', 'Esmeralda', '#34d399'],
            ['solar', 'Solar', '#f97316'],
          ] as [SaturnPalette, string, string][]).map(([palette, label, swatch]) => (
            <button
              className={saturnPalette === palette ? 'selected' : ''}
              key={palette}
              type="button"
              aria-pressed={saturnPalette === palette}
              onClick={() => onSaturnPalette(palette)}
            >
              <span style={{ backgroundColor: swatch }} />
              {label}
            </button>
          ))}
        </div>
        <label>
          Pixel crispness
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={saturnCrispness}
            onChange={(event) => onSaturnCrispness(Number(event.target.value))}
          />
        </label>
        <label>
          Shockwave
          <input
            type="range"
            min=".2"
            max="3"
            step=".1"
            value={saturnShockwave}
            onChange={(event) => onSaturnShockwave(Number(event.target.value))}
          />
        </label>
        <label>
          Asteroid size
          <input
            type="range"
            min=".01"
            max=".15"
            step=".005"
            value={saturnParticleSize}
            onChange={(event) => onSaturnParticleSize(Number(event.target.value))}
          />
        </label>
        <label>
          Audio sensitivity
          <input
            type="range"
            min=".5"
            max="4"
            step=".1"
            value={saturnSensitivity}
            onChange={(event) => onSaturnSensitivity(Number(event.target.value))}
          />
        </label>
        <label>
          Rotation speed
          <input
            type="range"
            min="0"
            max="3"
            step=".1"
            value={saturnSpeed}
            onChange={(event) => onSaturnSpeed(Number(event.target.value))}
          />
        </label>
        <label className="saturn-asteroid-toggle">
          Exibir campo de asteroides
          <input
            type="checkbox"
            checked={saturnAsteroids}
            onChange={(event) => onSaturnAsteroids(event.target.checked)}
          />
        </label>
      </section>}
    </aside>
  )
}
