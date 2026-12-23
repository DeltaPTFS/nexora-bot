# Nexora Systems

Node.js 22+ gateway bot for Nexora Studios. Use the existing Discord application, with one gateway deployment and a private GitHub repository.

## Hosting
- Start: `npm install` then `npm start`; Bot-Hosting startup file `index.js`. Node 24 is supported.
- Set `DISCORD_BOT_TOKEN` as a secret. Keep it out of source, screenshots and logs.
- `DISCORD_GUILD_ID`: use the actual server ID printed in the private console. The known Order Logs channel and exact Founder role must belong to that guild.
- `NEXORA_REGISTER_COMMANDS=true` (default): upserts /format, /claim, /reply, /close, /nexora and /notify in that guild and /reach-us globally for bot DMs plus a public support-menu publisher in the verified guild.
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


## DM-only support tickets
The gateway subscribes to DirectMessages with partial DM channels. Guild messages are ignored. The Discord Message Content privileged intent is not required for bot DMs. Keep the existing bot bridge secret configured in both deployments. Customers must belong to the Nexora server. Send the bot `ticket` for instructions, then `ticket general <description>` (categories: technical, billing, partnerships, careers, general); ordinary DMs add text to the one open ticket, `status` reads recent replies, and `close` closes it. Staff must have the exact Founder/Executive Leadership role or the ticket’s assigned department role: `staff queue`, `staff claim <uuid>`, `staff read <uuid>`, `staff reply <uuid> <message>`, `staff close <uuid>`. Optionally set NEXORA_SUPPORT_NOTIFY_IDS to comma-separated individual support user IDs for new-ticket DM alerts; roles are rechecked before each alert. Private department-only staff channels show the customer name, avatar, initial brief and subsequent text replies as embeds. Customers only interact via DMs. Restart the deployed gateway from current main, verify direct message event delivery, and test with controlled client and staff accounts. Staff replies which cannot be delivered remain stored and visible via status while ticket is open.


## Reach Us DM menu
- `/reach-us [top-banner] [bottom-banner]` opens the menu in a direct message with Nexora Systems. In the verified server, the owner, Founder or Executive Leadership can publish the unboxed panel in #reach-us. Its dropdown resets to the placeholder “Select how we can help you” after each selection, including older menus; it sends the selected option to the customer in DMs; support descriptions are accepted only there. Set optional NEXORA_REACH_CHANNEL_ID to the exact channel ID to avoid relying on the channel name. The optional image attachments override that individual menu only. Default assets are bundled in assets/; no expiring attachment URLs are needed.
- Send a DM (or ticket/help) for the same menu when no ticket is open. With an open ticket, ordinary text continues that conversation. The order choice links to the website; Technical Support, Billing & Refunds, Partnerships, Careers and General Inquiries take a private description via modal.
- A ticket is not confirmed until the authenticated website support bridge successfully creates it. The prior DM staff queue/claim/read/reply/close workflow remains the authoritative access path. A staff-only channel is created for each accepted ticket; authorized staff see the conversation there. Use /claim to claim, /reply message to send an anonymous branded customer DM and attributed staff record, /format template:Ticket… for predefined replies, and /close reason to close. Existing DM staff commands remain available.
- Staff-only category: 1585397353878134804. New ticket channels explicitly deny @everyone and allow only the routed team, Founder, Executive Leadership, and the bot. General inquiries and careers route to Operations; billing and partnerships to Management; technical to Development. Orders are website-only. Administrators and server owner cannot be prevented from viewing Discord channels. The category itself should be private; the bot does not overwrite existing category-wide permissions. It requires Manage Channels and Manage Roles plus View Channel, Send Messages and Read Message History; role mentions require permission or mentionable roles. Close notices retain the private channel. The website bridge authenticates current department membership before queue, claim, read, reply or close.
- Install/restart the existing Bot-Hosting deployment from this revision; global command registration may take time to appear. Server startup prints separate results for global and guild registration; check those logs. Restarting an old local copy is not an update; first pull/reinstall the latest main revision without deleting your hosting secrets. The website support database and shared bridge secret must be configured for actual ticket creation.



For registration troubleshooting: startup announces build 2026-12-23-r6 and checks the expected Nexora bot ID 1575725472220708944. It registers /reach-us directly in guild 1563974834831097906 before the order logs and role checks, then verifies the command appears in the Discord REST list. Look for VERIFIED /reach-us guild command. If the build marker is absent, the host is running older files. If registration is disabled, set NEXORA_REGISTER_COMMANDS=true. If the Discord API rejects registration, retain the exact code and check the app installation/permissions.


