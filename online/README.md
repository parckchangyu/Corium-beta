# CORIUM Online BETA foundation
Base gameplay source: 91cbd7290211028d8ad340ec753d27b61939be2d. This branch does not change the existing gameplay client, main or PUBLIC.

The two SQL migrations under supabase/migrations are the exact database history already applied to the dedicated BETA project. Fourteen tables support accounts, 60-elite catalog, 15 starter elites, 350 starting credits, growth, shards, squads, campaign, archive, wallet ledger, rooms, matches, participants, events and replay checkpoints. RLS is enabled; ordinary users cannot directly modify trusted game data. Account bootstrap and per-player match credit settlement are server-only RPCs.

Run node --test online/server.test.mjs, then node online/server.mjs (Node 24).
GET /healthz: liveness only. GET /readyz: real catalog connectivity, fail closed without credentials.
POST /v1/account/bootstrap: authenticated user, idempotent bootstrap; GET /v1/account: own-account read.
Environment: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY (server only), optional CORIUM_ALLOWED_ORIGIN. Never store secrets in GitHub, browser, or chat. GitHub Pages paths can share an origin; origin is not an environment isolation boundary.
Not implemented: login UI, local profile migration, authoritative gameplay sessions, room/WS API, AI battle mode, growth stat calculation, reward amounts and anti-farming, two-player match settlement, live event collection and LAB views. A successful health endpoint is not online-game readiness. Raw match events are backend only; avoid identity data in event payloads and design deletion/retention before external testing.

## Isolated account QA page
The Render service serves /account and / at its own origin. It does not serve or alter the existing game. Only the project's publishable key is returned by /v1/public-config; the same-origin account preview sends credentials transiently to the server, which exchanges them with Supabase Auth. The refresh token stays in a Secure, HttpOnly, SameSite=Strict host cookie, with a one-year sliding browser lifetime. Access tokens are not returned to JavaScript. Startup restores the session before showing a login form, and logout clears the cookie and attempts local session revocation. No signup/login attempts should be made until /readyz returns ready:true. Set SUPABASE_SECRET_KEY via Render environment, not GitHub or chat. Configure Supabase Auth Site URL to the Render /account page, keep email confirmation enabled and configure supported SMTP before inviting external testers. Confirmation redirects are not treated as sessions; the user signs in after verification. This preview must be tested with real verified accounts, Safari/PWA storage and multiple tabs before game integration; it does not migrate existing local data.

## Cloud squad sync
Authenticated snapshots are now read atomically using invoker/RLS RPC. The isolated account preview supports three presets per faction, up to five owned same-faction unique elites, preserving order. Server-only save RPC checks the expected revision and updates the entire roster transactionally. On conflict reload rather than overwrite. No trust is placed in local credits, levels or prior campaign completion. Existing game profile migration and authoritative gameplay writes remain separate future tasks. The snapshot/save endpoints must not be used by the legacy gameplay client to award itself progress.

## Server-native battle foundation
See [BATTLE_ENGINE.md](BATTLE_ENGINE.md). Run node --test online/battle-session.test.mjs independently of the HTTP service. No gameplay endpoint is exposed yet.
