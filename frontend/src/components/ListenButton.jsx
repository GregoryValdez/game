import { useEffect, useRef, useState } from 'react'
import { fetchGameSpeech } from '../services/api'

// Asks Flask for the game's MP3 (Flask calls Polly) and plays it.
export default function ListenButton({ gameId, voice }) {
  const [status, setStatus] = useState('idle') // idle | loading | playing
  const [error, setError] = useState('')
  const audioRef = useRef(null)
  const urlRef = useRef(null)

  // Free the object URL when the component goes away.
  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  async function handleClick() {
    if (status === 'playing') {
      audioRef.current?.pause()
      setStatus('idle')
      return
    }

    setError('')
    setStatus('loading')
    try {
      const url = await fetchGameSpeech(gameId, voice)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = url
      audioRef.current.src = url
      await audioRef.current.play()
      setStatus('playing')
    } catch (err) {
      setError(err.message)
      setStatus('idle')
    }
  }

  return (
    <span className="listen">
      <button
        type="button"
        className={`btn btn-listen ${status}`}
        onClick={handleClick}
        disabled={status === 'loading'}
        aria-label={status === 'playing' ? 'Stop audio' : 'Listen to this game'}
      >
        {status === 'loading' && <span className="spinner" aria-hidden="true" />}
        {status === 'playing' && (
          <span className="eq" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
        )}
        {status === 'idle' && '▶'}
        <span>{status === 'loading' ? 'Loading' : status === 'playing' ? 'Stop' : 'Listen'}</span>
      </button>
      <audio ref={audioRef} onEnded={() => setStatus('idle')} hidden />
      {error && <span className="error inline">{error}</span>}
    </span>
  )
}
