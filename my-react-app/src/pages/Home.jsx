import { Link } from 'react-router'
import { useQueries } from '@tanstack/react-query'
import GameCard, { PlatformList } from '../components/GameCard.jsx'
import GameImage from '../components/GameImage.jsx'
import { TaskChecklist } from '../components/Onboarding.jsx'
import ReviewList from '../components/ReviewList.jsx'
import { CommunityScore, MetacriticScore } from '../components/Scores.jsx'
import { CardSkeletons, EmptyState, ErrorState, FirebasePending, Spinner } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { firebaseReady } from '../lib/firebase.js'
import { formatReleased, gamePath, rawgImage } from '../lib/format.js'
import { useCommunityStats, useConnections, useDocumentTitle, useFollowingReviews, useGame, useGames, useGenres, useHelpful, useRecentReviews } from '../lib/hooks.js'
import { fetchGame } from '../lib/rawg.js'

const iso = (d) => d.toISOString().slice(0, 10)
const today = new Date()
const decadeAgo = new Date(today.getFullYear() - 10, today.getMonth(), today.getDate())
const LAST_DECADE = `${iso(decadeAgo)},${iso(today)}`
const yearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())
const LAST_YEAR = `${iso(yearAgo)},${iso(today)}`

// Selección del inicio (ids de RAWG). El destacado y los populares se eligen a mano porque
// el orden de RAWG no refleja lo que se está jugando ahora.
const FEATURED_ID = 972995 // Grand Theft Auto VI
const POPULAR_IDS = [
  1019942, // The Legend of Zelda: Ocarina of Time (2026)
  1004511, // Resident Evil 9: Requiem
  1004298, // 007 First Light
  452650, // Pragmata
  529829, // Crimson Desert
  961205, // Phantom Blade Zero
  983213, // Gears of War: E-Day
  391403, // Path of Exile 2
]
// Primeros de “Mejor puntuados”; después siguen los de RAWG ordenados por nota.
const TOP_FIRST_IDS = [
  25097, // The Legend of Zelda: Ocarina of Time (1998)
  972995, // Grand Theft Auto VI
]

// Varios juegos por id, en el orden pedido. Comparte la caché con la ficha de cada juego.
function useGameList(ids) {
  return useQueries({
    queries: ids.map((id) => ({ queryKey: ['rawg', 'game', String(id)], queryFn: () => fetchGame(id), staleTime: 24 * 60 * 60 * 1000 })),
    combine: (results) => ({
      isPending: results.some((r) => r.isPending),
      isError: results.every((r) => r.isError),
      isSuccess: !results.some((r) => r.isPending) && results.some((r) => r.isSuccess),
      error: results.find((r) => r.error)?.error,
      refetch: () => results.forEach((r) => r.refetch()),
      data: { results: results.filter((r) => r.isSuccess).map((r) => r.data) },
    }),
  })
}

function Featured({ game }) {
  const stats = useCommunityStats(game.id)
  const backdrop = rawgImage(game.image, 1280)
  return (
    <section className="featured" aria-labelledby="featured-title">
      {backdrop && <div className="featured__backdrop" style={{ backgroundImage: `url("${backdrop}")` }} aria-hidden="true" />}
      <div className="container featured__inner">
        <div className="featured__text">
          <p className="eyebrow">Destacado · el lanzamiento del momento</p>
          <h1 id="featured-title" className="featured__title">{game.name}</h1>
          <p className="featured__meta">
            <span>{formatReleased(game.released, game.tba)}</span>
            <PlatformList platforms={game.platforms} max={4} />
          </p>
          <div className="featured__scores">
            {game.metacritic != null && <MetacriticScore score={game.metacritic} size="md" />}
            {stats.data?.votes > 0 && <CommunityScore stats={stats.data} size="md" />}
          </div>
          <div className="row">
            <Link to={gamePath(game)} className="btn btn--primary btn--lg">Ver ficha</Link>
            <Link to="/juegos" className="btn btn--ghost btn--lg">Explorar catálogo</Link>
          </div>
        </div>
        <Link to={gamePath(game)} className="featured__media" tabIndex={-1} aria-hidden="true">
          <GameImage src={game.image} width={960} eager />
        </Link>
      </div>
    </section>
  )
}

// Presentación de marca cuando no hay un juego destacado para mostrar (sin datos inventados).
function Intro() {
  const { user, profile } = useAuth()
  return (
    <section className="intro container" aria-labelledby="intro-title">
      <p className="eyebrow">Checkpoint</p>
      <h1 id="intro-title" className="intro__title">
        Descubrí, puntuá <span>y compartí</span> videojuegos.
      </h1>
      <p className="intro__lead">
        Compará la nota de Metacritic con la de la comunidad, armá tu biblioteca y mostrá tus favoritos en un perfil propio.
      </p>
      <ul className="intro__legend" aria-label="Cómo leer las puntuaciones">
        <li><span className="legend-mark legend-mark--mc" aria-hidden="true" />Metacritic · 0 a 100</li>
        <li><span className="legend-mark legend-mark--community" aria-hidden="true" />Comunidad Checkpoint · 0 a 10</li>
        <li><span className="legend-mark legend-mark--personal" aria-hidden="true" />Tu nota · 0 a 10</li>
      </ul>
      <div className="row">
        <Link to="/juegos" className="btn btn--primary btn--lg">Explorar el catálogo</Link>
        {user && profile ? (
          <Link to={`/u/${profile.handle}`} className="btn btn--ghost btn--lg">Ir a mi perfil</Link>
        ) : (
          <Link to="/registro" className="btn btn--ghost btn--lg">Crear cuenta</Link>
        )}
      </div>
    </section>
  )
}

function Rail({ title, subtitle, query, link }) {
  return (
    <section className="section container rail">
      <div className="section__head">
        <div>
          <h2 className="section__title">{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {link && <Link to={link} className="link-arrow">Ver todos</Link>}
      </div>
      {query.isPending && <CardSkeletons count={4} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {query.isSuccess &&
        (query.data.results.length ? (
          <div className="game-grid game-grid--rail">
            {query.data.results.map((g) => (
              <GameCard key={g.id} game={g} hideEmpty />
            ))}
          </div>
        ) : (
          <EmptyState title="Sin resultados por ahora" />
        ))}
    </section>
  )
}

// Tarjetas de reseña con su juego. Los “Me sirvió” de todas se consultan juntos.
function ReviewCards({ reviews }) {
  const { user } = useAuth()
  const helpful = useHelpful(reviews.map((r) => r.id))
  return (
    <div className="recent-reviews">
      {reviews.map((r) => (
        <div key={r.id} className="recent-review">
          <Link to={`${gamePath(r)}#resena-${r.uid}`} className="recent-review__game">
            <GameImage src={r.gameImage} width={420} label={false} />
            <span>{r.gameName}</span>
          </Link>
          <ReviewList reviews={[r]} currentUid={user?.uid} votes={helpful.data ?? {}} />
        </div>
      ))}
    </div>
  )
}

// Lo último que opinaron las personas que seguís. Solo aparece cuando hay algo para mostrar.
function FollowingActivity() {
  const { user, profile } = useAuth()
  const connections = useConnections(user && profile ? user.uid : null)
  const activity = useFollowingReviews(connections.data?.following)
  if (!activity.data?.length) return null
  return (
    <section className="section container" aria-labelledby="actividad-title">
      <div className="section__head">
        <div>
          <h2 id="actividad-title" className="section__title">Actividad de quienes seguís</h2>
          <p className="muted">Las últimas opiniones de las personas que seguís.</p>
        </div>
        <Link to="/personas" className="link-arrow">Buscar personas</Link>
      </div>
      <ReviewCards reviews={activity.data} />
    </section>
  )
}

function RecentReviews() {
  const recent = useRecentReviews()
  return (
    <section className="section container">
      <div className="section__head">
        <div>
          <h2 className="section__title">Opiniones recientes</h2>
          <p className="muted">Lo último que escribió la comunidad Checkpoint.</p>
        </div>
      </div>
      {!firebaseReady ? (
        <FirebasePending />
      ) : recent.isPending ? (
        <Spinner />
      ) : recent.isError ? (
        <ErrorState error={recent.error} onRetry={() => recent.refetch()} />
      ) : recent.data.length === 0 ? (
        <EmptyState title="Todavía no hay opiniones" icon="flag">
          <p>Elegí un juego del catálogo y escribí la primera.</p>
        </EmptyState>
      ) : (
        <ReviewCards reviews={recent.data} />
      )}
    </section>
  )
}

export default function Home() {
  const featuredGame = useGame(String(FEATURED_ID))
  const popular = useGameList(POPULAR_IDS)
  const topFirst = useGameList(TOP_FIRST_IDS)
  const topDecade = useGames({ ordering: '-metacritic', dates: LAST_DECADE, pageSize: 8 })
  const classics = useGames({ ordering: '-metacritic', pageSize: 12 })
  // Si RAWG no devuelve los elegidos, se muestran los más agregados del último año.
  const recent = useGames({ ordering: '-added', dates: LAST_YEAR, pageSize: 8 }, { enabled: popular.isError })
  const popularRail = popular.isError ? recent : popular
  const genres = useGenres()
  useDocumentTitle(null)

  // Mejor puntuados: los elegidos primero y después los de RAWG, sin repetir.
  const firstIds = new Set(TOP_FIRST_IDS)
  const best =
    topFirst.isPending || topDecade.isPending
      ? { isPending: true }
      : {
          isSuccess: true,
          data: { results: [...topFirst.data.results, ...(topDecade.data?.results ?? []).filter((g) => !firstIds.has(g.id))].slice(0, 8) },
        }
  const featured = featuredGame.data ?? best.data?.results.find((g) => g.image)
  // Clásicos: sin los juegos que ya aparecen en Mejor puntuados.
  const shown = new Set((best.data?.results ?? []).map((g) => g.id))
  const classicsRail = classics.data
    ? { ...classics, data: { results: classics.data.results.filter((g) => !shown.has(g.id)).slice(0, 8) } }
    : classics

  return (
    <div className="home">
      {featuredGame.isPending && (
        <div className="featured featured--loading">
          <div className="container"><Spinner label="Cargando destacados…" /></div>
        </div>
      )}
      {featured ? <Featured game={featured} /> : !featuredGame.isPending && !best.isPending && <Intro />}
      <div className="container home__tasks">
        <TaskChecklist />
      </div>
      <FollowingActivity />
      {popularRail.isError && (
        <div className="container">
          <ErrorState error={popularRail.error} onRetry={() => popularRail.refetch()} />
        </div>
      )}

      {!popularRail.isError && (
        <>
          <Rail title="Populares ahora" subtitle="Los lanzamientos de los que más se habla." query={popularRail} link="/juegos?orden=-released" />
          <Rail title="Mejor puntuados" subtitle="Las notas más altas de Metacritic." query={best} link="/juegos?orden=-metacritic" />
          {genres.isSuccess && (
            <section className="section container">
              <h2 className="section__title">Explorá por género</h2>
              <ul className="genre-chips">
                {genres.data.results.slice(0, 14).map((g) => (
                  <li key={g.slug}>
                    <Link to={`/juegos?genero=${g.slug}`}>{g.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Rail title="Clásicos con mejor nota" subtitle="La nota más alta de Metacritic de todos los tiempos." query={classicsRail} link="/juegos?orden=-metacritic" />
        </>
      )}
      <RecentReviews />
    </div>
  )
}
