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

The `spaces.json` registry lists workspaces. Notes are regular Markdown files with frontmatter for their ID, title, and color. The `data/` directory is ignored by Git and excluded from Docker builds. Back it up to preserve notes and settings; restoring it restores the local workspace.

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

## Push the next Docker version

After committing and pushing your changes to `main`, run this command from a clean working tree:

```sh
npm run tag:next
```

The command fetches existing tags, selects the next `vMAJOR.MINOR` value, creates an annotated Git tag, and pushes it to `origin`. The workflow publishes a Docker image and creates a GitHub Release with generated notes, both using that tag. With no existing version tag, it starts at `v0.1`; after `v0.9`, it advances to `v1.0`.

This command does not modify `package.json`. It requires the current branch to be `main`, a clean working tree, and a local `main` that matches `origin/main`.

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
