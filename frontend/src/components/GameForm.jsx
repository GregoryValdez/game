import { useState } from 'react'
import { genreIcon, titleHue } from '../gameStyle'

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

  const previewTitle = values.title.trim() || '???'

  return (
    <form className={`panel game-form ${isEdit ? 'editing' : ''}`} onSubmit={handleSubmit}>
      <h2 className="panel-title">{isEdit ? '✏️ Edit game' : '➕ New game'}</h2>

      {/* Live preview of the cartridge being built */}
      <div className="preview" style={{ '--hue': titleHue(previewTitle) }} aria-hidden="true">
        <span className="cover-icon">{genreIcon(values.genre)}</span>
        <span className="preview-title">{previewTitle}</span>
      </div>

      <label>
        Title
        <input
          name="title"
          value={values.title}
          onChange={handleChange}
          maxLength={120}
          placeholder="e.g. Hollow Knight"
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
          placeholder="e.g. Platformer"
        />
      </label>
      <label>
        Platform
        <input
          name="platform"
          value={values.platform}
          onChange={handleChange}
          maxLength={80}
          placeholder="e.g. PC"
        />
      </label>

      {error && <p className="error">{error}</p>}

      <div className="form-actions">
        <button type="submit" className="btn btn-start" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save' : 'Press start'}
        </button>
        {isEdit && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
