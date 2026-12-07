# Lakshay Khandelwal · Portfolio

Static, dependency-free portfolio: plain HTML, CSS and vanilla JavaScript. No build step.

```
index.html          all content (edit text here)
css/style.css       design tokens at the top, then one block per section
js/main.js          optional enhancements, one numbered module per feature
assets/
  lakshay.jpg       portrait (About section, amber duotone → colour on hover/tap)
  resume.pdf        "Download résumé" target
  og-image.png      1200×630 social preview
  favicon.svg, apple-touch-icon.png
```

## Run locally

Open `index.html` directly in a browser, or serve the folder (needed for Lighthouse):

```bash
python3 -m http.server 8080
```

Then visit http://localhost:8080.

## Deploy to GitHub Pages

1. Create a repo named `Luxshayy.github.io` (served at `https://luxshayy.github.io/`), or use any repo.
2. Put these files at the repo root and push to `main`.
3. Repo → Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. If you use a different repo name, the site lives at `https://luxshayy.github.io/<repo>/`. Update the
   absolute URLs in `index.html` (`canonical`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url`/`image`).

## Things to update over time

- **Project screenshots**: the project previews are CSS/SVG art. To use real screenshots, save them as
  `assets/shots/<name>.webp` (1280×800) and replace the `<svg>`/`<span class="art …">` inside each
  `.proj__shot` with the `<img>` shown in the HTML comment there.
- **TODO comments** in `index.html`: Voxora tech stack, paper link/DOI and month, Zenith certificate date.
- **KairoxOS\***: the card is labelled "In progress" and the roadmap shows only "boot" as next. Tick items
  in the `<pre class="qemu">` block as phases land, and rename everywhere if the name changes.
- **Theme colours**: edit the `[data-theme="dark"]` / `[data-theme="light"]` token blocks in `style.css`.

## Features at a glance

- Boot intro (once per browser session, any key/click skips it; never shown with reduced motion)
- Canvas glyph field in the hero that reacts to the cursor (autopilot on touch; paused offscreen)
- Kinetic name: letters stretch on the variable-font width axis near the cursor
- Pinned horizontal project track on wide screens; normal vertical stack on mobile/reduced motion
- Command palette: `Ctrl/⌘ + K`. Hidden shell: press `` ` `` and try `help`, `ls`, `whoami`, `sudo`
- Light/dark theme saved in localStorage; respects the OS preference on first visit
- Copy-email button with toast; contact form composes an email in the visitor's mail app (no backend)
