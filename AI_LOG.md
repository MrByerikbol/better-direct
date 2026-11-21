# AI Log

## Tool used

I used Codex to scaffold the project, implement features, review the assessment requirements, and test the app in Chrome against the local backend.

My strict rule was to implement only what I explicitly requested in each prompt. I asked Codex to consult `ASSESSMENT.md` when I wanted a coverage review. Any implementation changes from that review required a separate prompt from me.

I made the decisions about every database relationship and the development patterns used in the project. Codex implemented the relationships and patterns I explicitly specified. Any change to those decisions required my direction.

I specified the name of every file Codex would create and included function and component names in my prompts where applicable.

## Key prompts

These are paraphrases of the prompts that shaped the project.

1. **Initial project scaffold**

   > For now, create separate `backend/` and `frontend/` folders with minimal entry points and project configuration. Keep the supplied seed data in `seed/`. Under `backend/src/`, create `api/`, `service/`, `dao/`, and `domain/`, each with `core/` and `business/` subfolders. Core is for shared system functionality and reference data such as authentication, users, roles, and organizations. Business is for quoting-specific concepts such as products, contracts, price lists, RFQs, and quotes. Under `frontend/src/`, create `app/` for the workspace shell and `features/` for individual features. Leave the feature folders empty so we can implement them step by step.

2. **Dependency injection**

   > Make API handlers depend on service interfaces and services depend on DAO interfaces. Inject dependencies through constructors or factory functions and wire the concrete implementations together in `main.ts`. This lets us replace an implementation when requirements change. For example, we can switch storage implementations while keeping the callers as long as the DAO interface still meets their needs.

3. **Authentication and role-based access**

   > Protect backend handlers with token authentication and a role guard. I’ll pass the allowed role names explicitly in code when I register each handler. Return `401` for an invalid or missing token and `403` when the authenticated user lacks an allowed role. Check organization, contract, and quote ownership in the business logic.

4. **Database relationships**

   > Use join tables where the domain allows multiple associations or where those associations may need to vary, such as user roles and contract assignments. Store a separate price for each product, contract, and seller combination. Use a direct foreign key where the assessment specifies one association, such as each quote belonging to exactly one contract.

5. **Price Management list**

   > Build the Price Management list with pagination and a general search field. Let authorized users update the contract ceiling price and the manufacturer's list price inline in the table. These are key business values. The ceiling sets the maximum allowed sell price, and the list price gives reps a reference for comparing their quote price. Give each row a View button that opens the full details for that pricing entry.
   >
   > Put the `PriceManagement` component in `PriceManagement.tsx`, the search controls in the `PriceFilters` component in `PriceFilters.tsx`, and inline editing in `PriceGridRow` in `PriceGridRow.tsx`. Open `ProductDetailsDialog` from `PriceDialogs.tsx` when the user clicks View. Name the frontend API functions `listPrices` and `savePrice` in `price-api.ts` and the backend handler factory `createPriceManagementApi` in `price-management-api.ts`.

6. **End-to-end testing**

   > Test the workflow in Chrome against the real backend and a temporary SQLite database. Start with a buyer and a seller organization and create one active account per role. Sign in as each user. Have the Superadmin add and edit a catalog product, then have managers price it under different contracts. Create RFQs as the buyer, assign drafts as the program manager, and price, save, reopen, and submit drafts as the rep. Verify that both the UI and API reject above-ceiling submissions. Mark one quote Won and another Lost as the buyer, then verify both outcomes, saved quote details, and status history as the sales manager.

   The app could list organizations, so the buyer and seller were inserted directly into the temporary database. Account creation and the quote workflow ran through Chrome against the real backend.

## Where I corrected the AI

- **Seed passwords.** I changed the Superadmin seed password and found that the old password still worked after a restart. Codex traced this to startup skipping previously imported accounts. Startup now enforces the seed password, and Codex verified on a temporary database that two consecutive restarts restored it after a database password change.
- **Quote price snapshots.** Codex initially called submission-time catalog snapshots a missing requirement. I asked it to compare the finding with the assessment wording. The app already preserves the submitted quantities and sell prices and validates the current contract ceiling on submission. I kept the existing snapshot design because the assessment leaves the timing of the catalog snapshot open.
