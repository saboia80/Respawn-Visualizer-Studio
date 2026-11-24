import { readByteSpectrum } from '../audioSampling'
import { reactivityGain, resolvedGlow, isHighlighted } from '../multiReactivity'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { ChangeEvent } from 'react'
import type { MediaAsset, MediaAudioReaction, MediaAudioSource, MediaBlendMode, MediaFit, MediaShape, MediaShapeAnimation, MediaShapeType } from '../mediaShapes'
import { mediaAppearancePresets, mediaShapeTypes } from '../mediaShapes'
import '../mediaShapes.css'

type Props = {
  active: boolean
  shapes: MediaShape[]
  assets: MediaAsset[]
  assetUrls: Record<string, string>
  selectedId: string | null
  analyser: AnalyserNode | null
  playing: boolean
  time: number
  onSelect: (id: string | null) => void
  onAdd: (shape: MediaShapeType) => void
  onImport: (file: File) => void
  onUpdate: (id: string, changes: Partial<MediaShape>) => void
  onDuplicate: (id: string) => void
  onRemove: (id: string) => void
  onReorder: (id: string, direction: -1 | 1) => void
  error?: string
}

const shapeLabels: Record<MediaShapeType, string> = {
  circle: 'Circle',
  rectangle: 'Rectangle',
  'rounded-rectangle': 'Rounded Rectangle',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  hexagon: 'Hexagon',
}

const shapePaths: Record<MediaShapeType, string> = {
  circle: 'M50 1 A49 49 0 1 1 49.99 1 Z',
  rectangle: 'M1 1 H99 V99 H1 Z',
  'rounded-rectangle': 'M14 1 H86 Q99 1 99 14 V86 Q99 99 86 99 H14 Q1 99 1 86 V14 Q1 1 14 1 Z',
  ellipse: 'M50 1 C77 1 99 23 99 50 C99 77 77 99 50 99 C23 99 1 77 1 50 C1 23 23 1 50 1 Z',
  triangle: 'M50 2 L98 97 H2 Z',
  hexagon: 'M25 2 H75 L98 50 L75 98 H25 L2 50 Z',
}

function getMediaType(asset?: MediaAsset): 'image' | 'video' {
  return asset?.mediaType === 'video' ? 'video' : 'image'
}

export default function MediaShapesEditor(props: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const addShapeTypeRef = useRef<MediaShapeType>('circle')
  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (file) props.onImport(file)
    event.currentTarget.value = ''
  }
  const selected = props.shapes.find((shape) => shape.id === props.selectedId) ?? null
  const selectedAsset = selected?.assetId ? props.assets.find((asset) => asset.id === selected.assetId) : undefined
  const updateAnimation = (changes: Partial<MediaShapeAnimation>) => {
    if (selected) props.onUpdate(selected.id, { animation: { ...selected.animation, ...changes } })
  }

  return (
    <div className="media-shapes-editor">
      <div className="media-shapes-sidebar">
        <div className="media-shape-toolbar">
          <label>
            Shape
            <select onChange={(event) => { addShapeTypeRef.current = event.target.value as MediaShapeType }} defaultValue="circle">
              {mediaShapeTypes.map((shape) => <option value={shape} key={shape}>{shapeLabels[shape]}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => props.onAdd(addShapeTypeRef.current)}>＋ Add Shape</button>
          <button type="button" onClick={() => fileInputRef.current?.click()}>Import Media</button>
          {props.error && <p className="media-shapes-error" role="alert">{props.error}</p>}
          <input ref={fileInputRef} className="media-hidden-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={importFile} />
        </div>

        <section className="media-layer-panel">
          <div className="media-panel-heading">LAYERS <span>{props.shapes.length}</span></div>
          {props.shapes.length === 0 && <p className="media-empty">Add a shape or import an image, GIF or video.</p>}
          <div className="media-layer-list">
            {[...props.shapes].reverse().map((shape) => {
              const asset = shape.assetId ? props.assets.find((item) => item.id === shape.assetId) : undefined
              return (
                <div className={`media-layer-row ${shape.id === selected?.id ? 'selected' : ''}`} key={shape.id}>
                  <button className="media-layer-select" type="button" onClick={() => props.onSelect(shape.id)}>
                    <span>{asset?.mediaType === 'video' ? '▶' : asset?.mediaType === 'gif' ? 'GIF' : '◧'}</span>
                    <span><b>{shape.name}</b><small>{shapeLabels[shape.shape]} · {asset?.name ?? (shape.assetId ? 'Media missing' : 'Empty')}</small></span>
                  </button>
                  <button type="button" title={shape.visible ? 'Hide layer' : 'Show layer'} aria-label={shape.visible ? 'Hide layer' : 'Show layer'} onClick={() => props.onUpdate(shape.id, { visible: !shape.visible })}>{shape.visible ? '◉' : '○'}</button>
                  <button type="button" title={shape.locked ? 'Unlock layer' : 'Lock layer'} aria-label={shape.locked ? 'Unlock layer' : 'Lock layer'} onClick={() => props.onUpdate(shape.id, { locked: !shape.locked })}>{shape.locked ? '▣' : '◇'}</button>
                  <button type="button" title="Move up" aria-label="Move layer up" onClick={() => props.onReorder(shape.id, 1)}>↑</button>
                  <button type="button" title="Move down" aria-label="Move layer down" onClick={() => props.onReorder(shape.id, -1)}>↓</button>
                  <button type="button" title="Duplicate" aria-label="Duplicate layer" onClick={() => props.onDuplicate(shape.id)}>⧉</button>
                  <button type="button" title="Delete" aria-label="Delete layer" onClick={() => props.onRemove(shape.id)}>×</button>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="media-inspector">
        <div className="media-panel-heading">MEDIA PROPERTIES</div>
        {!selected && <p className="media-empty">Select a layer to edit its properties.</p>}
        {selected && (
          <>
            <label className="media-field">Name<input value={selected.name} onChange={(event) => props.onUpdate(selected.id, { name: event.target.value })} /></label>
            <label className="media-field">Shape
              <select value={selected.shape} onChange={(event) => props.onUpdate(selected.id, { shape: event.target.value as MediaShapeType })}>
                {mediaShapeTypes.map((shape) => <option value={shape} key={shape}>{shapeLabels[shape]}</option>)}
              </select>
            </label>
            <label className="media-field">Media fit
              <select value={selected.fit} onChange={(event) => props.onUpdate(selected.id, { fit: event.target.value as MediaFit })}>
                <option value="contain">Contain</option><option value="cover">Cover</option><option value="fill">Fill</option>
              </select>
            </label>
            <div className="media-field-grid">
              <Range label="Position X" value={selected.x} min={0} max={100} onChange={(value) => props.onUpdate(selected.id, { x: value })} />
              <Range label="Position Y" value={selected.y} min={0} max={100} onChange={(value) => props.onUpdate(selected.id, { y: value })} />
              <Range label="Width" value={selected.width} min={2} max={100} onChange={(value) => props.onUpdate(selected.id, { width: value })} />
              <Range label="Height" value={selected.height} min={2} max={100} onChange={(value) => props.onUpdate(selected.id, { height: value })} />
              <Range label="Rotation" value={selected.rotation} min={-180} max={180} onChange={(value) => props.onUpdate(selected.id, { rotation: value })} suffix="°" />
              <Range label="Opacity" value={selected.opacity} min={0} max={100} onChange={(value) => props.onUpdate(selected.id, { opacity: value })} />
            </div>
            <label className="media-checkbox"><input type="checkbox" checked={selected.lockAspect} onChange={(event) => props.onUpdate(selected.id, { lockAspect: event.target.checked })} /> Lock aspect ratio</label>

            <details open>
              <summary>Appearance</summary>
              <label className="media-field">Preset
                <select value={selected.appearance} onChange={(event) => {
                  const preset = event.target.value as MediaShape['appearance']
                  props.onUpdate(selected.id, { ...mediaAppearancePresets[preset], appearance: preset })
                }}>
                  {Object.keys(mediaAppearancePresets).map((preset) => <option key={preset} value={preset}>{preset[0].toUpperCase() + preset.slice(1)}</option>)}
                </select>
              </label>
              <div className="media-field-grid">
                <Range label="Border width" value={selected.borderWidth} min={0} max={20} step={0.5} onChange={(value) => props.onUpdate(selected.id, { borderWidth: value })} suffix="px" />
                <Range label="Border opacity" value={selected.borderOpacity} min={0} max={100} onChange={(value) => props.onUpdate(selected.id, { borderOpacity: value })} />
                <Range label="Glow" value={selected.glowIntensity} min={0} max={100} onChange={(value) => props.onUpdate(selected.id, { glowIntensity: value })} />
                <Range label="Blur" value={selected.blur} min={0} max={10} step={0.5} onChange={(value) => props.onUpdate(selected.id, { blur: value })} suffix="px" />
              </div>
              <ColorField label="Border color" value={selected.borderColor} onChange={(value) => props.onUpdate(selected.id, { borderColor: value, appearance: 'clean' })} />
              <ColorField label="Glow color" value={selected.glowColor} onChange={(value) => props.onUpdate(selected.id, { glowColor: value, appearance: 'clean' })} />
              <label className="media-field">Blend mode
                <select value={selected.blendMode} onChange={(event) => props.onUpdate(selected.id, { blendMode: event.target.value as MediaBlendMode })}>
                  {['normal', 'screen', 'multiply', 'overlay', 'lighten'].map((blend) => <option key={blend} value={blend}>{blend}</option>)}
                </select>
              </label>
              <label className="media-checkbox"><input type="checkbox" checked={selected.shadow} onChange={(event) => props.onUpdate(selected.id, { shadow: event.target.checked })} /> Shadow</label>
            </details>

            <details open>
              <summary>Audio reactive</summary>
              <label className="media-field">Source
                <select value={selected.animation.source} onChange={(event) => updateAnimation({ source: event.target.value as MediaAudioSource })}>
                  {['none', 'bass', 'mid', 'treble', 'beat'].map((source) => <option key={source} value={source}>{source}</option>)}
                </select>
              </label>
              <label className="media-field">Reaction
                <select value={selected.animation.reaction} onChange={(event) => updateAnimation({ reaction: event.target.value as MediaAudioReaction })}>
                  {['none', 'scale', 'glow', 'border', 'rotation', 'opacity'].map((reaction) => <option key={reaction} value={reaction}>{reaction}</option>)}
                </select>
              </label>
              <Range label="Sensitivity" value={selected.animation.sensitivity} min={0} max={200} onChange={(value) => updateAnimation({ sensitivity: value })} />
              <Range label="Intensity" value={selected.animation.intensity} min={0} max={100} onChange={(value) => updateAnimation({ intensity: value })} />
            </details>

            {getMediaType(selectedAsset) === 'video' && (
              <details open>
                <summary>Video controls <small>Muted</small></summary>
                <div className="media-video-controls">
                  <button type="button" onClick={() => props.onUpdate(selected.id, { videoPaused: !selected.videoPaused })}>{selected.videoPaused ? '▶ Play' : 'Ⅱ Pause'}</button>
                  <label><input type="checkbox" checked={selected.videoLoop} onChange={(event) => props.onUpdate(selected.id, { videoLoop: event.target.checked })} /> Loop</label>
                  <label><input type="checkbox" checked={selected.videoSync} onChange={(event) => props.onUpdate(selected.id, { videoSync: event.target.checked })} /> Sync to audio</label>
                </div>
                <Range label="Playback speed" value={selected.videoSpeed} min={0.25} max={2} step={0.05} onChange={(value) => props.onUpdate(selected.id, { videoSpeed: value })} suffix="x" />
                <Range label="Start offset" value={selected.videoOffset} min={0} max={Math.max(30, props.time + 30)} step={0.1} onChange={(value) => props.onUpdate(selected.id, { videoOffset: value })} suffix="s" />
              </details>
            )}

            <div className="media-action-row">
              <button type="button" onClick={() => props.onDuplicate(selected.id)}>Duplicate</button>
              <button type="button" onClick={() => props.onUpdate(selected.id, { x: 50 })}>Center X</button>
              <button type="button" onClick={() => props.onUpdate(selected.id, { y: 50 })}>Center Y</button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>{selected.assetId ? 'Reconnect media' : 'Fill with media'}</button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function ShapeStage({
  props,
}: {
  props: Props
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const elementRefs = useRef(new Map<string, HTMLDivElement>())
  const currentRef = useRef(props)
  const [showGuides, setShowGuides] = useState(false)
  const [failedMedia, setFailedMedia] = useState<Set<string>>(() => new Set())
  currentRef.current = props

  useEffect(() => {
    if (!props.active) return
    const data = new Uint8Array(props.analyser?.frequencyBinCount ?? 0)
    const smooth = new Map<string, number>()
    const neutralized = new Set<string>()
    const setStyle = (element: HTMLElement, key: string, value: string) => {
      if (element.style.getPropertyValue(key) !== value) element.style.setProperty(key, value)
    }
    const previous = new Map<string, number>()
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const current = currentRef.current
      const delta = Math.min(0.05, (now - last) / 1000)
      last = now
      if (current.playing && current.analyser) readByteSpectrum(current.analyser, data)
      else data.fill(0)
      current.shapes.forEach((shape) => {
        const element = elementRefs.current.get(shape.id)
        if (!element || !shape.visible) return
        const gain = resolvedGlow('media',shape.id)
        setStyle(element,'outline',isHighlighted(shape.id)?'3px dashed #f5c7ff':'')
        setStyle(element, '--multi-scale', String(Math.min(4,reactivityGain('media.scale',shape.id))))
        setStyle(element, '--multi-opacity', String(reactivityGain('media.opacity',shape.id)))
        setStyle(element, '--automation-media-gain', String(gain))
        const reactiveGlow = shape.animation.reaction === 'glow' && shape.animation.source !== 'none' ? parseFloat(element.style.getPropertyValue('--reaction-glow-blur')) || 0 : 0
        const halo = gain > 0 && (shape.glowIntensity > 0 || reactiveGlow > 0) ? `drop-shadow(0 0 calc((${shape.glowIntensity * .12}px + var(--reaction-glow-blur, 0px)) * var(--automation-media-gain, 1)) var(--media-glow-color, ${shape.glowColor}))` : ''
        const filter = `${halo}${shape.shadow ? ' drop-shadow(0 5px 12px #0009)' : ''}`.trim() || 'none'
        setStyle(element, 'filter', filter)
        const border = element.querySelector<SVGElement>('.media-shape-border')
        if (border) {
          const borderFilter = gain > 0 && (shape.glowIntensity > 0 || reactiveGlow > 0) && (shape.borderWidth > 0 || shape.animation.reaction === 'border') ? '' : 'none'
          if (border.style.filter !== borderFilter) border.style.filter = borderFilter
        }
        if (shape.animation.reaction === 'none' || shape.animation.source === 'none') {
          if (!neutralized.has(shape.id)) {
            const neutral = { '--reaction-scale':'1', '--reaction-glow-blur':'0px', '--reaction-border':'0px', '--reaction-rotation':'0deg', '--reaction-opacity':'1' }
            for (const [key,value] of Object.entries(neutral)) if (element.style.getPropertyValue(key) !== value) element.style.setProperty(key,value)
            smooth.delete(shape.id); previous.delete(shape.id); neutralized.add(shape.id)
          }
          return
        }
        neutralized.delete(shape.id)
        let value = 0
        if (shape.animation.source === 'beat') {
          const bass = frequencyAverage(data, 0, 0.18)
          const prior = previous.get(shape.id) ?? 0
          value = bass > 0.23 && bass - prior > 0.08 ? 1 : 0
          previous.set(shape.id, bass)
        } else {
          const band = shape.animation.source === 'bass' ? [0, 0.18]
            : shape.animation.source === 'mid' ? [0.18, 0.55]
              : [0.55, 1]
          value = frequencyAverage(data, band[0], band[1])
        }
        const target = Math.min(1, value * shape.animation.sensitivity / 100)
        const prior = smooth.get(shape.id) ?? 0
        const tau = target > prior ? 0.045 : 0.3
        const next = prior + (target - prior) * (1 - Math.exp(-delta / tau))
        smooth.set(shape.id, next)
        const amount = next * shape.animation.intensity / 100
        setStyle(element, '--reaction-scale', shape.animation.reaction === 'scale' ? String(1 + amount * 0.25) : '1')
        const glowBlur = shape.animation.reaction === 'glow' ? Math.round(amount * 200) / 20 : 0
        setStyle(element, '--reaction-glow-blur', `${glowBlur}px`)
        if (shape.animation.reaction === 'glow') {
          const halo = gain > 0 && (shape.glowIntensity > 0 || glowBlur > 0) ? `drop-shadow(0 0 calc((${shape.glowIntensity * .12}px + var(--reaction-glow-blur, 0px)) * var(--automation-media-gain, 1)) var(--media-glow-color, ${shape.glowColor}))` : ''
          const filter = `${halo}${shape.shadow ? ' drop-shadow(0 5px 12px #0009)' : ''}`.trim() || 'none'
          setStyle(element, 'filter', filter)
        }
        setStyle(element, '--reaction-border', `${shape.animation.reaction === 'border' ? amount * 12 : 0}px`)
        setStyle(element, '--reaction-rotation', `${shape.animation.reaction === 'rotation' ? amount * 8 : 0}deg`)
        setStyle(element, '--reaction-opacity', String(shape.animation.reaction === 'opacity' ? Math.max(0.2, 1 - amount * 0.55) : 1))
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [props.active, props.analyser])

  useEffect(() => {
    const root = stageRef.current
    if (!root) return
    const videos = root.querySelectorAll<HTMLVideoElement>('video[data-media-asset]')
    videos.forEach((video) => {
      const shape = props.shapes.find((item) => item.assetId === video.dataset.mediaAsset)
      if (!shape) return
      video.muted = true
      video.volume = 0
      video.playsInline = true
      video.loop = shape.videoLoop
      video.playbackRate = shape.videoSpeed
      if (!props.active) {
        video.pause()
        return
      }
      if (shape.videoSync) {
        const expected = Math.max(0, props.time + shape.videoOffset)
        if (Number.isFinite(video.duration) && video.duration > 0) {
          const position = shape.videoLoop ? expected % video.duration : Math.min(expected, video.duration)
          if (Math.abs(video.currentTime - position) > 0.35) video.currentTime = position
        }
        if (props.playing && !shape.videoPaused) {
          void video.play().catch((error: unknown) => console.error('Não foi possível reproduzir o vídeo da camada:', error))
        } else {
          video.pause()
        }
      } else if (shape.videoPaused) video.pause()
      else void video.play().catch((error: unknown) => console.error('Não foi possível reproduzir o vídeo da camada:', error))
    })
  }, [props.active, props.playing, props.time, props.shapes, props.assetUrls])

  const moveStart = (shape: MediaShape, event: ReactPointerEvent<HTMLDivElement>) => {
    if (shape.locked) {
      props.onSelect(shape.id)
      return
    }
    props.onSelect(shape.id)
    beginPointerTransform('move', shape, event, stageRef.current, elementRefs.current.get(shape.id), props, setShowGuides)
  }

  return (
    <div className="media-shapes-stage" ref={stageRef} onPointerDown={(event) => {
      if (event.target === event.currentTarget) props.onSelect(null)
    }}>
      {props.shapes.map((shape, index) => {
        const asset = shape.assetId ? props.assets.find((item) => item.id === shape.assetId) : undefined
        const url = shape.assetId ? props.assetUrls[shape.assetId] : undefined
        const selected = shape.id === props.selectedId
        const imageStyle = { objectFit: shape.fit, opacity: `clamp(0, calc(${shape.opacity / 100} * var(--multi-opacity, 1)), 1)`, mixBlendMode: shape.blendMode, filter: shape.blur ? `blur(${shape.blur}px)` : undefined } as CSSProperties
        return (
          <div
            key={shape.id}
            ref={(element) => { if (element) elementRefs.current.set(shape.id, element); else elementRefs.current.delete(shape.id) }}
            className={`media-shape-object ${selected ? 'selected' : ''}`}
            data-shape-id={shape.id}
            style={{
              left: `${shape.x}%`, top: `${shape.y}%`, width: `${shape.width}%`, height: `${shape.height}%`,
              zIndex: index + 1, opacity: `var(--reaction-opacity, 1)`, transform: `translate(-50%, -50%) rotate(calc(${shape.rotation}deg + var(--reaction-rotation, 0deg))) scale(var(--multi-scale, 1))`,
              filter: (shape.glowIntensity > 0 || shape.shadow || (shape.animation.source !== 'none' && shape.animation.reaction === 'glow')) ? `drop-shadow(0 0 calc(${shape.glowIntensity * 0.12}px + var(--reaction-glow-blur, 0px)) var(--media-glow-color, ${shape.glowColor}))${shape.shadow ? ' drop-shadow(0 5px 12px #0009)' : ''}` : undefined,
              mixBlendMode: shape.blendMode,
              '--media-glow': `${shape.glowIntensity * 0.12}px`,
              '--media-glow-color': shape.glowColor,
              '--media-border-width': `${shape.borderWidth}px`,
              '--media-border-opacity': `calc(${shape.borderOpacity / 100} * var(--multi-opacity, 1))`,
            } as CSSProperties}
            hidden={!shape.visible}
            onPointerDown={(event) => moveStart(shape, event)}
            onClick={() => props.onSelect(shape.id)}
          >
            <div className={`media-shape-inner shape-${shape.shape}`} style={imageStyle}>
              {url && !failedMedia.has(url) && asset?.mediaType === 'video'
                ? <video onError={()=>{if(url)setFailedMedia(current=>new Set([...current,url]))}} data-media-asset={asset.id} src={url} muted playsInline loop={shape.videoLoop} style={{ ...imageStyle, opacity: 1 }} />
                : url && !failedMedia.has(url) ? <img onError={()=>{if(url)setFailedMedia(current=>new Set([...current,url]))}} data-media-asset={asset?.id} src={url} alt={shape.name} draggable={false} style={{ ...imageStyle, opacity: 1 }} />
                  : <div className="media-shape-empty">{shape.assetId ? 'Media unavailable · reconnect' : 'Import media to fill shape'}</div>}
            </div>
            <svg style={{filter: shape.borderWidth === 0 && shape.animation.reaction !== 'border' || shape.glowIntensity === 0 && (shape.animation.source === 'none' || shape.animation.reaction !== 'glow') ? 'none' : undefined}} className="media-shape-border" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={shapePaths[shape.shape]} vectorEffect="non-scaling-stroke" fill="none" stroke={shape.borderColor} style={{ strokeOpacity: 'var(--media-border-opacity)', strokeWidth: 'var(--media-border-width)' }} />
            </svg>
            {selected && !shape.locked && (
              <div className="media-transform-controls">
                {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                  <button key={corner} className={`media-resize-handle ${corner}`} type="button" aria-label={`Resize ${corner}`} onPointerDown={(event) => {
                    event.stopPropagation()
                    beginPointerTransform(`resize-${corner}`, shape, event, stageRef.current, elementRefs.current.get(shape.id), props, setShowGuides)
                  }} />
                ))}
                <button className="media-rotate-handle" type="button" aria-label="Rotate shape" onPointerDown={(event) => {
                  event.stopPropagation()
                  beginPointerTransform('rotate', shape, event, stageRef.current, elementRefs.current.get(shape.id), props, setShowGuides)
                }} />
              </div>
            )}
          </div>
        )
      })}
      {showGuides && <div className="media-center-guides" aria-hidden="true" />}
    </div>
  )
}

function frequencyAverage(data: Uint8Array, from: number, to: number) {
  const start = Math.max(0, Math.floor(data.length * from))
  const end = Math.max(start + 1, Math.min(data.length, Math.ceil(data.length * to)))
  let total = 0
  for (let index = start; index < end; index += 1) total += data[index]
  return data.length ? total / (end - start) / 255 : 0
}

type TransformMode = 'move' | 'rotate' | `resize-${'nw' | 'ne' | 'sw' | 'se'}`

function beginPointerTransform(
  mode: TransformMode,
  shape: MediaShape,
  event: ReactPointerEvent<HTMLElement>,
  stage: HTMLDivElement | null,
  element: HTMLDivElement | undefined,
  props: Props,
  setShowGuides: (visible: boolean) => void,
) {
  if (!stage || !element || shape.locked) return
  event.preventDefault()
  const bounds = stage.getBoundingClientRect()
  const startX = event.clientX
  const startY = event.clientY
  const startAngle = Math.atan2(event.clientY - bounds.top - bounds.height * shape.y / 100, event.clientX - bounds.left - bounds.width * shape.x / 100) * 180 / Math.PI
  let next = { ...shape }
  const onMove = (pointer: PointerEvent) => {
    const dx = (pointer.clientX - startX) / bounds.width * 100
    const dy = (pointer.clientY - startY) / bounds.height * 100
    if (mode === 'move') {
      next.x = clamp(shape.x + dx, 0, 100)
      next.y = clamp(shape.y + dy, 0, 100)
      const snapX = Math.abs(next.x - 50) < 1
      const snapY = Math.abs(next.y - 50) < 1
      if (snapX) next.x = 50
      if (snapY) next.y = 50
      setShowGuides(snapX || snapY)
      element.style.left = `${next.x}%`
      element.style.top = `${next.y}%`
      return
    }
    if (mode === 'rotate') {
      const angle = Math.atan2(pointer.clientY - bounds.top - bounds.height * shape.y / 100, pointer.clientX - bounds.left - bounds.width * shape.x / 100) * 180 / Math.PI
      next.rotation = clamp(shape.rotation + angle - startAngle, -360, 360)
      element.style.transform = `translate(-50%, -50%) rotate(${next.rotation}deg)`
      return
    }
    const corner = mode.slice('resize-'.length)
    const directionX = corner.endsWith('e') ? 1 : -1
    const directionY = corner.startsWith('s') ? 1 : -1
    let width = clamp(shape.width + dx * directionX, 2, 100)
    let height = clamp(shape.height + dy * directionY, 2, 100)
    if (shape.lockAspect) {
      const ratio = shape.width / shape.height
      if (Math.abs(dx) > Math.abs(dy)) height = clamp(width / ratio, 2, 100)
      else width = clamp(height * ratio, 2, 100)
    }
    next = {
      ...next,
      width,
      height,
      x: clamp(shape.x + dx * directionX / 2, 0, 100),
      y: clamp(shape.y + dy * directionY / 2, 0, 100),
    }
    element.style.width = `${width}%`
    element.style.height = `${height}%`
    element.style.left = `${next.x}%`
    element.style.top = `${next.y}%`
  }
  const onUp = () => {
    setShowGuides(false)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    props.onUpdate(shape.id, { x: next.x, y: next.y, width: next.width, height: next.height, rotation: next.rotation })
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp, { once: true })
  window.addEventListener('pointercancel', onUp, { once: true })
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function Range({ label, value, min, max, step = 1, suffix = '%', onChange }: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return <label className="media-range"><span>{label}<b>{value}{suffix}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="media-color-field">{label}<input type="color" value={value} onChange={(event) => onChange(event.target.value)} /></label>
}

export function MediaShapesStage(props: Props) {
  return <ShapeStage props={props} />
}

export function MediaShapesQuickActions({ onAdd, onImport, error }: Pick<Props, 'onAdd' | 'onImport' | 'error'>) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const importFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (file) onImport(file)
    event.currentTarget.value = ''
  }
  return (
    <div className="media-shapes-quick-actions">
      {error && <p className="media-shapes-error" role="alert">{error}</p>}
      <button type="button" onClick={() => onAdd('circle')}>＋ Add Shape</button>
      <button type="button" onClick={() => fileInputRef.current?.click()}>Import Media</button>
      <input ref={fileInputRef} className="media-hidden-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" onChange={importFile} />
    </div>
  )
}
