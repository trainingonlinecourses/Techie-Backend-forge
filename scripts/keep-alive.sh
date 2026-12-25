#!/bin/bash
# keep-alive.sh — Ping the Railway backend to wake it and check its health
#
# Usage:
#   ./keep-alive.sh
#
# The Railway backend can sleep when idle. The first request after sleep is slow.
# This script pings the health endpoint and the content endpoint, and prints the
# result. It does not run on a schedule: a regular ping keeps the service awake
# and uses Railway credit. Run it by hand when you need the backend warm.

BACKEND_URL="https://backendforge-api-production.up.railway.app"
HEALTH_ENDPOINT="$BACKEND_URL/actuator/health"
CONTENT_ENDPOINT="$BACKEND_URL/api/content/stats"

echo "=== Backend Keep-Alive Ping ==="
echo "Timestamp: $(date -u)"
echo ""

# Ping health endpoint
echo "Pinging health endpoint..."
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" --max-time 30 "$HEALTH_ENDPOINT" 2>&1)
HEALTH_CODE=$(echo "$HEALTH_RESPONSE" | tail -1)
HEALTH_BODY=$(echo "$HEALTH_RESPONSE" | head -n -1)

if [ "$HEALTH_CODE" = "200" ]; then
    echo "✅ Health: OK ($HEALTH_CODE)"
else
    echo "⚠️ Health: $HEALTH_CODE"
    echo "   Response: $HEALTH_BODY"
fi

# Ping content endpoint (heavier, ensures full startup)
echo ""
echo "Pinging content API..."
CONTENT_RESPONSE=$(curl -s -w "\n%{http_code}" --max-time 60 "$CONTENT_ENDPOINT" 2>&1)
CONTENT_CODE=$(echo "$CONTENT_RESPONSE" | tail -1)
CONTENT_BODY=$(echo "$CONTENT_RESPONSE" | head -n -1)

if [ "$CONTENT_CODE" = "200" ]; then
    echo "✅ Content API: OK ($CONTENT_CODE)"
    # Extract stats
    MODULES=$(echo "$CONTENT_BODY" | grep -o '"modules":[0-9]*' | cut -d: -f2)
    LESSONS=$(echo "$CONTENT_BODY" | grep -o '"lessons":[0-9]*' | cut -d: -f2)
    echo "   Modules: $MODULES | Lessons: $LESSONS"
else
    echo "⚠️ Content API: $CONTENT_CODE"
    echo "   Response: $CONTENT_BODY"
fi

echo ""
echo "=== Ping Complete ==="
