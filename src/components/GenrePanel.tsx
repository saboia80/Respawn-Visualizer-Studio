type GenrePanelProps = {
  genre: string
  onGenreChange: (genre: string) => void
}

const genres = [
  'Electronic / Synthwave',
  'Trap',
  'Chillwave',
  'Drum & Bass',
  'Future Bass',
  'Ambient',
  'Techno',
  'House',
  'Dubstep',
]

export default function GenrePanel({ genre, onGenreChange }: GenrePanelProps) {
  return (
    <section className="card">
      <div className="card-heading"><span>GENRE</span></div>
      <div className="genre-grid">
        {genres.map((item) => (
          <button
            className={genre === item ? 'chosen' : ''}
            key={item}
            onClick={() => onGenreChange(item)}
          >
            {item}
          </button>
        ))}
      </div>
    </section>
  )
}
