import { useCallback, useEffect, useRef, useState } from 'react'
import type { MediaAsset, MediaAssetRecord, MediaShape, MediaShapeType } from './mediaShapes'
import { createMediaShape, detectMediaType, loadMediaAssets, saveMediaAsset } from './mediaShapes'

import { legacyShapesKey as storageKey, storageError } from './libraryStore'

function readSavedShapes(): MediaShape[] {
  try {
    const stored = localStorage.getItem(storageKey)
    if (!stored) return []
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is MediaShape =>
      item && typeof item === 'object'
      && typeof item.id === 'string'
      && typeof item.name === 'string'
      && typeof item.shape === 'string'
      && typeof item.x === 'number'
      && typeof item.y === 'number'
      && typeof item.width === 'number'
      && typeof item.height === 'number'
      && item.animation && typeof item.animation === 'object')
  } catch (error) {
    console.error('Não foi possível carregar as configurações de Media Shapes:', error)
    return []
  }
}

export default function useMediaShapes(onError: (message: string) => void, legacyDraft: boolean) {
  const [shapes, setShapes] = useState<MediaShape[]>(readSavedShapes)
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const generationRef = useRef(0)
  const urlsRef = useRef(new Map<string, string>())
  const selectedIdRef = useRef<string | null>(null)
  const shapesRef = useRef(shapes)
  shapesRef.current = shapes

  useEffect(() => {
    let active = true
    void loadMediaAssets().then((records) => {
      if (!active) return
      records.forEach((record: MediaAssetRecord) => {
        if (!urlsRef.current.has(record.metadata.id)) urlsRef.current.set(record.metadata.id, URL.createObjectURL(record.blob))
      })
      setAssets(current => [...new Map([...records.map(record => record.metadata), ...current].map(asset => [asset.id, asset])).values()])
      setAssetUrls(Object.fromEntries(urlsRef.current))
    }).catch((error: unknown) => {
      console.error('Falha ao carregar os arquivos Media Shapes:', error)
      onError('Não foi possível recuperar a biblioteca Media Shapes deste navegador.')
    })
    return () => {
      active = false
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      urlsRef.current.clear()
    }
  }, [onError])

  useEffect(() => {
    if (!legacyDraft) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(shapes))
    } catch (error) {
      console.error('Falha ao salvar as configurações de Media Shapes:', error)
      onError('Não foi possível salvar as configurações de Media Shapes localmente.')
    }
  }, [onError, shapes, legacyDraft])

  const addShape = useCallback((shape: MediaShapeType) => {
    const next = createMediaShape(shape)
    const updated = [...shapesRef.current, next]
    shapesRef.current = updated
    setShapes(updated)
    selectedIdRef.current = next.id
    setSelectedId(next.id)
  }, [])

  const updateShape = useCallback((id: string, changes: Partial<MediaShape>) => {
    const updated = shapesRef.current.map((shape) => shape.id === id ? { ...shape, ...changes } : shape)
    shapesRef.current = updated
    setShapes(updated)
  }, [])

  const importMedia = useCallback(async (file: File) => {
    const targetShapeId = selectedIdRef.current
    const generation = generationRef.current
    const mediaType = detectMediaType(file)
    if (!mediaType) {
      onError('Formato incompatível. Use PNG, JPG, JPEG, WebP, GIF, MP4 ou WebM.')
      return
    }

    const id = `media-asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const metadata: MediaAsset = { id, name: file.name, mimeType: file.type || inferMimeType(file.name), mediaType, createdAt: Date.now() }
    try {
      await saveMediaAsset({ metadata, blob: file })
    } catch (error) {
      console.error('Falha ao importar mídia para Media Shapes:', error)
      onError(storageError(error))
      return
    }

    if (generation !== generationRef.current) return
    const url = URL.createObjectURL(file)
    urlsRef.current.set(id, url)
    setAssets((current) => [...current, metadata])
    setAssetUrls((current) => ({ ...current, [id]: url }))
    const target = shapesRef.current.find((shape) => shape.id === targetShapeId)
    let updatedShapes: MediaShape[]
    if (target) {
      updatedShapes = shapesRef.current.map((shape) => shape.id === target.id ? { ...shape, assetId: id } : shape)
    } else {
      const next = createMediaShape('rectangle', id)
      next.name = file.name.replace(/\.[^.]+$/, '')
      updatedShapes = [...shapesRef.current, next]
      selectedIdRef.current = next.id
      setSelectedId(next.id)
    }
    shapesRef.current = updatedShapes
    setShapes(updatedShapes)

  }, [onError])

  const selectShape = useCallback((id: string | null) => {
    selectedIdRef.current = id
    setSelectedId(id)
  }, [])

  const duplicateShape = useCallback((id: string) => {
    const current = shapesRef.current
    const index = current.findIndex((shape) => shape.id === id)
    if (index < 0) return
    const original = current[index]
    const duplicate = { ...original, id: `media-shape-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: `${original.name} copy`, x: Math.min(95, original.x + 3), y: Math.min(95, original.y + 3), animation: { ...original.animation } }
    const updated = [...current.slice(0, index + 1), duplicate, ...current.slice(index + 1)]
    shapesRef.current = updated
    setShapes(updated)
    selectedIdRef.current = duplicate.id
    setSelectedId(duplicate.id)
  }, [])

  const removeShape = useCallback((id: string) => {
    const next = shapesRef.current.filter((shape) => shape.id !== id)
    shapesRef.current = next
    setShapes(next)
    if (selectedIdRef.current === id) {
      selectedIdRef.current = next.at(-1)?.id ?? null
      setSelectedId(selectedIdRef.current)
    }
  }, []);

  const reorderShape = useCallback((id: string, direction: -1 | 1) => {
    const current = shapesRef.current
    const index = current.findIndex((shape) => shape.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= current.length) return
    const next = [...current]
    ;[next[index], next[target]] = [next[target], next[index]]
    shapesRef.current = next
    setShapes(next)
  }, [])

  function restore(next: MediaShape[], records: MediaAssetRecord[]) {
    generationRef.current += 1
    for (const { metadata, blob } of records) {
      if (!urlsRef.current.has(metadata.id)) urlsRef.current.set(metadata.id, URL.createObjectURL(blob))
    }
    setAssetUrls(Object.fromEntries(urlsRef.current))
    setAssets(current => [...new Map([...current, ...records.map(record => record.metadata)].map(asset => [asset.id, asset])).values()])
    shapesRef.current = next
    setShapes(next)
    selectShape(null)
  }

  function forgetAsset(id: string) {
    const url = urlsRef.current.get(id)
    if (url) URL.revokeObjectURL(url)
    urlsRef.current.delete(id)
    setAssetUrls(Object.fromEntries(urlsRef.current))
    setAssets(current => current.filter(asset => asset.id !== id))
  }

  return { restore, forgetAsset, shapes, assets, assetUrls, selectedId, addShape, updateShape, importMedia, selectShape, duplicateShape, removeShape, reorderShape }
}

function inferMimeType(fileName: string) {
  const extension = fileName.split('.').pop()?.toLowerCase()
  const types: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
    gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm',
  }
  return extension ? types[extension] ?? 'application/octet-stream' : 'application/octet-stream'
}
