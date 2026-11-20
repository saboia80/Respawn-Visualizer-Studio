import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import useProjectSession from '../src/useProjectSession'
import { validateSnapshot } from '../src/projectSnapshot'
import type { EditorSnapshot } from '../src/libraryStore'

function Harness() {
  const [snapshot, setSnapshot] = useState<EditorSnapshot>(() => validateSnapshot({ version: 1, settings: {}, shapes: [], slots: {}, route: 'create' }))
  const [importing, setImporting] = useState(false)
  const session = useProjectSession(snapshot, importing, state => setSnapshot(state))
  Object.assign(window, { sessionHarness: { session, snapshot, setSnapshot, setImporting } })
  return <p>{session.busy ? 'Busy' : session.status}</p>
}

if (location.port !== '5198') throw new Error('Use only the isolated test server.')
createRoot(document.getElementById('root')!).render(<StrictMode><Harness /></StrictMode>)
