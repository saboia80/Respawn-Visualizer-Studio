import { useState } from 'react'

type PalettePanelProps = {
  color: string
  rainbow: boolean
  onColorChange: (color: string) => void
  onRainbowChange: (enabled: boolean) => void
}

const palettes = ['#6d35ff', '#d82cff', '#ff3e9d', '#158fff', '#254ad4', '#4b25b8']
const futuristicPalette = ['#00F5FF', '#008CFF', '#8B5CF6', '#FF00E5', '#080B1A']
const energeticPalette = ['#FF1744', '#FF6D00', '#FFE600', '#FF00A8', '#651FFF']
const epicPalette = ['#FFD700', '#FF8C00', '#9B1C31', '#6D28D9', '#090B20']
const dreamyPalette = ['#F6B8E8', '#C4B5FD', '#93C5FD', '#A7F3D0', '#FDE2F3']
const cosmicPalette = ['#07051C', '#312E81', '#7C3AED', '#D946EF', '#22D3EE']
const moodPalettes = { Futuristic: futuristicPalette, Energetic: energeticPalette, Epic: epicPalette, Dreamy: dreamyPalette, Cosmic: cosmicPalette }
const moods = ['Futuristic', 'Energetic', 'Epic', 'Dreamy', 'Cosmic']

export default function PalettePanel({ color, rainbow, onColorChange, onRainbowChange }: PalettePanelProps) {
  const [selectedMood, setSelectedMood] = useState<keyof typeof moodPalettes | null>(null)
  return (
    <section className="card">
      <div className="card-heading"><span>MOOD / COLOR PALETTE</span></div>
      <div className="swatches">
        {(selectedMood ? moodPalettes[selectedMood] : palettes).map((item) => (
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
      <div className="chips">{moods.map((item) => (
        <button
          key={item}
          type="button"
          className={selectedMood === item ? 'chosen' : undefined}
          aria-pressed={item === 'Futuristic' || item === 'Energetic' || item === 'Epic' || item === 'Dreamy' || item === 'Cosmic' ? selectedMood === item : undefined}
          onClick={item === 'Futuristic' || item === 'Energetic' || item === 'Epic' || item === 'Dreamy' || item === 'Cosmic' ? () => {
            const next = selectedMood === item ? null : item
            setSelectedMood(next)
            if (next) {
              onColorChange(moodPalettes[next][0])
              onRainbowChange(false)
            }
          } : undefined}
        >{item}</button>
      ))}</div>
    </section>
  )
}
