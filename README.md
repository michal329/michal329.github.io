# michal329.github.io

Portfolio of **Michal Sprung**, AI and software engineer.

Live at **https://michal329.github.io**

| Path | What it is |
|---|---|
| `/` | Portfolio built as a marble machine: scroll and the marble rolls through each project |
| `/assets/` | Scheduling game, Trip Agent and Shop API rigs, marble counter and Pip the pawn (plain JS and CSS) |
| `/demos/shop/` | HomeStyle shop: original Angular app; its .NET API is emulated in the browser on demo data |
| `/demos/trip/` | School-trip tracker: original React + Leaflet app; its Express API is emulated in the browser |
| `/demos/chess/` | Kung Fu Chess, playable browser port |
| `/demos/agent/` | Human-in-the-loop research agent: scripted run of the real review flow |
| `/demos/rag/` | Event-driven RAG workflow with in-browser retrieval |
| `/demos/tasks/` | Conversational task agent: scripted tool calls on a real board |

Static site, no build step. Source repositories are linked from each project.

Views are counted by visitor-badge.laobi.icu, on the live domain only. Open the site once with `#me` to stop counting your own browser.

`assets/note.js` sends the time spent per section and the notes visitors write to a private Google Sheet, through the Apps Script in `tools/visits.gs`. It sets no cookies, makes no request during page load, and the site works the same when it is blocked. It respects `#me` and Global Privacy Control.
