import { useState } from 'react'
import type { ChangeEvent, ReactNode, RefObject } from 'react'
import EffectsPanel, { type Effects, type EffectKey } from './EffectsPanel'
import GenrePanel from './GenrePanel'
import PalettePanel from './PalettePanel'
import PreviewCard from './PreviewCard'
import ProjectAssetsPanel, { type AssetKind } from './ProjectAssetsPanel'
import Sidebar from './Sidebar'

type AppShellProps = {
  audioRef: RefObject<HTMLAudioElement | null>
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  audioUrl: string
  audioName: string
  backgroundUrl: string
  backgroundName: string
  backgroundType: 'image' | 'video' | ''
  logoUrl: string
  logoName: string
  playing: boolean
  time: number
  duration: number
  volume: number
  muted: boolean
  color: string
  rainbow: boolean
  genre: string
  effects: Effects
  notice: string
  sceneOverlay: ReactNode
  threeControls: ReactNode
  sceneModeSwitch: ReactNode
  onColorChange: (color: string) => void
  onRainbowChange: (enabled: boolean) => void
  onGenreChange: (genre: string) => void
  onToggleEffect: (key: EffectKey) => void
  onImportAsset: (event: ChangeEvent<HTMLInputElement>, kind: AssetKind) => void
  onRemoveAsset: (kind: AssetKind) => void
  onExportPreview: () => void
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onToggleMute: () => void
  onVolumeChange: (volume: number) => void
  onAudioMetadata: (duration: number) => void
  onAudioTimeUpdate: (time: number) => void
  onAudioEnded: () => void
  onGenerate: (model: string, resolution: string) => void
}

const resolutions = ['1920 × 1080 (16:9)', '1080 × 1920 (9:16)', '1080 × 1080 (1:1)']

export default function AppShell(props: AppShellProps) {
  const [activeTab, setActiveTab] = useState('Create')
  const [prompt, setPrompt] = useState('Futuristic music visualizer for an electronic track. Neon lights, particles, symmetrical mountain landscape, reflective water, cosmic sky.')
  const [model, setModel] = useState('Visualizer Pro v2')
  const [resolution, setResolution] = useState(resolutions[0])

  return (
    <main className="app-shell">
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />
      <section className="content">
        <header>
          <div>
            <span className="overline">RESPAWN RECORDS / {activeTab.toUpperCase()}</span>
            <h1>{activeTab === 'Create' ? 'Create your visualizer' : activeTab}</h1>
          </div>
          <span className="live-status"><i /> {props.notice}</span>
        </header>
        <div className="top-grid">
          <section className="card create-card">
            <div className="card-heading">
              <span>AI Visual Designer</span>
              <button onClick={() => setPrompt('')}>Clear</button>
            </div>
            <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={500} />
            <small>{prompt.length} / 500</small>
            <label>
              MODEL
              <select value={model} onChange={(event) => setModel(event.target.value)}>
                <option>Visualizer Pro v2</option>
                <option>Visualizer Studio v1</option>
                <option>Minimal Wave v1</option>
              </select>
            </label>
            <label>
              DURATION
              <select><option>3:00</option><option>2:15</option><option>1:30</option></select>
            </label>
            <label>
              RESOLUTION
              <select value={resolution} onChange={(event) => setResolution(event.target.value)}>
                {resolutions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <button className="generate" onClick={() => props.onGenerate(model, resolution)}>✦ GENERATE</button>
          </section>
          <PreviewCard
            stageRef={props.stageRef}
            canvasRef={props.canvasRef}
            audioRef={props.audioRef}
            audioUrl={props.audioUrl}
            backgroundUrl={props.backgroundUrl}
            backgroundType={props.backgroundType}
            logoUrl={props.logoUrl}
            playing={props.playing}
            time={props.time}
            duration={props.duration}
            volume={props.volume}
            muted={props.muted}
            sceneOverlay={props.sceneOverlay}
            threeControls={props.threeControls}
            sceneModeSwitch={props.sceneModeSwitch}
            onExport={props.onExportPreview}
            onTogglePlay={props.onTogglePlay}
            onSeek={props.onSeek}
            onToggleMute={props.onToggleMute}
            onVolumeChange={props.onVolumeChange}
            onAudioMetadata={props.onAudioMetadata}
            onAudioTimeUpdate={props.onAudioTimeUpdate}
            onAudioEnded={props.onAudioEnded}
          />
        </div>
        <div className="bottom-grid">
          <PalettePanel
            color={props.color}
            rainbow={props.rainbow}
            onColorChange={props.onColorChange}
            onRainbowChange={props.onRainbowChange}
          />
          <GenrePanel genre={props.genre} onGenreChange={props.onGenreChange} />
          <EffectsPanel effects={props.effects} onToggle={props.onToggleEffect} />
          <ProjectAssetsPanel
            audioUrl={props.audioUrl}
            audioName={props.audioName}
            backgroundName={props.backgroundName}
            backgroundUrl={props.backgroundUrl}
            backgroundType={props.backgroundType}
            logoName={props.logoName}
            logoUrl={props.logoUrl}
            onImport={props.onImportAsset}
            onRemove={props.onRemoveAsset}
          />
        </div>
      </section>
    </main>
  )
}
