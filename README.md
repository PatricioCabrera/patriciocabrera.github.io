# patriciocabrera.com

Source for Patricio Cabrera's professional website, hosted with GitHub Pages.

## Routes

- `/` — personal landing page (Spanish): projects, learning in public and interests
- `/ciencia/` — science reading path, in order and without dates (Spanish)
- `/biblioteca/` — finished books, by topic (Spanish)
- `/notas/` — blog: travel, experiences and learnings (Spanish); one folder per post with its images
- `/operations/` — IT Operations & DevOps résumé (English)

The study manual at `/manual-ia/` is published from its own repository as a project page under this domain. `/manual-gcp/` is still published the same way but no longer linked from the site (paused).

## Design

Shared light theme ("Pale Blue Dot") in `assets/site.css`: Newsreader for headings and quotes, Inter for body text, night-blue ink on paper with a single pale blue dot. `/operations/` keeps its own print-ready résumé styles.

## Monthly update

The site is updated about once a month and should read well between updates: no exact days, page numbers, paces or hand-written totals.

1. Landing `Ahora` card (`index.html`): what I'm reading, studying and building; set the month in `Actualizado en <mes> de <año>`. It's the only "now" on the site.
2. Finished a book: add it to its shelf in `biblioteca/` with its stars and bump that shelf's count. If it's on the science path, mark it `done` in `ciencia/`'s timeline and move its card to `Qué me dejó`, rewritten in first person.
3. Move the `leyendo` / `estudiando` / `sigue` tags in `ciencia/` to what's open now.
4. Set `Actualizado en <mes> de <año>` in the footers of the pages you touched.

## Deployment

GitHub Pages publishes the `main` branch from the repository root. The custom domain is declared in `CNAME`; public DNS remains managed in Cloudflare.
