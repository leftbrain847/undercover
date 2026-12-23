# The live page

- **The whole game is on this repo's own GitHub Pages address**, put up by `.github/workflows/deploy.yml` after every merge to `main` whose tests pass (J, 2026-12-23: "I want it all to go live - there will be more coming too").
- **Why not `live/Undercover.html`:** that is one file, downloaded whole before you can play. With everything in it, it would be about 70 MB; so it goes without the horses, the carriage and the detailed furniture. The split build needs under 5 MB before the first frame you can play.
- **The page names its workers by their hash**, so a returning player never starts an old one from his browser's cache; if one fails anyway, clothes are fitted on the page.
- **So a merge is a release.** Anything not ready for the public stays in an open PR.
