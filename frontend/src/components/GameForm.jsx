import { useState } from 'react'

const EMPTY = { title: '', genre: '', platform: '' }

function toForm(game) {
  if (!game) return EMPTY
  return {
    title: game.title ?? '',
    genre: game.genre ?? '',
    platform: game.platform ?? '',
  }
}

// Used for both "add" (no game) and "edit" (game given).
// The parent remounts it with a new `key` when the edited game changes.
export default function GameForm({ game, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toForm(game))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const isEdit = Boolean(game)

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSubmit({
        title: values.title,
        genre: values.genre.trim() || null,
        platform: values.platform.trim() || null,
      })
      if (!isEdit) setValues(EMPTY)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card game-form" onSubmit={handleSubmit}>
      <h2>{isEdit ? `Edit "${game.title}"` : 'Add a game'}</h2>

      <label>
        Title
        <input
          name="title"
          value={values.title}
          onChange={handleChange}
          maxLength={120}
          required
        />
      </label>
      <label>
        Genre
        <input
          name="genre"
          value={values.genre}
          onChange={handleChange}
          maxLength={80}
        />
      </label>
      <label>
        Platform
        <input
          name="platform"
          value={values.platform}
          onChange={handleChange}
          maxLength={80}
        />
      </label>

      {error && <p className="error">{error}</p>}

      <div className="actions">
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add game'}
        </button>
        {isEdit && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
