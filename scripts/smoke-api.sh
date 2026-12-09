#!/usr/bin/env bash
set -euo pipefail
API="${API_BASE:-http://127.0.0.1:3000/api}"

echo "→ health"
curl -sf "$API/health" | grep -q '"ok":true'

echo "→ list events"
curl -sf "$API/events" | grep -q '"events"'

CREATOR_ID="$(curl -sf "$API/events" | python3 -c "import sys,json; print(json.load(sys.stdin)['events'][0]['creatorId'])")"
echo "→ creator $CREATOR_ID"
curl -sf "$API/creators/$CREATOR_ID" | grep -q '"creator"'

EMAIL="smoke-$(date +%s)@viva.local"
echo "→ register $EMAIL"
TOKEN="$(curl -sf -X POST "$API/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"role\":\"user\",\"name\":\"Smoke Test\",\"email\":\"$EMAIL\",\"password\":\"smoke1234\"}" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")"

EVENT_ID="$(curl -sf "$API/events" | python3 -c "import sys,json; print(json.load(sys.stdin)['events'][0]['id'])")"
echo "→ save event"
curl -sf -X PUT "$API/me/saved-events/$EVENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{}' -o /dev/null -w "%{http_code}" | grep -q 204

echo "→ reminder patch"
curl -sf -X PATCH "$API/me/saved-events/$EVENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"reminderEnabled":true}' | grep -q '"reminderEnabled":true'

echo "→ saved list"
curl -sf "$API/me/saved-events" -H "Authorization: Bearer $TOKEN" | grep -q '"items"'

echo "✓ smoke API ok"