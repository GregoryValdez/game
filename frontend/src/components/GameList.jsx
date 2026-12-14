import ListenButton from './ListenButton'
import { genreIcon, titleHue } from '../gameStyle'

export default function GameList({ games, voice, highlightId, emptyMessage, onEdit, onDelete }) {
  if (games.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon" aria-hidden="true">👾</div>
        <p>{emptyMessage}</p>
      </div>
    )
  }

  return (
    <ul className="game-list">
      {games.map((game, index) => (
        <li
          key={game.id}
          id={`game-${game.id}`}
          className={`cartridge ${highlightId === game.id ? 'highlight' : ''}`}
          style={{ '--hue': titleHue(game.title), '--delay': `${Math.min(index, 12) * 50}ms` }}
        >
          <div className="cover" aria-hidden="true">
            <span className="cover-icon">{genreIcon(game.genre)}</span>
            <span className="cover-letter">{game.title.charAt(0).toUpperCase()}</span>
          </div>

          <div className="cart-body">
            <h3 className="cart-title" title={game.title}>{game.title}</h3>
            <div className="tags">
              {game.genre && <span className="tag genre">{game.genre}</span>}
              {game.platform && <span className="tag platform">{game.platform}</span>}
              {!game.genre && !game.platform && (
                <span className="tag muted">Unknown</span>
              )}
            </div>
            <div className="actions">
              <ListenButton gameId={game.id} voice={voice} />
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => onEdit(game)}
                aria-label={`Edit ${game.title}`}
                title="Edit"
              >
                ✏️
              </button>
              <button
                type="button"
                className="btn btn-icon danger"
                onClick={() => onDelete(game)}
                aria-label={`Delete ${game.title}`}
                title="Delete"
              >
                🗑️
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
