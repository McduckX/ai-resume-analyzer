# Welcome to React Router!

A modern, production-ready template for building full-stack React applications using React Router.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/remix-run/react-router-templates/tree/main/default)

## Features

- 🚀 Server-side rendering
- ⚡️ Hot Module Replacement (HMR)
- 📦 Asset bundling and optimization
- 🔄 Data loading and mutations
- 🔒 TypeScript by default
- 🎉 TailwindCSS for styling
- 📖 [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### Docker Deployment

To build and run using Docker:

```bash
docker build -t my-app .

# Run the container
docker run -p 3000:3000 my-app
```

The containerized application can be deployed to any platform that supports Docker, including:

- AWS ECS
- Google Cloud Run
- Azure Container Apps
- Digital Ocean App Platform
- Fly.io
- Railway

### DIY Deployment

If you're familiar with deploying Node applications, the built-in app server is production-ready.

Make sure to deploy the output of `npm run build`

```
├── package.json
├── package-lock.json (or pnpm-lock.yaml, or bun.lockb)
├── build/
│   ├── client/    # Static assets
│   └── server/    # Server-side code
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

---

Built with ❤️ using React Router.


## Deploying to GitHub Pages (Step by Step)

This project is already configured to deploy as a static Single Page Application (SPA) to GitHub Pages under the repository path `/ai-resume-analyzer/`.

Prerequisites
- You have a GitHub repository (e.g., github.com/<your-username>/ai-resume-analyzer).
- Node.js 18+ and npm installed locally.

What’s already configured
- Vite base is set to `/ai-resume-analyzer/` in `vite.config.ts` so assets resolve under the Pages subpath.
- React Router is set to SPA mode (`ssr: false`) for static hosting.
- A postbuild step creates a `404.html` (required for client-side routing on GH Pages).
- Deploy script publishes the `build/client` folder to the `gh-pages` branch using `gh-pages`.
- pdf.js worker has a base-aware fallback so PDF-to-image still works from a subpath.

If you fork or rename the repo:
- Update both places to match your new repo path:
  - `vite.config.ts` → `base: "/<your-repo-name>/"`
  - `package.json` → `"homepage": "https://<your-username>.github.io/<your-repo-name>/"`

Step 1) Install dependencies
```
npm install
```

Step 2) Build the app
```
npm run build
```
This outputs the static site to `build/client` and creates `build/client/404.html`.

Step 3) Deploy to the gh-pages branch
```
npm run deploy
```
This pushes the contents of `build/client` to a `gh-pages` branch on your repo.

Step 4) Enable GitHub Pages in your repo settings
- Go to GitHub → your repo → Settings → Pages
- Source: Deploy from a branch
- Branch: `gh-pages`, Folder: `/ (root)`
- Save; after a minute, your site should be live at:
  - `https://<your-username>.github.io/ai-resume-analyzer/`

Step 5) Verify routing and assets
- Visit the homepage URL above
- Refresh on a deep link like `/resume/<id>` to confirm the 404 fallback works
- Upload a PDF and verify analysis works end-to-end

Custom domain (optional)
- In Settings → Pages → Custom domain, add your domain
- Add a `CNAME` DNS record pointing to `<your-username>.github.io`
- If you set a custom domain, remove or update the `base` in `vite.config.ts` and `homepage` in `package.json` accordingly (usually set `base: "/"` for root domains) and redeploy

Troubleshooting
- White page or broken images after deploy: base path mismatch. Ensure `vite.config.ts` base matches your repo name with a trailing slash.
- 404 on deep links: Make sure `build/client/404.html` exists. The postbuild script copies `index.html` to `404.html` automatically.
- PDF worker 404: Ensure `public/pdf.worker.min.mjs` exists (it’s included). The app falls back to a base-aware path for the worker.
- Puter auth issues: You must be signed in to Puter in the deployed app. The script https://js.puter.com/v2/ is loaded; ensure your browser or extensions aren’t blocking it.

Re-deploying updates
```
# make changes
npm run build
npm run deploy
```
Your live site updates within ~1 minute.
