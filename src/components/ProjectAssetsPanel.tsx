import type { ChangeEvent } from 'react'

export type AssetKind = 'audio' | 'background' | 'logo'

type ProjectAssetsPanelProps = {
  audioUrl: string
  audioName: string
  backgroundName: string
  backgroundUrl: string
  backgroundType: 'image' | 'video' | ''
  logoName: string
  logoUrl: string
  onImport: (event: ChangeEvent<HTMLInputElement>, kind: AssetKind) => void
  onRemove: (kind: AssetKind) => void
}

export default function ProjectAssetsPanel({
  audioUrl,
  audioName,
  backgroundName,
  backgroundUrl,
  backgroundType,
  logoName,
  logoUrl,
  onImport,
  onRemove,
}: ProjectAssetsPanelProps) {
  return (
    <section className="card uploads">
      <div className="card-heading"><span>PROJECT ASSETS</span></div>
      <div className="asset-item">
        <div className="asset-line">
          <label>Audio<input type="file" accept="audio/*" onChange={(event) => onImport(event, 'audio')} /></label>
          <button className="remove-asset" type="button" onClick={() => onRemove('audio')} disabled={!audioUrl} aria-label="Remover áudio">×</button>
        </div>
        <span className="asset-name">{audioName}</span>
      </div>
      <div className="asset-item">
        <div className="asset-line">
          <label>Background<input type="file" accept="image/*,video/*" onChange={(event) => onImport(event, 'background')} /></label>
          <button className="remove-asset" type="button" onClick={() => onRemove('background')} disabled={!backgroundUrl} aria-label="Remover background">×</button>
        </div>
        <span className="asset-name">{backgroundName}</span>
        {backgroundUrl && (backgroundType === 'video'
          ? <video className="asset-thumb" src={backgroundUrl} muted autoPlay loop />
          : <img className="asset-thumb" src={backgroundUrl} alt="Prévia do background" />)}
      </div>
      <div className="asset-item">
        <div className="asset-line">
          <label>Logo<input type="file" accept="image/*" onChange={(event) => onImport(event, 'logo')} /></label>
          <button className="remove-asset" type="button" onClick={() => onRemove('logo')} disabled={!logoUrl} aria-label="Remover logo">×</button>
        </div>
        <span className="asset-name">{logoName}</span>
        {logoUrl && <img className="asset-thumb logo-thumb" src={logoUrl} alt="Prévia da logo" />}
      </div>
    </section>
  )
}
