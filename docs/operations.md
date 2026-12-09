# Data and operations

## Workspace files

The server stores data in `data/` by default. Override this path with `CROSSVIA_DATA_DIR`.

```text
data/
├── spaces.json
├── workspace.json
└── spaces/
    └── <space-id>/
        ├── workspace.json
        └── notes/
            └── <folder>/<note>.md
```

The `spaces.json` registry lists workspaces. Notes are regular Markdown files with frontmatter for their ID, title, and color. The `data/` directory is ignored by Git and excluded from Docker builds.

## Backups

Use the download and restore controls in the workspace switcher to export or restore the complete active workspace. A backup contains the workspace configuration, projects, folder colors, graph positions, Markdown notes, and their attachments. Restoring a valid backup replaces the active workspace; export a current backup before restoring another one.

For server-level copies, the backup endpoints are `GET /api/backup?space=<space-id>` and `POST /api/backup?space=<space-id>`. `GET /api/health` reports server availability.

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Address the server listens on. |
| `PORT` | `5173` | HTTP port. |
| `CROSSVIA_DATA_DIR` | `data/` | Directory containing notes and workspace configuration. |
| `CROSSVIA_VERSION` | Latest reachable Git tag, or `dev` | Installed version used by the update check. Docker publishing sets this automatically. |
| `CROSSVIA_UPDATE_CHECK` | `true` | Set to `false` to disable update checks. |

The server has no login or multi-user access. Keep it on localhost unless it is behind an appropriately secured deployment setup.

## Update notification

For a versioned install, Crossvia checks the repository's public version tags when the app opens and every 24 hours while it remains open. The server caches the result for 24 hours. The check requests only public GitHub tag metadata; it never sends notes or workspace data. When a newer version is found, the app shows a link to these update instructions. It does not install anything automatically.

Docker images published by GitHub Actions include their nearest `vMAJOR.MINOR` Git tag. A local checkout uses its nearest reachable version tag. Unversioned development builds do not show update notices. Set `CROSSVIA_UPDATE_CHECK=false` to disable the check.

## Docker

Build and run the production image with persistent storage:

```sh
docker build -t crossvia:local .
docker run -d --name crossvia --publish 5173:5173 --volume crossvia-data:/data crossvia:local
```

The container listens on port `5173` and stores workspace files in `/data`. Keep the `crossvia-data` volume when replacing the container. The image does not include local workspace files.

To publish to Docker Hub, add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` to the repository's Actions secrets. The workflow publishes `<dockerhub-username>/crossvia` after tests and build checks pass.

## Automatic version releases

Every push to `main` that passes the checks creates the next `vMAJOR.MINOR` tag. The workflow publishes Docker images tagged `latest`, `main`, and with that version, then creates a GitHub Release with generated notes. With no existing version tag, it starts at `v0.1`; after `v0.9`, it advances to `v1.0`. No application code change is required for a version release.

## Update an installation

For a source checkout, pull the changes. If you run a production build, rebuild it and restart the server:

```sh
git pull --ff-only
npm ci
npm run build
npm start
```

For Docker, replace `<version>` with the tag shown in the notice and recreate the container while keeping its data volume:

```sh
docker pull czantoine/crossvia:<version>
docker stop crossvia
docker rm crossvia
docker run -d --name crossvia --publish 5173:5173 --volume crossvia-data:/data czantoine/crossvia:<version>
```
