#!/bin/bash
# Daily YouTube video ID resolver
# Clears links to videos that are gone, runs resolve-youtube.mjs, commits and pushes any new resolutions.

cd "$(dirname "$0")/.."

echo "$(date): Starting daily resolve..."

node scripts/check-embeds.mjs --fix
node scripts/resolve-youtube.mjs --limit 1000 2>&1 | tee /tmp/soundings-resolve.log

# Commit and push if any sets changed
if git diff --quiet data/sets/; then
  echo "$(date): No new resolutions."
else
  count=$(git diff --numstat data/sets/ | awk '{s+=$1+$2} END {print s}')
  git add data/sets/
  git commit -m "Resolve YouTube videoIds (automated daily batch)"
  git push
  echo "$(date): Committed and pushed changes."
fi
