// Cliente del proxy /api/rawg. Nunca llama a RAWG directamente ni conoce la clave.
import { withManualScore } from './manualScores.js'

export class RawgError extends Error {
  constructor(message, code, status) {
    super(message)
    this.code = code
    this.status = status
  }
}

async function request(params) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  }
  let res
  try {
    res = await fetch(`/api/rawg?${qs}`)
  } catch {
    throw new RawgError('No hay conexión con el servidor.', 'network', 0)
  }
  let body = null
  try {
    body = await res.json()
  } catch {
    // respuesta sin JSON (p. ej. la función no existe en este entorno)
  }
  if (!res.ok || !body) {
    throw new RawgError(
      body?.error || 'El catálogo no está disponible en este momento.',
      body?.code || 'unavailable',
      res.status,
    )
  }
  return body
}

export const ORDER_OPTIONS = [
  { value: '', label: 'Relevancia' },
  { value: '-metacritic', label: 'Nota Metacritic' },
  { value: '-released', label: 'Más recientes' },
  { value: 'released', label: 'Más antiguos' },
]

// '2016' → todo ese año; '2010s' → toda la década.
export function yearRange(year) {
  if (!year) return undefined
  if (year.endsWith('s')) {
    const start = Number(year.slice(0, 4))
    return `${start}-01-01,${start + 9}-12-31`
  }
  return `${year}-01-01,${year}-12-31`
}

export const fetchGames = ({ search, genre, platform, year, ordering, page = 1, pageSize = 20, dates, metacritic }) =>
  request({
    resource: 'games',
    search,
    genres: genre,
    parent_platforms: platform,
    dates: dates || yearRange(year),
    // Al ordenar por Metacritic se excluyen los juegos sin puntuación.
    metacritic: metacritic || (ordering === '-metacritic' ? '1,100' : undefined),
    ordering,
    page,
    page_size: pageSize,
  }).then((data) => ({ ...data, results: data.results.map(withManualScore) }))

export const fetchGame = (id) => request({ resource: 'game', id }).then(withManualScore)
export const fetchScreenshots = (id) => request({ resource: 'screenshots', id })
export const fetchGenres = () => request({ resource: 'genres' })
export const fetchPlatforms = () => request({ resource: 'platforms' })
