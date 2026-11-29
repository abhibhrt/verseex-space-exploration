# VerseEx

VerseEx is an interactive space-exploration website built with Next.js. It combines a space-themed landing page, Wikipedia topic lookup with Gemini-powered Q&A, a 3D solar-system and galaxy viewer, a virtual theatre, and browser-based mini-games.

## Features

- **Home (`/`)** — space-themed landing page with an automatically rotating YouTube Shorts carousel.
- **Topic search (`/search/[slug]`)** — fetches article summaries from the Wikipedia REST API and lets visitors ask questions about the article using Gemini.
- **3D Space (`/space-3d`)** — interactive Three.js solar system and galaxy scenes, with celestial-body details loaded from Wikipedia.
- **Theatre (`/theatre`)** — 3D cinema with selectable seats and a room-based live stream using WebRTC and a Socket.IO signaling service.
- **Games (`/games`)** — three canvas mini-games: Mosquito Swatter, Choco & Bomb Catcher, and Samosa Station.
- **Shared layout** — responsive navigation, search, footer, loading UI, global styles, and page metadata.

## Tech stack

- Next.js 16 App Router, React 19, and TypeScript
- Tailwind CSS 4
- React Three Fiber, Three.js, and Drei for 3D scenes
- `@google/genai` for Gemini responses
- Framer Motion, React Icons, and Socket.IO client

## Requirements

- Node.js 20.9 or later
- npm
- Internet access for Wikipedia, YouTube embeds, hosted game/media assets, Google Gemini, and the theatre signaling/streaming service

## Getting started

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Configure the Gemini API key if you want to use AI Q&A. Create `.env.local` in the project root:

   ```dotenv
   GEMINI_API_KEY=your_gemini_api_key
   ```

   `GEMINI_API_KEY` is the only environment variable currently read by the application. It is used by the server-side `POST /api/ask` handler and must not be renamed to a `NEXT_PUBLIC_` variable. The rest of the site can start without it, but Gemini Q&A will not work until a valid key is provided.

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

The local `.env.local` file is ignored by Git. Do not commit API keys or other secrets.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Serve the production build (run `npm run build` first). |
| `npm run lint` | Run ESLint. |

## Routes and API

| Path | Purpose |
| --- | --- |
| `/` | Landing page and featured YouTube Shorts. |
| `/search/[slug]` | Wikipedia article summary and Gemini Q&A for the selected topic. |
| `/space-3d` | Interactive solar system and galaxy visualization. |
| `/theatre` | 3D theatre seat selection and live room viewing. |
| `/games` | Mini-game selection and gameplay. |
| `POST /api/ask` | Accepts `{ "question": "...", "context": "...", "title": "..." }` and returns a Gemini-generated answer. |

## Architecture

This is a single Next.js application; there is no separate backend service or database in this repository. The `app/` directory uses the App Router: route folders map to pages, and `app/api/` contains server-side route handlers. The root layout provides the shared navigation and footer. Interactive pages and 3D scenes are client components; the Gemini API key is consumed only in the server-side API handler.

```text
VerseEx/
├── app/
│   ├── api/
│   │   └── ask/
│   │       └── route.ts         # Gemini Q&A API endpoint
│   ├── games/
│   │   ├── CatcherGame.tsx      # Choco & Bomb Catcher game
│   │   ├── GameShell.tsx        # Shared canvas, HUD, audio, and fullscreen UI
│   │   ├── MosquitoGame.tsx     # Mosquito Swatter game
│   │   ├── SamosaStationGame.tsx # Samosa Station game
│   │   └── page.tsx             # Game menu and game selection
│   ├── search/
│   │   └── [slug]/
│   │       └── page.tsx         # Wikipedia topic page and AI chat
│   ├── space-3d/
│   │   ├── Galaxy.tsx           # Procedurally generated galaxy scene
│   │   ├── SolarSystem.tsx      # Planets, moons, and asteroid belt
│   │   └── page.tsx             # 3D scene, controls, and Wikipedia details
│   ├── theatre/
│   │   ├── TheatreScene.tsx     # 3D cinema environment and stream wiring
│   │   ├── TheatreScreen.tsx    # WebRTC video screen and Socket.IO signaling
│   │   ├── TheatreSeats.tsx     # 3D seats and seat interaction
│   │   └── page.tsx             # Seat selection and theatre entry
│   ├── favicon.ico              # Site icon
│   ├── globals.css              # Tailwind import and global animations/styles
│   ├── layout.tsx               # Root layout, metadata, navigation, and footer
│   ├── loading.tsx              # Shared loading screen
│   └── page.tsx                 # Home page and featured video IDs
├── components/
│   ├── embed.tsx                # YouTube Shorts carousel
│   ├── footer.tsx               # Shared site footer
│   └── navbar.tsx               # Shared navigation and topic search
├── public/
│   ├── astronaut.webp           # Home-page astronaut image
│   └── bg.jpg                   # Home-page background
├── .env.local                   # Local secrets; create locally, not committed
├── .gitignore                   # Ignores dependencies, build output, and env files
├── eslint.config.mjs            # ESLint configuration
├── next.config.ts               # Next.js configuration
├── next-env.d.ts                # Next.js TypeScript declarations
├── package.json                # Scripts and dependency manifest
├── package-lock.json           # npm dependency lockfile
├── postcss.config.mjs           # Tailwind/PostCSS configuration
├── README.md                    # Project overview and setup guide
├── tsconfig.json                # TypeScript configuration and @/* alias
├── AGENTS.md                    # Repository-specific agent guidance
└── CLAUDE.md                    # References AGENTS.md
```

Generated/runtime directories such as `node_modules/`, `.next/`, and build output are not part of the source tree.

## External services and configuration

- **Gemini:** `POST /api/ask` uses the `GEMINI_API_KEY` server environment variable.
- **Wikipedia:** topic summaries and celestial-body descriptions are fetched directly from the Wikipedia REST API by the browser.
- **YouTube:** the home carousel embeds a fixed list of video IDs through `youtube-nocookie.com`.
- **Theatre:** the Socket.IO/WebRTC signaling service URL is currently hard-coded in `app/theatre/page.tsx`; room IDs are entered in the UI. Hosting the theatre requires that external service to be available.
- **Game assets and audio:** several game images, sounds, and the 3D-space background music are loaded from the VerseEx-Media GitHub repository.

Only `GEMINI_API_KEY` is currently read from environment variables. The Wikipedia, YouTube, media, and theatre service locations are source-configured, so changing them requires updating the relevant application code.