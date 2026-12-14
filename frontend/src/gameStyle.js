// Small helpers that give each game a stable look (color + icon)
// derived from its own data. Pure functions, no API calls.

const GENRE_ICONS = [
  [/rpg|role/i, '🗡️'],
  [/adventure/i, '🗺️'],
  [/shoot|fps/i, '🎯'],
  [/fight|brawl/i, '🥊'],
  [/rac(e|ing)|kart|driv/i, '🏎️'],
  [/sport|soccer|football|basket|golf/i, '⚽'],
  [/puzzle/i, '🧩'],
  [/strateg|tactic/i, '♟️'],
  [/horror|survival/i, '👻'],
  [/sim|build|farm/i, '🏗️'],
  [/platform/i, '🦘'],
  [/music|rhythm/i, '🎵'],
  [/space|sci/i, '🚀'],
  [/action/i, '💥'],
]

export function genreIcon(genre) {
  if (!genre) return '🎮'
  const match = GENRE_ICONS.find(([pattern]) => pattern.test(genre))
  return match ? match[1] : '🎮'
}

// Same title always gets the same hue.
export function titleHue(title = '') {
  let hash = 0
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)) % 360
  return hash
}
