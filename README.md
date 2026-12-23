# PulseAudit — Instagram Fake Follower & Engagement Rate Checker

An analytics dashboard built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS** to audit Instagram creator authenticity, calculate median engagement rates, estimate suspicious/bot follower percentages, and compare creators side by side.

## Features

- **Creator Authenticity Audit:** Estimates real vs. suspicious/bot follower share using scale-aware engagement benchmarks, comment-to-like ratios, posting consistency, and optional follower/comment sample signals.
- **Median Engagement Rate Analysis:** Tracks median likes, comments, engagement rate (ER), and sponsored vs. organic performance across recent posts.
- **Interactive Charts & Popular Posts:** Visualizes engagement trends, follower quality breakdowns, and top-performing posts using Recharts.
- **Pluggable Live Data Connectors:** Supports live Instagram profile lookups via:
  - **ScrapeCreators** (`SCRAPECREATORS_API_KEY`)
  - **Apify** (`APIFY_TOKEN`)
  - **RapidAPI** (`RAPIDAPI_KEY`, `RAPIDAPI_HOST`)
  - **Meta Instagram Graph API** (`META_ACCESS_TOKEN`, `META_IG_USER_ID`)
- **Free Manual & CSV/JSON Audit Mode:** Run full audits without any API key by entering metrics manually or uploading follower/comment sample CSV/JSON exports.
- **Built-in Demo Profiles:** Includes 6 sample creator profiles across Nano, Micro, Mid-Tier, Caution, High-Risk Bot, and Mega tiers.
- **Side-by-Side Comparison & History:** Compare up to 4 creators at once and store audit history locally in your browser (`localStorage`).
- **Image Proxy Allowlist:** `/api/image-proxy` safely proxies Instagram CDN thumbnails (restricted to `*.cdninstagram.com`, `*.fbcdn.net`, and `*.instagram.com`).

## Demo Data Disclaimer

The built-in demo profiles are entirely fictional. Names, usernames, bios, contact details, follower counts, and engagement metrics in the demo data were invented for illustration only and do not describe real people or real Instagram accounts. Any resemblance to actual persons or accounts is coincidental. Demo contact details use `example.com` placeholder addresses.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Language:** TypeScript 5
- **UI:** React 19, Tailwind CSS v4, Lucide Icons
- **Charts:** Recharts 3

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure optional API keys

Copy `.env.example` to `.env.local` and add whichever live provider key you want to use:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

No API key is required to explore the built-in demo profiles or run Manual / CSV audits. Users can also supply session-only keys via the in-app **API Connectors** modal.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Production build

```bash
npm run build
npm run start
```

### 5. Run the tests

Unit tests for the analytics engine (follower classification, authenticity
scoring, comment audit, tier benchmarks), the built-in demo profiles
(structure, fictional-data rules, expected Safe/Caution/High Risk verdicts)
and helpers (number/handle
formatting, CSV report export, follower-sample CSV and JSON parsing) use
the built-in Node test runner - no extra dependencies. Requires Node 22.18
or newer.

```bash
npm test
```

## Deploying to Vercel

1. Push this repository to GitHub (or import it into Vercel).
2. Add any desired provider environment variables (`SCRAPECREATORS_API_KEY`, `APIFY_TOKEN`, `RAPIDAPI_KEY`, `RAPIDAPI_HOST`, `META_ACCESS_TOKEN`, `META_IG_USER_ID`) in **Project Settings → Environment Variables**.
3. Deploy — Next.js App Router is detected automatically.

## Security & Privacy Notes

- Never commit `.env.local` or real API keys (`.gitignore` blocks `.env` and `.env.*` while allowing `.env.example`).
- Audit history and optional in-app API credentials are stored locally in the browser (`localStorage`), not in a database.
- Fake/bot follower percentages are heuristic estimates derived from public engagement and sample signals, not official Instagram platform data.

## Contributing

Bug reports, feature ideas, and small focused PRs are welcome - see
[CONTRIBUTING.md](CONTRIBUTING.md) for local setup and the checks to run
before opening a PR.

## License

MIT - see [LICENSE](LICENSE).
