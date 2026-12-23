# trainmachines.com

A static job board for robot operation, data collection, labeling and AI training jobs.
No dependencies; needs Node 20 or later.

- `npm run refresh` pulls live jobs and rebuilds the site into `dist/`
- `npm run serve` shows it at http://localhost:4173
- `npm test` checks the job filter and pay parsing

## Changing things

- **Add a company:** add a line to `data/companies.json`. `feed` is `greenhouse/…`, `lever/…`, `ashby/…`, `workable/…` or `smartrecruiters/…`, followed by the name in the company's careers URL. `kind` is `robots`, `vehicles`, `data` or `lab`.
- **Jobs added by hand:** `data/manual-jobs.json`. Remove one when it closes.
- **Change which jobs qualify:** `scripts/classify.mjs`, then `npm test`.
- **Contact address and domain:** `site.config.json`.
- **Pages and text:** `scripts/build.mjs`. **Look:** `src/assets/site.css`. **Robot:** `src/assets/scene.js`.

- **Cities with their own page, and page headings:** the end of `scripts/groups.mjs`. City pages with fewer than three jobs hide themselves from search engines.
- **Pay pages:** which jobs count is in `scripts/pay.mjs`. A median needs at least five jobs.

## How it stays current

`.github/workflows/daily.yml` runs every day at 10:17 UTC: it pulls jobs, rebuilds and deploys to GitHub Pages.
If one company's feed fails, its previous jobs are kept. If the total halves, the run stops and the live site stays as it was.
Postings older than three years are dropped.

## Email alerts and click counts

Settings live in `site.config.json`. Leave `goatcounter` empty and nothing is tracked.

- `forms`: where the employer, contact and sign-up forms are emailed, through FormSubmit. The first entry triggers an activation email; click its link once. FormSubmit also gives you a random code you can use here instead of the address.
- `buttondown`: your Buttondown username. Job sign-ups then go to Buttondown instead of the inbox. Import earlier sign-ups by hand.
- `goatcounter`: your GoatCounter site code. Counts page views and clicks on apply links.
- `operator` and `postal`: who runs the site and a mailing address. Needed before emails can send.

`npm run preview` builds the site with the form visible but not connected. `npm run email` saves this week's email to `out/weekly.html`.
`.github/workflows/weekly.yml` runs on Tuesdays at 15:00 UTC. Add your Buttondown API key as the repository secret `BUTTONDOWN_API_KEY` and it creates a draft for you to check. Set the repository variable `EMAIL_MODE` to `send` to send without checking.

## Featuring a paid job

Add `{ "slug": "company-job-title", "until": "2027-01-22" }` to `data/featured.json` and push to `main`. The slug is the last part of the job's address on this site. It moves to the top of its section with a Featured label until that date. If the job isn't on the board yet, add it to `data/manual-jobs.json` first.

`scripts/indexnow.mjs` tells Bing and other IndexNow search engines about the pages after each deploy.
