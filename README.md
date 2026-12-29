# Justtechhub

The company website and the private office behind it, in one Next.js app.

- **Website** (`/`): 3D scroll story, services, industries, pricing, portfolio, guides, FAQ, contact and the rest of the company pages.
- **Workspace** (`/admin`): where every employee does their work, and where the company is run.

## Put it online

1. In the Vercel project, open **Storage**, create a **Neon** Postgres database and connect it. This sets `DATABASE_URL`.
2. Under **Settings, Environment Variables**, add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters).
3. Redeploy, then sign in at `/admin`. Tables, packages and prices are created on the first visit.
4. Check the prices under **Packages** and the contact details under **Settings**. Read and save the terms under **Agreements**.
5. Under **Website**, answer the waiting questions and add reviews, team members and client names. Sections with nothing in them stay hidden.
6. To see how the site does on Google, add it to Google Search Console, put the code from its HTML tag in `GOOGLE_SITE_VERIFICATION`, redeploy, then submit `/sitemap.xml` there.

Until a database is connected, the website shows the starter packages and the enquiry form says it isn't switched on.

Preview deployments use whichever database their environment variables point to. Give previews their own Neon branch if test data should stay out of the live one.

## Run it locally

Needs Node 22.18 or newer and a Postgres database.

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev
```

`npm test` checks the payment sums, the service pages and guides, online payment rules, agreements, map results, site search and who can open what, `npm run typecheck` the types and `npm run lint` the style.

## How the workspace works

Everyone gets their own day, tasks, projects, hours, time off, expenses, the staff list and the handbook. Their teams open the rest:

| Team | Also opens |
| --- | --- |
| Leadership | Everything, including settings, packages and the activity log |
| Sales | Find problems, Find clients, leads, website messages, clients, project prices |
| Projects | All projects with prices, all tasks and hours, clients, support |
| Engineering, Design, Quality | Only the projects they or their team work on, without prices |
| Support | Support requests, website messages, clients, all projects without prices |
| Marketing | The marketing plan, the portfolio and the website’s content |
| Finance | Payments, invoices, expenses, salaries, clients, project prices |
| People | Staff records, time off, hiring, website messages. Not salaries |

- A person can be in several teams and gets what each one opens. `src/lib/teams.ts` holds the rules.
- To add someone, open **People**. You get a link to send them, and they choose their own password. No email is sent for you.
- Anyone who forgets their password presses **Forgot password?** on the sign-in page and gets a link by email, which works once, for 1 hour. This needs `RESEND_API_KEY`. Until a domain is verified in Resend, the email only reaches the address the Resend account was opened with. For anyone else, the alert address is told instead, and Leadership makes a link on the person's page.
- `ADMIN_PASSWORD` only creates the first account. Changing it later in Vercel does not change anyone's password.
- Only Leadership can put people in Leadership, Finance or People, or change those who are.
- Nobody approves their own expense or time off, except Leadership.
- Removing someone's access signs them out at once. Their history stays and their open work becomes unassigned.
- Every page and action must start with `requireUser()`, with the areas it needs. Without areas, any employee gets in.

## How email alerts work

Each new enquiry, application and website message is emailed to the address under **Settings, Email alerts**, or to `ADMIN_EMAIL` until one is saved there. Replying to the email writes to the client.

1. Open a free account at [resend.com](https://resend.com/signup) with the email address that should get the alerts.
2. In Resend, open **API Keys** and create one with **Sending access**.
3. In Vercel, add it as `RESEND_API_KEY` for Production, then redeploy.
4. Under **Settings, Email alerts**, press **Save and send a test**.

- Until the company has its own domain, Resend only delivers to the address its account was opened with. Once a domain is verified there, set `ALERT_FROM` to an address on it and alerts can go anywhere.
- The free plan sends up to 100 emails a day.
- An alert that fails is tried once more. The enquiry is saved either way, and the reason shows under **Settings**.

## How writing to found businesses works

**Find clients** drafts a sales message for each business, by WhatsApp and by email. The wording fits the kind of business and shows a project from the portfolio that suits it. WhatsApp messages open in the person's own WhatsApp, where they press send. Emails do the same in Gmail until a Gmail account is connected. After that, **Send email** sends them from the workspace.

- Leadership sets the early discount, the days to reply and the wording under **Find clients, Sales message**. It starts at 10%. The days count from the first message to each business (7 unless changed), and a second message never restarts them.
- Opening a message saves the business as a lead, notes it in the history and sets a follow-up in 3 days.
- Every message offers a way to stop. When someone does, press **They asked us to stop** on the lead. That number and address are then never offered again, also if the lead is deleted.
- To connect Gmail, turn on 2-Step Verification for the account, make an [app password](https://myaccount.google.com/apppasswords), add `GMAIL_ADDRESS` and `GMAIL_APP_PASSWORD` in Vercel for Production and redeploy. **Sales message** has a test button. Everyone who can open Find clients sends from this one account. Google cancels the app password when the account's password changes.
- Each email is sent by one press, after reading it, to one business. The same business can't be emailed twice in a day, and at most 20 emails go out in a day.
- Gmail [forbids unsolicited commercial mail](https://www.google.com/gmail/about/policy/) and may close an account over it. A separate account keeps the main one out of that risk.
- The workspace doesn't send in bulk or by itself on purpose. Resend forbids email to people who haven't asked for it, WhatsApp only lets a business write to people who agreed to it, and Nigeria's data protection directive (GAID 2025, article 18) asks for consent for direct marketing. Don't add automatic sending without that consent.

## How applying and signing work

1. A client applies at `/apply`. The application arrives under **Leads**.
2. They get a private page with their estimate and a Business Model Canvas filled in from their answers. Someone prepares the agreement from the lead with the agreed price and any discount, then sends its private link.
3. The client reads and signs at `/agreement/…`. The time, internet address and browser are kept with the signature.
4. Someone with access to prices accepts it under **Agreements**. That adds the client and sets up the project with its payments.

- No agreement can go out until Leadership has saved the terms under **Agreements**. The draft there is a starting point, not legal advice.
- An agreement keeps its own copy of the price, the work and the terms, so later changes to a package never reach it. It can be withdrawn, not edited.

## How the portfolio works

Marketing and Leadership add projects under **Portfolio**, with pictures, a link and what the project does. A finished client project can be added from its own page. Each one gets a page at `/work/…`.

- Only projects marked **Show on the website** are public. Ask a client before showing theirs.
- Pictures are made smaller in the browser and kept in the database, so there is no file storage to set up.
- The examples on the services and industries pages are portfolio projects too. If one is hidden or deleted, its example goes with it.

## How payments work

A project uses the 70/30 plan, the 50/30/20 plan or one payment at the start. Its price is split into instalments that always add up exactly.

- Work can't start until the first instalment is fully paid.
- Marking a project as done makes every instalment without a due date due that day.
- The price can change later, but no instalment can fall below what has already been paid on it.
- The plan can't change once a payment is recorded, and the currency can't change once there are projects.

## How online payments work

Every project has a private payment page at `/pay/…`, linked from its agreement and shown on the project. It lists each payment with your bank details. With a Paystack key, the client can also pay the next one online.

1. In Paystack, under **Settings, API Keys & Webhooks**, copy the **test** secret key.
2. In Vercel, add the key as `PAYSTACK_SECRET_KEY` for Production, then redeploy.
3. Sign in, open a project's payment page and pay with one of Paystack's [test cards](https://paystack.com/docs/payments/test-payments/).
4. To go live, replace the key with the live one and redeploy.
5. Optional: save `https://<your site>/api/paystack` as the webhook URL in Paystack, so payments are recorded at once even when a client closes the page early. Paystack keeps one webhook URL for each mode, so leave it alone if another site uses it.

- In test mode only signed-in staff who handle money see the online form, and a test payment is never counted. Clients see only the bank details.
- A payment is recorded only after the site has asked Paystack about it. It asks when the client comes back, when Paystack sends a message, when the project, **Payments** or the payment page is opened, and every hour through the schedule in `vercel.json`. Tries older than 3 days are no longer checked by themselves.
- Money that matches nothing owed, such as an instalment already paid by transfer, is not added to the project. It shows as a notice on the project and under **Payments**.
- Refunds are made in Paystack. Remove the payment from the project afterwards.
- If Paystack stops sending the older `x-paystack-signature` header, copy the webhook signing secret into `PAYSTACK_WEBHOOK_SECRET`.

## How Find clients works

It searches [Overture Maps](https://overturemaps.org) for businesses in a city, a state, a country, a continent or the whole world. Everyone shown has a phone number or an email. Each search is kept for 7 days, so repeating it doesn't download anything.

- **Source:** Overture is a free, open map run by the Linux Foundation. Its business data comes mostly from Facebook pages, and its licences allow commercial use. It needs no account or key.
- **How a search works:** Overture publishes files on Amazon S3, split into groups of places that lie close together. The site reads only the groups that hold the area's towns, 24 at a time, the biggest cities first. A bigger area has more steps, and each step keeps its best 1,000 businesses. A continent or the whole world covers cities only.
- **The map's index:** the list of groups is kept in `map_index` and checked once a day for a new release, so the first search after a new release takes longer.
- **Towns:** `data/towns` lists the towns of each country, so finding a town needs no outside service. They come from OpenStreetMap contributors through Overture, under the [Open Database License](https://opendatacommons.org/licenses/odbl/). Run `node scripts/update-towns.mts` to refresh them.
- **States:** most entries don't name their state, so the nearest town decides.
- **WhatsApp:** the link is made from the phone number. The map doesn't say whether that number is on WhatsApp.
- **Social media:** the results link to the pages the map knows. The networks don't let a site like this search them for businesses, so the other buttons open a Google search of one network in your own browser.
- **Left out:** businesses the map marks as closed, belonging to a brand, or less than 50% likely to exist.

A business can have a website the map doesn't know about, so check before you say it has none.

## How Find gigs works

**Posted work** lists people and organisations that have asked for programmers and gave an email or a phone number. It reads three public sources, none of which needs an account, and keeps each list for 6 hours in `gig_feeds`:

- **Hacker News:** people looking for a freelancer in the last two "Seeking freelancer?" threads, which in some months is nobody, and the posts in "Who is hiring?" that offer contract work. Ordinary jobs are left out, because that thread asks readers to write only about a job they want themselves. So are posts that say no to agencies.
- **World Bank:** open tenders for software in the projects it pays for, many of them in Africa.
- **UK Contracts Finder:** open public tenders for software and IT, under the Open Government Licence.

Facebook, LinkedIn, X, Instagram, Nairaland and Reddit don't let a site like this search them freely, so those buttons open a Google search of last month's posts. A post found there can be pasted in: its number and email are picked out and it opens as a lead.

**Websites to improve** takes businesses with a website from Overture Maps and opens the first page of each, 60 at a time. It names only faults that the page plainly shows, such as not opening, no https or not being made for phones. A site that is slow or refuses robots is counted as "couldn't be judged". Results are kept for 14 days in `site_checks`. It never connects to private network addresses.

The message fits how someone was found. An answer to a post has no discount and no STOP line, because they asked for replies. A message about a website names what was found, gives the early discount and offers a way to stop. This wording is in `src/lib/sales-message.ts`, and each message can be changed before it is sent.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/components/site/block-scene.ts` | The 3D scene |
| `src/components/site/shapes.ts` | The shapes the blocks build |
| `src/lib/offer.ts` | Services, industries, steps and the list of pages |
| `src/lib/work.ts`, `src/lib/work-data.ts` | The portfolio and its first projects |
| `src/lib/content-kinds.ts` | What can be edited under Website |
| `src/lib/site-defaults.ts` | The first guides and questions |
| `src/lib/brand.ts`, `public/brand/` | The logo |
| `src/lib/prospects.ts` | The map search |
| `src/lib/teams.ts` | Teams and what each one can open |
| `src/lib/db.ts`, `src/lib/staff-schema.ts` | Database tables. Edits apply on the next start, so each line must be safe to run twice |
| `src/app/admin/*actions.ts` | Everything staff can change |

## How Find problems works

It ranks problems people have in a country, a continent or the whole world, shows the proof and suggests something to build. No account or key is needed.

- **Where problems come from:** `src/lib/problem-list.ts` holds the problems the page knows, with the words that recognise them and a first idea for a solution. Add one there and it is searched and ranked like the others. A typed word that fits none of them gets a more general suggestion.
- **The score:** up to 50 points for how many out of 100 people have the problem ([World Bank](https://data.worldbank.org), CC BY 4.0), up to 30 for how often newspapers wrote about it in the last 30 days, and up to 20 for how much people ask about it on Hacker News and Stack Exchange. `WEIGHTS` in `src/lib/problem-search.ts` changes that.
- **Newspapers:** `src/lib/problem-feeds.ts` lists the public feeds it reads. Only the headline and its link are kept, for 30 days. Feeds hold just the newest headlines, so Vercel reads them every hour (`vercel.json`) and the count fills up over the first weeks. A country without its own paper in the list only gets headlines that name it.
- **What it can't search:** Nairaland, Reddit, Quora and X don't let a site like this search them freely, so those buttons open a Google search in your own browser.
- **How long answers are kept:** World Bank figures for 30 days, questions for 3 days. A source that doesn't answer is tried again after 10 minutes, and the page says that it is missing.
