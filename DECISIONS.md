# Decisions

## Product approach

I treated Larkfield as the first seller organization in a shared quoting system. The application supports multiple buyer and seller organizations. Users work from accounts tied to their organization, and role and organization checks determine which records and actions they can access. Catalog product identities are shared, while contract prices are specific to the seller, contract, and product.

My goal was to make the system reusable across organizations while keeping the quoting rules explicit. Each quote belongs to one contract. The contract provides the ceiling, the rep sets the sell price, and the backend checks compliance before submission. Sales and program managers can review their organization's quotes. Program managers maintain pricing for assigned contracts, and I allowed sales managers to maintain pricing across their seller organization.

## Technology and architecture

- **Frontend.** React, TypeScript, Vite, and Material UI. I organized the frontend by feature and used Material UI for forms, tables, and dialogs.
- **Backend.** Node.js v24.22.3 and TypeScript. I separated HTTP handling, business logic, and data access, with dependencies wired at startup. Shared system features such as authentication, users, roles, and organizations are separate from the quoting domain.
- **Data.** SQLite through Node's built-in `node:sqlite` module and `csv-parse` for the supplied CSV data. SQLite keeps local setup simple and supports transactions for operations such as saving and submitting quotes. Join tables represent user roles, contract assignments, and seller-specific contract pricing.

I kept the application in one backend for this assessment. That let me focus on the quote lifecycle and test it locally with fewer processes and deployment dependencies.

## Scope choices

I prioritized catalog pricing, contract ceiling enforcement, quote assignment, draft revisions, buyer decisions, and manager review. I kept Superadmin functionality focused on users, catalog products, and viewing organizations. The demo uses seeded organizations because full organization onboarding and lifecycle management would have taken time away from the quoting workflow.

Seller pricing currently uses costs entered by reps. Automated supplier feeds, warehouse inventory, commercial licensing, and production monitoring were outside the time budget.

## With more time

- **Administration and dashboards.** Add full organization onboarding and management, then build focused dashboards for each role around their daily work.
- **Licensing.** For a commercial deployment, add organization-level plans, licenses, and feature entitlements.
- **Warehouse and inventory.** Connect seller organizations to warehouse inventory and availability so reps can account for stock and lead times when preparing quotes.
- **Service boundaries.** For a larger deployment, separate identity and user management from the quoting service. Introduce dedicated warehouse and reporting services as their workloads and operational needs grow.
- **Supplier integrations.** Add an integration service for manufacturers and distributors to synchronize product information, costs, and availability.
- **Operations.** Add deployment automation, structured logs, metrics, tracing, and alerting to support production operations.

## Time spent

I spent **5 hours and 12 minutes** on the current solution. My approximate breakdown was:

- **Part 1 · Project setup and quote pricing.** About 2 hours.
- **Part 2 · Draft to decision.** About 3 hours and 12 minutes.
