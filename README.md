# Crossvia

Crossvia is a local Markdown notes and project workspace. It uses a React/TypeScript interface, a Node.js HTTP server, and files on disk for storage.

<!-- markdownlint-disable MD033 -->
<p align="center">
<a href="https://twitter.com/cz_antoine"><img alt="Twitter" src="https://img.shields.io/twitter/follow/cz_antoine?style=social"></a>
<a href="https://www.linkedin.com/in/antoine-cichowicz-837575b1"><img alt="LinkedIn" src="https://img.shields.io/badge/-Antoine-blue?style=flat-square&logo=Linkedin&logoColor=white"></a>
</p>

<p align="center">
<a href="https://github.com/czantoine/crossvia/actions/workflows/ci.yml"><img alt="CI tests and build" src="https://github.com/czantoine/crossvia/actions/workflows/ci.yml/badge.svg"></a>
<a href="https://github.com/czantoine/crossvia/actions/workflows/docs.yml"><img alt="Documentation checks" src="https://github.com/czantoine/crossvia/actions/workflows/docs.yml/badge.svg"></a>
<a href="https://github.com/czantoine/crossvia/actions/workflows/docker-publish.yml"><img alt="Docker publish workflow" src="https://github.com/czantoine/crossvia/actions/workflows/docker-publish.yml/badge.svg"></a>
</p>

<p align="center">
<a href="https://hub.docker.com/r/czantoine/crossvia"><img alt="Docker pulls" src="https://img.shields.io/docker/pulls/czantoine/crossvia"></a>
<a href="https://hub.docker.com/r/czantoine/crossvia"><img alt="Docker image size" src="https://img.shields.io/docker/image-size/czantoine/crossvia/latest"></a>
<a href="https://github.com/czantoine/crossvia"><img alt="Repository size" src="https://img.shields.io/github/repo-size/czantoine/crossvia"></a>
<a href="https://github.com/czantoine/crossvia/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/czantoine/crossvia"></a>
<a href="https://github.com/czantoine/crossvia/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/czantoine/crossvia?include_prereleases"></a>
<a href="https://github.com/czantoine/crossvia/releases"><img alt="Latest release date" src="https://img.shields.io/github/release-date/czantoine/crossvia"></a>
<a href="https://github.com/czantoine/crossvia"><img alt="GitHub stars" src="https://img.shields.io/github/stars/czantoine/crossvia?style=social"></a>
<a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/github/license/czantoine/crossvia"></a>
</p>
<!-- markdownlint-enable MD033 -->

[![Node.js 16+](https://img.shields.io/badge/Node.js-16%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/) [![MkDocs Material](https://img.shields.io/badge/docs-MkDocs%20Material-526CFE?logo=materialformkdocs&logoColor=white)](requirements-docs.txt)

[Documentation](https://czantoine.github.io/crossvia/) · [Report a bug](https://github.com/czantoine/crossvia/issues/new/choose) · [Contributing](CONTRIBUTING.md)

## Features

- Create, edit, search, preview, import, and export Markdown notes.
- Organize notes in folders and separate workspaces.
- Link notes with `[[Page title]]` syntax and view their connections in the graph.
- Convert a note into a project with tasks, contributors, costs, and projected revenue.
- Change the interface language, theme, and workspace currency in settings.

## Run locally

Requirements: Node.js 16 or newer and npm. Node.js 20 LTS is recommended.

```sh
npm ci
npm run dev
```

Open the URL printed in the terminal. The development server listens on `127.0.0.1:5173` by default.

## Commands

```sh
npm run dev       # Start the app in development mode
npm start         # Serve the production build
npm test
npm run lint
npm run build
npm run tag:next  # Create and push the next Docker version tag from main
```

Run `npm run build` before `npm start`. The API tests use a temporary data directory; they do not alter your local notes.

## Stored data

By default, the server stores notes and settings in `data/`. Notes are Markdown files under `data/spaces/<space-id>/notes/`; workspace settings are JSON files. The `data/` directory is ignored by Git and excluded from Docker builds. Back it up to preserve your work. Set `CROSSVIA_DATA_DIR` to use another directory.

The server has no login or multi-user access and binds to localhost by default. Do not expose it directly to the internet.

For a versioned install, Crossvia checks public GitHub version tags at startup and every 24 hours while it stays open. It sends no workspace or note data. If a newer tag is found, the app shows instructions; it never installs updates automatically. Set `CROSSVIA_UPDATE_CHECK=false` to disable the check.

## Run with Docker

```sh
docker build -t crossvia:local .
docker run -d --name crossvia --publish 5173:5173 --volume crossvia-data:/data crossvia:local
```

The container listens on port `5173` and stores files in `/data`. The named volume preserves data when the container is replaced. The image does not include local workspace files.

To enable Docker Hub publishing, add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as repository Actions secrets. The workflow tests and builds the project before publishing `<dockerhub-username>/crossvia` from `main`, version tags beginning with `v`, or a manual run.

To publish a numbered Docker image, commit and push your changes to `main`, make sure the working tree is clean, then run `npm run tag:next`. It pushes the next tag (`v0.1`, `v0.2`, ... `v0.9`, `v1.0`) and starts the Docker workflow. This creates a Git tag only; it does not create a GitHub Release or change the npm package version.

## Documentation

The documentation is written in Markdown and built with MkDocs Material. Preview it locally with:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-docs.txt
mkdocs serve
```

Run `mkdocs build --strict` to check the documentation. GitHub Actions publishes the site from `main` to [GitHub Pages](https://czantoine.github.io/crossvia/). For a fork, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Pages hosts the docs only; the app requires its Node.js server and persistent storage.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5173` | HTTP port. |
| `HOST` | `127.0.0.1` | Bind address; Docker sets this to `0.0.0.0`. |
| `CROSSVIA_DATA_DIR` | `./data` | Directory for notes and workspace settings. |
| `CROSSVIA_VERSION` | Latest reachable Git tag, or `dev` | Installed version used by the update check. Docker publishing sets this automatically. |
| `CROSSVIA_UPDATE_CHECK` | `true` | Set to `false` to disable update checks. |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development steps and pull request requirements. Use the [issue forms](https://github.com/czantoine/crossvia/issues/new/choose) to report bugs or request features.

## License

MIT License. Retain the copyright and permission notice when redistributing copies or substantial portions. Copyright: **Antoine CICHOWICZ**.
