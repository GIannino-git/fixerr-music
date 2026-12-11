# Official media drop folder

Put ORIGINAL, rights-cleared files here (not screenshots of Instagram):

| File name            | Use                                   | Recommended |
|----------------------|---------------------------------------|-------------|
| `hero.jpg`           | Homepage hero (landscape)             | ≥ 2400 px wide |
| `hero.mp4`           | Optional muted hero loop              | H.264, ≤ 8 MB |
| `portrait.jpg`       | About page + homepage intro (4:5)     | ≥ 1600 px tall |
| `logo.svg`           | Official logo                         | SVG |
| `gallery-1.jpg` …    | Gallery + press kit photos            | ≥ 2000 px |

Optional `credits.json`:
```json
{ "gallery-1.jpg": { "alt": "FIXERR on stage", "credit": "Photo: Name" } }
```
Then run `npm run media` (also runs automatically before `dev`/`build`).
Record permission for every file in ASSET_LICENSES.md, including model
releases for any other people visible in the photo.
