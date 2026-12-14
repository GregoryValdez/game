import { useEffect, useMemo, useRef, useState } from 'react'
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

const HEALTH_LABEL = {
  checking: 'Connecting…',
  ok: 'Online',
  down: 'Offline',
}

export default function App() {
  const [games, setGames] = useState([])
  const [editing, setEditing] = useState(null)
  const [voice, setVoice] = useState(VOICES[0])
  const [health, setHealth] = useState('checking') // checking | ok | down
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [highlightId, setHighlightId] = useState(null)
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const highlightTimer = useRef(null)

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
      clearTimeout(toastTimer.current)
      clearTimeout(highlightTimer.current)
    }
  }, [])

  function showToast(text, kind = 'good') {
    clearTimeout(toastTimer.current)
    setToast({ text, kind, id: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 2200)
  }

  async function handleCreate(game) {
    await createGame(game)
    await refresh()
    showToast(`+1 UP! "${game.title.trim()}" added`)
  }

  async function handleUpdate(changes) {
    await updateGame(editing.id, changes)
    setEditing(null)
    await refresh()
    showToast('Progress saved')
  }

  async function handleDelete(game) {
    if (!window.confirm(`Delete "${game.title}"?`)) return
    try {
      await deleteGame(game.id)
      if (editing?.id === game.id) setEditing(null)
      await refresh()
      showToast(`GAME OVER for "${game.title}"`, 'bad')
    } catch (err) {
      setError(err.message)
    }
  }

  // Distinct genres and platforms for the stats and filter chips.
  const genres = useMemo(
    () => [...new Set(games.map((g) => g.genre).filter(Boolean))].sort(),
    [games],
  )
  const platformCount = useMemo(
    () => new Set(games.map((g) => g.platform).filter(Boolean)).size,
    [games],
  )

  const visibleGames = useMemo(() => {
    const q = query.trim().toLowerCase()
    return games.filter((g) => {
      if (genreFilter && g.genre !== genreFilter) return false
      if (!q) return true
      return [g.title, g.genre, g.platform].some((v) => v?.toLowerCase().includes(q))
    })
  }, [games, query, genreFilter])

  function pickRandom() {
    if (visibleGames.length === 0) return
    const pick = visibleGames[Math.floor(Math.random() * visibleGames.length)]
    clearTimeout(highlightTimer.current)
    setHighlightId(pick.id)
    document
      .getElementById(`game-${pick.id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    showToast(`🎲 Tonight you play: ${pick.title}`, 'info')
    highlightTimer.current = setTimeout(() => setHighlightId(null), 2500)
  }

  function handleEdit(game) {
    setEditing(game)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const filtering = Boolean(query.trim() || genreFilter)

  return (
    <main className="app">
      <div className="crt" aria-hidden="true" />

      <header className="app-header">
        <div className="brand">
          <h1 className="logo">
            <span>GAME</span>
            <span>CATALOG</span>
          </h1>
          <p className="insert-coin">Insert coin to continue</p>
        </div>
        <span className={`health ${health}`} title="API and database status">
          <span className="led" aria-hidden="true" />
          Server {HEALTH_LABEL[health]}
        </span>
      </header>

      <section className="scoreboard" aria-label="Catalog stats">
        <div className="score">
          <span className="score-label">Games</span>
          <span className="score-value">{String(games.length).padStart(3, '0')}</span>
        </div>
        <div className="score">
          <span className="score-label">Genres</span>
          <span className="score-value">{String(genres.length).padStart(3, '0')}</span>
        </div>
        <div className="score">
          <span className="score-label">Platforms</span>
          <span className="score-value">{String(platformCount).padStart(3, '0')}</span>
        </div>
      </section>

      {error && (
        <p className="error banner" role="alert">
          ⚠️ {error}
        </p>
      )}

      <div className="layout">
        <section>
          <div className="toolbar">
            <input
              type="search"
              className="search"
              placeholder="🔍 Search title, genre or platform…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search games"
            />
            <button
              type="button"
              className="btn btn-random"
              onClick={pickRandom}
              disabled={visibleGames.length === 0}
              title="Pick a random game"
            >
              🎲 Random
            </button>
          </div>

          {genres.length > 0 && (
            <div className="chips" role="group" aria-label="Filter by genre">
              <button
                type="button"
                className={`chip ${genreFilter === '' ? 'active' : ''}`}
                onClick={() => setGenreFilter('')}
              >
                All
              </button>
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${genreFilter === g ? 'active' : ''}`}
                  onClick={() => setGenreFilter(genreFilter === g ? '' : g)}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="empty-state">
              <div className="loading-text">Loading<span className="dots" /></div>
            </div>
          ) : (
            <GameList
              games={visibleGames}
              voice={voice}
              highlightId={highlightId}
              emptyMessage={
                filtering ? 'No games match that search.' : 'No games yet. Add your first one!'
              }
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </section>

        <aside className="sidebar">
          <GameForm
            key={editing ? `edit-${editing.id}` : 'new'}
            game={editing}
            onSubmit={editing ? handleUpdate : handleCreate}
            onCancel={() => setEditing(null)}
          />

          <div className="panel voice-panel">
            <h2 className="panel-title">🎙️ Narrator</h2>
            <div className="voices" role="radiogroup" aria-label="Narrator voice">
              {VOICES.map((v, i) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={voice === v}
                  className={`voice ${voice === v ? 'active' : ''}`}
                  onClick={() => setVoice(v)}
                >
                  <span className="voice-player">P{i + 1}</span>
                  <span>{v}</span>
                </button>
              ))}
            </div>
            <p className="hint">Press Listen on any game to hear it read aloud.</p>
          </div>
        </aside>
      </div>

      {toast && (
        <div key={toast.id} className={`toast ${toast.kind}`} role="status">
          {toast.text}
        </div>
      )}
    </main>
  )
}
