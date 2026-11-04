import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties, ReactNode } from 'react'
import type { AppShellProps } from './AppShell'
import ConcertStageCanvas from './ConcertStageCanvas'
import type { ConcertStageSettings, ConcertEffects, ConcertEffectSettings, ConcertSmokeSide } from './ConcertStageCanvas'
import '../conceptArt.css'

type Props = Pick<
  AppShellProps,
  | 'audioUrl'
  | 'audioName'
  | 'backgroundUrl'
  | 'backgroundName'
  | 'backgroundType'
  | 'playing'
  | 'time'
  | 'duration'
  | 'analyser'
  | 'onTogglePlay'
  | 'onSeek'
  | 'onImportAsset'
  | 'onRemoveAsset'
> & {
  active: boolean
  onDeselectMediaShape: () => void
  mediaShapesOverlay: ReactNode
  mediaShapesQuickActions: ReactNode
  concertStageSettings: ConcertStageSettings
  onConcertStageSettingsChange: (settings: ConcertStageSettings) => void
}

const effectLabels = {
  lasers: 'Volumetric lasers',
  smoke: 'Atmospheric smoke',
  flashes: 'Beat flashes',
  fire: 'Stage fire',
} as const

export default function ConceptArtMode({
  active,
  audioUrl,
  audioName,
  backgroundUrl,
  backgroundName,
  backgroundType,
  playing,
  time,
  duration,
  analyser,
  onTogglePlay,
  onSeek,
  onImportAsset,
  onRemoveAsset,
  mediaShapesOverlay,
  mediaShapesQuickActions,
  onDeselectMediaShape,
  concertStageSettings,
  onConcertStageSettingsChange,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const fullscreenRef = useRef<HTMLDivElement>(null)
  const [signalLevel, setSignalLevel] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const importAudio = (event: ChangeEvent<HTMLInputElement>) => onImportAsset(event, 'audio')
  const importScene = (event: ChangeEvent<HTMLInputElement>) => onImportAsset(event, 'background')
  const sceneReactiveEnergy = concertStageSettings.sceneAudioReactive && backgroundUrl && playing && analyser
    ? Math.min(1, signalLevel * concertStageSettings.sceneReactivity / 50)
    : 0

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === fullscreenRef.current)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  const toggleFullscreen = async () => {
    const screen = fullscreenRef.current
    if (!screen) return
    setFullscreenError('')
    try {
      if (document.fullscreenElement === screen) await document.exitFullscreen()
      else await screen.requestFullscreen()
    } catch (error) {
      console.error('Não foi possível alternar para tela cheia:', error)
      setFullscreenError('Não foi possível abrir a tela cheia.')
    }
  }

  const updateEffect = (name: keyof ConcertEffects, settings: Partial<ConcertEffectSettings>) => {
    onConcertStageSettingsChange({
      ...concertStageSettings,
      effects: {
        ...concertStageSettings.effects,
        [name]: { ...concertStageSettings.effects[name], ...settings },
      },
    })
  }
  const toggleEffect = (name: keyof ConcertEffects) => updateEffect(name, { enabled: !concertStageSettings.effects[name].enabled })
  const updateComposition = (changes: Partial<ConcertStageSettings['composition']>) => {
    onConcertStageSettingsChange({
      ...concertStageSettings,
      composition: { ...concertStageSettings.composition, ...changes },
    })
  }
  const updateSettings = (changes: Partial<ConcertStageSettings>) => {
    onConcertStageSettingsChange({ ...concertStageSettings, ...changes })
  }
  const updateSmokeSide = (side: ConcertSmokeSide) => {
    onConcertStageSettingsChange({
      ...concertStageSettings,
      effects: {
        ...concertStageSettings.effects,
        smoke: { ...concertStageSettings.effects.smoke, side },
      },
    })
  }

  return (
    <section className="concept-art content" hidden={!active} aria-hidden={!active}>
      <header>
        <div>
          <span className="overline">RESPAWN RECORDS / CONCEPT ART MODE</span>
          <h1>Concert Stage</h1>
        </div>
        <span className="live-status"><i /> {playing ? 'LIVE AUDIO' : 'STAGE PREVIEW'}</span>
      </header>
      <div className="concept-grid">
        <aside className="concept-panel">
          <div className="concept-label">MODE <span>01</span></div>
          <div className="concept-mode active"><b>◉ Concept Art</b><small>Concert Stage</small></div>
          <div className="concept-label">SCENE ASSET</div>
          <div className="scene-asset">
            {backgroundUrl
              ? backgroundType === 'video'
                ? <video src={backgroundUrl} muted autoPlay loop playsInline />
                : <img src={backgroundUrl} alt={backgroundName || 'Imported scene'} />
              : <div className="scene-asset-placeholder" aria-hidden="true">＋</div>}
            <div>
              <b>{backgroundName || 'No scene asset'}</b>
              <small>{backgroundUrl ? 'IMPORTED SCENE' : 'IMPORT IMAGE OR VIDEO'}</small>
            </div>
            {backgroundUrl && <button type="button" onClick={() => onRemoveAsset('background')} aria-label="Remove scene image">×</button>}
          </div>
          <label className="concept-upload">
            ＋ Import scene
            <input type="file" accept="image/*,video/*" onChange={importScene} />
          </label>
          <div className="concept-scene-reactivity">
            <div className="concept-label">SCENE REACTIVITY</div>
            <label className="concept-toggle">
              Audio reactive
              <input
                type="checkbox"
                checked={concertStageSettings.sceneAudioReactive}
                disabled={!backgroundUrl}
                onChange={(event) => updateSettings({ sceneAudioReactive: event.target.checked })}
              />
            </label>
            {concertStageSettings.sceneAudioReactive && (
              <Control label="Reactivity" value={concertStageSettings.sceneReactivity} onChange={(value) => updateSettings({ sceneReactivity: value })} />
            )}
          </div>
          <div className="concept-label">EFFECT STACK <span>{Object.values(concertStageSettings.effects).filter((effect) => effect.enabled).length}/4</span></div>
          {(Object.keys(effectLabels) as (keyof ConcertEffects)[]).map((name) => (
            <button
              className={`effect-row ${concertStageSettings.effects[name].enabled ? 'enabled' : ''}`}
              key={name}
              type="button"
              aria-pressed={concertStageSettings.effects[name].enabled}
              onClick={() => toggleEffect(name)}
            >
              <span>{concertStageSettings.effects[name].enabled ? '✓' : ''}</span>
              {name === 'lasers' ? '↗ ' : name === 'smoke' ? '✦ ' : name === 'flashes' ? '⚡ ' : '♨ '}
              {effectLabels[name]}
            </button>
          ))}
          {mediaShapesQuickActions}
        </aside>

        <div className="concept-preview">
          <div className="concept-stage-screen" ref={fullscreenRef}>
            <div
              className="concept-stage"
              ref={stageRef}
              data-scene-reactive={concertStageSettings.sceneAudioReactive ? 'on' : 'off'}
              style={{
                '--scene-reactive-scale': 1 + sceneReactiveEnergy * 0.06,
                '--scene-reactive-brightness': 1 + sceneReactiveEnergy * 0.35,
                '--scene-reactive-saturation': 1 + sceneReactiveEnergy * 0.2,
              } as CSSProperties}
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.code !== 'Space' || event.repeat || event.target !== event.currentTarget) return
                if (event.currentTarget.querySelector('.media-shape-object.selected')) return
                event.preventDefault()
                onTogglePlay()
              }}
              onPointerDown={(event) => {
                if (!(event.target instanceof Element) || !event.target.closest('.media-shape-object')) {
                  onDeselectMediaShape()
                  event.currentTarget.focus({ preventScroll: true })
                }
              }}
            >
              {backgroundUrl && backgroundType === 'video'
                ? <video className="concept-stage-background" src={backgroundUrl} muted autoPlay loop playsInline />
                : backgroundUrl && <img className="concept-stage-background" src={backgroundUrl} alt={backgroundName || 'Concert stage background'} />}
              <div className="concept-vignette" />
              {mediaShapesOverlay}
              <ConcertStageCanvas
                active={active}
                analyser={analyser}
                playing={playing}
                sensitivity={concertStageSettings.sensitivity}
                intensity={concertStageSettings.intensity}
                effects={concertStageSettings.effects}
                composition={concertStageSettings.composition}
                onSignalLevel={setSignalLevel}
              />
              {!isFullscreen && (
                <button
                  className="concept-fullscreen-button"
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Enter fullscreen"
                  title="Enter fullscreen"
                >
                  ⤢
                </button>
              )}
              {fullscreenError && <span className="concept-fullscreen-error" role="status">{fullscreenError}</span>}
              <div className="concept-hud">
                <span className={playing && analyser ? 'signal-live' : ''}><i /> {playing && analyser ? 'LIVE INPUT' : 'WAITING FOR AUDIO'}</span>
                <span>SIGNAL {playing && analyser ? `${Math.round(signalLevel * 100)}%` : '—'}</span>
              </div>
            </div>
          </div>
          <div className="concept-transport">
            <div><b>{audioName || 'Nenhum áudio carregado'}</b><small>Audio input / local preview</small></div>
            <button className="concept-play" type="button" onClick={onTogglePlay} disabled={!audioUrl} aria-label={playing ? 'Pause audio' : 'Play audio'}>{playing ? 'Ⅱ' : '▶'}</button>
            <input type="range" min="0" max={duration || 0} value={time} onChange={(event) => onSeek(Number(event.target.value))} aria-label="Audio position" />
            <span>{format(time)} / {format(duration)}</span>
          </div>
          <div className="concept-tip">✦ <b>Tip</b> Load a track to drive the stage effects. Audio analysis and rendering stay local in your browser.</div>
        </div>

        <aside className="concept-inspector">
          <div className="concept-inspector-title">INSPECTOR <span>☷</span></div>
          <div className="concept-card">
            <h3>◉ Global response</h3>
            <Control label="Intensity" value={concertStageSettings.intensity} onChange={(value) => updateSettings({ intensity: value })} />
            <Control label="Audio sensitivity" value={concertStageSettings.sensitivity} onChange={(value) => updateSettings({ sensitivity: value })} />
            <div className="energy-bar">
              <span>LOW</span>
              <i style={{ width: `${playing && analyser ? signalLevel * 100 : 0}%` }} />
              <span>PEAK</span>
            </div>
            <small className="signal-caption">{playing && analyser ? 'Measured live from audio spectrum' : 'Signal meter waits for audio playback'}</small>
          </div>
          <div className="concept-card">
            <h3>⌗ Ring composition</h3>
            <label className="concept-toggle">
              Reactive ring
              <input type="checkbox" checked={concertStageSettings.composition.ringEnabled} onChange={(event) => updateComposition({ ringEnabled: event.target.checked })} />
            </label>
            <label className="concept-color">
              Ring color
              <input type="color" value={concertStageSettings.composition.ringColor} onChange={(event) => updateComposition({ ringColor: event.target.value })} />
            </label>
            <Control label="Position X" value={concertStageSettings.composition.ringX} onChange={(value) => updateComposition({ ringX: value })} />
            <Control label="Position Y" value={concertStageSettings.composition.ringY} onChange={(value) => updateComposition({ ringY: value })} />
            <Control label="Scale" value={concertStageSettings.composition.ringScale} onChange={(value) => updateComposition({ ringScale: value })} min={70} max={140} />
            <Control label="Thickness" value={concertStageSettings.composition.ringThickness} onChange={(value) => updateComposition({ ringThickness: value })} min={1} max={8} step={0.5} suffix="px" />
          </div>
          {(Object.keys(effectLabels) as (keyof ConcertEffects)[]).map((name) => (
            <details className="concept-card effect-settings" key={name}>
              <summary>{effectLabels[name]} settings</summary>
              <label className="concept-toggle">
                Enabled
                <input type="checkbox" checked={concertStageSettings.effects[name].enabled} onChange={(event) => updateEffect(name, { enabled: event.target.checked })} />
              </label>
              <label className="concept-color">
                Color
                <input type="color" value={concertStageSettings.effects[name].color} onChange={(event) => updateEffect(name, { color: event.target.value })} />
              </label>
              {name === 'smoke' && (
                <label className="concept-smoke-side">
                  Side
                  <select value={concertStageSettings.effects.smoke.side} onChange={(event) => updateSmokeSide(event.target.value as ConcertSmokeSide)}>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                    <option value="both">Both</option>
                  </select>
                </label>
              )}
              <Control label="Intensity" value={concertStageSettings.effects[name].intensity} onChange={(value) => updateEffect(name, { intensity: value })} />
              <Control label="Speed" value={concertStageSettings.effects[name].speed} onChange={(value) => updateEffect(name, { speed: value })} min={0} max={200} suffix="%" />
            </details>
          ))}
          <div className="engine">● CANVAS 2D • REAL-TIME AUDIO <span>{analyser && playing ? 'SIGNAL ACTIVE' : 'NO SIGNAL'}</span></div>
        </aside>
      </div>
    </section>
  )
}

function Control({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  suffix = '%',
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
}) {
  return (
    <label className="concept-control">
      <span>{label}<b>{value}{suffix}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

function format(value: number) {
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`
}
