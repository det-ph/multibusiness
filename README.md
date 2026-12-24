# My Business Hub

A simple personal business-owner workspace for **Bubli**, **Tradisyon**, and **Biz Corner**.

## Getting started

Open `index.html` in a modern web browser. No build step, package installation, API keys, or database is needed. To serve the app locally, run:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Install on your devices

Open https://det-ph.github.io/multibusiness/ and select **Install app**. On supported Chrome/Edge browsers, use the native installation prompt. On iPhone/iPad, use Safari’s Share menu → Add to Home Screen (enable Open as Web App if available); on modern Safari for Mac, choose File → Add to Dock. If installation is unavailable, bookmark the website.

The installable app loads offline after a successful first online visit and keeps the same browser-local data model. Installation does not synchronize records across devices; export and restore a backup when moving to another device. The home screen icon uses the Business Hub logo.

## What you can manage

- **Overview**: monthly content, inquiries, branch coverage, open tasks, and goals across all three businesses.
- **Notifications**: a quiet reminder bell for overdue, due-today, and tomorrow tasks, unpublished content and unfinished goals, across all businesses. Optional once-per-day device summaries require notification permission and can be triggered while the app is open. No closed-app scheduled push notifications are available in this local-first version.
- **Content calendar**: filter by business, branch, and status; add your posts, set their publishing status, and view them in a month grid or list.
- **Marketing results**: log actual marketing cost, reach, engagement, inquiries, bookings/sales, attributed revenue and what worked. Compare cost per inquiry, cost per result and lead-to-booking/sale conversion rate by month, business, branch, strategy and individual activity. Enter zero for a measured zero and leave unmeasured figures blank; cost and conversion ratios use only records with both required figures. Add non-post marketing activities separately.
- **Tasks**: business-specific lists, due dates, priorities, completion, and a separate task calendar.
- **Goals**: measurable targets, deadlines, current progress and completion.
- **Branches**: editable counts, statuses, and monthly posting targets.

Starter branches: Bubli Bohol, Bubli Cavite, Tradisyon Panglao, and Biz Corner Online. Each has an editable initial target of 12 content posts per month; no actual marketing or task history is fabricated.

## Data and privacy

This is a local-first app; it stores records using the browser's localStorage. Data is **not sent to GitHub or any third party**, and results are entered manually. It does not automatically fetch Facebook/Instagram analytics, post content, or sync across browsers or devices. Use **Settings & backup** to export and restore your data before changing devices or clearing browser storage. Export backups regularly.

A static host such as GitHub Pages can serve the app code, but the application is not an authenticated shared service. If publishing a personal workspace to a public URL, understand that the code and preconfigured labels may be visible while actual local records remain in your browser.
