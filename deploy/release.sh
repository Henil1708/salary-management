#!/bin/bash
# Puts a version of the API online. Run it on the Mac: ./deploy/release.sh [commit]   (default: main on GitHub)
set -eo pipefail
cd "$(dirname "$0")/.."

REF=${1:-origin/main}
if [ -z "$1" ]; then git fetch -q origin main; fi
SHA=$(git rev-parse --short=10 "$REF")
FILE=salary-$SHA.tar.gz
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "== copy version $SHA to the server"
git archive --format=tar.gz -o "$TMP/$FILE" "$SHA"
scp -q "$TMP/$FILE" "shop-pc:$FILE"

# scp puts the file in the Windows home folder. The script itself comes from the same version.
git show "$SHA:deploy/switch.sh" |
  ssh shop-pc "wsl -d Ubuntu-24.04 bash -s -- $SHA"
