#!/bin/bash
# Daily YouTube video ID resolver, started by ~/Library/LaunchAgents/org.johndimm.soundings-daily.plist
# at 0:01, when YouTube's daily quota is new, or as soon as the Mac is opened or logged in to after that.
# Clears links to videos that are gone, runs build-requests.mjs and resolve-youtube.mjs, commits and pushes any new resolutions.

cd "$(dirname "$0")/.."

# The Mac may be started several times a day. By hand, without --once-a-day, it always runs.
DONE="$HOME/Library/Caches/soundings-daily-done"
if [ "$1" = "--once-a-day" ] && [ "$(cat "$DONE" 2>/dev/null)" = "$(date +%F)" ]; then
  echo "$(date): Already done today."
  exit 0
fi
STARTED=$(date +%F)

# Only one copy at a time.
LOCK=/tmp/soundings-resolve.lock
shlock -f "$LOCK" -p $$ || { echo "$(date): Already running."; exit 0; }
trap 'rm -f "$LOCK"' EXIT

echo "$(date): Starting daily resolve..."

# Just after the Mac wakes, the network can take a while.
for _ in $(seq 1 30); do
  curl -s -o /dev/null --max-time 5 https://www.youtube.com && break
  sleep 10
done

node scripts/check-embeds.mjs --fix
# What people asked for comes first, with a share of the day's YouTube searches.
node scripts/build-requests.mjs 2>&1
node scripts/resolve-youtube.mjs --limit 1000 2>&1
# New sets get a place on the Map page.
node scripts/build-set-map.mjs 2>&1
# Published lists, YouTube views and kind of video, for the limits in Browse.
node scripts/build-song-facts.mjs 2>&1

# New songs get their place on the Connections page.
node scripts/build-collab.mjs 2>&1

# Commit and push if anything was found: only these files, whatever else is being worked on.
FOUND=(data app/collab/links.json app/collab/answers.json)
if [ -z "$(git status --porcelain -- "${FOUND[@]}")" ]; then
  echo "$(date): No new resolutions."
else
  git add -- "${FOUND[@]}"
  git commit -m "Resolve YouTube videoIds (automated daily batch)" -- "${FOUND[@]}"
  git push
  echo "$(date): Committed and pushed changes."
fi

# Not before the end, so that a run cut short by a shutdown starts again. Its day is the one it began on.
echo "$STARTED" > "$DONE"
