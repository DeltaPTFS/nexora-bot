# Nexora Systems

Node.js 22+ gateway bot for Nexora Studios. Use the existing Discord application, with one gateway deployment and a private GitHub repository.

## Hosting
- Start: `npm install` then `npm start`; Bot-Hosting startup file `index.js`. Node 24 is supported.
- Set `DISCORD_BOT_TOKEN` as a secret. Keep it out of source, screenshots and logs.
- `DISCORD_GUILD_ID`: use the actual server ID printed in the private console. The known Order Logs channel and exact Founder role must belong to that guild.
- `NEXORA_REGISTER_COMMANDS=true` (default): upserts only /format, /nexora and /notify in that guild.
- `FORMAT_BANNER_URL`, `FORMAT_DIVIDER_URL`: optional approved HTTPS image assets (otherwise attach images in /format).
- `NEXORA_BOT_BRIDGE_SECRET`: optional high-entropy secret of at least 32 characters, identical in Bot-Hosting and website Vercel. Required for /notify and the optional HTTP role bridge. Do not put it in GitHub.
- `SERVER_PORT`: supplied by hosting. If the bridge secret is present, the bot starts an authenticated read-only HTTP listener. To use it from Vercel, activate the hosting HTTPS domain and set `NEXORA_BOT_BRIDGE_URL` on Vercel to its origin (no path). The website checks the bridge bot ID equals its Discord application ID. No public unauthenticated role data is served.
- Website still needs the existing bot token for outbound Discord messages and role grants. Bot-Hosting and Vercel must use the same Discord application. The bridge does not grant roles.
- If the Discord application has an Interactions Endpoint URL configured for the old Vercel handler, Discord sends interactions there instead of the gateway. Review it before clearing it; do not remove an endpoint used by unrelated commands. Webhooks remain independent.

## Commands
- /format template:Rules banner:... divider:... publish:false — Executive Leadership exact role only; private preview by default, public publication only when explicitly selected.
- /nexora panel — links to authorized staff, Founder, project review and cashier pages; website checks roles again.
- /nexora roles and /nexora status — Founder only, live Discord role directory and connection status.
- /nexora orders — Google customer order dashboard.
- /nexora loa — staff-only link to website LOA workflow; Founder decisions remain on the website.
- /nexora connect — optional explicit Discord OAuth link while signed in with Google, before ordering.
- /notify order:NX-... event:... delivery:... — Founder or Executive Leadership (store receipts Founder only); website validates exact current roles, ban status, real order state, recipient snapshot and sandbox mode. No arbitrary text, recipient or role grant. All replies are private. Requires matching bridge secret on both hosts and current website deployment. Enable /format and /notify for the authorized roles in Discord Server Settings > Integrations. Runtime checks still deny other users, even admins.

## Website workflows
Existing Stripe webhook, Neon records, Resend emails, log channels, Verified Client role assignment, LOA and deposit rules remain authoritative in nexora-studios. The bot shares the Discord application with the website, not a second payment or moderation database. Automated DMs are tied to recorded linked customers and actual order states; sandbox requires a controlled test DM recipient on Vercel. No real payment or deposit is simulated as live. Failed/uncertain automatic DMs are recorded for manual review, not repeatedly resent. Start the bot, inspect console diagnostics, then verify website deployment and run private test commands.
