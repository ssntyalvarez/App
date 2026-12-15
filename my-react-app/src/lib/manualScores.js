// Notas de Metacritic cargadas a mano para juegos que RAWG todavía no tiene puntuados.
// RAWG dejó de actualizar las notas de los lanzamientos recientes: estas las informó el autor
// del proyecto. Se aplican a las respuestas del catálogo (listas y fichas) con `withManualScore`.
// Clave: id del juego en RAWG.
export const MANUAL_METACRITIC = {
  972995: 98, // Grand Theft Auto VI (2026)
}

export function withManualScore(game) {
  if (!game || game.metacritic != null) return game
  const score = MANUAL_METACRITIC[game.id]
  return score == null ? game : { ...game, metacritic: score }
}
