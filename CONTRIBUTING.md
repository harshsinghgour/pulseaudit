# Contributing to PulseAudit

Thanks for helping improve PulseAudit. Small, focused changes are easiest
to review - a bug fix, a test, or a docs improvement is a great first PR.

## Local setup

Requirements: Node.js 22.18 or newer (needed for `npm test`) and npm.

```bash
npm install
cp .env.example .env.local   # optional - only needed for live providers
npm run dev
```

No API key is required to explore the built-in demo profiles or to run
Manual / CSV / JSON audits. Never commit a real API key, token, or
`.env.local` file.

## Before you open a PR

Run the checks that apply to your change:

```bash
npm test        # unit tests (Node built-in test runner, tests/*.test.ts)
npm run lint    # ESLint
npm run build   # production build, if you touched app code
```

If you fix a bug in the analytics helpers under `src/lib/`, please add or
update a test in `tests/` that fails before your fix and passes after it.

## Guidelines

- Keep PRs small and describe what changed and why.
- Use plain hyphens (-) in docs and UI text, not em dashes.
- Demo profiles must stay fictional - do not add real people's names,
  usernames, contact details, or metrics to the demo data.
- Do not add scraping code that bypasses a provider's terms of service.
  Live data should go through the existing provider connectors in
  `src/lib/providers/`.
- Match the existing code style: TypeScript, App Router, Tailwind CSS.

## Reporting bugs and ideas

Use the issue templates - they ask for the details needed to reproduce a
problem (steps, expected vs actual behaviour, and whether you used demo,
manual, CSV/JSON, or a live provider). Please remove any API keys or
personal data from logs and screenshots before posting.
