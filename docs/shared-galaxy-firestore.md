# Shared galaxy on Firestore

The shared galaxy keeps players, trade offers and deliveries in a JSON file by default. That file
is lost when hosting wipes its disk, and it can't be shared by several server copies. Set
`HUB_STORE=firestore` to keep them in Firestore instead.

## Set up

1. In the Google Cloud console, pick or create a project and create a Firestore database in
   **Native mode**. Any location works; pick one near your server.
2. Give the account the server runs as the **Cloud Datastore User** role
   (`roles/datastore.user`). On Cloud Run that is the service's own service account.
3. Set these environment variables on the server:
   - `HUB_STORE=firestore`
   - `GOOGLE_CLOUD_PROJECT=<your project id>` (Cloud Run finds the project by itself, so this is
     only needed elsewhere)
   - `HUB_FIRESTORE_PREFIX` (optional, default `hub_`): the start of the collection names, so one
     project can hold a test galaxy and a live one.
4. Publish `firestore.rules` (Firestore, Rules tab, or `firebase deploy --only firestore:rules`).
   It blocks all access from browsers. The game server isn't affected by rules.

To run it on your own computer, sign in once with `gcloud auth application-default login`.

## What it stores

| Collection | One document per | Holds |
| --- | --- | --- |
| `hub_players` | player | callsign, a hash of their sign-in token, shared bases |
| `hub_offers` | trade offer | what's given and wanted, status, expiry |
| `hub_deliveries` | waiting delivery | the item and why it was sent |

Every server copy keeps a live copy of these through Firestore listeners, so each copy reads all
documents once when it starts. A change is written in a transaction that checks the records it
touches haven't changed on another copy; if one has, the server re-reads it and tries again, so an
offer can't be sold twice.

If Firestore can't be reached or the credentials are missing, the game still runs and the Galaxy
Hub screen says the shared galaxy is unavailable. The server log says why.

Switching from the file store doesn't copy the file's players across.
