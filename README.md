# JobTrack

A mobile-first job-costing app for small plumbing companies. Snap receipts and log hours against jobs, and see at a glance whether each job is making or losing money.

- **Jobs**: every job with price, total spent and profit/margin (green = profit, red = loss). Tap a job for the profit breakdown, a costs-vs-price bar, spending by category, and the receipts and hours lists. Tap any entry to edit or delete it.
- **Add Receipt**: take a photo or upload one. Claude reads the vendor, date, total, tax, category and line items, and you check them before saving. You can split one receipt across categories. Each receipt is a **Purchase** or a **Return** (a refund takes money back off the job's costs), and it goes to a job or to the **Truck**.
- **Truck**: gas, maintenance and repair receipts that aren't for one job. The Truck card on the Jobs screen shows this month's spend; the Truck page shows totals by category. Truck costs don't change job profit.
- **Log Hours**: worker, job, date and hours (type the number), with the cost shown live, plus this week's hours grouped by job.
- **Settings**: account and log out, company name, **Appearance** (main color, accent color, font), workers and hourly rates, categories, and **Reset demo data**.
- **Log in**: in online mode, real accounts in Supabase (email + password, "Email me a link", "Forgot password?"). Owners invite workers from **Settings → Team**. In demo mode, tap **Demo login** (`owner@riveraplumbing.com` / `demo1234`).
- **Owners and workers**: owners see everything. Workers see active jobs (name, customer, address) and their own hours, and can log hours. They never see prices, receipts or anyone else's pay; the database enforces this, not just the screens.

Built with Next.js 15 (App Router), TypeScript, Tailwind CSS v4 and the Anthropic TypeScript SDK.

## Run it locally

Requires Node.js 18.18+ (20+ recommended).

```bash
npm install
cp .env.example .env.local   # then put your key in .env.local
npm run dev
```

Open http://localhost:3000. To try it on your phone, connect it to the same Wi-Fi and open `http://<your-computer's-IP>:3000`. The camera button works best over HTTPS, so for a real phone test use a Vercel preview deploy (below).

On first run, demo data loads automatically: 3 jobs, 3 workers, 8 receipts and 10 hour entries. You can restore it any time from **Settings → Reset demo data**.

## API key

Receipt reading uses Claude (`claude-opus-5-5`, vision) through the server route `app/api/scan-receipt/route.ts`.

1. Create a key at https://console.anthropic.com/.
2. Put it in `.env.local` in the project root:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```
3. Restart `npm run dev`.

The key is read only on the server (`process.env.ANTHROPIC_API_KEY`), and the variable has no `NEXT_PUBLIC_` prefix, so it is never put in the browser bundle. `.env.local` is git-ignored.

Without a key the app still works: scanning returns a friendly error and you get a blank form to type the receipt in by hand.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On https://vercel.com, choose **Add New → Project** and import the repo. The framework is detected as Next.js, so the default settings are fine.
3. Under **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` with your key for Production (and Preview if you want).
4. Deploy. If you add or change the key later, redeploy so it takes effect.

Or with the CLI:

```bash
npm i -g vercel
```

```bash
vercel env add ANTHROPIC_API_KEY
```

```bash
vercel --prod
```

The scan route sets `maxDuration = 60`. Photos are resized in the browser to 1600px JPEG before upload, which keeps requests well under Vercel's 4.5 MB body limit.

## How the numbers work

- **Profit** = job price − receipts (purchases minus returns) − labor.
- **Labor** = hours × the worker's hourly rate. The rate is saved on each hour entry when it is logged, so giving someone a raise doesn't change the cost of past jobs.
- **Margin** = profit ÷ job price.
- **Split receipts**: each line item gets a category. Anything not covered by the lines (usually tax) goes to the receipt's main category.

## Project layout

```
app/
  page.tsx                 Jobs (home)
  jobs/[id]/page.tsx       Job detail
  receipt/page.tsx         Add Receipt (camera / upload → AI scan → review)
  hours/page.tsx           Log Hours
  settings/page.tsx        Settings
  api/scan-receipt/route.ts  Server route that calls Claude
components/                Forms, sheets, tab bar, toasts
lib/
  store.ts                 ALL data storage (localStorage for the demo)
  useAppData.ts            React hook that subscribes to the store
  calc.ts                  Profit / margin / category math
  seed.ts                  Demo data
  image.ts                 In-browser resize + compression
  types.ts                 Data types and default categories
```

## Online mode: Supabase (database + logins)

The app runs in one of two modes, chosen by `.env.local`:

| | Online (Supabase keys set) | Demo (keys blank) |
|---|---|---|
| Data | Supabase Postgres, shared across phones | This browser only |
| Logins | Real accounts, invites, password reset | Demo login / device-only accounts |
| Receipt photos | Private Supabase Storage bucket | Inside the browser |

**Set up a Supabase project (once):**

1. In Supabase, create a project, then open **SQL Editor**, paste `supabase/migrations/20261208000000_jobtrack_core.sql` and run it. (The Oak & Stone project already has it.)
2. **Project Settings → API**: copy the Project URL and the *publishable* key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Both are safe in the browser; row-level security protects the data. Never put the `service_role` key in this app.
3. **Authentication → URL Configuration**: set **Site URL** to your live address (e.g. `https://jobtrack.vercel.app`) and add it, plus `http://localhost:3000`, under **Redirect URLs**. Login links, invites and password resets only return to addresses listed here.
4. **Before inviting real people: set up email.** Supabase's built-in sender is for testing only: it sends a few emails an hour and only to members of your Supabase organization. Create a free [Resend](https://resend.com) account, verify your domain (a few DNS records), then in Supabase go to **Authentication → Emails → SMTP Settings** and enter Resend's SMTP details. Until then, an invite saves the worker but the email may not send; the app says so and offers **Resend**.

**How people join:**

- **New company:** the owner taps *New company? Create an account*. Supabase emails a confirmation link (needs step 4 for most addresses).
- **Workers:** the owner opens **Settings → Team → Invite a worker** (name, email, hourly rate). The worker gets an email link, taps it, is logged in, and is asked to choose a password.
- **Removing someone:** *Remove login* on the Team list (or removing the worker) ends their access immediately. Their past hours stay on the jobs.

**Database layout** (all in `supabase/migrations/`): `companies`, `members` (logins and roles), `workers` (pay records), `invites`, `jobs`, `job_prices` (owner-only), `receipts` (owner-only), `hours`. A database trigger stops workers from changing the pay rate on their own hours.

## Hosted single-file demo

`npm run build:demo` bundles the same screens into `demo/dist/jobtrack-demo.html`, with React loaded from cdnjs. In that build, receipt reading goes through the Claude artifact viewer (`demo/scan-artifact.ts`) instead of the API route.

## How storage is organized

All reads and writes go through `lib/store.ts`, which picks `lib/store.supabase.ts` (online) or `lib/store.local.ts` (demo). Both export the same functions (`addJob`, `updateReceipt`, `addHours`, `inviteWorker`, …). Online, the company's data is loaded once after login and kept in memory; changes show instantly and save in the background, in order. If a save fails, a red message appears and the data reloads. The browser warns before closing while changes are still saving.

Demo limits to know about:

- Data lives only in that phone's browser. Clearing site data erases it, and nothing syncs between devices.
- Receipt photos are stored as compressed data URLs (about 1000px, roughly 100 KB each). The browser allows about 5 MB in total, so after roughly 40 photos the app asks you to delete old receipts or reset. A real deployment should keep images in object storage such as S3 or Vercel Blob.
- In demo mode, log in is for show: accounts live on the device. Use online mode for real clients.
- Colors and font are saved per account. The login screen uses the look last chosen on that device.
