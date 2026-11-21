# Associate Software Engineer: Take-Home Assessment

**Better Direct**

> The company in this scenario, along with its contracts, people, products and prices, is fictional.

---

## How this works

There are two parts.

| Part | What | Time |
|---|---|---|
| 1 | Set up the project and price a quote | about 2.5 hours |
| 2 | From draft to decision (builds on Part 1) | about 4 hours |

**The deadline is in the email we sent you.** We expect about 6.5 hours of work in total, so please don't go beyond that.

If you run short on time, cut scope: finish what matters most, and write down what you cut and why. A smaller app with clear decisions is better than a bigger one without them, and how you choose what to cut is part of what we look at.

Use any AI tools you like; we expect you to. Free tiers are enough.

---

## The company

Larkfield Federal Supply is a small company that resells IT products (laptops, monitors, networking gear, software licenses) to US government agencies.

Government agencies can't just buy from any shop. They mostly buy through **contracts**: agreements negotiated in advance that let an agency buy quickly from approved sellers. Larkfield holds three of these contracts, called **CORVANE**, **LINDEN-3** and **WILLET**.

Each contract has a **price list**. It lists the products Larkfield may sell under that contract, and for each one a **ceiling price**: the most Larkfield may charge the government for that product under that contract. Charging less is fine. Charging more is never allowed.

When an agency wants to buy something, a buyer there sends a **request for quote (RFQ)** through one of these contracts. The RFQ lists the items and quantities they need. A Larkfield sales rep answers with a **quote**: the items, quantities and prices. Several sellers usually answer the same RFQ, so price matters.

### Words you'll see

| Term | Meaning |
|---|---|
| Contract | A pre-negotiated agreement that lets agencies buy from us. We hold three: CORVANE, LINDEN-3, WILLET. |
| Price list | For one contract: which products we may sell under it, with each product's ceiling price and the manufacturer's list price. |
| Ceiling price | The most we may charge for a product under a given contract. |
| RFQ | Request for quote. A buyer asks for prices on specific items, through one contract. |
| Quote | Our answer to an RFQ. |
| Cost | What we pay our distributor for one unit. Reps look it up and type it in. It changes often. |
| List price | The manufacturer's published retail price. Not every item has one. |
| Sell price | What we charge the buyer for one unit. |
| Margin | Profit as a share of the sell price: (sell − cost) ÷ sell. |
| Markup | Profit as a share of our cost: (sell − cost) ÷ cost. |

**Example.** We pay $800 for a laptop. Its CORVANE ceiling is $1,000 and its list price is $1,150. If we sell it for $920:

- the margin is about 13% ($120 ÷ $920)
- the markup is 15% ($120 ÷ $800)
- we're 8% under the ceiling and 20% under the list price.

---

## What we heard from the team

Today Larkfield builds every quote in a spreadsheet. We talked to the people who use them.

**Jordan, sales rep**

> "Most of my day is answering RFQs. For each item I look up what we pay, then I type either the margin I'm after, the markup, or just the price if I already know what I want to bid. Whichever one I type, I want to see the other two straight away."

> "Nobody here 'gives a discount' the way a shop does. The buyer's contracting officer looks at how far under the contract ceiling we are, and how far under the manufacturer's list price. I think in terms of 'how far under the ceiling am I?', so I need to see that."

> "On some items the ceiling barely covers our cost. Once in a while our cost is actually above the ceiling."

> "Buyers sometimes ask for something that isn't on the contract they used."

> "Every quote is its own spreadsheet. Formulas break, people copy last month's file and the old prices come with it, and once two of us edited the same quote without knowing. And when it goes wrong, nothing tells you. You find out from the buyer."

**Morgan, program manager for CORVANE and WILLET**

> "Every price on a quote has to be at or under that contract's ceiling. If a buyer finds a price over the ceiling, it's a compliance problem for the whole contract, not just that quote. It has to be impossible to send one."

> "The same product is regularly on two or three of our contracts with different ceilings. A quote is always under exactly one contract, the one the buyer used to send the RFQ, and only that contract's ceilings count."

> "I maintain the price lists. Each contract gets modified a few times a year, and I update its price list when that happens."

**Avery, sales manager**

> "I need to see every quote on the team: what's being worked on, what's been sent, what we won and what we lost."

> "For any quote I want to see at a glance the total, what we'll make on it, and whether anything is over a ceiling."

> "When a buyer calls about a quote from last month, the rep has to be able to pull up exactly what we sent."

> "One wish: when a quote's status changes, I'd like to know who changed it and when."

---

## Part 1: Price a quote (about 2.5 hours, including project setup)

Give reps a way to build a quote in response to an RFQ. They should be able to choose the contract the RFQ came through, add the items the buyer asked for, and enter the quantity, our cost and the price for each one. As they work, the rep should be able to see whether each line, and the quote as a whole, is a good deal for us and stays within the contract.

Ceiling prices and list prices come from the contract price lists in the seed data. Reps don't type them.

## Part 2: From draft to decision (about 4 hours)

A quote moves from **Draft**, to **Submitted** (sent to the buyer), to **Won** or **Lost**. Build this end to end, so that a rep and a manager could actually use it day to day.

- Reps can edit their own quotes.
- Managers (the sales manager and the program managers) can see all of them.
- You don't need a real login system. A way to act as each of the seeded users is fine.

**Stretch, if you have time:** a history of status changes, showing who changed a quote's status and when.

---

## What you get

Everything is in **the attached larkfield-quotes.zip**:

- `ASSESSMENT.md` (this document) and `FAQ.md`
- `README.md`, a short guide to setting up the project: the preferred stack and the hard requirements
- `seed/`: the three contracts' price lists, the team, and about 30 quotes exported from the spreadsheets Larkfield uses today.

There's no starter code. You'll need git.

---

## What we value

- **Judgment over feature count.** A smaller app with clear, defended decisions beats a bigger one where we can't tell why it works the way it does.
- **Owning your decisions, including the ones your AI made.** AI tools make many choices quietly. We want to see that you noticed them, and that you'd stand behind them.
- **Software a real person could use.** Think about the rep with an RFQ due in ten minutes, and the manager looking across the whole team.
- **Honesty.** Tell us what doesn't work, what you skipped, and how you checked what does work. It counts in your favor.

We're not testing memorized syntax or how many features you finished.

---

## Questions

Reply to our email with any questions, and we'll get back to you within one business day.

Don't wait on us, though. If something is unclear, write down the assumption you made in DECISIONS.md and keep going. A clearly stated assumption is a good answer.

Common questions are answered in **FAQ.md**.

---

## What to submit

By the deadline in our email, send us a link to:

1. **A private GitHub repository** with **ParthB18** invited as a collaborator.
2. **README.md** with run steps, including the Node.js version you used. From a fresh clone, one command must install everything, set up the data and start the app, on Windows, macOS and Linux, with no paid or cloud services. Our reviewers use Windows, so test it on a fresh clone before you submit. If you can, avoid packages that compile native code during install. They often fail on a fresh machine.
3. **DECISIONS.md**, covering:
   - the assumptions you made
   - the trade-offs you chose, and why
   - what you cut, and why
   - what you'd do with more time
   - roughly how long you spent on each part.
4. **AI_LOG.md**, covering:
   - the AI tools you used
   - your key prompts
   - where the AI was wrong or unhelpful, and how you caught it
   - optionally, links to 1–2 exported chats.

---

## After you submit

We'll review your submission and get back to you. If it moves forward, the next step is a video call where we'll ask you to make some changes to your project, live, using the tools you normally use, AI included.
