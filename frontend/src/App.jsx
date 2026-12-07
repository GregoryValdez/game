import { useEffect, useState } from 'react'
import GameForm from './components/GameForm'
import GameList from './components/GameList'
import {
  VOICES,
  createGame,
  deleteGame,
  getHealth,
  listGames,
  updateGame,
} from './services/api'
import './App.css'

export default function App() {
  const [games, setGames] = useState([])
  const [editing, setEditing] = useState(null)
  const [voice, setVoice] = useState(VOICES[0])
  const [health, setHealth] = useState('checking') // checking | ok | down
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Reload the list after a create, update or delete.
  async function refresh() {
    try {
      setGames(await listGames())
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  // Initial load: check API health and fetch the games once.
  useEffect(() => {
    let active = true
    getHealth()
      .then(() => active && setHealth('ok'))
      .catch(() => active && setHealth('down'))
    listGames()
      .then((data) => active && setGames(data))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  async function handleCreate(game) {
    await createGame(game)
    await refresh()
  }

  async function handleUpdate(changes) {
    await updateGame(editing.id, changes)
    setEditing(null)
    await refresh()
  }

  async function handleDelete(game) {
    if (!window.confirm(`Delete "${game.title}"?`)) return
    try {
      await deleteGame(game.id)
      if (editing?.id === game.id) setEditing(null)
      await refresh()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Game Catalog</h1>
        <span className={`health ${health}`}>
          {health === 'checking' && 'Checking API…'}
          {health === 'ok' && 'API + database OK'}
          {health === 'down' && 'API or database unavailable'}
        </span>
      </header>

      {error && <p className="error banner">{error}</p>}

      <div className="layout">
        <section>
          <div className="list-header">
            <h2>Games</h2>
            <label className="voice-picker">
              Voice
              <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                {VOICES.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          {loading ? (
            <p className="empty">Loading…</p>
          ) : (
            <GameList
              games={games}
              voice={voice}
              onEdit={setEditing}
              onDelete={handleDelete}
            />
          )}
        </section>

        <aside>
          <GameForm
            key={editing ? `edit-${editing.id}` : 'new'}
            game={editing}
            onSubmit={editing ? handleUpdate : handleCreate}
            onCancel={() => setEditing(null)}
          />
        </aside>
      </div>
    </main>
  )
}
