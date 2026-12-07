# Crossvia

Crossvia is a local Markdown notes and project workspace. The web interface is built with React and TypeScript; a Node.js server provides the API and saves workspace files to disk.

## What the application does

- Creates, edits, searches, previews, imports, and exports Markdown notes.
- Organizes notes into folders and separate workspaces.
- Connects notes through `[[Page title]]` links and displays their graph.
- Converts a note into a project with tasks, contributors, costs, and projected revenue.
- Saves notes as `.md` files and workspace settings as JSON.

## Start locally

Requirements: Node.js 16 or newer and npm. Node.js 20 LTS is recommended.

```sh
npm ci
npm run dev
```

Open the URL printed by the server. It listens on `127.0.0.1:5173` by default.

## Project checks

```sh
npm test
npm run lint
npm run build
```

Run `npm run build` before `npm start`. The API tests use a temporary data directory and do not modify local workspace data. `npm test` also checks the next-tag version sequence.

## Documentation sections

- [User guide: notes, links, projects, and graph](usage.md)
- [Data, backups, and Docker](operations.md)
- [Development, MkDocs, and GitHub Actions](development.md)
- [Author, license, and acknowledgements](about.md)

For contribution rules, see the [contribution guide](https://github.com/czantoine/crossvia/blob/main/CONTRIBUTING.md).
