# NEXUS — Market Intelligence

Independent, public NEXUS market dashboard. Built with React and Vite; deployed through GitHub Pages. No Higgsfield runtime or visitor account is required.

## Development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

GitHub Actions deploys `dist/` to GitHub Pages on every push to `main`. In repository settings, set **Pages → Build and deployment → Source → GitHub Actions**.

## Data note

The dashboard includes a clearly labeled demo feed and public Binance ticker data for supported crypto instruments. Other market instruments and technical chart series are illustrative UI data, not live exchange quotes. No trade execution is provided.
