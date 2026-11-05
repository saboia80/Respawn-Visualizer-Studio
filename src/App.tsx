import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import AppShell from './components/AppShell'
import type { AssetKind } from './components/ProjectAssetsPanel'
import type { EffectKey, Effects } from './components/EffectsPanel'
import { defaultVisualizerConfig, VisualizerConfig } from './visualizerTypes'
import { createLayer, emptyScene, LayerType, VisualizerScene } from './visualizerScene'
import { renderScene } from './sceneRenderer'
import ThreeVisualizerScene from './scenes/ThreeVisualizerScene'
import type { ParticleFormation, SpherePalette, VortexPalette, WavePalette } from './scenes/ParticleDance3D'
import type { Scene3DMode } from './scenes/scene3DTypes'
import type { SaturnPalette } from './scenes/SaturnRings3D'
import type { RingPalette } from './scenes/ThreeSceneParts'
import type { TerrainPalette } from './scenes/NeonTerrain'
import ThreeControlsPanel from './scenes/ThreeControlsPanel'
import SceneModeSwitch from './scenes/SceneModeSwitch'
import useMediaShapes from './useMediaShapes'
import { drawMediaShapesToCanvas } from './mediaShapes'
import MediaShapesEditor, { MediaShapesStage } from './components/MediaShapesEditor'

function readVisualizerFrequencyData(analyser: AnalyserNode, array: Uint8Array<ArrayBuffer>, audioReactive: boolean, symmetry: boolean) {
  analyser.getByteFrequencyData(array)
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
  const [volume, setVolume] = useState(80)
  const [muted, setMuted] = useState(false)
  const [analyserReady, setAnalyserReady] = useState(false)
  const [notice, setNotice] = useState('Pronto para criar')
  const [mediaShapesError, setMediaShapesError] = useState('')
  const reportMediaError = useCallback((message: string) => {
    setNotice(message)
    setMediaShapesError(message)
  }, [])
  const mediaShapes = useMediaShapes(reportMediaError)
  const importMediaShape = useCallback((file: File) => {
    setMediaShapesError('')
    void mediaShapes.importMedia(file)
  }, [mediaShapes.importMedia])

  const [color, setColor] = useState('#6d35ff')
  const [rainbow, setRainbow] = useState(false)
  const [intensity, setIntensity] = useState(70)
  const [sensitivity, setSensitivity] = useState(65)
  const [genre, setGenre] = useState('Electronic / Synthwave')
  const [effects, setEffects] = useState<Effects>({
    audio: true,
    particles: true,
    glow: true,
    neon: true,
    symmetry: true,
    reflection: true,
    parallax: true,
    camera: true,
  })
  const [visualizerConfig, setVisualizerConfig] = useState<VisualizerConfig>(defaultVisualizerConfig)
  const [scene, setScene] = useState<VisualizerScene>(emptyScene())

  const [scene3D, setScene3D] = useState(false)
  const [scene3DMode, setScene3DMode] = useState<Scene3DMode>('rings')
  const [scene3DPositionX, setScene3DPositionX] = useState(50)
  const [scene3DPositionY, setScene3DPositionY] = useState(50)
  const [particleFormation, setParticleFormation] = useState<ParticleFormation>('galaxy')
  const [particleCount, setParticleCount] = useState(45000)
  const [particleSpeed, setParticleSpeed] = useState(1)
  const [particleDepth, setParticleDepth] = useState(1)
  const [ringPalette, setRingPalette] = useState<RingPalette>('cosmic')
  const [ringSensitivity, setRingSensitivity] = useState(1.5)
  const [ringHeightScale, setRingHeightScale] = useState(1.2)
  const [ringParticleSize, setRingParticleSize] = useState(0.06)
  const [ringCrispness, setRingCrispness] = useState(1)
  const [ringRotationSpeed, setRingRotationSpeed] = useState(1)
  const [ringsVisible, setRingsVisible] = useState(true)
  const [terrainPalette, setTerrainPalette] = useState<TerrainPalette>('cosmic')
  const [terrainSensitivity, setTerrainSensitivity] = useState(1.5)
  const [terrainHeight, setTerrainHeight] = useState(1.5)
  const [terrainSpeed, setTerrainSpeed] = useState(1)
  const [terrainCrispness, setTerrainCrispness] = useState(1)
  const [terrainDustVisible, setTerrainDustVisible] = useState(true)
  const [saturnPalette, setSaturnPalette] = useState<SaturnPalette>('cosmic')
  const [saturnSensitivity, setSaturnSensitivity] = useState(1.5)
  const [saturnShockwave, setSaturnShockwave] = useState(1.2)
  const [saturnParticleSize, setSaturnParticleSize] = useState(0.05)
  const [saturnCrispness, setSaturnCrispness] = useState(1)
  const [saturnSpeed, setSaturnSpeed] = useState(1)
  const [saturnAsteroids, setSaturnAsteroids] = useState(true)
  const [vortexPalette, setVortexPalette] = useState<VortexPalette>('cosmic')
  const [vortexSensitivity, setVortexSensitivity] = useState(1.5)
  const [vortexFunnelStrength, setVortexFunnelStrength] = useState(1.2)
  const [vortexParticleSize, setVortexParticleSize] = useState(0.045)
  const [vortexCrispness, setVortexCrispness] = useState(1)
  const [vortexVisible, setVortexVisible] = useState(true)
  const [wavePalette, setWavePalette] = useState<WavePalette>('cosmic')
  const [waveSensitivity, setWaveSensitivity] = useState(1.5)
  const [waveStrength, setWaveStrength] = useState(1.2)
  const [waveParticleSize, setWaveParticleSize] = useState(0.05)
  const [waveCrispness, setWaveCrispness] = useState(1)
  const [waveVisible, setWaveVisible] = useState(true)
  const [galaxySensitivity, setGalaxySensitivity] = useState(1.5)
  const [spherePalette, setSpherePalette] = useState<SpherePalette>('cosmic')
  const [sphereSensitivity, setSphereSensitivity] = useState(1.5)
  const [sphereWaveStrength, setSphereWaveStrength] = useState(1.2)
  const [sphereParticleSize, setSphereParticleSize] = useState(0.05)
  const [sphereCrispness, setSphereCrispness] = useState(1)
  const [sphereRingsVisible, setSphereRingsVisible] = useState(true)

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
    if (!stage || !analyser || !analyserReady) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    let active = true
    let frame = 0
    const updateParticles = () => {
      if (!active) return
      readVisualizerFrequencyData(analyser, data, effects.audio, effects.symmetry)
      const energy = data.reduce((sum, value) => sum + value, 0) / data.length / 255
      stage.style.setProperty('--audio-energy', energy.toFixed(3))
      frame = requestAnimationFrame(updateParticles)
    }
    updateParticles()
    return () => {
      active = false
      cancelAnimationFrame(frame)
      stage.style.removeProperty('--audio-energy')
    }
  }, [analyserReady, effects.audio, effects.symmetry, previewTargetVersion])

  useEffect(() => {
    const stage = stageRef.current
    const analyser = analyserRef.current
    if (!stage || !analyser || !analyserReady || !effects.particles) return
    const layer = document.createElement('canvas')
    layer.className = 'particle-layer'
    const zoomContent = stage.querySelector('.preview-zoom-content')
    if (!zoomContent) return
    zoomContent.appendChild(layer)
    const ctx = layer.getContext('2d')
    if (!ctx) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    const particles = Array.from({ length: 42 }, (_, index) => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.00012 + Math.random() * 0.00022,
      size: 1 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      hue: 185 + Math.random() * 145,
      life: index / 42,
    }))
    let active = true
    let frame = 0
    const resize = () => {
      const ratio = devicePixelRatio || 1
      layer.width = stage.clientWidth * ratio
      layer.height = stage.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    const draw = () => {
      if (!active) return
      readVisualizerFrequencyData(analyser, data, effects.audio, effects.symmetry)
      const energy = data.reduce((sum, value) => sum + value, 0) / data.length / 255
      const width = stage.clientWidth
      const height = stage.clientHeight
      ctx.clearRect(0, 0, width, height)
      particles.forEach((particle) => {
        particle.y -= particle.speed * (1 + energy * 5)
        particle.x += Math.sin(performance.now() / 900 + particle.phase) * 0.00028
        if (particle.y < -0.05) {
          particle.y = 1.05
          particle.x = 0.12 + Math.random() * 0.76
          particle.size = 1 + Math.random() * 2.2
          particle.hue = 185 + Math.random() * 145
        }
        const alpha = Math.min(1, (1 - particle.y) * 3, particle.y * 5)
        const size = particle.size * (1 + energy * 2.5)
        ctx.beginPath()
        ctx.arc(particle.x * width, particle.y * height, size, 0, Math.PI * 2)
        ctx.fillStyle = `hsla(${particle.hue} 100% 70% / ${alpha * (0.35 + energy * 0.9)})`
        ctx.shadowBlur = effects.glow ? 8 + energy * 15 : 0
        ctx.shadowColor = ctx.fillStyle
        ctx.filter = effects.neon ? 'none' : 'saturate(0.55)'
        ctx.fill()
      })
      frame = requestAnimationFrame(draw)
    }
    draw()
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      layer.remove()
    }
  }, [analyserReady, effects.particles, effects.audio, effects.symmetry, effects.glow, effects.neon, previewTargetVersion])

  useEffect(() => {
    const stage = stageRef.current
    const analyser = analyserRef.current
    if (!stage || !scene.layers.length) return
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
      const ratio = devicePixelRatio || 1
      canvas.width = stage.clientWidth * ratio
      canvas.height = stage.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    const draw = (time: number) => {
      if (!active) return
      if (analyser) readVisualizerFrequencyData(analyser, data, effects.audio, effects.symmetry)
      else data.fill(0)
      renderScene(ctx, visibleScene, data, stage.clientWidth, stage.clientHeight, time, effects)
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
  }, [scene, analyserReady, effects, previewTargetVersion])

  useEffect(() => {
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

  const importFile = (event: ChangeEvent<HTMLInputElement>, kind: AssetKind) => {
    const file = event.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    if (kind === 'audio') {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      setAudioUrl(url)
      setFileName(file.name)
      setNotice('Áudio carregado')
    }
    if (kind === 'background') {
      if (backgroundUrl) URL.revokeObjectURL(backgroundUrl)
      setBackgroundUrl(url)
      setBackgroundName(file.name)
      setBackgroundType(file.type.startsWith('video/') ? 'video' : 'image')
      setNotice('Fundo carregado')
    }
    if (kind === 'logo') {
      if (logoUrl) URL.revokeObjectURL(logoUrl)
      setLogoUrl(url)
      setLogoName(file.name)
      setNotice('Logo carregada')
    }
  }

  const removeAsset = (kind: AssetKind) => {
    if (kind === 'audio') {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.currentTime = 0
      }
      setAudioUrl('')
      setFileName('')
      setPlaying(false)
      setTime(0)
      setDuration(0)
    }
    if (kind === 'background') {
      if (backgroundUrl) URL.revokeObjectURL(backgroundUrl)
      setBackgroundUrl('')
      setBackgroundName('')
      setBackgroundType('')
    }
    if (kind === 'logo') {
      if (logoUrl) URL.revokeObjectURL(logoUrl)
      setLogoUrl('')
      setLogoName('')
    }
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
    output.width = visualizer.width || stage.clientWidth
    output.height = visualizer.height || stage.clientHeight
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
      context.drawImage(visualizer, 0, 0, output.width, output.height)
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
      setNotice('Preview exportado como PNG; GIFs e vídeos são capturados no frame atual')
    } catch (error) {
      console.error('Falha ao exportar o preview com Media Shapes:', error)
      setNotice('Não foi possível exportar o preview. Verifique se os arquivos de mídia ainda estão disponíveis.')
    }
  }

  return (
    <AppShell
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
      onSelectMediaShape={mediaShapes.selectShape}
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
          onSelect={mediaShapes.selectShape}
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
          onSelect={mediaShapes.selectShape}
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
              particles={effects.particles}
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
