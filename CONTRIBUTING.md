# Contributing to Crossvia

Thank you for taking the time to improve Crossvia. Please keep contributions focused, clearly explained, and consistent with the existing codebase.

## Before you start

- Search existing issues and pull requests before opening a new one.
- For a substantial change, open an issue first to discuss the proposed direction.
- Use the issue forms for bug reports and feature requests.

## Development setup

1. Install Node.js 16 or newer. Node.js 20 LTS is recommended.
2. Install dependencies with `npm ci`.
3. Start the development server with `npm run dev`.

## Checks

Run these checks before opening a pull request:

```sh
npm test
npm run lint
npm run build
```

Tests use an isolated temporary data directory and should not modify your local workspace files.

## Pull requests

- Keep each pull request focused on one change.
- Explain the problem and the behavior that changes.
- Add or update tests for behavior changes.
- Update the README or other documentation when setup or usage changes.
- Include screenshots for user-facing visual changes when useful.
- Confirm that all checks pass and that no workspace data or credentials are included.
- Use a clear title and link the related issue when applicable.

By submitting a contribution, you confirm that you have the right to submit it under the project's MIT License.
