import ListenButton from './ListenButton'

export default function GameList({ games, voice, onEdit, onDelete }) {
  if (games.length === 0) {
    return <p className="empty">No games yet. Add one to get started.</p>
  }

  return (
    <ul className="game-list">
      {games.map((game) => (
        <li key={game.id} className="card game">
          <div className="game-info">
            <strong>{game.title}</strong>
            <span className="meta">
              {[game.genre, game.platform].filter(Boolean).join(' · ') ||
                'No genre or platform'}
            </span>
          </div>
          <div className="actions">
            <ListenButton gameId={game.id} voice={voice} />
            <button type="button" className="secondary" onClick={() => onEdit(game)}>
              Edit
            </button>
            <button type="button" className="danger" onClick={() => onDelete(game)}>
              Delete
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
