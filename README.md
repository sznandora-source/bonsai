# Branch Name Generator

A Vue 3 + TypeScript application for generating Git branch names in the `type/task-id-title` format.

## Getting Started

```bash
npm install
npm run dev
```

Example: task ID `MED-131` and title `Fix incorrect descriptions` produce `feature/MED-131-fix-incorrect-descriptions`.

Expand the **Asana tasks** section to connect with your own [Asana personal access token (PAT)](https://developers.asana.com/docs/personal-access-token). The list shows open tasks assigned to the token owner in project `1214108719577446`, along with open subtasks at every level under top-level tasks assigned to them, even if the top-level task is completed or a subtask is assigned to someone else. It also searches beneath top-level project tasks assigned to others or left unassigned for open subtasks assigned to the token owner, traversing multiple levels and completed intermediate tasks. Selecting a task fills in the title and ID (the Asana custom task ID, or the task GID if no custom ID is available); both fields remain editable. After a successful connection, the app saves the token in the browser's `localStorage` and reconnects automatically after a reload. **Disconnect** removes the saved token. The Asana list requires an internet connection; manual branch name generation also works offline.

Subtasks are fetched with up to five concurrent requests. The loading indicator shows separate stages for loading project tasks and scanning subtasks. During the subtask scan, it displays the number of parent tasks already processed and the total discovered so far. The total may increase as additional levels are discovered. Concurrent fetching reduces waiting time; it does not change the number of API requests or Asana's per-minute request limit.

## Validation

```bash
npm run typecheck # Strict type checking: Vue, TypeScript, configuration, and tests
npm run build     # Type checking and production build
npm test          # Type checking, build, and TypeScript tests
```

The source code and tests use TypeScript. Vue components are type-checked with `vue-tsc`; the Node test runner uses `tsx` to execute `.test.ts` files. Configuration is defined in `tsconfig.json` and `vite.config.ts`.

## Installation and Offline Use

To use the installable PWA, create a production build (`npm run build`), then serve it over HTTPS or locally with `npm run preview`. Use your browser's installation option to install it as a desktop app. After the first online visit, the service worker caches the app's HTML, JavaScript, CSS, and icon files, allowing it to open offline.

For S3 deployment, upload the **contents** of the `dist/` directory. The direct S3 website endpoint uses HTTP, so the modern Clipboard API and PWA installation require HTTPS hosting, for example through CloudFront. On HTTP, the copy button also tries the browser's legacy copy command; if the browser blocks that too, it selects the result for manual copying.
