# Larkfield Quotes

A local quoting workspace for government buyers and Larkfield's sales team. Buyers create requests for quotes (RFQs), reps price and submit quotes under a contract, and managers review the team's work.

## Run locally

Use **Node.js v24.22.3**, the version in `.nvmrc`, with npm. The app uses React, TypeScript, and Vite on the frontend and Node.js with built-in SQLite on the backend. It runs locally without a hosted database or paid API.

If you use nvm, run `nvm use` from the repository root to select the project's Node version. On macOS or Linux, run `nvm install` first if that version is missing.

From the repository root, run:

```sh
npm start
```

This installs the backend and frontend dependencies from their lockfiles, starts the backend so it creates and seeds the SQLite database, then starts the frontend. Open the URL Vite prints, usually `http://127.0.0.1:5173`. Leave the terminal running while you use the app and press **Ctrl+C** to stop it.

The launcher picks an available backend port and configures Vite to proxy API requests to it. The database lives at `backend/data/larkfield.sqlite` and is reused on later starts.

## Demo accounts

All accounts below use the password `password`. These credentials are for the local demo.

| Role | Email | What to try |
|---|---|---|
| Government buyer | `buyer1@larkfield.example` | Create an RFQ and confirm or decline a submitted quote. |
| Sales rep | `sales-rep@larkfield.example` | Price, save, and submit an assigned draft. |
| Program manager | `morgan.reyes@larkfield.example` | View team quotes, assign reps on assigned contracts, and maintain those contracts' price lists. |
| Sales manager | `sales-manager@larkfield.example` | Review team quotes and activity history, and manage seller catalog prices. |
| Superadmin | `admin@larkfield.example` | View organizations and manage users and catalog products. |

## Try a quote end to end

1. Sign in as the buyer. Open **RFQ list**, select **Create new RFQ**, and choose Larkfield, CORVANE, a product, and a quantity.
2. Sign in as the program manager. Open **Manage quote**, find the new draft, and assign it to the Larkfield sales rep.
3. Sign in as the rep. Open **Quotes**, select **Create quote**, and enter the unit cost and a sell price, target margin, or target markup. Save the draft or submit it. The app blocks submissions above the contract ceiling.
4. Sign back in as the buyer, open the submitted quote, and confirm or decline it. The quote becomes **Won** or **Lost**.
5. Sign in as the sales manager and open **Controll** to see the outcome, quote details, and status history.

## Verification

The workflow was tested in Chrome against the local backend and a temporary SQLite database. The test covered creating accounts for all five roles, editing catalog products, setting prices by contract, assigning and pricing drafts, blocking above-ceiling prices in the UI and API, and recording both Won and Lost outcomes. The test inserted its buyer and seller organizations as database fixtures. The app comes with seeded organizations for the workflow above.

```sh
npm --prefix backend run typecheck
npm --prefix frontend run build
```

See [ASSESSMENT.md](ASSESSMENT.md) for the brief, [seed/README.md](seed/README.md) for the supplied data, and [AI_LOG.md](AI_LOG.md) for how Codex was used.
