#!/bin/bash
# The server's part of release.sh: build, copy the database, start, check. Goes back if the check fails.
set -eo pipefail
SHA=$1
[[ "$SHA" =~ ^[0-9a-f]{7,40}$ ]] || { echo "Wrong version: '$SHA'"; exit 1; }

# These three can be changed to try the script on another computer.
export SALARY_HOME=${SALARY_HOME:-/srv/apps/salary}
WINDOWS_HOME="/mnt/c/Users/Henil's PC"
FILE="${SALARY_FILES:-$WINDOWS_HOME}/salary-$SHA.tar.gz"
SUDO=${SALARY_SUDO-sudo -n}

RELEASE=$SALARY_HOME/releases/$SHA
[ -f "$FILE" ] || { echo "Missing $FILE"; exit 1; }
$SUDO test -f "$SALARY_HOME/secrets/salary.env" || { echo "Missing secrets/salary.env. See docs/deploy.md"; exit 1; }
BEFORE=$($SUDO readlink "$SALARY_HOME/current" || true)   # empty the first time

compose() { # compose <version> <command...>
  local version=$1; shift
  $SUDO env SALARY_HOME="$SALARY_HOME" SALARY_PORT="${SALARY_PORT:-3010}" SALARY_TAG="$version" \
    docker compose -f "$SALARY_HOME/releases/$version/deploy/compose.yml" "$@" </dev/null
}

release() {
echo "== 1/4 build"
$SUDO mkdir -p "$RELEASE" "$SALARY_HOME/data" "$SALARY_HOME/copies"
$SUDO chown 1000:1000 "$SALARY_HOME/data" "$SALARY_HOME/copies"
$SUDO chmod 700 "$SALARY_HOME/data" "$SALARY_HOME/copies"
$SUDO tar -xzf "$FILE" -C "$RELEASE"
rm -f "$FILE"
$SUDO docker build -q -f "$RELEASE/deploy/Dockerfile" -t "salary-api:$SHA" "$RELEASE" </dev/null

if $SUDO test -f "$SALARY_HOME/data/salary.db"; then
  echo "== 2/4 copy the database"
  compose "$SHA" run --rm -T daily-copy node server/scripts/copy-db.ts /copies/before-release
else
  echo "== 2/4 first time: fill the database with example people"
  # Under another name first, so that a stopped seed never looks like a finished database.
  compose "$SHA" run --rm -T -e DATABASE_PATH=/data/seeding.db daily-copy sh -c \
    'rm -f /data/seeding.db* && node server/scripts/seed.ts && mv /data/seeding.db /data/salary.db'
fi

echo "== 3/4 start and wait until healthy"
if ! compose "$SHA" up -d --no-build --wait --wait-timeout 60; then
  echo "NOT HEALTHY. The last lines of the log:"
  compose "$SHA" logs --tail 20 api || true
  if [ -n "$BEFORE" ]; then
    echo "== going back to $BEFORE"
    compose "$BEFORE" up -d --no-build --wait --wait-timeout 60
    echo "The old version $BEFORE runs again. The database was not changed back."
  else
    compose "$SHA" down
    echo "This was the first version, so there is nothing to go back to."
  fi
  exit 1
fi

echo "== 4/4 done"
$SUDO ln -sfn "$SHA" "$SALARY_HOME/current"
compose "$SHA" ps --format 'table {{.Name}}\t{{.Image}}\t{{.Status}}'
echo "Version $SHA is online"
}

# Runs apart from the connection. If the connection breaks, the release still finishes or goes back.
LOG=$(mktemp /tmp/salary-release.XXXXXX)
echo "== log: $LOG"
(trap '' HUP PIPE; release) >"$LOG" 2>&1 &
RELEASE_PID=$!
tail -n +1 -f "$LOG" &
TAIL_PID=$!
CODE=0
wait "$RELEASE_PID" || CODE=$?
sleep 1
kill "$TAIL_PID"
exit "$CODE"
