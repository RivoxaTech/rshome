# Deploying to cPanel

How the standalone build gets onto a cPanel host (Passenger, CloudLinux Node selector) and how to check it once it is there. The reasoning behind each rule is in `ARCHITECTURE.md` §6, §7 and D61; this file is the checklist. Nothing here is ever run on the host's shell except where it says so: there is no on-server build, no `npm install` on the host and no background process (CLAUDE.md).

## 1. What you need

- cPanel with the Node.js selector (Passenger), Node 20.9 or newer, glibc 2.26 or newer, an upload body limit of at least 6 MB (mod_security) and SSL on the domain (AutoSSL is fine).
- A MySQL or MariaDB database and a user with full rights on it, plus either Remote MySQL (to migrate from your machine) or SSH.
- A mailbox on the domain for `SMTP_*`/`MAIL_FROM` (cPanel Email Accounts).
- A Linux machine to build on: GitHub Actions, WSL or Docker. A Windows build bundles win32 sharp binaries that will not run on the host. **As built:** `.github/workflows/build-standalone.yml`, triggered by hand (Actions tab → "Build standalone (Linux)" → Run workflow). It typechecks and lints, builds on `ubuntu-latest`, checks the bundle for a leaked `.env` file and the Linux sharp binary, zips `.next/standalone` and uploads it as a downloadable workflow artifact (30-day retention). It writes its own placeholder `.env.local` for the build step only — `next build` always runs with `NODE_ENV=production`, so `env.ts`'s production checks need *some* validly-shaped values present, but `build:standalone` deletes every `.env*` before zipping, so nothing here ever ships or needs to be a real secret.
- A password manager entry for the production environment variables (section 4): they live only in cPanel's Node app screen, so there is no file to recover them from.

## 2. Build (Linux only)

Easiest: run the `.github/workflows/build-standalone.yml` workflow by hand (Actions tab → "Build standalone (Linux)" → Run workflow), wait for it to finish, then download the `rshome-standalone-<sha>` artifact — it's already the zip from the steps below. On WSL or Docker instead:

```
npm ci
npm run build:standalone
```

`scripts/build-standalone.mjs` runs `next build --webpack` (always: Turbopack's Google-font loader fails on Inter, see ARCHITECTURE.md), copies `public/` and `.next/static` into `.next/standalone`, then deletes every `.env*` file it finds there and fails if one remains (SEC-01: secrets never travel with the bundle; the host's env vars are the only source). A build that dies within seconds with "JavaScript heap out of memory" near 256 MB has picked up `NODE_OPTIONS=--max-old-space-size=256` from a local `.env.production.local` holding the host's values (`next build` loads that file); set `NODE_OPTIONS=--max-old-space-size=4096` in the shell first, which wins over the file. Before zipping, check:

```
ls -a .next/standalone | grep '^\.env'            # must print nothing
ls .next/standalone/node_modules/@img/            # must list a linux-x64 sharp package, not win32
cd .next/standalone && zip -qr ../../rshome-$(git rev-parse --short HEAD).zip . && cd ../..
```

Keep the previous zip until the new one has passed the smoke test (section 8).

## 3. Layout on the host

The Node selector refuses a `node_modules` folder in the application root, so the bundle lives one level down:

| Path | What |
|---|---|
| `~/rshome/` | Application root in the Node app screen. Contains `app/` and the `tmp/` folder Passenger uses for restarts. |
| `~/rshome/app/` | The unzipped bundle: `server.js`, `node_modules/`, `.next/`, `public/`. Startup file: `app/server.js`. |
| `~/rshome-uploads/` | `UPLOAD_DIR`. Outside the application root, so a redeploy never touches it and nothing in it is ever a static file. The app creates `media/` and `proofs/` inside it; `mkdir -p ~/rshome-uploads` is enough. |

First deploy: create the Node app in cPanel (Application mode Production, root `rshome`, startup file `app/server.js`), upload the zip into `~/rshome/app/` with the File Manager and extract it there. Redeploy: extract the new zip over the old `app/` (or move the old one aside first for a quick rollback, section 9).

## 4. Environment variables

Set every variable in the Node app screen, never in a file on the host. `ARCHITECTURE.md` §6 explains each one; the production notes are:

| Variable | Production |
|---|---|
| `NODE_ENV` | `production` (the selector's Production mode sets it; check it is there). Without it the security headers are not sent and the production-required checks below are skipped. |
| `DATABASE_URL` | `mysql://user:pass@localhost:3306/<cpaneluser>_rshome`. The database must be `utf8mb4_unicode_ci` (section 5). |
| `SESSION_SECRET` | 32+ random characters, generated once: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Changing it signs every staff member out and invalidates order-access cookies and in-flight proof tokens. |
| `UPLOAD_DIR` | The absolute path of `~/rshome-uploads` (for example `/home/<cpaneluser>/rshome-uploads`). The app refuses a path inside the folder the server runs from (the bundle, `~/rshome/app`); keep it outside the application root as well, so a redeploy or a zip of the app can never touch it. |
| `APP_URL` | `https://<domain>` with no trailing slash. It is the only allowed Origin for state-changing requests, so a wrong value breaks every form and upload. |
| `ALLOWED_ORIGINS` | Leave unset unless a second hostname must also post forms. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Required in production: the app refuses to start without them. Use the domain's own mailbox: host `mail.<domain>` (or what cPanel's "Connect Devices" page shows), port 465, the full mailbox address as user, `MAIL_FROM` the same address. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Required in production. Generate once with `npx web-push generate-vapid-keys` on your machine; `VAPID_SUBJECT` is `mailto:<owner address>`. **Never regenerate the production pair**: every staff device that enabled notifications is bound to it and would silently stop receiving pushes. Store both keys in the password manager. |
| `NODE_OPTIONS` | `--max-old-space-size=256`. |
| `PORT`, `HOSTNAME` | Do not set. Passenger provides the port it expects the standalone server to listen on. |

Do not set `TEST_DATABASE_URL` or any `SEED_*` variable on the host; the seed runs from your machine (section 5).

## 5. Database

1. In cPanel MySQL Databases create the database and user. Open phpMyAdmin and run `ALTER DATABASE \`<name>\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;` if the collation shown is not already that one (`scripts/migrate.ts` fixes an empty database itself but refuses one with tables and the wrong collation).
2. In Remote MySQL add your current IP, then from the project folder on your machine run the migrations against the host. A variable set in the shell wins over `.env.local`, so nothing local needs editing:

   ```
   DATABASE_URL="mysql://user:pass@<host>:3306/<name>" npm run db:migrate
   ```

3. Seed the fixed rows only. `--no-samples` writes permissions, the two system roles, the two staff users from `SEED_*`, the three shipping zones and the settings keys, and nothing else: no categories, products or images, no `[Sample]` discount, no `WELCOME10` coupon. It creates what is missing and never deletes or overwrites anything, so it is safe to re-run after an upgrade that adds a permission key.

   ```
   DATABASE_URL="mysql://…" SEED_DEVELOPER_EMAIL=… SEED_DEVELOPER_PASSWORD=… SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run db:seed -- --no-samples
   ```

   Then sign in and change both passwords on `/panel/account`, replace the `[PLACEHOLDER]` bank account on `/panel/settings/bank`, and fill the contact, social links and alert recipients on `/panel/settings`.
4. Alternative for a catalogue prepared locally (ARCHITECTURE.md §7 step 5): `mysqldump` the local `rs_home` database, import it in phpMyAdmin, and zip `UPLOAD_DIR/media` locally and extract it into `~/rshome-uploads/media`. Run `db:seed -- --no-samples` afterwards anyway; it changes nothing that already exists. Never import a local dump that still holds demo orders or the `db:seed:*` demo rows.
5. Remove your IP from Remote MySQL.

Later schema changes: back up first (section 10), run step 2 again with the new build's migrations, then restart. Migrations are forward-only (Drizzle has no down step), so a rollback that needs the old schema is a restore of that backup.

## 6. Start, restart, logs

Restart from the Node app screen, or over SSH with `touch ~/rshome/tmp/restart.txt`. The app validates its environment when the first route loads, not before it starts listening: with a variable missing or invalid, the process stays up but every request answers 500 and `~/rshome/stderr.log` (the log the Node app screen links to) shows `Invalid environment variables` naming the variable (checked on the standalone build, S22 Phase 4). So a site that returns 500 everywhere right after a deploy means an env var, not a crash. Unhandled request errors are logged there too, one line each with method, path and digest, never a body or cookie (`src/instrumentation.ts`). There is nothing else to tail: no cron, no queue, no worker.

## 7. Deploy-day checks

Run these after every deploy, from your machine, against the real hostname.

**Health**

```
curl -s https://<domain>/api/health        # {"db":true,"uploads":true}, HTTP 200
```

`uploads:false` means `UPLOAD_DIR` is wrong or not writable; `db:false` means `DATABASE_URL`.

**Security headers** (`src/config/security-headers.ts`, sent only with `NODE_ENV=production`):

```
curl -sI https://<domain>/ | grep -iE '^(content-security-policy|x-frame-options|x-content-type-options|referrer-policy|permissions-policy|strict-transport-security|x-powered-by):'
```

Expect exactly six lines and no `x-powered-by`. Repeat for `/panel/login` and `/api/health`. The CSP allows nothing third-party, so if the host injects a script or stylesheet (a "powered by" badge, an analytics snippet), the page will show CSP errors in the browser console: turn the injection off in cPanel rather than loosening the policy. If Apache adds its own `Strict-Transport-Security`, two values appear; remove the Apache one.

**Source exposure (the Git layout in section 8 only).** Passenger lets Apache serve any file that exists under the domain's document root before the request reaches Node. When the Node app root *is* the document root, that is the whole repository:

```
curl -sI https://<domain>/package.json | head -1      # must be 404 (Next's own), never 200
curl -sI https://<domain>/.git/HEAD | head -1         # must be 404 or 403
```

A 200 means the source, `docs/` and the git history are public: add the `.htaccess` from section 7a before anything else. (In the `~/rshome/app/` layout of section 3 the document root is a different folder, so nothing in the bundle is reachable this way.)

**Client IP (SEC-15)**: the rate limits key on the last `X-Forwarded-For` entry and fall back to the literal `unknown`. If the proxy does not send the header, every customer shares one bucket and the site allows ten checkouts per 15 minutes in total. Sign in to the panel once, then in phpMyAdmin:

```
SELECT ip, user_agent, created_at FROM sessions ORDER BY created_at DESC LIMIT 1;
```

`ip` must be your public address. If it reads `unknown`, do not launch until the host confirms Passenger forwards the client address.

**Smoke test** (sign in as each seeded user):

1. `/panel/login` as the Developer: wrong password refused, right one lands on `/panel/products`.
2. Create a category with an image and a product with an image (this proves sharp runs on the host); open it on the storefront; both images render at 400/800/1200 widths.
3. As a customer: add it to the cart, place a COD order, then a bank-transfer order with a screenshot upload; the order page shows the bank details and the uploaded proof's status.
4. As the Admin: both orders are in Need review; open the bank order, view the screenshot (it streams through `/api/files/proof`, never a public URL), approve with a delivery charge, ship, complete; reject the COD order with a reason and check its stock came back.
5. Emails: the customer address used in step 3 received "order received" and "approved"; `/panel/settings` → "Send test email" arrives.
6. Push: on a phone over HTTPS, the bell in the panel header → Enable notifications, then "Send test notification". This is the one check that cannot be done on localhost.
7. Restart the app from the Node app screen; the site answers within a few seconds and staff are still signed in.
8. `/panel` as the Admin at 375 px wide: no sideways scroll, menus open and close.
9. Delete the test category, product and orders afterwards (orders: cancel or reject, they are kept by design).

## 7a. Images and static files straight from Apache

Why: every product, category and hero image request otherwise travels Apache → Passenger → Node → Next's router → `/media/[...path]` (or Next's `public/` handler), on the single, throttled CPU core shared hosting gives the process, competing with the page renders themselves; a burst of twenty lazy-loaded images on a scroll queues behind each other there. Apache serves a file it can see in the document root by itself (`sendfile`, `Last-Modified`, `ETag`, `Accept-Ranges`), at no cost to Node. This is the same mechanism as the exposure check in section 7, used on purpose. Written for the Git layout of section 8, where the document root is the repository clone; in the section 3 layout, create the same links and `.htaccess` in whatever folder is the domain's document root.

1. In the document root, link the public image folders. Only `media/` is ever linked — never `UPLOAD_DIR` itself, since `proofs/` (payment screenshots) must stay behind `/api/files/proof`:

   ```
   cd ~/public_html/<domain>
   ln -s ~/rshome-uploads/media media
   ln -s public/hero hero
   ln -s public/brand brand
   ```

2. Create `.htaccess` in the same folder:

   ```
   # Repository folders are never app routes: refuse them before Apache or Node sees them.
   RedirectMatch 404 ^/(\.git|\.github|src|docs|scripts|drizzle|design-reference|node_modules|\.next)(/|$)
   # Root files of the repository (only matched when the file exists on disk, so no app route is affected).
   <FilesMatch "^(package(-lock)?\.json|tsconfig\.json|server\.js|.*\.(ts|tsx|mjs|mts|md|yml|yaml)|\.env.*|\.git.*|\.htaccess)$">
     Require all denied
   </FilesMatch>

   # The linked image folders. /media names are random and never reused (immutable); the hero and
   # brand files keep their names when replaced (a day, then refresh in the background) — the same
   # values src/app/media/[...path]/route.ts and next.config.ts send when Node serves them.
   <IfModule mod_headers.c>
     <If "%{REQUEST_URI} =~ m#^/media/.*\.webp$#">
       Header set Cache-Control "public, max-age=31536000, immutable"
     </If>
     <If "%{REQUEST_URI} =~ m#^/(hero|brand)/#">
       Header set Cache-Control "public, max-age=86400, stale-while-revalidate=2592000"
     </If>
   </IfModule>
   ```

   If the links answer 403, the account's Apache wants `Options +SymLinksIfOwnerMatch` as the first line (both ends of every link are owned by the account, so it is satisfied).

3. Check that Apache, not Node, now answers (an Apache response carries `Last-Modified`, `ETag` and `Accept-Ranges: bytes`; the Node route sends none of the three), that a missing file is still a 404, and that the app is unaffected:

   ```
   curl -sI https://<domain>/media/products/<any file from UPLOAD_DIR/media/products>-800.webp | grep -iE '^(HTTP|cache-control|last-modified|etag|accept-ranges)'
   curl -sI https://<domain>/hero/hero-main-1200.webp | grep -iE '^(HTTP|cache-control|last-modified)'
   curl -sI https://<domain>/media/products/nope-800.webp | head -1
   curl -s  https://<domain>/api/health
   ```

   Then open a product page and the home page in a browser: every image renders, and a screenshot opened from `/panel/orders/bank/<n>` still streams through `/api/files/proof`.

4. The three links and `.htaccess` are untracked files in the clone; `git pull` leaves them alone. Add `media`, `hero`, `brand` and `.htaccess` to `.git/info/exclude` on the host so `git status` there stays clean. A new image uploaded through the panel lands in `UPLOAD_DIR/media` and is visible through the link at once; nothing else changes for the app, which keeps serving `/media` itself for any file Apache doesn't find.

**Keeping the process warm.** Passenger stops the Node process after a few idle minutes, and the next visitor waits for Next to boot (several seconds on shared hosting) — the "first load is slow, then it's fine" pattern. Ask the host whether `PassengerMinInstances 1` (or `PassengerPoolIdleTime 0`) may go in `.htaccess`; most shared plans refuse. Otherwise point a free uptime monitor (UptimeRobot, 5-minute interval) at `https://<domain>/api/health`: it touches the database and `UPLOAD_DIR`, so it is a real warm-up, and it doubles as downtime alerting.

## 8. Updating

1. Build and zip on Linux (section 2); keep the old zip.
2. Back up the database (section 10) if the release carries a migration (`drizzle/` has a new file).
3. Run the migration from your machine (section 5, step 2).
4. Upload and extract the zip into `~/rshome/app/`, replacing the old files. `UPLOAD_DIR` is untouched.
5. Restart, then run section 7's health and header checks and as much of the smoke test as the change warrants.

### As actually deployed on PKWebHost (7 Oct), and three gotchas worth knowing before you repeat it

The first real deploy didn't use the `~/rshome/app/` + separate zip layout above — it used cPanel's **Git Version Control** feature to clone the repo straight into the Node app's own root (`~/public_html/<domain>/`), tracking a branch directly, with `~/rshome-uploads` as `UPLOAD_DIR` (a sibling, not nested). Updating that layout:

```
cd ~/public_html/<domain>
git fetch origin
git pull origin main          # or production — whichever you're tracking
```
then run the GitHub Actions build, download the artifact, and **extract only `server.js`, `.next/`, and `public/` from it into this same folder — never `node_modules/`** (see gotcha 1). Then, in the activated Node app shell (`source ~/nodevenv/<path>/<version>/bin/activate`):
```
npm install --include=dev
DATABASE_URL="…" npm run db:migrate
```
then Restart from Setup Node.js App, and the health/header checks from section 7.

1. **Never extract the CI zip's `node_modules/` onto this host.** CloudLinux's Node Selector manages `node_modules` as its own symlink into a separate virtualenv folder; overwriting it with a real directory (what the zip contains) breaks `npm install` there outright ("Cloudlinux NodeJS Selector demands to store node modules … in separate folder"). Recovery: `rm -rf node_modules && npm install --include=dev` — the activated shell's `npm` then recreates the symlink correctly. Going forward, just never extract that folder from the artifact at all; `npm install --include=dev` on the server replaces it every time, with both runtime and dev dependencies (`tsx`, `dotenv`, etc. — needed for `db:migrate`/`db:seed`, which the CI zip's pruned `node_modules` never has).
2. **A downloaded GitHub Actions artifact is a zip of a zip.** Extracting the one you downloaded gives you one file (`rshome-<sha>.zip`, the workflow's own zip) — extract *that* too before you have real files to work with. Easy to accidentally delete that inner zip before realizing it was never actually unpacked; check for `server.js` before deleting anything.
3. **A fresh terminal session does not have the Node app's configured Environment Variables.** `source .../activate` only switches the Node/npm version; it does not export what you set in Setup Node.js App's Environment Variables screen into that shell. Passenger *does* correctly pass them to the running `server.js` — this only affects manual commands like `db:migrate`/`db:seed`. Export them by hand for the session (or source a local reference file) before running those.

## 9. Rollback

Extract the previous zip over `app/` and restart. If the release's migration must also be undone, restore the backup from step 8.2 first; a migration that only added a column or table can stay in place, since the previous build ignores it.

## 10. Backups

- Database: a daily cPanel cron, kept 14 days:

  ```
  mysqldump --single-transaction --default-character-set=utf8mb4 <name> | gzip > ~/backups/rshome-$(date +\%F).sql.gz && find ~/backups -name 'rshome-*.sql.gz' -mtime +14 -delete
  ```

  cPanel's cron reads the MySQL credentials from `~/.my.cnf` (mode 600) so the password is not in the crontab line.
- Uploads: a weekly `tar -czf ~/backups/uploads-$(date +\%F).tgz -C ~ rshome-uploads` with the same rotation. Payment screenshots exist nowhere else.
- Copy the newest pair off the server once a month, and restore one into a scratch database once to prove the dump is readable.
- The app folder is not backed up: it is rebuilt from git. The environment variables are in the password manager (section 1).
