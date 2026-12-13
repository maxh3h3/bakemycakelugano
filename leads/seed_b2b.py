#!/usr/bin/env python3.13
"""Seed the TEMPORARY b2b_prospects table from Google Places (with coordinates
for the admin map). Run it through db/with-railway-db.py (sets DATABASE_URL).

Reads:
  $GOOGLE_PLACES_API_KEY                       (global, ~/.zshrc)
  $DATABASE_URL                                (db/with-railway-db.py)

Idempotent: upserts on place_id, so re-running won't create duplicates and
won't clobber a status the owner has already changed (status only set on insert).
"""
import json, os, subprocess, sys, time, urllib.request, urllib.error

KEY = os.environ.get("GOOGLE_PLACES_API_KEY")
if not KEY:
    sys.exit("GOOGLE_PLACES_API_KEY not set — run: source ~/.zshrc")

# --- the database: run through db/with-railway-db.py, which sets DATABASE_URL ---
DB = os.environ.get("DATABASE_URL")
if not DB:
    sys.exit("DATABASE_URL not set — run: python3 db/with-railway-db.py python3 leads/seed_b2b.py")

PLACES = "https://places.googleapis.com/v1/places:searchText"
FIELDS = ("places.id,places.displayName,places.formattedAddress,"
          "places.internationalPhoneNumber,places.websiteUri,places.rating,"
          "places.userRatingCount,places.location,"
          "places.regularOpeningHours.weekdayDescriptions,nextPageToken")

QUERIES = [
    ("Japanese restaurants in Lugano, Switzerland", "japanese"),
    ("sushi restaurants in Lugano, Switzerland", "japanese"),
    ("ramen Lugano Switzerland", "japanese"),
    ("izakaya OR teppanyaki Lugano Switzerland", "japanese"),
    ("Asian restaurants in Lugano, Switzerland", "asian"),
    ("hotels in Lugano, Switzerland", "hotel"),
    ("boutique hotels in Lugano, Switzerland", "hotel"),
]


def places_search(query, token=None):
    body = {"textQuery": query, "pageSize": 20, "languageCode": "en"}
    if token:
        body["pageToken"] = token
    req = urllib.request.Request(
        PLACES, data=json.dumps(body).encode(), method="POST",
        headers={"Content-Type": "application/json",
                 "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": FIELDS})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


# --- collect ---
seen = {}
for query, tag in QUERIES:
    token, pages = None, 0
    while pages < 3:
        data = places_search(query, token)
        for p in data.get("places", []):
            pid = p.get("id")
            if not pid:
                continue
            if pid in seen:
                if tag == "japanese":
                    seen[pid]["category"] = "japanese"
                continue
            loc = p.get("location", {})
            seen[pid] = {
                "place_id": pid,
                "name": p.get("displayName", {}).get("text", ""),
                "address": p.get("formattedAddress"),
                "reviews_count": p.get("userRatingCount"),
                "rating": p.get("rating"),
                "phone": p.get("internationalPhoneNumber"),
                "website": p.get("websiteUri"),
                "category": tag,
                "lat": loc.get("latitude"),
                "lng": loc.get("longitude"),
                "opening_hours": p.get("regularOpeningHours", {}).get(
                    "weekdayDescriptions"
                ),
                # status intentionally omitted -> never touched on re-seed
            }
        token = data.get("nextPageToken")
        pages += 1
        if not token:
            break
        time.sleep(2)

rows = list(seen.values())
print(f"Collected {len(rows)} unique businesses, upserting...")

# --- upsert into Postgres (on conflict place_id) ---
# Re-seeding enriches the seeded columns (e.g. new opening_hours); `status` is not in the
# payload, so a status the owner has changed is never touched.
cols = [c for c in rows[0] if c != "place_id"] if rows else []
payload = json.dumps(rows)
assert "$json$" not in payload
sql = (f"INSERT INTO public.b2b_prospects (place_id, {', '.join(cols)}) "
       f"SELECT place_id, {', '.join(cols)} FROM json_populate_recordset(NULL::public.b2b_prospects, $json${payload}$json$::json) "
       f"ON CONFLICT (place_id) DO UPDATE SET {', '.join(f'{c} = EXCLUDED.{c}' for c in cols)};")
r = subprocess.run(["psql", DB, "-v", "ON_ERROR_STOP=1", "-q"], input=sql, text=True, capture_output=True)
if r.returncode:
    print("❌ Database error:", r.stderr[:500])
    sys.exit(1)
print(f"✅ Upserted {len(rows)} rows into b2b_prospects.")
