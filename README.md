# SpendWise

A minimal personal expense tracker built with **Next.js (App Router, JavaScript)** and **Supabase (PostgreSQL)**, featuring an editorial monochrome UI, light/dark themes, and scroll-driven motion.

## Tech Stack

- **Framework:** Next.js 16 (App Router, JavaScript)
- **Database:** Supabase (PostgreSQL with Row Level Security)
- **Animations & Icons:** GSAP (with ScrollTrigger), Motion, Lucide React
- **Styling:** Custom CSS variables & glassmorphic dock navigation (`src/app/globals.css`)

## Features

- **Dashboard:** All-time total balance, monthly income/expenses/savings, month selector, category breakdown bars, 6-month horizontal summary track, and recent transactions.
- **Transactions:** Add, edit, and delete transactions with confirmation dialogs, live search by title, filter by type/category/date, and sort by newest or oldest.
- **Analytics:** Average monthly expenses, total savings, highest spending category, Income vs Expenses bar chart, all-time category donut chart, and monthly spending & savings trend charts.
- **Settings:**
  - Currency selection (`INR` default, `USD`, `EUR`, `GBP`) persisted in Supabase.
  - Light / dark theme toggle persisted in Supabase.
  - **Auto-add monthly salary** switch: automatically adds your salary `INCOME` transaction on the last working day (Mon–Fri) of each month without duplicates.
  - Category management (add/delete expense & income categories).
  - CSV export (preview & file download) and clear all data with confirmation.
  - iPhone & iPad quick-add widget previews with `#add` deep-link support.

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure Supabase database**

   Open your **Supabase Dashboard → SQL Editor → New query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. This creates:
   - `public.categories` (seeded with default Income & Expense categories)
   - `public.transactions`
   - `public.app_settings`
   - Table grants and Row Level Security (RLS) policies

3. **Configure environment variables**

   Copy `.env.example` to `.env` and add your Supabase project credentials (found in **Project Settings → API**):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```

   > Never use your `service_role` key in frontend code.

4. **Run the application**

   ```bash
   npm run dev
   ```

   Or build and run in production mode:

   ```bash
   npm run build
   npm run start
   ```

## Project Structure

```text
├── supabase/
│   └── schema.sql                # Tables, grants, RLS policies, default categories
├── src/
│   ├── app/
│   │   ├── globals.css           # Preserved UI styles, themes, responsive layout
│   │   ├── layout.js             # Root layout & Google Fonts (Geist, Bricolage Grotesque)
│   │   └── page.js               # App Router entry point
│   ├── components/
│   │   ├── Charts.jsx            # SVG bar, donut, and trend line charts
│   │   ├── ConfirmDialog.jsx     # Confirmation modal for destructive actions
│   │   ├── Navbar.jsx            # Floating glassmorphic dock navigation & mobile FAB
│   │   ├── PageHeader.jsx        # Reusable page header
│   │   ├── TransactionDrawer.jsx # Slide-over Add/Edit transaction form
│   │   └── TransactionRow.jsx    # Transaction list row
│   ├── lib/
│   │   └── supabaseClient.js     # Supabase client initialization
│   ├── services/
│   │   ├── categoriesService.js  # Category CRUD operations
│   │   ├── settingsService.js    # App settings fetch/upsert
│   │   └── transactionsService.js# Transaction CRUD & validation
│   ├── utils/
│   │   ├── analytics.js          # Aggregations, sorting, CSV export
│   │   ├── formatters.js         # Currency & date formatting
│   │   └── salaryScheduler.js    # Last-working-day salary calculation
│   ├── views/
│   │   ├── Analytics.jsx         # Analytics view
│   │   ├── Dashboard.jsx         # Editorial scroll-driven Dashboard view
│   │   ├── Settings.jsx          # Settings, auto-salary switch & widget previews
│   │   └── Transactions.jsx      # Searchable/filterable transactions view
│   └── App.jsx                   # Root application state & Supabase orchestration
├── next.config.mjs               # Next.js config & env mapping
└── package.json
```
