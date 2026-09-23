# Shine Autowerkz Frontend

Administrative web application built with Next.js 15, React, TypeScript, and Playwright. It connects to the Shine Autowerkz Server API and the SEO AI service.

## Setup

Use Node.js 20 or newer. Install the lockfile dependencies and create a local environment file:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

The development server listens on `http://localhost:3000`. Set `NEXT_PUBLIC_API_BASE_URL` to the server API and `NEXT_PUBLIC_SEO_AI_BASE_URL` to the SEO AI service. The committed template uses the local ports from the system Compose configuration and the SEO service setup.

## Build and checks

```bash
npm run build
npm run lint
```

End-to-end tests require a running application and authorized test account. Set `E2E_USERNAME` and `E2E_PASSWORD` locally before running:

```bash
npm run e2e
```

Playwright reports and test output are generated locally and ignored by Git. See `docs/` for UAT cases and `e2e/` for test coverage.
