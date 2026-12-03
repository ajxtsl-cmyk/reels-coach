# Metricool data for Antzy

Antzy is a static site, so it can't call Metricool. Instead it reads two optional JSON files that sit next to `index.html`. If `data/metricool.json` is missing or invalid, Antzy shows **Sample data** (labelled). If valid, the badge reads **Data source: Metricool · synced <time>**.

## `data/metricool.json`  (Metricool → Antzy)

`source` must be exactly `"metricool"` and `reels` must be an array, otherwise the file is ignored. See `data/metricool.example.json` for a complete example (rename it to `metricool.json` to use it).

| Field | Meaning |
|---|---|
| `schemaVersion` | `1` |
| `source` | `"metricool"` (required) |
| `syncedAt` | ISO 8601 time of the export |
| `brand` | `{name, handle, network, followers}` fallback if `accounts` is empty |
| `accounts[]` | `{network, name, handle, followers, url}` |
| `reels[]` | `{id, network, date, url, thumbnail, caption, views, reach, likes, comments, shares, saves, skipRate, avgWatchSec, lengthSec}` (`skipRate` is a percent; `views` falls back to `reach`) |
| `daily[]` | `{date, network, reach, followers}` |
| `bestTimes[]` | `{day, hour, network, score}`; `day` 1 = Monday … 7 = Sunday, `hour` 0–23 |
| `scheduled[]` | `{id, network, datetime, caption, status}` posts already scheduled in Metricool |

`network` is one of `instagram`, `tiktok`, `facebook`, `youtube` (`linkedin`, `bluesky` accepted, shown as planned). Aliases like `ig`, `tt`, `fb`, `yt` are normalised. Numbers can be omitted; Antzy shows "–".

## `queue.json`  (Antzy → Metricool)

Composer entries are saved on the device. **Calendar → Queue → Download queue.json** exports them:

```json
{ "schemaVersion": 2, "exportedAt": "…", "timezone": "Asia/Kuala_Lumpur",
  "brand": { "name": "…", "handle": "…" },
  "items": [ { "id": "q-…", "groupId": "g-…", "network": "tiktok", "datetime": "2026-12-06T19:00:00+08:00",
               "postNow": false, "title": "", "caption": "…", "mediaUrl": "https://…/video.mp4",
               "videoName": "", "trial": false, "notes": "", "approved": true, "approvedAt": "…", "createdAt": "…",
               "metricool": { "status": "", "id": "", "note": "", "updatedAt": null } } ] }
```

One composer submission to several platforms creates one item per platform sharing a `groupId`. Only `approved: true` items should be scheduled. `title` is used for YouTube. `mediaUrl` must be a public link; files chosen in the Composer stay on the phone.

## `data/queue-status.json`  (Metricool → Antzy, status column)

```json
{ "updatedAt": "2026-12-03T10:00:00+08:00",
  "items": [ { "id": "q-…", "status": "scheduled", "metricoolId": "123", "note": "", "updatedAt": "…" } ] }
```

`status`: `queued`, `scheduled`, `published` or `failed`. An object keyed by id works too. You can also import a returned `queue.json` (Queue → Import status).
