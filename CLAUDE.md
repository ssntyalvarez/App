# CLAUDE.md

Guía para Claude Code al trabajar en este repositorio.

## Contexto

- **Checkpoint**: app para descubrir videojuegos (catálogo de RAWG), comparar Metacritic con la comunidad y opinar. TP2 de Desarrollo Frontend II (React + Vite + Firebase + Vercel). Interfaz y documentación en español; títulos de juegos en su idioma original.
- Todo el código está en `my-react-app/` (Root Directory de Vercel). **Ejecutá los comandos npm desde `my-react-app/`.** La raíz tiene `README.md`, este archivo y `docs/` (bitácora y evidencias).
- JavaScript (`.jsx`), sin TypeScript. npm con `package-lock.json`. Node `^20.19.0 || >=22.12.0`. Java 11+ para los emuladores.

## Comandos (desde `my-react-app/`)

```bash
npm ci               # Instalar dependencias
npm run dev          # Vite en :5173 (también sirve /api/rawg)
npm run build        # Build de producción -> dist/
npm run lint         # Oxlint
npm test             # Vitest: proxy de RAWG (tests/api)
npm run test:rules   # Reglas de Firestore en el emulador (tests/rules)
npm run test:e2e     # Playwright + emuladores Auth/Firestore (e2e/); CHROMIUM_PATH=... si hace falta
npm run emulators    # Emuladores locales (usar con VITE_USE_FIREBASE_EMULATORS=true)
```

Antes de commitear: `lint`, `build`, `test`, `test:rules` y `test:e2e`.
Las evidencias nuevas se guardan como JPEG reducidas en `docs/evidencias/iteracion-N/`. Capturas para la bitácora: `EVIDENCIAS=<carpeta absoluta> npx firebase emulators:exec --only auth,firestore --project demo-checkpoint "npx playwright test e2e/evidencias.spec.js"`.

## Arquitectura

- `api/rawg.js`: función de Vercel (`export function GET(request)`); la lógica está en `server/rawg.js` (fuera de `api/`, porque Vercel publica como función cada archivo de esa carpeta) (lista blanca de recursos/parámetros, recorte de campos, caché). `vite.config.js` monta la misma lógica en desarrollo. `RAWG_API_KEY` solo existe en el servidor.
- `src/lib/firebase.js`: inicializa Auth y Firestore desde variables `VITE_FIREBASE_*`; exporta `firebaseReady`. Sin configuración la app sigue funcionando con estados “pendiente de conexión”.
- Firestore: `users/{uid}` (perfil público, sin correo), `handles/{handle}` → `{uid}` (alias únicos), `reviews/{gameId}_{uid}` (una opinión por usuario y juego; `score` entero 0–10, `text` ≤ 2000), `libraries/{uid}/games/{gameId}` (juegos favoritos: solo datos del juego, **sin estados ni puntuación**; la nota y las horas salen de `reviews`). Reseñas estilo Steam: `playtimeHours` entero 0–20000 obligatorio y `text` de 10 a 2000. `users.featured` ≤ 4 ids destacados; `users.handleChangedAt`: el alias se puede volver a cambiar recién una semana después (lo exigen las reglas). Avatar = data URL comprimida en el navegador (sin Storage); la portada del perfil es fija. El promedio de la comunidad se calcula con las opiniones reales (agregación `count/average` o la lista cargada). Reglas en `firestore.rules`, probadas en `tests/rules`.
- Social: `follows/{seguidor}_{seguido}` (amigos = seguimiento mutuo), `chats/{uidA}_{uidB}` (uids ordenados, `members`, `via` = amigo en común para “amigos de amigos”) con `messages/`; `users.settings` = { messages: everyone|fof|friends|nobody, showFollows, showHours }. Las cuentas son siempre públicas. Lógica en `src/lib/social.js`.
- Mejoras para el final: `helpful/{reviewId}_{uid}` (“Me sirvió”, un voto por persona y reseña, nunca la propia; `listHelpful`/`setHelpful` en `src/lib/reviews.js`, hook `useHelpful`), actividad de quienes seguís en el inicio (`listFollowingReviews`, consultas `in` de a 30) y mensajes sin leer (`chats.readBy.{uid}` + marca local; `isUnread`/`markChatRead` en `src/lib/social.js`, `UnreadContext` en `Conversation.jsx`).
- Niveles/XP derivados de las reseñas (`src/lib/levels.js`: 100 XP por reseña, +50 si tiene ≥ 200 caracteres; rangos Novato→Leyenda con color propio). No se guardan.
- Rutas: `/configuracion` (Perfil · Privacidad · Cuenta; `/ajustes/perfil` redirige), `/mensajes/:handle?`.
- Datos remotos con React Query (`src/lib/hooks.js`); tras mutar opiniones usar `invalidateReviewData`; acciones de biblioteca en `src/lib/libraryActions.js` (con actualización optimista).
- `firebase` fijado en `^12` (lo exige `@firebase/rules-unit-testing`) y `overrides` de `@firebase/app` para evitar copias duplicadas.
- Rutas con carga diferida (`lazy` en `src/App.jsx`); `vite.config.js` separa bloques `react`, `firebase` y `firestore`.
- Estilos: `src/index.css` con tokens (grafito, blanco cálido, acento lima `--lime`). Tres tipos de puntuación con formas distintas: Metacritic (cuadrado 0–100), Comunidad (círculo 0–10 + votos), Personal (etiqueta “x/10” o “Sin puntuar”).

## Reglas de trabajo

- No inventar puntuaciones, usuarios, reseñas ni votos; no mostrar la nota de usuarios de RAWG como si fuera de la comunidad. Excepción pedida por el autor: notas de Metacritic cargadas a mano en `src/lib/manualScores.js` (hoy solo GTA VI) para juegos que RAWG todavía no puntuó. La selección del inicio (destacado, “Populares ahora”, primeros de “Mejor puntuados”) está en `src/pages/Home.jsx`.
- Pedir autorización antes de: funciones fuera del alcance acordado, servicios pagos o con facturación (p. ej. Firebase Storage/Blaze), publicar o desplegar, fusionar con `main`.
- No commitear `node_modules/`, `dist/`, `.env`, `test-results/`.
- Registrar cada iteración en `docs/BITACORA.md` con pruebas y evidencias reales.
