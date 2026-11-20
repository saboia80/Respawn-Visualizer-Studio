import { useEffect, useState } from 'react'

export function formatBytes(value: number) {
  if (value < 1024) return `${Math.round(value)} B`
  const units = ['KiB', 'MiB', 'GiB', 'TiB']
  let index = 0
  value /= 1024
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1 }
  return `${value.toFixed(1)} ${units[index]}`
}

export default function LibraryStorage({ projects, media, bytes, refresh, loading, unavailable }: {
  projects: number; media: number; bytes: number; refresh: number; loading: boolean; unavailable: boolean
}) {
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null)
  const [warning, setWarning] = useState('')
  useEffect(() => {
    let live = true
    setWarning('')
    if (!navigator.storage?.estimate) {
      setWarning('Este navegador não informa estimativas de uso e quota.')
      return
    }
    void navigator.storage.estimate().then(value => {
      if (!live) return
      setEstimate(value)
      if (value.usage === undefined || value.quota === undefined) setWarning('O navegador forneceu informações de armazenamento incompletas.')
    }).catch(() => {
      if (live) { setEstimate(null); setWarning('Não foi possível consultar a quota do navegador.') }
    })
    return () => { live = false }
  }, [refresh, media, projects])
  return <section className="card library-storage" aria-label="Storage">
    <h2>Storage</h2>
    {loading ? <p role="status">Checking storage…</p> : unavailable ? <p>Storage counts unavailable. Use Refresh to retry.</p> : <dl>
      <div><dt>Projects</dt><dd>{projects}</dd></div>
      <div><dt>Media files</dt><dd>{media}</dd></div>
      <div><dt>Media payload</dt><dd>{formatBytes(bytes)}</dd></div>
      <div><dt>Origin usage (estimate)</dt><dd>{estimate?.usage !== undefined ? `≈ ${formatBytes(estimate.usage)}` : 'Unavailable'}</dd></div>
      <div><dt>Origin quota (estimate)</dt><dd>{estimate?.quota !== undefined ? `≈ ${formatBytes(estimate.quota)}` : 'Unavailable'}</dd></div>
    </dl>}
    <p>Browser estimates cover this origin, including caches and other stored data. Media payload excludes snapshots and thumbnails.</p>
    {warning && <p role="status">{warning}</p>}
    {estimate?.usage !== undefined && estimate.quota !== undefined && estimate.quota > 0 && estimate.usage / estimate.quota >= 0.9 &&
      <p className="library-error" role="alert">O armazenamento está próximo da quota estimada. Exporte backups e remova arquivos sem uso.</p>}
  </section>
}
