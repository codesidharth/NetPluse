# NetPulse NOC

Telecom network performance monitoring dashboard. Pure HTML, CSS and JavaScript, no build tools
needed to run it. Works on phones, tablets and desktops, in dark and light themes.

Modules: Network Overview, Tower Performance, Network Availability, Outage Monitoring,
Bandwidth Analytics, Network Alerts, Performance Reports.

## Run locally
Open `index.html` (double-click, or "Open with Live Server" in VS Code).

## Deploy with GitHub Pages
1. Create a repository on GitHub and push this folder to the `main` branch.
2. In the repository go to Settings > Pages and set Source to "GitHub Actions".
3. The included workflow deploys on every push. The site appears at
   `https://<your-username>.github.io/<repository-name>/` within a minute or two.

Alternative with no workflow: Settings > Pages > Source "Deploy from a branch", branch `main`, folder `/ (root)`.

## Editing
`index.html` is generated. Edit the files in `source/` (css/ and js/), then run:

    python build.py

and commit both `source/` and the regenerated `index.html`. The sample data lives in `source/js/data.js`.
