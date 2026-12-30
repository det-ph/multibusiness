# My Business Hub

A simple personal business-owner workspace for **Bubli**, **Tradisyon**, and **Biz Corner**.

## Getting started

Open `index.html` in a modern web browser. No build step or package installation is needed for the frontend. Cloud sync uses the deployed encrypted-sync backend. To serve the app locally, run:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Install on your devices

Open https://det-ph.github.io/multibusiness/ and select **Install app**. On supported Chrome/Edge browsers, use the native installation prompt. On iPhone/iPad, use Safari’s Share menu → Add to Home Screen (enable Open as Web App if available); on modern Safari for Mac, choose File → Add to Dock. If installation is unavailable, bookmark the website.

The installable app loads offline after a successful first online visit and keeps the same browser-local data model. Installation is separate from cloud sync. Connect both devices in **Settings & backup → Cloud sync** with the same private pairing code. Start on the device that has your existing records. The home screen icon uses the Business Hub logo.

## What you can manage

- **Overview**: monthly content, inquiries, branch coverage, open tasks, and goals across all three businesses.
- **Notifications**: a quiet reminder bell for overdue, due-today, and tomorrow tasks, unpublished content and unfinished goals, across all businesses. Optional once-per-day device summaries require notification permission and can be triggered while the app is open. No closed-app scheduled push notifications are available in this local-first version.
- **Content calendar**: filter by business, branch, and status; add your posts, set their publishing status, and view them in a month grid or list.
- **Marketing results**: log actual marketing cost, reach, engagement, inquiries, bookings/sales, attributed revenue and what worked. Compare cost per inquiry, cost per result and lead-to-booking/sale conversion rate by month, business, branch, strategy and individual activity. Enter zero for a measured zero and leave unmeasured figures blank; cost and conversion ratios use only records with both required figures. Add non-post marketing activities separately.
- **Tasks**: business-specific lists, due dates, priorities, optional Easy or Difficult labels, completion, and a separate task calendar. Filter tasks and the task calendar by difficulty; older tasks stay unclassified until edited.
- **Goals**: measurable targets, deadlines, current progress and completion.
- **Branches**: editable counts, statuses, and monthly posting targets.

Starter branches: Bubli Bohol, Bubli Cavite, Tradisyon Panglao, and Biz Corner Online. Each has an editable initial target of 12 content posts per month; no actual marketing or task history is fabricated.

## Data and privacy

This is a local-first app; it stores records using browser localStorage. Cloud sync is optional. When connected, the app encrypts the full workspace using AES-GCM before sending it to a dedicated Cloudflare Worker and D1 database. The server stores encrypted snapshots and revision numbers; the pairing code and encryption key are not stored in GitHub. The pairing code is a credential: keep it private, and save it somewhere safe. The code is stored only in the paired device’s browser, and it is required to add another device.

Sync runs after local edits, when the app regains focus or comes online, and about every 15 seconds while visible. When either device is offline, changes stay local. The app uses three-way merging and revision checks to preserve independent edits and deletions. If both devices change the same record differently, choose which version to keep in Settings. Device notification preferences remain local. The app does not automatically fetch social media analytics or post content.

Use **Settings & backup** to export a JSON backup before clearing browser storage or disconnecting; backups are unencrypted, so keep them private. Reset/import changes also synchronize if connected. The public GitHub Pages repository contains only code and starter business labels, not business records.

## Backend maintenance

The dedicated Worker is `my-business-hub-sync`, backed by a D1 database of the same name. Source and schema are in `backend/`. The API has one workspace and accepts only a high-entropy pairing-derived bearer credential, hashed against the private deployed `PAIRING_VERIFIER` binding. A separate derived key encrypts and authenticates workspace contents client-side. Do not commit the pairing code, auth token, or encryption key. The D1 binding is `DB`; the Worker returns a conflict on an out-of-date revision.
