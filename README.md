# Crossvia

Crossvia is a local-first workspace for connected Markdown notes, projects, and budget planning. Keep your ideas organized across workspaces, turn plans into projects, and see the numbers alongside the work. Your notes stay as files on your machine.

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

[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/) [![MkDocs Material](https://img.shields.io/badge/docs-MkDocs%20Material-526CFE?logo=materialformkdocs&logoColor=white)](requirements-docs.txt)

[Documentation](https://czantoine.github.io/crossvia/) · [Report a bug](https://github.com/czantoine/crossvia/issues/new/choose) · [Contributing](CONTRIBUTING.md)

## See Crossvia in action

Fictional demo content across the notes, projects, planning, and finance views.

<!-- markdownlint-disable MD033 -->
<h3 align="center">Write, connect, and deliver</h3>
<p align="center">
<img src="public/screenshots/notes.png" alt="Connected Markdown notes in the Crossvia editor" width="68%">
<img src="public/screenshots/projects.png" alt="Project tasks, linked notes, team, and financial projections" width="30%">
</p>

<h3 align="center">Explore and plan</h3>
<p align="center">
<img src="public/screenshots/graph.png" alt="Knowledge graph connecting notes, folders, projects, and people" width="49%">
<img src="public/screenshots/calendar.png" alt="Monthly calendar with dated notes and an agenda" width="49%">
</p>

<h3 align="center">Understand the workspace</h3>
<p align="center">
<img src="public/screenshots/statistics.png" alt="Workspace statistics for notes, links, and folder activity" width="55%">
<img src="public/screenshots/budget-overview.png" alt="Budget overview with forecasts, investments, and financial entries" width="43%">
</p>

<h3 align="center">Forecast monthly cash flow</h3>
<p align="center">
<img src="public/screenshots/budget-cash-flow.png" alt="Monthly cash flow chart and project budget comparison" width="84%">
</p>
<!-- markdownlint-enable MD033 -->

And that's only a glimpse: search, Markdown import and export, multiple workspaces, customization, and more.

## Features

- Create, edit, search, preview, import, and export Markdown notes.
- Organize notes in folders and separate workspaces.
- Schedule dated notes and timed events with time zones and daily, weekly, monthly, or yearly recurrence.
- Link notes with `[[Page title]]` syntax and view their connections in the graph.
- Convert a note into a project with tasks, contributors, costs, and projected revenue.
- Change the interface language, theme, and workspace currency in settings.

## Run with Docker

Pull and start the published image:

```sh
docker run -d --name crossvia --publish 127.0.0.1:5173:5173 --volume crossvia-data:/data czantoine/crossvia:latest
```

Open [http://localhost:5173](http://localhost:5173). Docker downloads the image if needed. The named volume preserves your data in `/data` when the container is replaced. To build from source instead, run `docker build -t crossvia:local .` and use `crossvia:local` in the command above. The image does not include local workspace files.

## Run locally

Requirements: Node.js 20.19 or newer and npm 10 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed in the terminal. The development server listens on `127.0.0.1:5173` by default.

## Stored data

By default, the server stores notes and settings in `data/`. Notes are Markdown files under `data/spaces/<space-id>/notes/`; workspace settings are JSON files. The `data/` directory is ignored by Git and excluded from Docker builds. Back it up to preserve your work. Set `CROSSVIA_DATA_DIR` to use another directory.

The server has no login or multi-user access and binds to localhost by default. Do not expose it directly to the internet.

For a versioned install, Crossvia checks public GitHub version tags at startup and every 24 hours while it stays open. It sends no workspace or note data. If a newer tag is found, the app shows instructions; it never installs updates automatically. Set `CROSSVIA_UPDATE_CHECK=false` to disable the check.

## Documentation

Browse the [Crossvia documentation](https://czantoine.github.io/crossvia/).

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
