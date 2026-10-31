type PalettePanelProps = {
  color: string
  rainbow: boolean
  onColorChange: (color: string) => void
  onRainbowChange: (enabled: boolean) => void
}

const palettes = ['#6d35ff', '#d82cff', '#ff3e9d', '#158fff', '#254ad4', '#4b25b8']
const moods = ['Futuristic', 'Energetic', 'Epic', 'Dreamy', 'Cosmic']

export default function PalettePanel({ color, rainbow, onColorChange, onRainbowChange }: PalettePanelProps) {
  return (
    <section className="card">
      <div className="card-heading"><span>MOOD / COLOR PALETTE</span></div>
      <div className="swatches">
        {palettes.map((item) => (
          <button
            key={item}
            style={{ background: item }}
            className={color === item && !rainbow ? 'selected' : ''}
            onClick={() => {
              onColorChange(item)
              onRainbowChange(false)
            }}
            aria-label={`Selecionar cor ${item}`}
          />
        ))}
        <button
          className={rainbow ? 'rainbow selected' : 'rainbow'}
          onClick={() => onRainbowChange(true)}
          aria-label="Ativar paleta arco-íris"
          title="Rainbow: reage à música"
        >
          🌈
        </button>
      </div>
      <div className="chips">{moods.map((item) => <button key={item}>{item}</button>)}</div>
    </section>
  )
}
