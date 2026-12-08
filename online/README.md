# CORIUM Online BETA foundation
Base gameplay source: 91cbd7290211028d8ad340ec753d27b61939be2d. This branch does not change the existing gameplay client, main or PUBLIC.

The two SQL migrations under supabase/migrations are the exact database history already applied to the dedicated BETA project. Fourteen tables support accounts, 60-elite catalog, 15 starter elites, 350 starting credits, growth, shards, squads, campaign, archive, wallet ledger, rooms, matches, participants, events and replay checkpoints. RLS is enabled; ordinary users cannot directly modify trusted game data. Account bootstrap and per-player match credit settlement are server-only RPCs.

Run node --test online/server.test.mjs, then node online/server.mjs (Node 24).
GET /healthz: liveness only. GET /readyz: real catalog connectivity, fail closed without credentials.
POST /v1/account/bootstrap: authenticated user, idempotent bootstrap; GET /v1/account: own-account read.
Environment: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY (server only), optional CORIUM_ALLOWED_ORIGIN. Never store secrets in GitHub, browser, or chat. GitHub Pages paths can share an origin; origin is not an environment isolation boundary.
Not implemented: login UI, local profile migration, authoritative gameplay sessions, room/WS API, AI battle mode, growth stat calculation, reward amounts and anti-farming, two-player match settlement, live event collection and LAB views. A successful health endpoint is not online-game readiness. Raw match events are backend only; avoid identity data in event payloads and design deletion/retention before external testing.

## Isolated account QA page
The Render service serves /account and / at its own origin. It does not serve or alter the existing game. Only the project's publishable key is returned by /v1/public-config; the browser uses Supabase Auth REST email/password and keeps the access token in page memory. No signup/login attempts should be made until /readyz returns ready:true. Set SUPABASE_SECRET_KEY via Render environment, not GitHub or chat. Configure Supabase Auth Site URL to the Render /account page, keep email confirmation enabled and configure supported SMTP before inviting external testers. Confirmation redirects are not treated as sessions; the user signs in after verification. This preview is not production session management or a migration of existing local data.
