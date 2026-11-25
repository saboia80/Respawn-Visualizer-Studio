import { useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type { AppShellProps } from './AppShell'
import PreviewCard from './PreviewCard'
import SyncedBackgroundVideo from './SyncedBackgroundVideo'
import type { ConcertStageSettings, ConcertEffects, ConcertEffectSettings, ConcertSmokeSide } from './ConcertStageCanvas'
import '../conceptArt.css'

type Props = Pick<
  AppShellProps,
  | 'duration'
  | 'stageRef'
  | 'canvasRef'
  | 'onPreviewTargetMounted'
  | 'logoUrl'
  | 'backgroundUrl'
  | 'backgroundName'
  | 'backgroundType'
  | 'muted'
  | 'playing'
  | 'time'
  | 'volume'
  | 'analyser'
  | 'onExportPreview'
  | 'onTogglePlay'
  | 'onSeek'
  | 'onToggleMute'
  | 'onVolumeChange'
  | 'onImportAsset'
  | 'onRemoveAsset'
> & {
  editorBusy: boolean
  zoom: number
  onZoomChange: (zoom: number) => void
  active: boolean
  scene3DActive: boolean
  sceneOverlay: ReactNode
  threeControls: ReactNode
  sceneModeSwitch: ReactNode
  onSelectMediaShape: (id: string | null) => void
  mediaShapesOverlay: ReactNode
  mediaShapesQuickActions: ReactNode
  concertStageSettings: ConcertStageSettings
  onConcertStageSettingsChange: (settings: ConcertStageSettings) => void
}

const effectNames = ['lasers', 'smoke', 'fire'] as const
const effectLabels: Record<(typeof effectNames)[number], string> = {
  lasers: 'Volumetric lasers',
  smoke: 'Atmospheric smoke',
  fire: 'Stage fire',
} as const
const effectIcons: Record<(typeof effectNames)[number], string> = {
  lasers: '↗',
  smoke: '✦',
  fire: '♨',
} as const

export default function ConceptArtMode({
  active,
  editorBusy,
  zoom,
  onZoomChange,
  scene3DActive,
  sceneOverlay,
  threeControls,
  sceneModeSwitch,
  backgroundUrl,
  backgroundName,
  backgroundType,
  stageRef,
  canvasRef,
  onPreviewTargetMounted,
  logoUrl,
  playing,
  time,
  duration,
  volume,
  muted,
  analyser,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onVolumeChange,
  onExportPreview,
  onImportAsset,
  onRemoveAsset,
  mediaShapesOverlay,
  mediaShapesQuickActions,
  onSelectMediaShape,
  concertStageSettings,
  onConcertStageSettingsChange,
}: Props) {
  const [signalLevel, setSignalLevel] = useState(0)
  const importScene = (event: ChangeEvent<HTMLInputElement>) => onImportAsset(event, 'background')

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

  const enabledEffectsCount = effectNames.filter((name) => concertStageSettings.effects[name].enabled).length
  const liveSignal = Boolean(playing && analyser)

  return (
    <section className="concept-art content" inert={editorBusy} hidden={!active} aria-hidden={!active}>
      <header className="concept-header">
        <div>
          <span className="overline">RESPAWN RECORDS / CONCEPT ART MODE</span>
          <h1>Concert Stage</h1>
        </div>
        <span className={`live-status ${playing ? 'is-live' : ''}`}>
          <i aria-hidden="true" />
          {playing ? 'LIVE AUDIO' : 'STAGE PREVIEW'}
        </span>
      </header>

      <div className="concept-grid">
        <aside className="concept-panel" aria-label="Stage setup">
          <div className="concept-block">
            <div className="concept-label">MODE <span>01</span></div>
            <div className="concept-mode active">
              <span className="concept-mode-badge" aria-hidden="true">◉</span>
              <span className="concept-mode-copy">
                <b>Concept Art</b>
                <small>Concert Stage</small>
              </span>
            </div>
          </div>

          <div className="concept-block">
            <div className="concept-label">SCENE ASSET</div>
            <div className={`scene-asset ${backgroundUrl ? 'has-asset' : 'is-empty'}`}>
              <div className="scene-asset-media">
                {backgroundUrl
                  ? backgroundType === 'video'
                    ? <SyncedBackgroundVideo src={backgroundUrl} playing={playing} time={time} />
                    : <img src={backgroundUrl} alt={backgroundName || 'Imported scene'} />
                  : <div className="scene-asset-placeholder" aria-hidden="true">＋</div>}
              </div>
              <div className="scene-asset-meta">
                <b title={backgroundName || 'No scene asset'}>{backgroundName || 'No scene asset'}</b>
                <small>{backgroundUrl ? 'IMPORTED SCENE' : 'IMPORT IMAGE OR VIDEO'}</small>
              </div>
              {backgroundUrl && (
                <button
                  type="button"
                  className="scene-asset-remove"
                  onClick={() => onRemoveAsset('background')}
                  aria-label="Remove scene image"
                  title="Remove scene asset"
                >
                  ×
                </button>
              )}
            </div>
            <label className="concept-upload">
              <span>＋ Import scene</span>
              <input type="file" accept="image/*,video/*" onChange={importScene} />
            </label>
          </div>

          <div className="concept-block concept-scene-reactivity">
            <div className="concept-label">SCENE REACTIVITY</div>
            <label className={`concept-toggle ${!backgroundUrl ? 'is-disabled' : ''}`}>
              <span>Audio reactive</span>
              <input
                type="checkbox"
                checked={concertStageSettings.sceneAudioReactive}
                disabled={!backgroundUrl}
                onChange={(event) => updateSettings({ sceneAudioReactive: event.target.checked })}
              />
            </label>
            {concertStageSettings.sceneAudioReactive && (
              <div className="concept-subcontrol">
                <Control
                  label="Reactivity"
                  value={concertStageSettings.sceneReactivity}
                  onChange={(value) => updateSettings({ sceneReactivity: value })}
                />
              </div>
            )}
          </div>

          <div className="concept-block">
            <div className="concept-label">
              EFFECT STACK <span>{enabledEffectsCount}/{effectNames.length}</span>
            </div>
            <div className="effect-stack-list">
              {effectNames.map((name) => {
                const isEnabled = concertStageSettings.effects[name].enabled
                return (
                  <button
                    className={`effect-row ${isEnabled ? 'enabled' : ''}`}
                    key={name}
                    type="button"
                    aria-pressed={isEnabled}
                    onClick={() => toggleEffect(name)}
                  >
                    <span className="effect-row-main">
                      <span className="effect-row-icon" aria-hidden="true">{effectIcons[name]}</span>
                      <span className="effect-row-label">{effectLabels[name]}</span>
                    </span>
                    <span className="effect-row-state">{isEnabled ? '✓ ON' : 'OFF'}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {mediaShapesQuickActions && (
            <div className="concept-block concept-quick-actions">
              {mediaShapesQuickActions}
            </div>
          )}
        </aside>

        <div className="concept-preview">
          {active && (
            <PreviewCard
              zoom={zoom}
              onZoomChange={onZoomChange}
              stageRef={stageRef}
              canvasRef={canvasRef}
              onPreviewTargetMounted={onPreviewTargetMounted}
              backgroundUrl={backgroundUrl}
              backgroundType={backgroundType}
              logoUrl={logoUrl}
              playing={playing}
              time={time}
              duration={duration}
              volume={volume}
              muted={muted}
              analyser={analyser}
              scene3DActive={scene3DActive}
              sceneOverlay={
                <>
                  {sceneOverlay}
                  <div className="concept-hud">
                    <span className={liveSignal ? 'signal-live' : ''}>
                      <i aria-hidden="true" />
                      {liveSignal ? 'LIVE INPUT' : 'WAITING FOR AUDIO'}
                    </span>
                    <span className="concept-hud-signal">
                      SIGNAL {liveSignal ? `${Math.round(signalLevel * 100)}%` : '—'}
                    </span>
                  </div>
                </>
              }
              concertStageSettings={concertStageSettings}
              visualizerMode="concert-stage"
              active={active}
              onSignalLevel={setSignalLevel}
              mediaShapesOverlay={mediaShapesOverlay}
              onDeselectMediaShape={() => onSelectMediaShape(null)}
              threeControls={threeControls}
              sceneModeSwitch={sceneModeSwitch}
              onExport={onExportPreview}
              onTogglePlay={onTogglePlay}
              onSeek={onSeek}
              onToggleMute={onToggleMute}
              onVolumeChange={onVolumeChange}
            />
          )}
          <div className="concept-tip">
            <span className="concept-tip-mark" aria-hidden="true">✦</span>
            <span><b>Tip</b> Load a track to drive the stage effects. Audio analysis and rendering stay local in your browser.</span>
          </div>
        </div>

        <aside className="concept-inspector" aria-label="Stage inspector">
          <div className="concept-inspector-title">
            <span>INSPECTOR</span>
            <span aria-hidden="true">☷</span>
          </div>

          <div className="concept-card">
            <h3><span aria-hidden="true">◉</span> Global response</h3>
            <Control
              label="Intensity"
              value={concertStageSettings.intensity}
              onChange={(value) => updateSettings({ intensity: value })}
            />
            <Control
              label="Audio sensitivity"
              value={concertStageSettings.sensitivity}
              onChange={(value) => updateSettings({ sensitivity: value })}
            />
            <div className="energy-bar" aria-hidden="true">
              <span>LOW</span>
              <span className="energy-bar-track">
                <i style={{ width: `${liveSignal ? Math.min(100, Math.max(0, signalLevel * 100)) : 0}%` }} />
              </span>
              <span>PEAK</span>
            </div>
            <small className="signal-caption">
              {liveSignal ? 'Measured live from audio spectrum' : 'Signal meter waits for audio playback'}
            </small>
          </div>

          {effectNames.map((name) => {
            const effect = concertStageSettings.effects[name]
            return (
              <details className="concept-card effect-settings" key={name}>
                <summary>
                  <span className="effect-summary-main">
                    <span className="effect-swatch" style={{ backgroundColor: effect.color }} aria-hidden="true" />
                    <span>{effectLabels[name]} settings</span>
                  </span>
                  <span className={`effect-pill ${effect.enabled ? 'is-on' : ''}`}>
                    {effect.enabled ? 'Active' : 'Muted'}
                  </span>
                </summary>
                <div className="effect-settings-body">
                  <label className="concept-toggle">
                    <span>Enabled</span>
                    <input
                      type="checkbox"
                      checked={effect.enabled}
                      onChange={(event) => updateEffect(name, { enabled: event.target.checked })}
                    />
                  </label>
                  <label className="concept-color">
                    <span>Color</span>
                    <input
                      type="color"
                      value={effect.color}
                      onChange={(event) => updateEffect(name, { color: event.target.value })}
                    />
                  </label>
                  {name === 'smoke' && (
                    <label className="concept-smoke-side">
                      <span>Side</span>
                      <select
                        value={concertStageSettings.effects.smoke.side}
                        onChange={(event) => updateSmokeSide(event.target.value as ConcertSmokeSide)}
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="both">Both</option>
                      </select>
                    </label>
                  )}
                  <Control
                    label="Intensity"
                    value={effect.intensity}
                    onChange={(value) => updateEffect(name, { intensity: value })}
                  />
                  <Control
                    label="Speed"
                    value={effect.speed}
                    onChange={(value) => updateEffect(name, { speed: value })}
                    min={0}
                    max={200}
                    suffix="%"
                  />
                </div>
              </details>
            )
          })}

          <div className="engine">
            <span className="engine-main">
              <i className={liveSignal ? 'is-active' : ''} aria-hidden="true" />
              CANVAS 2D • REAL-TIME AUDIO
            </span>
            <span className={`engine-status ${liveSignal ? 'is-active' : ''}`}>
              {liveSignal ? 'SIGNAL ACTIVE' : 'NO SIGNAL'}
            </span>
          </div>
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
      <span className="concept-control-head">
        <span>{label}</span>
        <b>{value}{suffix}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}