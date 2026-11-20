import { useEffect, useRef, useState } from 'react'
import { createProject, deleteProject, loadProject, renameProject, saveProject, storageError } from './libraryStore'
import type { EditorSnapshot, Project, StoredMedia } from './libraryStore'
import { validateSnapshot } from './projectSnapshot'

function fingerprint({ settings, shapes, slots }: EditorSnapshot) {
  return JSON.stringify({ settings, shapes, slots })
}

const recentKey = 'respawn-active-project'

function recentProject() {
  try { return sessionStorage.getItem(recentKey) } catch { return null }
}

export default function useProjectSession(
  snapshot: EditorSnapshot,
  importing: boolean,
  hydrate: (state: EditorSnapshot, media: StoredMedia[]) => void,
) {
  const [project, setProject] = useState<Project | null>(null)
  const [busy, setBusy] = useState(() => Boolean(recentProject()))
  const [status, setStatus] = useState<'saving' | 'saved' | 'error' | 'draft'>('draft')
  const [error, setError] = useState('')
  const serialized = fingerprint(snapshot)
  const saved = useRef(serialized)
  const current = useRef({ snapshot, serialized, importing, hydrate })
  current.current = { snapshot, serialized, importing, hydrate }
  const active = useRef<Project | null>(null)
  const blocked = useRef(busy)
  const write = useRef<Promise<void> | null>(null)
  const generation = useRef(0)

  function select(project: Project) {
    active.current = project
    setProject(project)
    try { sessionStorage.setItem(recentKey, project.id) } catch { /* optional resume */ }
  }

  function fail(reason: unknown) {
    setStatus('error')
    setError(storageError(reason))
  }

  function apply(entry: Awaited<ReturnType<typeof loadProject>>) {
    const state = validateSnapshot(entry.state)
    generation.current += 1
    current.current.hydrate(state, entry.media)
    saved.current = fingerprint(state)
    current.current = { ...current.current, snapshot: state, serialized: saved.current }
    select(entry.project)
    setStatus('saved')
    setError('')
    return state.route
  }

  useEffect(() => {
    const id = recentProject()
    if (!id) return
    let live = true
    void loadProject(id).then(entry => {
      if (live) apply(entry)
    }).catch(reason => {
      if (live) fail(reason)
    }).finally(() => {
      if (!live) return
      blocked.current = false
      setBusy(false)
    })
    return () => { live = false }
  }, [])

  async function flush(force = false, name = 'Untitled project') {
    const expectedGeneration = generation.current
    while (write.current) await write.current
    if (generation.current !== expectedGeneration) throw new Error('O projeto ativo mudou. Tente salvar novamente.')
    if (current.current.importing) throw new Error('Aguarde o término da importação de mídia antes de salvar.')
    const { snapshot, serialized } = current.current
    if (!force && serialized === saved.current) return
    setStatus('saving')
    const previous = active.current
    const operation = (async () => {
      try {
        const next = previous ? await saveProject(previous.id, previous.revision, snapshot) : await createProject(name, snapshot)
        saved.current = serialized
        select(next)
        setError('')
        setStatus(current.current.serialized === serialized ? 'saved' : 'saving')
      } catch (reason) {
        fail(reason)
        throw reason
      }
    })()
    write.current = operation
    try { await operation } finally { if (write.current === operation) write.current = null }
  }

  useEffect(() => {
    if (busy || serialized === saved.current) return
    setStatus('saving')
    if (importing) return
    const expectedGeneration = generation.current
    const timer = window.setTimeout(() => {
      if (!blocked.current && generation.current === expectedGeneration) void flush().catch(() => {})
    }, 650)
    return () => window.clearTimeout(timer)
  }, [serialized, busy, importing])

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (saved.current === current.current.serialized && !write.current && !current.current.importing) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])

  async function open(id: string) {
    if (blocked.current || current.current.importing) throw new Error('Aguarde a operação atual.')
    blocked.current = true
    setBusy(true)
    try {
      await flush(!active.current && Boolean(current.current.snapshot.shapes.length))
      const entry = await loadProject(id)
      if (current.current.serialized !== saved.current) throw new Error('O editor mudou durante a abertura. Tente novamente.')
      return apply(entry)
    } finally {
      blocked.current = false
      setBusy(false)
    }
  }

  async function create(name: string) {
    if (blocked.current || current.current.importing) throw new Error('Aguarde a operação atual.')
    const state: EditorSnapshot = { version: 1, settings: {}, shapes: [], slots: {}, route: 'create' }
    await createProject(name, state)
  }

  async function rename(id: string, name: string) {
    await flush()
    await renameProject(id, name)
    if (active.current?.id === id) select({ ...active.current, name })
  }

  async function remove(id: string) {
    if (blocked.current || current.current.importing) throw new Error('Aguarde a operação atual.')
    if (active.current?.id !== id) return deleteProject(id)
    blocked.current = true
    setBusy(true)
    try {
      await flush()
      await deleteProject(id)
      const blank = validateSnapshot({ version: 1, settings: {}, shapes: [], slots: {}, route: 'create' })
      generation.current += 1
      current.current.hydrate(blank, [])
      saved.current = fingerprint(blank)
      current.current = { ...current.current, snapshot: blank, serialized: saved.current }
      active.current = null
      setProject(null)
      setStatus('draft')
      setError('')
      try { sessionStorage.removeItem(recentKey) } catch { /* optional resume */ }
    } finally {
      blocked.current = false
      setBusy(false)
    }
  }

  return { project, status, error, busy, open, create, flush, remove, rename }
}
