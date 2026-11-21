# Seed data

Exported from the spreadsheets Larkfield uses today, on 2026-10-21. Everything here is fictional.

| File | What it is |
|---|---|
| `user-lists/superadmin.json` | Local demo superadmin account. The backend hashes its password when it inserts the account at startup. |
| `user-lists/larkfield-rep.json` | Local demo Larkfield sales rep assigned to all three seeded contracts. |
| `user-lists/larkfield-program-manager.json` | Morgan Reyes, a demo program manager assigned to CORVANE and WILLET. |
| `user-lists/government-users.json` | One demo government buyer per seeded buyer organization. All display names are buyer and sign-ins are numbered from buyer1 to buyer12. Startup assigns unowned agency RFQs to these accounts. |
| `user-lists/larkfield-sales-manager.json` | Local demo Larkfield sales manager with access to the Controll dashboard. |
| `role-lists/roles.json` | Role catalog loaded at startup before assigning roles to the demo user. |
| `organization-lists/organizations.json` | Example buyer and seller organizations loaded by the backend at startup. |
| `contracts.json` | The three contracts Larkfield holds, and the program manager for each. |
| `users.json` | Active Larkfield team accounts imported at startup. Each account uses its listed role and the default password `password`. |
| `price-lists/CORVANE.csv`, `LINDEN-3.csv`, `WILLET.csv` | One price list per contract. Startup imports these lists once for the Larkfield seller and preserves price edits and deletions on later starts. A blank `list_price` is stored as NULL. |
| `quotes-export.csv` | Imported once at startup for Larkfield. Original IDs, status dates, rep, quantities, prices, and notes are retained. The export names agencies, so startup links these quotes to the corresponding demo buyers. Off-contract lines and the zero-quantity line are saved for review. The supplied catalog provides reference list and ceiling prices. |

## `quotes-export.csv` columns

| Column | Meaning |
|---|---|
| Quote #, RFQ #, Agency, Contract, Rep, Status | The quote. Rep is the person who owns it. |
| Created, Submitted, Closed | When the quote was started, sent to the buyer, and marked Won or Lost. Blank if it hasn't happened. |
| Line, SKU, Description, Qty | The line item. |
| Unit Cost | What we paid our distributor per unit. |
| Unit Price | What we charged the buyer per unit. |
| Ext Price | Qty × Unit Price. |
| Notes | Free text from the rep. |
