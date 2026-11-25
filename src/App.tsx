import { readByteSpectrum } from './audioSampling'
import { resizePreviewCanvas, usePreviewQuality } from './previewQuality'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import AppShell from './components/AppShell'
import type { AssetKind } from './components/ProjectAssetsPanel'
import type { EffectKey } from './components/EffectsPanel'
import { createLayer, LayerType } from './visualizerScene'
import { renderScene } from './sceneRenderer'
import ThreeVisualizerScene from './scenes/ThreeVisualizerScene'
import ThreeControlsPanel from './scenes/ThreeControlsPanel'
import SceneModeSwitch from './scenes/SceneModeSwitch'
import useMediaShapes from './useMediaShapes'
import { drawMediaShapesToCanvas } from './mediaShapes'
import MediaShapesEditor, { MediaShapesStage } from './components/MediaShapesEditor'

import { editorDefaults } from './projectSnapshot'
import useProjectSession from './useProjectSession'
import { prepareMedia, putMedia, storageError } from './libraryStore'
import type { EditorSnapshot, StoredMedia } from './libraryStore'

function readVisualizerFrequencyData(analyser: AnalyserNode, array: Uint8Array<ArrayBuffer>, audioReactive: boolean, symmetry: boolean) {
  readByteSpectrum(analyser, array)
  if (!audioReactive) {
    array.fill(0)
    return
  }
  if (symmetry) {
    for (let index = 0; index < Math.floor(array.length / 2); index += 1) {
      array[array.length - 1 - index] = array[index]
    }
  }
}

function App() {
  const previewQuality = usePreviewQuality()
  const [settings, setSettings] = useState(editorDefaults)
  const [routingSelection,setRoutingSelection]=useState('')
  const {
    volume, muted, color, rainbow, intensity, sensitivity, genre, effects, visualizerConfig, scene, scene3D,
    scene3DMode, scene3DPositionX, scene3DPositionY, particleFormation, particleCount, particleSpeed, particleDepth,
    ringPalette, ringSensitivity, ringHeightScale, ringParticleSize, ringCrispness, ringRotationSpeed, ringsVisible,
    terrainPalette, terrainSensitivity, terrainHeight, terrainSpeed, terrainCrispness, terrainDustVisible,
    saturnPalette, saturnSensitivity, saturnShockwave, saturnParticleSize, saturnCrispness, saturnSpeed,
    saturnAsteroids, vortexPalette, vortexSensitivity, vortexFunnelStrength, vortexParticleSize, vortexCrispness,
    vortexVisible, wavePalette, waveSensitivity, waveStrength, waveParticleSize, waveCrispness, waveVisible,
    galaxySensitivity, spherePalette, sphereSensitivity, sphereWaveStrength, sphereParticleSize, sphereCrispness,
    sphereRingsVisible,
  } = settings
  function field<K extends keyof typeof editorDefaults>(key: K) {
    return (value: (typeof editorDefaults)[K] | ((previous: (typeof editorDefaults)[K]) => (typeof editorDefaults)[K])) => {
      setSettings(previous => ({ ...previous, [key]: typeof value === 'function' ? value(previous[key]) : value }))
    }
  }
  const setVolume = field('volume')
  const setMuted = field('muted')
  const setColor = field('color')
  const setRainbow = field('rainbow')
  const setGenre = field('genre')
  const setEffects = field('effects')
  const setVisualizerConfig = field('visualizerConfig')
  const setScene = field('scene')
  const setScene3D = field('scene3D')
  const setScene3DMode = field('scene3DMode')
  const setScene3DPositionX = field('scene3DPositionX')
  const setScene3DPositionY = field('scene3DPositionY')
  const setParticleFormation = field('particleFormation')
  const setParticleCount = field('particleCount')
  const setParticleSpeed = field('particleSpeed')
  const setParticleDepth = field('particleDepth')
  const setRingPalette = field('ringPalette')
  const setRingSensitivity = field('ringSensitivity')
  const setRingHeightScale = field('ringHeightScale')
  const setRingParticleSize = field('ringParticleSize')
  const setRingCrispness = field('ringCrispness')
  const setRingRotationSpeed = field('ringRotationSpeed')
  const setRingsVisible = field('ringsVisible')
  const setTerrainPalette = field('terrainPalette')
  const setTerrainSensitivity = field('terrainSensitivity')
  const setTerrainHeight = field('terrainHeight')
  const setTerrainSpeed = field('terrainSpeed')
  const setTerrainCrispness = field('terrainCrispness')
  const setTerrainDustVisible = field('terrainDustVisible')
  const setSaturnPalette = field('saturnPalette')
  const setSaturnSensitivity = field('saturnSensitivity')
  const setSaturnShockwave = field('saturnShockwave')
  const setSaturnParticleSize = field('saturnParticleSize')
  const setSaturnCrispness = field('saturnCrispness')
  const setSaturnSpeed = field('saturnSpeed')
  const setSaturnAsteroids = field('saturnAsteroids')
  const setVortexPalette = field('vortexPalette')
  const setVortexSensitivity = field('vortexSensitivity')
  const setVortexFunnelStrength = field('vortexFunnelStrength')
  const setVortexParticleSize = field('vortexParticleSize')
  const setVortexCrispness = field('vortexCrispness')
  const setVortexVisible = field('vortexVisible')
  const setWavePalette = field('wavePalette')
  const setWaveSensitivity = field('waveSensitivity')
  const setWaveStrength = field('waveStrength')
  const setWaveParticleSize = field('waveParticleSize')
  const setWaveCrispness = field('waveCrispness')
  const setWaveVisible = field('waveVisible')
  const setGalaxySensitivity = field('galaxySensitivity')
  const setSpherePalette = field('spherePalette')
  const setSphereSensitivity = field('sphereSensitivity')
  const setSphereWaveStrength = field('sphereWaveStrength')
  const setSphereParticleSize = field('sphereParticleSize')
  const setSphereCrispness = field('sphereCrispness')
  const setSphereRingsVisible = field('sphereRingsVisible')
  const [pendingAssets, setPendingAssets] = useState(0)
  async function trackAssetImport(operation: () => Promise<void>) {
    setPendingAssets(count => count + 1)
    try { await operation() } finally { setPendingAssets(count => count - 1) }
  }
  const [legacyDraft, setLegacyDraft] = useState(true)
  const [slots, setSlots] = useState<EditorSnapshot['slots']>({})
  const [projectRoute, setProjectRoute] = useState<EditorSnapshot['route']>(() => {
    const path = location.pathname
    return path === '/concept-art' ? 'concept-art' : path === '/elements' ? 'elements' : 'create'
  })
  const hydrateVersion = useRef(0)
  const slotRequests = useRef<Record<AssetKind, number>>({ audio: 0, background: 0, logo: 0 })
  const primaryUrls = useRef<Partial<Record<AssetKind, string>>>({})
  const colorSettings = useRef({ color, intensity, effects })
  const genreSettings = useRef({ color, genre, rainbow })
  const audioRef = useRef<HTMLAudioElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [previewTargetVersion, setPreviewTargetVersion] = useState(0)
  const notifyPreviewTargetMounted = useCallback(() => {
    setPreviewTargetVersion((version) => version + 1)
  }, [])
  const analyserRef = useRef<AnalyserNode | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)

  const [audioUrl, setAudioUrl] = useState('')
  const [backgroundUrl, setBackgroundUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [backgroundType, setBackgroundType] = useState<'image' | 'video' | ''>('')
  const [fileName, setFileName] = useState('')
  const [backgroundName, setBackgroundName] = useState('')
  const [logoName, setLogoName] = useState('')
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  const [analyserReady, setAnalyserReady] = useState(false)
  const [notice, setNotice] = useState('Pronto para criar')
  const [mediaShapesError, setMediaShapesError] = useState('')
  const reportMediaError = useCallback((message: string) => {
    setNotice(message)
    setMediaShapesError(message)
  }, [])
  const mediaShapes = useMediaShapes(reportMediaError, legacyDraft)
  const importMediaShape = useCallback((file: File) => {
    setMediaShapesError('')
    void trackAssetImport(() => mediaShapes.importMedia(file))
  }, [mediaShapes.importMedia])

  useEffect(() => () => {
    sourceRef.current?.disconnect()
    analyserRef.current?.disconnect()
    void contextRef.current?.close()
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const onError = () => {
      console.error('Erro no elemento de áudio:', audio.error)
      setNotice('Erro ao carregar o áudio')
    }
    const onStalled = () => setNotice('Buffer do áudio interrompido; aguardando dados')
    const onCanPlay = () => setNotice('Áudio pronto para reprodução')
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onEnded = () => {
      setPlaying(false)
      setTime(0)
    }

    audio.addEventListener('error', onError)
    audio.addEventListener('stalled', onStalled)
    audio.addEventListener('canplay', onCanPlay)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    return () => {
      audio.removeEventListener('error', onError)
      audio.removeEventListener('stalled', onStalled)
      audio.removeEventListener('canplay', onCanPlay)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
    }
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    stage.dataset.sceneActive = scene.layers.length ? 'on' : 'off'
    stage.dataset.doubleRing = scene.layers.length && visualizerConfig.barCount >= 160 ? 'on' : 'off'
    stage.style.setProperty('--secondary-color', visualizerConfig.secondaryColor)
    Object.entries(effects).forEach(([key, enabled]) => {
      stage.dataset[key] = enabled ? 'on' : 'off'
    })
  }, [effects, visualizerConfig, scene, previewTargetVersion])

  useEffect(() => {
    const stage = stageRef.current
    const analyser = analyserRef.current
    if (!stage || !analyser || !analyserReady || stage.dataset.exportTarget) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    let active = true
    let frame = 0
    const updateAudioEnergy = () => {
      if (!active || !stage.isConnected) return
      readVisualizerFrequencyData(analyser, data, effects.audio, effects.symmetry)
      const energy = data.reduce((sum, value) => sum + value, 0) / data.length / 255
      stage.style.setProperty('--audio-energy', energy.toFixed(3))
      frame = requestAnimationFrame(updateAudioEnergy)
    }
    updateAudioEnergy()
    return () => {
      active = false
      cancelAnimationFrame(frame)
      stage.style.removeProperty('--audio-energy')
    }
  }, [analyserReady, effects.audio, effects.symmetry, previewTargetVersion])

  useEffect(() => {
    const stage = stageRef.current
    const analyser = analyserRef.current
    if (!stage || !scene.layers.length || stage.dataset.scene3d === 'on' || stage.dataset.exportTarget) return
    if (!effects.particles && scene.layers.every(layer => layer.type === 'particles')) { const canvas = canvasRef.current; canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height); return }
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const data = new Uint8Array(analyser?.frequencyBinCount ?? 256)
    const visibleScene = {
      ...scene,
      layers: effects.particles ? scene.layers : scene.layers.filter((item) => item.type !== 'particles'),
    }
    let active = true
    let frame = 0
    const resize = () => {
      resizePreviewCanvas(canvas, ctx, stage.clientWidth, stage.clientHeight, previewQuality)
    }
    resize()
    const draw = (time: number) => {
      if (!active || !stage.isConnected) return
      if (analyser) readVisualizerFrequencyData(analyser, data, effects.audio, effects.symmetry)
      else data.fill(0)
      renderScene(ctx, visibleScene, data, stage.clientWidth, stage.clientHeight, time, effects, previewQuality, true)
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      ctx.clearRect(0, 0, stage.clientWidth, stage.clientHeight)
    }
  }, [scene, analyserReady, effects, previewTargetVersion, previewQuality, scene3D])

  useEffect(() => {
    const previous = colorSettings.current
    if (previous.color === color && previous.intensity === intensity && previous.effects === effects) return
    colorSettings.current = { color, intensity, effects }
    setVisualizerConfig((current) => ({
      ...current,
      primaryColor: color,
      sensitivity: intensity,
      particles: effects.particles,
      glow: effects.glow,
      symmetry: effects.symmetry,
      reflection: effects.reflection,
      cameraMovement: effects.camera,
    }))
  }, [color, intensity, effects])

  useEffect(() => {
    const previous = genreSettings.current
    if (previous.color === color && previous.genre === genre && previous.rainbow === rainbow) return
    genreSettings.current = { color, genre, rainbow }
    if (!scene.layers.length) return
    const genreBand = genre.includes('Trap') || genre.includes('Drum')
      ? 'bass'
      : genre.includes('Ambient') || genre.includes('Chill')
        ? 'mid'
        : genre.includes('Techno') || genre.includes('House')
          ? 'treble'
          : 'all'
    const speed = genre.includes('Ambient') || genre.includes('Dream')
      ? 0.7
      : genre.includes('Techno') || genre.includes('Drum')
        ? 1.3
        : 1
    setScene((current) => ({
      ...current,
      animationSettings: { ...current.animationSettings, speed },
      layers: current.layers.map((layer) => ({
        ...layer,
        color: rainbow ? 'rainbow' : color,
        audioBand: genreBand,
        animationSettings: { ...layer.animationSettings, speed },
      })),
    }))
  }, [color, genre, rainbow])

  function assignAsset(kind: AssetKind, record?: StoredMedia) {
    const oldUrl = primaryUrls.current[kind]
    const url = record ? URL.createObjectURL(record.blob) : ''
    primaryUrls.current[kind] = url
    if (oldUrl) URL.revokeObjectURL(oldUrl)
    const name = record?.metadata.name ?? ''
    if (kind === 'audio') {
      audioRef.current?.pause()
      if (audioRef.current) audioRef.current.currentTime = 0
      setAudioUrl(url)
      setFileName(name)
      setPlaying(false)
      setTime(0)
      setDuration(0)
    }
    if (kind === 'background') {
      setBackgroundUrl(url)
      setBackgroundName(name)
      setBackgroundType(!record ? '' : record.metadata.mediaType === 'video' ? 'video' : 'image')
    }
    if (kind === 'logo') {
      setLogoUrl(url)
      setLogoName(name)
    }
  }

  const snapshot: EditorSnapshot = { version: 1, settings, shapes: mediaShapes.shapes, slots, route: projectRoute }
  const session = useProjectSession(snapshot, pendingAssets > 0, (state, records) => {
    const next = { ...editorDefaults, ...state.settings }
    hydrateVersion.current += 1
    colorSettings.current = { color: next.color, intensity: next.intensity, effects: next.effects }
    genreSettings.current = { color: next.color, genre: next.genre, rainbow: next.rainbow }
    setLegacyDraft(false)
    setSettings(next)
    setProjectRoute(state.route)
    setSlots(state.slots)
    const byId = new Map(records.map(record => [record.metadata.id, record]))
    for (const kind of ['audio', 'background', 'logo'] as const) assignAsset(kind, byId.get(state.slots[kind] ?? ''))
    mediaShapes.restore(state.shapes, records.filter(record => record.metadata.mediaType !== 'audio') as import('./mediaShapes').MediaAssetRecord[])
  })

  useEffect(() => {
    if (session.project) setLegacyDraft(false)
  }, [session.project])

  useEffect(() => () => {
    for (const url of Object.values(primaryUrls.current)) if (url) URL.revokeObjectURL(url)
    primaryUrls.current = {}
  }, [])

  function importFile(event: ChangeEvent<HTMLInputElement>, kind: AssetKind) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void trackAssetImport(() => storeAsset(file, kind))
  }

  async function storeAsset(file: File, kind: AssetKind) {
    const generation = hydrateVersion.current
    const sequence = ++slotRequests.current[kind]
    try {
      const record = prepareMedia(file)
      const type = record.metadata.mediaType
      if ((kind === 'audio' && type !== 'audio') || (kind === 'background' && type === 'audio') ||
          (kind === 'logo' && type !== 'image' && type !== 'gif')) {
        throw new Error('O formato selecionado não é compatível com este campo.')
      }
      await putMedia(record)
      if (generation !== hydrateVersion.current || sequence !== slotRequests.current[kind]) return
      assignAsset(kind, record)
      setSlots(previous => ({ ...previous, [kind]: record.metadata.id }))
      setNotice('Mídia carregada')
    } catch (error) {
      setNotice(storageError(error))
    }
  }

  const removeAsset = (kind: AssetKind) => {
    slotRequests.current[kind] += 1
    assignAsset(kind)
    setSlots(previous => {
      const next = { ...previous }
      delete next[kind]
      return next
    })
    setNotice('Asset removido')
  }

  const connect = () => {
    const audio = audioRef.current
    if (!audio) return
    if (!contextRef.current) {
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      sourceRef.current = context.createMediaElementSource(audio)
      sourceRef.current.connect(analyser)
      analyser.connect(context.destination)
      contextRef.current = context
      analyserRef.current = analyser
      setAnalyserReady(true)
    }
    if (contextRef.current.state === 'suspended') void contextRef.current.resume()
  }

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio || !audioUrl) return
    try {
      connect()
      if (audio.paused) await audio.play()
      else audio.pause()
    } catch (error) {
      console.error('Falha ao reproduzir áudio:', error)
      setNotice('Não foi possível reproduzir o áudio')
    }
  }

  const toggleEffect = (key: EffectKey) => {
    setEffects((current) => ({ ...current, [key]: !current[key] }))
  }

  const changeVolume = (value: number) => {
    setVolume(value)
    setMuted(value === 0)
    if (audioRef.current) {
      audioRef.current.volume = value / 100
      audioRef.current.muted = value === 0
    }
  }

  const toggleMute = () => {
    const nextMuted = !muted
    setMuted(nextMuted)
    if (audioRef.current) audioRef.current.muted = nextMuted
  }

  const seek = (value: number) => {
    if (audioRef.current) audioRef.current.currentTime = value
    setTime(value)
  }

  const exportPreview = () => {
    const stage = stageRef.current
    const visualizer = canvasRef.current
    if (!stage || !visualizer) {
      setNotice('Não foi possível exportar: preview indisponível')
      return
    }
    const output = document.createElement('canvas')
    output.width = Math.max(1, Math.round(stage.clientWidth * (window.devicePixelRatio || 1)))
    output.height = Math.max(1, Math.round(stage.clientHeight * (window.devicePixelRatio || 1)))
    const context = output.getContext('2d')
    if (!context || !output.width || !output.height || !stage.clientWidth || !stage.clientHeight) {
      setNotice('Não foi possível preparar a imagem para exportação')
      return
    }
    try {
      context.fillStyle = '#080a12'
      context.fillRect(0, 0, output.width, output.height)
      const background = stage.querySelector<HTMLImageElement | HTMLVideoElement>(':scope > img:not(.logo), :scope > video')
      if (background && (background instanceof HTMLImageElement ? background.complete && background.naturalWidth > 0 : background.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA)) {
        const sourceWidth = background instanceof HTMLVideoElement ? background.videoWidth : background.naturalWidth
        const sourceHeight = background instanceof HTMLVideoElement ? background.videoHeight : background.naturalHeight
        const scale = Math.max(output.width / sourceWidth, output.height / sourceHeight)
        const drawWidth = sourceWidth * scale
        const drawHeight = sourceHeight * scale
        context.drawImage(background, (output.width - drawWidth) / 2, (output.height - drawHeight) / 2, drawWidth, drawHeight)
      }
      const tint = context.createLinearGradient(0, 0, output.width, output.height)
      tint.addColorStop(0, '#09001699')
      tint.addColorStop(1, '#1d004522')
      context.fillStyle = tint
      context.fillRect(0, 0, output.width, output.height)
      if (!scene3D && scene.layers.length) {
        const exportData = new Uint8Array(analyserRef.current?.frequencyBinCount ?? 256)
        if (analyserRef.current) readVisualizerFrequencyData(analyserRef.current, exportData, effects.audio, effects.symmetry)
        const exportScene = { ...scene, layers: effects.particles ? scene.layers : scene.layers.filter(layer => layer.type !== 'particles') }
        const sceneOutput = document.createElement('canvas')
        sceneOutput.width = output.width; sceneOutput.height = output.height
        const sceneContext = sceneOutput.getContext('2d')
        if (!sceneContext) throw new Error('Não foi possível preparar as camadas da exportação')
        renderScene(sceneContext, exportScene, exportData, output.width, output.height, performance.now(), effects)
        context.drawImage(sceneOutput, 0, 0)
      } else context.drawImage(visualizer, 0, 0, output.width, output.height)
      const logo = stage.querySelector<HTMLImageElement>('.logo')
      if (logo?.complete && logo.naturalWidth > 0) {
        const logoWidth = output.width * 150 / stage.clientWidth
        const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth
        context.drawImage(logo, (output.width - logoWidth) / 2, output.height * 0.43 - logoHeight / 2, logoWidth, logoHeight)
      }
      drawMediaShapesToCanvas(context, stage, mediaShapes.shapes, output.width, output.height)
      const link = document.createElement('a')
      link.href = output.toDataURL('image/png')
      link.download = 'respawn-visualizer-preview.png'
      link.click()
      setNotice((settings.glowAutomation.enabled || settings.multiReactivity.bindings.some(b=>b.enabled)) ? 'PNG exportado com automação 2D/mídia; filtros da composição, Concert Stage e Bloom não são incluídos. GIF/vídeo: frame atual.' : 'Preview exportado como PNG; GIFs e vídeos são capturados no frame atual')
    } catch (error) {
      console.error('Falha ao exportar o preview com Media Shapes:', error)
      setNotice('Não foi possível exportar o preview. Verifique se os arquivos de mídia ainda estão disponíveis.')
    }
  }

  return (
    <AppShell
      routingSelection={routingSelection}
      onRoutingSelection={value=>{setRoutingSelection(value);if(value.startsWith('media:'))mediaShapes.selectShape(value.slice(6));else mediaShapes.selectShape(null)}}
      settings={settings}
      onPrepareExportAudio={async () => {
        connect()
        if (!contextRef.current || !analyserRef.current) throw new Error('Não foi possível conectar o áudio do projeto.')
        await contextRef.current.resume()
        return analyserRef.current
      }}
      onSetting={setSettings}
      library={{ session, snapshot, importing: pendingAssets > 0, onRemoveMedia: mediaShapes.forgetAsset }}
      onEditorRoute={setProjectRoute}
      audioRef={audioRef}
      stageRef={stageRef}
      canvasRef={canvasRef}
      onPreviewTargetMounted={notifyPreviewTargetMounted}
      scene3DActive={scene3D}
      audioUrl={audioUrl}
      audioName={fileName}
      analyser={analyserRef.current}
      backgroundUrl={backgroundUrl}
      backgroundName={backgroundName}
      backgroundType={backgroundType}
      logoUrl={logoUrl}
      logoName={logoName}
      playing={playing}
      time={time}
      duration={duration}
      volume={volume}
      muted={muted}
      color={color}
      rainbow={rainbow}
      genre={genre}
      effects={effects}
      notice={notice}
      mediaShapesQuickActions={null}
      onSelectMediaShape={id=>{mediaShapes.selectShape(id);setRoutingSelection(id?'media:'+id:'')}}
      mediaShapesOverlay={(active) => (
        <MediaShapesStage
          active={active}
          shapes={mediaShapes.shapes}
          assets={mediaShapes.assets}
          assetUrls={mediaShapes.assetUrls}
          selectedId={mediaShapes.selectedId}
          analyser={analyserRef.current}
          playing={playing}
          time={time}
          onSelect={id=>{mediaShapes.selectShape(id);setRoutingSelection(id?'media:'+id:'')}}
          onAdd={mediaShapes.addShape}
          onImport={importMediaShape}
          onUpdate={mediaShapes.updateShape}
          onDuplicate={mediaShapes.duplicateShape}
          onRemove={mediaShapes.removeShape}
          onReorder={mediaShapes.reorderShape}
          error={mediaShapesError}
        />
      )}
      mediaShapesPanel={(
        <MediaShapesEditor
          active
          shapes={mediaShapes.shapes}
          assets={mediaShapes.assets}
          assetUrls={mediaShapes.assetUrls}
          selectedId={mediaShapes.selectedId}
          analyser={analyserRef.current}
          playing={playing}
          time={time}
          onSelect={id=>{mediaShapes.selectShape(id);setRoutingSelection(id?'media:'+id:'')}}
          onAdd={mediaShapes.addShape}
          onImport={importMediaShape}
          onUpdate={mediaShapes.updateShape}
          onDuplicate={mediaShapes.duplicateShape}
          onRemove={mediaShapes.removeShape}
          onReorder={mediaShapes.reorderShape}
          error={mediaShapesError}
        />
      )}
      sceneOverlay={analyserReady && analyserRef.current
        ? (
          <div className="three-scene-layer">
            <ThreeVisualizerScene
              active={scene3D}
              mode={scene3DMode}
              positionX={scene3DPositionX}
              positionY={scene3DPositionY}
              formation={particleFormation}
              analyser={analyserRef.current}
              color={color}
              secondaryColor={visualizerConfig.secondaryColor}
              sensitivity={sensitivity}
              bloom={effects.glow}
              cameraMovement={effects.camera}
              rainbow={rainbow}
              particleCount={particleCount}
              movementSpeed={particleSpeed}
              depth={particleDepth}
              ringPalette={ringPalette}
              ringSensitivity={ringSensitivity}
              ringHeightScale={ringHeightScale}
              ringParticleSize={ringParticleSize}
              ringCrispness={ringCrispness}
              ringRotationSpeed={ringRotationSpeed}
              ringsVisible={ringsVisible}
              terrainPalette={terrainPalette}
              terrainSensitivity={terrainSensitivity}
              terrainHeight={terrainHeight}
              terrainSpeed={terrainSpeed}
              terrainCrispness={terrainCrispness}
              terrainDustVisible={terrainDustVisible}
              saturnPalette={saturnPalette}
              saturnSensitivity={saturnSensitivity}
              saturnShockwave={saturnShockwave}
              saturnParticleSize={saturnParticleSize}
              saturnCrispness={saturnCrispness}
              saturnSpeed={saturnSpeed}
              saturnAsteroids={saturnAsteroids}
              vortexPalette={vortexPalette}
              vortexSensitivity={vortexSensitivity}
              vortexFunnelStrength={vortexFunnelStrength}
              vortexParticleSize={vortexParticleSize}
              vortexCrispness={vortexCrispness}
              vortexVisible={vortexVisible}
              wavePalette={wavePalette}
              waveSensitivity={waveSensitivity}
              waveStrength={waveStrength}
              waveParticleSize={waveParticleSize}
              waveCrispness={waveCrispness}
              waveVisible={waveVisible}
              galaxySensitivity={galaxySensitivity}
              spherePalette={spherePalette}
              sphereSensitivity={sphereSensitivity}
              sphereWaveStrength={sphereWaveStrength}
              sphereParticleSize={sphereParticleSize}
              sphereCrispness={sphereCrispness}
              sphereRingsVisible={sphereRingsVisible}
              audioReactive={effects.audio}
              transparentBackground={Boolean(backgroundUrl)}
            />
          </div>
        )
        : null}
      threeControls={(
        <ThreeControlsPanel
          mode3D={scene3D}
          mode={scene3DMode}
          formation={particleFormation}
          positionX={scene3DPositionX}
          positionY={scene3DPositionY}
          count={particleCount}
          speed={particleSpeed}
          depth={particleDepth}
          ringPalette={ringPalette}
          ringSensitivity={ringSensitivity}
          ringHeightScale={ringHeightScale}
          ringParticleSize={ringParticleSize}
          ringCrispness={ringCrispness}
          ringRotationSpeed={ringRotationSpeed}
          ringsVisible={ringsVisible}
          terrainPalette={terrainPalette}
          terrainSensitivity={terrainSensitivity}
          terrainHeight={terrainHeight}
          terrainSpeed={terrainSpeed}
          terrainCrispness={terrainCrispness}
          terrainDustVisible={terrainDustVisible}
          saturnPalette={saturnPalette}
          saturnSensitivity={saturnSensitivity}
          saturnShockwave={saturnShockwave}
          saturnParticleSize={saturnParticleSize}
          saturnCrispness={saturnCrispness}
          saturnSpeed={saturnSpeed}
          saturnAsteroids={saturnAsteroids}
          vortexPalette={vortexPalette}
          vortexSensitivity={vortexSensitivity}
          vortexFunnelStrength={vortexFunnelStrength}
          vortexParticleSize={vortexParticleSize}
          vortexCrispness={vortexCrispness}
          vortexVisible={vortexVisible}
          wavePalette={wavePalette}
          waveSensitivity={waveSensitivity}
          waveStrength={waveStrength}
          waveParticleSize={waveParticleSize}
          waveCrispness={waveCrispness}
          waveVisible={waveVisible}
          galaxySensitivity={galaxySensitivity}
          spherePalette={spherePalette}
          sphereSensitivity={sphereSensitivity}
          sphereWaveStrength={sphereWaveStrength}
          sphereParticleSize={sphereParticleSize}
          sphereCrispness={sphereCrispness}
          sphereRingsVisible={sphereRingsVisible}
          onRouteLayer={id=>{setRoutingSelection('layer:'+id);window.dispatchEvent(new Event('respawn-routing-open'))}}
          layers={scene.layers}
          onAddElement={(type: LayerType) => {
            const audioBand = genre.includes('Trap') || genre.includes('Drum')
              ? 'bass'
              : genre.includes('Ambient') || genre.includes('Chill')
                ? 'mid'
                : genre.includes('Techno') || genre.includes('House')
                  ? 'treble'
                  : 'all'
            setScene((current) => ({
              ...current,
              layers: current.layers.some((layer) => layer.type === type)
                ? current.layers
                : [...current.layers, createLayer(type, rainbow ? 'rainbow' : color, audioBand)],
            }))
          }}
          onRemoveElement={(id) => {
            setScene((current) => ({
              ...current,
              layers: current.layers.filter((layer) => layer.id !== id),
            }))
          }}
          onParticleDirection={(id, direction) => {
            setScene((current) => ({
              ...current,
              layers: current.layers.map((layer) => layer.id === id
                ? { ...layer, animationSettings: { ...layer.animationSettings, direction } }
                : layer),
            }))
          }}
          onModeChange={setScene3DMode}
          onPositionX={setScene3DPositionX}
          onPositionY={setScene3DPositionY}
          onFormation={setParticleFormation}
          onCount={setParticleCount}
          onSpeed={setParticleSpeed}
          onDepth={setParticleDepth}
          onRingPalette={setRingPalette}
          onRingSensitivity={setRingSensitivity}
          onRingHeightScale={setRingHeightScale}
          onRingParticleSize={setRingParticleSize}
          onRingCrispness={setRingCrispness}
          onRingRotationSpeed={setRingRotationSpeed}
          onRingsVisible={setRingsVisible}
          onTerrainPalette={setTerrainPalette}
          onTerrainSensitivity={setTerrainSensitivity}
          onTerrainHeight={setTerrainHeight}
          onTerrainSpeed={setTerrainSpeed}
          onTerrainCrispness={setTerrainCrispness}
          onTerrainDustVisible={setTerrainDustVisible}
          onSaturnPalette={setSaturnPalette}
          onSaturnSensitivity={setSaturnSensitivity}
          onSaturnShockwave={setSaturnShockwave}
          onSaturnParticleSize={setSaturnParticleSize}
          onSaturnCrispness={setSaturnCrispness}
          onSaturnSpeed={setSaturnSpeed}
          onSaturnAsteroids={setSaturnAsteroids}
          onVortexPalette={setVortexPalette}
          onVortexSensitivity={setVortexSensitivity}
          onVortexFunnelStrength={setVortexFunnelStrength}
          onVortexParticleSize={setVortexParticleSize}
          onVortexCrispness={setVortexCrispness}
          onVortexVisible={setVortexVisible}
          onWavePalette={setWavePalette}
          onWaveSensitivity={setWaveSensitivity}
          onWaveStrength={setWaveStrength}
          onWaveParticleSize={setWaveParticleSize}
          onWaveCrispness={setWaveCrispness}
          onWaveVisible={setWaveVisible}
          onGalaxySensitivity={setGalaxySensitivity}
          onSpherePalette={setSpherePalette}
          onSphereSensitivity={setSphereSensitivity}
          onSphereWaveStrength={setSphereWaveStrength}
          onSphereParticleSize={setSphereParticleSize}
          onSphereCrispness={setSphereCrispness}
          onSphereRingsVisible={setSphereRingsVisible}
        />
      )}
      sceneModeSwitch={<SceneModeSwitch mode3D={scene3D} onChange={setScene3D} />}
      onColorChange={setColor}
      onRainbowChange={setRainbow}
      onGenreChange={setGenre}
      onToggleEffect={toggleEffect}
      onImportAsset={importFile}
      onRemoveAsset={removeAsset}
      onExportPreview={exportPreview}
      onTogglePlay={togglePlay}
      onSeek={seek}
      onToggleMute={toggleMute}
      onVolumeChange={changeVolume}
      onAudioMetadata={(audioDuration) => {
        setDuration(audioDuration)
        if (audioRef.current) audioRef.current.volume = volume / 100
      }}
      onAudioTimeUpdate={setTime}
      onAudioEnded={() => setPlaying(false)}
      onGenerate={(model, resolution) => setNotice(`${model} configurado em ${resolution}`)}
    />
  )
}

export default App

