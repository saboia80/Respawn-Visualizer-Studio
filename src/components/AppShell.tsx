import MultiReactivityPanel from './MultiReactivityPanel'
import AudioStudio, { useAudioResponse } from './AudioStudio'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import EffectsPanel, { type Effects, type EffectKey } from './EffectsPanel'
import GenrePanel from './GenrePanel'
import PalettePanel from './PalettePanel'
import PreviewCard from './PreviewCard'
import ProjectAssetsPanel, { type AssetKind } from './ProjectAssetsPanel'
import Sidebar from './Sidebar'
import ConceptArtMode from './ConceptArtMode'
import Library from './Library'
import ExportStudio from './ExportStudio'
import type { LibraryProps } from './Library'
import type { editorDefaults } from '../projectSnapshot'
import { getAppRoute, getAppRouteById } from '../appRoutes'
import type { AppRouteId } from '../appRoutes'

export type AppShellProps = {
  onPrepareExportAudio: () => Promise<AnalyserNode>
  routingSelection?: string
  onRoutingSelection?: (value:string)=>void
  library: Omit<LibraryProps, 'onOpen'>
  settings: typeof editorDefaults
  onSetting: Dispatch<SetStateAction<typeof editorDefaults>>
  onEditorRoute: LibraryProps['onOpen']
  audioRef: RefObject<HTMLAudioElement | null>
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  onPreviewTargetMounted: () => void
  scene3DActive: boolean
  audioUrl: string
  audioName: string
  analyser: AnalyserNode | null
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
  mediaShapesOverlay: (active: boolean) => ReactNode
  mediaShapesPanel: ReactNode
  mediaShapesQuickActions: ReactNode
  onSelectMediaShape: (id: string | null) => void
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
  const exporting = useRef(false)
  const [activeRoute, setActiveRoute] = useState<AppRouteId>(() => getAppRoute(window.location.pathname)?.id ?? 'create')
  const { prompt, model, resolution, designerDuration, concertStageSettings } = props.settings
  function set<K extends keyof typeof editorDefaults>(key: K, value: (typeof editorDefaults)[K]) {
    props.onSetting(previous => ({ ...previous, [key]: value }))
  }
  const studioAnalyser = useAudioResponse(props)
  const [routingOpen,setRoutingOpen]=useState(false)
  useEffect(()=>{const open=()=>setRoutingOpen(true);window.addEventListener('respawn-routing-open',open);return()=>window.removeEventListener('respawn-routing-open',open)},[])
  const { session } = props.library

  useEffect(() => {
    const syncRoute = () => {
      const route = getAppRoute(window.location.pathname)
      if (route?.id !== 'export' && exporting.current && !window.confirm('Sair desta rota cancela a exportação em andamento. Continuar?')) { window.history.pushState(null, '', '/export'); return }
      if (route) {
        setActiveRoute(route.id)
        if (route.id === 'create' || route.id === 'concept-art' || route.id === 'elements') props.onEditorRoute(route.id)
        return
      }
      const fallback = getAppRouteById('create')
      window.history.replaceState(null, '', fallback.path)
      setActiveRoute(fallback.id)
    }

    syncRoute()
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  const navigate = (routeId: AppRouteId) => {
    if (routeId !== 'export' && exporting.current && !window.confirm('Sair desta rota cancela a exportação em andamento. Continuar?')) return
    const route = getAppRouteById(routeId)
    if (window.location.pathname !== route.path) window.history.pushState(null, '', route.path)
    setActiveRoute(route.id)
    if (route.id === 'create' || route.id === 'concept-art' || route.id === 'elements') props.onEditorRoute(route.id)
  }

  const activeTab = getAppRouteById(activeRoute).label
  const isElementsRoute = activeRoute === 'elements'

  return (
    <main className="app-shell">
      <Sidebar activeRoute={activeRoute} onNavigate={navigate}>
        <div className="library-save-status" role="status">
          {session.project?.name && <div>{session.project.name}</div>}
          {session.status === 'saving' ? 'Saving…' : session.status === 'saved' ? 'Saved' : session.status === 'error' ? session.error : 'Draft'}
          {session.status === 'error' && <button onClick={() => void session.flush(true).catch(() => {})}>Retry save</button>}
        </div>
      </Sidebar>
      <audio
        className="shared-audio"
        ref={props.audioRef}
        src={props.audioUrl || undefined}
        onLoadedMetadata={(event) => props.onAudioMetadata(event.currentTarget.duration)}
        onTimeUpdate={(event) => props.onAudioTimeUpdate(event.currentTarget.currentTime)}
        onEnded={props.onAudioEnded}
      />
      <ConceptArtMode
        {...props}
        editorBusy={session.busy}
        zoom={props.settings.conceptZoom}
        onZoomChange={value => set('conceptZoom', value)}
        active={activeRoute === 'concept-art'}
        scene3DActive={props.scene3DActive}
        sceneOverlay={activeRoute === 'concept-art' ? props.sceneOverlay : null}
        threeControls={activeRoute === 'concept-art' ? props.threeControls : null}
        sceneModeSwitch={activeRoute === 'concept-art' ? props.sceneModeSwitch : null}
        mediaShapesOverlay={props.mediaShapesOverlay(true)}
        mediaShapesQuickActions={props.mediaShapesQuickActions}
        onSelectMediaShape={props.onSelectMediaShape}
        concertStageSettings={concertStageSettings}
        onConcertStageSettingsChange={value => set('concertStageSettings', value)}
      />
      {['create','concept-art','elements'].includes(activeRoute)&&<aside className={"routing-dock"+(routingOpen?' expanded':'')}><button aria-expanded={routingOpen} onClick={()=>setRoutingOpen(x=>!x)}>{routingOpen?'Close Audio Routing':'Audio Routing'}</button>{routingOpen&&<MultiReactivityPanel props={props}/>}</aside>}
      {activeRoute === 'export' ? <ExportStudio props={props} onBusy={busy => { exporting.current = busy }} /> : activeRoute === 'audio' ? <AudioStudio {...props} analyser={studioAnalyser} /> : activeRoute === 'library' ? <Library {...props.library} onOpen={navigate} /> :
      <section inert={session.busy} className={`content ${isElementsRoute ? 'elements-page' : ''}`} hidden={activeRoute === 'concept-art'}>
        <header>
          <div>
            <span className="overline">RESPAWN RECORDS / {activeTab.toUpperCase()}</span>
            <h1>{activeRoute === 'create' ? 'Create your visualizer' : activeTab}</h1>
          </div>
          <span className="live-status"><i /> {props.notice}</span>
        </header>
        <div className={`top-grid ${isElementsRoute ? 'elements-workspace' : ''}`}>
          {!isElementsRoute && (
            <section className="card create-card">
              <div className="card-heading">
                <span>AI Visual Designer</span>
                <button onClick={() => set('prompt', '')}>Clear</button>
              </div>
              <textarea value={prompt} onChange={(event) => set('prompt', event.target.value)} maxLength={500} />
              <small>{prompt.length} / 500</small>
              <label>
                MODEL
                <select value={model} onChange={(event) => set('model', event.target.value)}>
                  <option>Visualizer Pro v2</option>
                  <option>Visualizer Studio v1</option>
                  <option>Minimal Wave v1</option>
                </select>
              </label>
              <label>
                DURATION
                <select value={designerDuration} onChange={event => set('designerDuration', event.target.value)}><option>3:00</option><option>2:15</option><option>1:30</option></select>
              </label>
              <label>
                RESOLUTION
                <select value={resolution} onChange={(event) => set('resolution', event.target.value)}>
                  {resolutions.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <button className="generate" onClick={() => props.onGenerate(model, resolution)}>✦ GENERATE</button>
            </section>
          )}
          {activeRoute !== 'concept-art' && <PreviewCard
            zoom={isElementsRoute ? props.settings.elementsZoom : props.settings.createZoom}
            onZoomChange={value => set(isElementsRoute ? 'elementsZoom' : 'createZoom', value)}
            stageRef={props.stageRef}
            canvasRef={props.canvasRef}
            onPreviewTargetMounted={props.onPreviewTargetMounted}
            backgroundUrl={props.backgroundUrl}
            backgroundType={props.backgroundType}
            logoUrl={props.logoUrl}
            playing={props.playing}
            time={props.time}
            duration={props.duration}
            volume={props.volume}
            muted={props.muted}
            analyser={props.analyser}
            scene3DActive={props.scene3DActive}
            sceneOverlay={props.sceneOverlay}
            concertStageSettings={concertStageSettings}
            visualizerMode={isElementsRoute ? 'concert-stage' : 'standard'}
            mediaShapesOverlay={props.mediaShapesOverlay(activeRoute === 'create' || activeRoute === 'elements')}
            onDeselectMediaShape={() => props.onSelectMediaShape(null)}
            threeControls={isElementsRoute ? null : props.threeControls}
            sceneModeSwitch={isElementsRoute ? null : props.sceneModeSwitch}
            onExport={props.onExportPreview}
            onTogglePlay={props.onTogglePlay}
            onSeek={props.onSeek}
            onToggleMute={props.onToggleMute}
            onVolumeChange={props.onVolumeChange}
          />}
          {isElementsRoute && props.mediaShapesPanel}
        </div>
        {!isElementsRoute && (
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
              playing={props.playing}
              time={props.time}
              logoName={props.logoName}
              logoUrl={props.logoUrl}
              onImport={props.onImportAsset}
              onRemove={props.onRemoveAsset}
            />
          </div>
        )}
      </section>}
    </main>
  )
}


