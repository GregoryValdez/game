// Thin fetch wrappers for the Flask routes in PLAN.md (Decision A).
// The browser only ever talks to Flask; Flask talks to PostgreSQL and Polly.

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '')

export const VOICES = ['Joanna', 'Matthew', 'Amy']

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: options.body
        ? { 'Content-Type': 'application/json', ...options.headers }
        : options.headers,
    })
  } catch {
    throw new Error(`Cannot reach the API at ${API_BASE_URL}. Is Flask running?`)
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json()
      if (body.error) message = body.error
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new Error(message)
  }
  return response
}

export async function getHealth() {
  const response = await request('/health')
  return response.json()
}

export async function listGames() {
  const response = await request('/games')
  return response.json()
}

export async function createGame(game) {
  const response = await request('/games', {
    method: 'POST',
    body: JSON.stringify(game),
  })
  return response.json()
}

export async function updateGame(id, changes) {
  const response = await request(`/games/${id}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  })
  return response.json()
}

export async function deleteGame(id) {
  await request(`/games/${id}`, { method: 'DELETE' })
}

// Returns an object URL for the MP3 so an <audio> element can play it.
// Fetching (instead of <audio src>) lets us show the API's JSON error message.
export async function fetchGameSpeech(id, voice) {
  const params = new URLSearchParams({ voice })
  const response = await request(`/games/${id}/speech?${params}`)
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}
