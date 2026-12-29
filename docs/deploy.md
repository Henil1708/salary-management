# Putting the app online

Vercel shows the pages and forwards `/api` to the server, so the browser sees one address.
The reasons are in [decisions 6, 7 and 9](decisions.md).

## The first time

1. **Secrets.** Run `npm run hash-password` on your computer and choose a password. It prints two
   lines. On the server, save them in `/srv/apps/salary/secrets/salary.env`, and let only root read
   the file (`chmod 600`). The password itself is not saved anywhere.
2. **Server.** Run `./deploy/release.sh`. The first time, it fills the database with the example people.
3. **Public address.** On the Windows side of the server, run `tailscale funnel --bg 3010`.
   Then `https://shop-pc.tail63bd63.ts.net/api/health` should say `ok`.
4. **Pages.** In Vercel, import the GitHub repository. All settings are in `vercel.json`.
   Vercel builds only `main`.

## A new version

1. Run `./deploy/release.sh`. It puts the newest `develop` on the server.
2. Merge `develop` into `main`. Vercel then builds the pages by itself.

The server goes first, so new pages never meet an old server. For a few minutes the old pages use
the new server, so a change must not break them.

The script builds the image, copies the database, starts the new version and waits until it is
healthy. If it is not healthy after 60 seconds, the old version starts again.
This also happens when the connection to the server breaks during the release.

To go back by hand, run `./deploy/release.sh <old commit>`.

## Copies of the database

Every day and before every release, the database is copied to `/srv/apps/salary/copies`. Each copy
is opened and checked. The 7 newest daily copies and the 7 newest release copies stay.

To use a copy, open a root shell on the server and put the right name in the second line. When the
name is wrong, nothing is stopped or moved. The current data is kept in its own folder.

```bash
cd /srv/apps/salary
COPY=copies/daily/salary-2026-12-28T10-00-00Z.db
BEFORE=data/before-$(date +%Y%m%d-%H%M%S)

test -f "$COPY" &&
  docker stop salary-api-1 salary-daily-copy-1 &&
  mkdir "$BEFORE" &&
  mv data/salary.db* "$BEFORE" &&
  install -o 1000 -g 1000 -m 600 "$COPY" data/salary.db &&
  docker start salary-api-1 salary-daily-copy-1 ||
  echo "NOT DONE. Check the name, and look into $BEFORE before you try again."
```

The copies are on the same disk as the database. They help after a mistake, not when the disk breaks.

## Known limits

- The server is a computer at home. When it is off, the app is off. The video shows the app too.
- The example data can be made again, but this deletes every change. On the server:
  `sudo docker exec salary-api-1 node server/scripts/seed.ts --reset`
