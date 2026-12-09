# Development and publishing

## Develop the application

Install Node.js 20.19 or newer and npm 10 or newer, then run:

```sh
npm ci
npm run dev
```

Run the project checks before opening a pull request:

```sh
npm test
npm run lint
npm run build
```

The API tests start an isolated server with a temporary data directory. They clean it up after the test run and leave the project's `data/` files untouched. The test command also verifies the `v0.9` to `v1.0` tag increment.

## Preview and build the documentation

The docs use MkDocs Material. Python 3.12 is used in CI. Create a local environment and start the preview server:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-docs.txt
mkdocs serve
```

Build the static site and fail on warnings with:

```sh
mkdocs build --strict
```

## GitHub Actions

- **Tests and build** runs API tests, ESLint, and the production build on Node.js 20 and 22.
- **Documentation checks** runs Markdown linting and `mkdocs build --strict` for pull requests and pushes to `main`.
- **Deploy documentation to GitHub Pages** builds MkDocs and publishes the generated `site/` directory when documentation changes on `main`.
- **Publish Docker image** runs tests, lint, and build on pushes to `main` and version tags. Each push to `main` creates the next version tag, publishes the matching Docker image, and creates a GitHub Release. A manual version tag publishes that same version too.

For a fork, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. The Pages site contains documentation only; the application needs its Node.js server and persistent storage.

## Contributions

Use the repository's [contribution guidelines](https://github.com/czantoine/crossvia/blob/main/CONTRIBUTING.md) and issue forms. Pull requests should include tests for behavior changes and updated docs when setup or usage changes.

Crossvia is licensed under the [MIT License](https://github.com/czantoine/crossvia/blob/main/LICENSE). Preserve the copyright and permission notice when redistributing copies or substantial portions. Copyright: Antoine CICHOWICZ.
