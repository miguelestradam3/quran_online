# Al-Quran — Virtual English & Arabic Reader

A clean, distraction-free virtual Quran web application built with **HTML, CSS, and Vanilla JavaScript**, focused on an accessible English reading experience alongside Uthmani Arabic script, transliteration, and audio recitation.

Powered by the public [Al-Quran Cloud API](https://alquran.cloud/api).

## Features

- **114-Surah Navigation Sidebar**: Filter Surahs by English name, meaning, Arabic name, Surah number, or revelation type (*All*, *Meccan*, *Medinan*).
- **English-First Reading**:
  - Switch between **17 English translations** (defaulting to *Saheeh International*, with *Clear Qur'an by Talal Itani*, *Muhammad Asad*, *Yusuf Ali*, *Pickthall*, and *Wahiduddin Khan* prioritized).
  - Toggle **Arabic Uthmani script** and **English transliteration** independently.
  - Customize English and Arabic font sizes.
- **Full-Text English Search**: Search across the entire Quran in the active English translation with highlighted matches and click-to-jump verse navigation.
- **Audio Recitation Player**: Listen verse-by-verse or play an entire Surah with reciter selection (defaulting to *Mishary Rashid Alafasy*), auto-advance, playback speed (`0.75x`–`1.5x`), seek bar, and optional auto-scroll.
- **Reading Themes**: Switch between **Parchment** (light), **Warm Sand** (sepia), and **Night Study** (dark).
- **Bookmarks & Last-Read Persistence**: Save favorite verses, copy verses with formatted citations, and resume from your last-read Surah and Ayah via `localStorage` and URL hash routing (`#surah/2/255`).

## Project Structure

```text
quran/
├── index.html             # Application entry point and layout
├── README.md              # Project documentation
├── LICENSE                # Repository license
└── src/
    ├── js/
    │   └── app.js         # API integration, state management, audio & UI logic
    └── styles/
        └── styles.css     # Themes, typography, responsive layout
```

## API Endpoints Used

All data is fetched directly from `https://api.alquran.cloud/v1` (CORS-enabled, no API key required):

- `GET /surah` — Metadata for all 114 Surahs
- `GET /edition?language=en&type=translation` — Available English translations
- `GET /edition?format=audio&language=ar` — Available Arabic audio reciters
- `GET /surah/{number}/editions/quran-uthmani,{translation},en.transliteration,{reciter}` — Combined Surah verses, translation, transliteration, and audio URLs
- `GET /search/{query}/all/{translation}` — Full-text English search

## Running Locally

Because the app uses standard static files with no build step, you can serve it with any local HTTP server:

```bash
python -m http.server 8123
```

Then open `http://localhost:8123` in your browser.
