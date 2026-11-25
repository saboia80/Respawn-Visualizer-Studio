import { useEffect, useState } from 'react'
import { cleanupOrphanMedia, duplicateProject, listMedia, listMediaInfo, listProjects, loadProject, mediaAccept, prepareMedia, putMedia, removeMedia, storageError } from '../libraryStore'
import type { EditorSnapshot, MediaInfo, Project, StoredMedia } from '../libraryStore'
import { downloadBackup, importBackup } from '../projectBackup'
import type useProjectSession from '../useProjectSession'
import './Library.css'
import ProjectThumbnail from './ProjectThumbnail'
import LibraryStorage from './LibraryStorage'

export type LibraryProps = {
  session: ReturnType<typeof useProjectSession>
  snapshot: EditorSnapshot
  importing: boolean
  onRemoveMedia: (id: string) => void
  onOpen: (route: EditorSnapshot['route']) => void
}

function AssetPreview({ record, thumbnail = false }: { record: StoredMedia; thumbnail?: boolean }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const objectUrl = URL.createObjectURL(record.blob)
    setUrl(objectUrl)
    setFailed(false)
    return () => URL.revokeObjectURL(objectUrl)
  }, [record.blob])
  if (!url) return null
  if (failed) return <p>Preview unavailable</p>
  const { mediaType, name } = record.metadata
  if (mediaType === 'video') return <video src={url} controls preload="metadata" aria-label={name} onError={() => setFailed(true)} />
  if (mediaType === 'audio') return <audio src={url} controls preload="none" aria-label={name} onError={() => setFailed(true)} />
  return <img src={url} alt={thumbnail ? '' : name} loading="lazy" onError={() => setFailed(true)} />
}

function enterName(title: string, initial: string) {
  const name = window.prompt(title, initial)?.trim()
  if (name && name.length > 120) throw new Error('O nome deve ter até 120 caracteres.')
  return name
}

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function Library({ session, snapshot, importing, onRemoveMedia, onOpen }: LibraryProps) {
  const [tab, setTab] = useState<'projects' | 'media'>('projects')
  const [projects, setProjects] = useState<Project[]>([])
  const [media, setMedia] = useState<StoredMedia[]>([])
  const [mediaInfo, setMediaInfo] = useState<MediaInfo[]>([])
  const [countsAvailable, setCountsAvailable] = useState(false)
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('updated')
  const [layout, setLayout] = useState('grid')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    void Promise.all([listProjects(), listMediaInfo(), tab === 'media' ? listMedia() : Promise.resolve([])]).then(([projects, info, media]) => {
      if (!live) return
      setProjects(projects)
      setMedia(media)
      setMediaInfo(info)
      setCountsAvailable(true)
    }).catch(reason => {
      if (live) { setError(storageError(reason)); setCountsAvailable(false) }
    }).finally(() => {
      if (live) setLoading(false)
    })
    return () => { live = false }
  }, [refresh, session.project?.revision, tab])

  async function run(operation: () => Promise<void>, success?: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await operation()
      if (success) setNotice(success)
      setRefresh(value => value + 1)
    } catch (reason) {
      setError(storageError(reason))
    } finally {
      setBusy(false)
    }
  }

  const filtered = projects.filter(project => project.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a, b) => order === 'name' ? a.name.localeCompare(b.name) :
      order === 'created' ? b.createdAt - a.createdAt || a.id.localeCompare(b.id) : b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
  const filteredMedia = media.filter(record => record.metadata.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .sort((a, b) => a.metadata.name.localeCompare(b.metadata.name) || a.metadata.id.localeCompare(b.metadata.id))

  return (
    <section className="content library-page">
      <header>
        <div>
          <span className="overline">RESPAWN RECORDS / LIBRARY 1.2</span>
          <h1>Library</h1>
        </div>
        <button onClick={() => { setError(''); setRefresh(value => value + 1) }} disabled={loading || busy}>Refresh</button>
      </header>

      <div className="library-sections" role="group" aria-label="Library sections">
        <button aria-pressed={tab === 'projects'} onClick={() => { setTab('projects'); setQuery('') }}>Projects</button>
        <button aria-pressed={tab === 'media'} onClick={() => { setTab('media'); setQuery('') }}>Media</button>
      </div>

      {error && <p className="library-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Loading library…</p>}
      {importing && <p role="status">Saving imported media…</p>}
      {busy && <p role="status">Working…</p>}

      <LibraryStorage projects={projects.length} media={mediaInfo.length} bytes={mediaInfo.reduce((sum, item) => sum + item.size, 0)} refresh={refresh + (session.project?.revision ?? 0)} loading={loading} unavailable={!countsAvailable} />

      <fieldset disabled={busy || session.busy || importing || loading}>
        <legend className="library-sr">{tab === 'projects' ? 'Projects' : 'Media'}</legend>
        {tab === 'projects' ? <>
          <div className="library-toolbar">
            <button className="library-primary" onClick={() => void run(async () => {
              const name = enterName('Project name', 'Untitled project')
              if (name) { await session.create(name); setNotice('Project created.') }
            })}>New project</button>
            {!session.project && <button onClick={() => void run(async () => {
              const name = enterName('Project name', 'Untitled project')
              if (name) await session.flush(true, name)
            })}>Save current project</button>}
            <label className="library-upload">Restore backup
              <input type="file" accept=".rvs" onChange={event => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void run(async () => { await importBackup(file) }, 'Backup restored.')
              }} />
            </label>
            <button onClick={() => void run(() => downloadBackup(session.project?.name ?? 'Current project', snapshot))}>Back up current editor</button>
          </div>

          <div className="library-toolbar library-filters">
            <input type="search" aria-label="Search projects" placeholder="Search projects" value={query} onChange={event => setQuery(event.target.value)} />
            <select aria-label="Sort projects" value={order} onChange={event => setOrder(event.target.value)}>
              <option value="updated">Recently updated</option>
              <option value="created">Recently created</option>
              <option value="name">Name A–Z</option>
            </select>
            <select aria-label="Project layout" value={layout} onChange={event => setLayout(event.target.value)}>
              <option value="grid">Grid</option>
              <option value="list">List</option>
            </select>
          </div>

          {!loading && !error && !filtered.length && <div className="card library-empty">
            <span aria-hidden="true">▣</span>
            <h2>{query ? 'No matching projects' : 'No saved projects yet'}</h2>
            {!query && <p>Save the current editor or restore a backup to get started.</p>}
          </div>}

          <div className={layout === 'list' ? 'library-grid library-list' : 'library-grid'}>
            {filtered.map(project => (
              <article className="card library-card" key={project.id}>
                <div className="library-preview"><ProjectThumbnail sourceId={project.thumbnailId} /></div>
                <div className="library-card-body">
                  <h2>{project.name}</h2>
                  {Boolean(project.missingMediaIds?.length) && <p className="library-error">Missing media: {project.missingMediaIds!.length}. Restore a complete backup; the saved project is preserved.</p>}
                  <dl>
                    <dt>Created</dt><dd>{date.format(project.createdAt)}</dd>
                    <dt>Updated</dt><dd>{date.format(project.updatedAt)}</dd>
                  </dl>
                  <div className="library-toolbar library-card-actions">
                    <button className="library-primary" onClick={() => void run(async () => { onOpen(await session.open(project.id)) })}>Open</button>
                    <button onClick={() => void run(async () => {
                      const name = enterName('Rename project', project.name)
                      if (name) { await session.rename(project.id, name); setNotice('Project renamed.') }
                    })}>Rename</button>
                    <button onClick={() => void run(async () => {
                      await session.flush()
                      await duplicateProject(project.id)
                      setNotice('Project duplicated.')
                    })}>Duplicate</button>
                    <button onClick={() => void run(async () => {
                      await session.flush()
                      const entry = await loadProject(project.id)
                      await downloadBackup(entry.project.name, entry.state)
                      setNotice('Backup download requested.')
                    })}>Export backup</button>
                    <button className="library-danger" onClick={() => {
                      if (window.confirm(`Delete “${project.name}” from this browser? Shared media files will be kept.`)) void run(() => session.remove(project.id), 'Project deleted.')
                    }}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </> : <>
          <div className="library-toolbar library-filters">
            <input type="search" aria-label="Search media" placeholder="Search media (Name A–Z)" value={query} onChange={event => setQuery(event.target.value)} />
            <label className="library-upload library-primary">Import media
              <input type="file" accept={mediaAccept} onChange={event => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void run(() => putMedia(prepareMedia(file)), 'Media imported.')
              }} />
            </label>
            <button className="library-danger" onClick={() => {
              if (!window.confirm('Remove unreferenced media older than 24 hours? Saved projects, current editor and legacy layers will be checked. Recent imports are kept.')) return
              void run(async () => {
                const ids = await cleanupOrphanMedia(snapshot)
                ids.forEach(onRemoveMedia)
                setNotice(`${ids.length} unused media file(s) removed.`)
              })
            }}>Clean unused media</button>
          </div>

          {!loading && !error && !filteredMedia.length && <div className="card library-empty">
            <span aria-hidden="true">◈</span>
            <h2>{query ? 'No matching media' : 'No media yet'}</h2>
            <p>Import an image, video, or audio file to preview it here.</p>
          </div>}

          <div className="library-grid">
            {filteredMedia.map(record => (
              <article className="card library-card" key={record.metadata.id}>
                <div className="library-preview"><AssetPreview record={record} /></div>
                <div className="library-card-body">
                  <h2>{record.metadata.name}</h2>
                  <p>{record.metadata.mimeType} · {Math.round(record.blob.size / 1024)} KB</p>
                  <div className="library-toolbar library-card-actions">
                    <button className="library-danger" onClick={() => {
                      if (!window.confirm(`Delete “${record.metadata.name}” from this browser?`)) return
                      void run(async () => {
                        await removeMedia(record.metadata.id, snapshot)
                        onRemoveMedia(record.metadata.id)
                      }, 'Media deleted.')
                    }}>Delete media</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>}
      </fieldset>
    </section>
  )
}