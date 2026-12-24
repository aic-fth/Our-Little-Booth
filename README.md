# Our Little Booth

A monochrome photobooth that runs locally in a browser. Choose Solo Booth or Together Apart from the home page. The complete two-person photo experience still runs on one device. Phase 7 adds optional private invitations for accepting a guest spot. Photos never leave the booth through this feature.

## Development

Use Node.js 24 and npm 11. Run `npm ci` and `npm run dev`. Open the local URL printed by Vite. Camera access requires localhost or HTTPS. No account, server credentials or external API keys are needed.

- `npm run lint` checks source files with zero warnings allowed.
- `npm run build` runs TypeScript and generates the production bundle.
- `npm run preview` serves the compiled site locally.
- `npm test` checks print layouts and runs migration and access-control checks against in-memory PostgreSQL via PGlite. The database test supplies local stand-ins for Supabase's roles and auth schema.

## Phase 7 invitation preview

The default local experience works without Supabase. To enable invitations in a development project:

1. Apply `supabase/migrations/202612140001_private_invitations.sql` once in the project's SQL editor or migration pipeline.
2. Enable anonymous sign-ins in Supabase Auth. The SDK signs in only on explicit create or accept actions and keeps the session in memory.
3. Copy `.env.example` to `.env.local` and fill in the project URL and **publishable** key. Never put a secret, database password or service-role key in Vite variables. Restart Vite.
4. Capture four photos in Together Apart. Expand **Private invitation · Preview** below the first person's thumbnails. Create and copy the link. Use a second browser profile to open the link and press **Accept invitation**. Check status or revoke from the original handoff screen. Localhost links are for the same machine. A shared HTTPS origin with a fallback to index.html for /invite is required across devices.

The link reserves one guest spot and shares only pose style and countdown. Remote camera sessions, storage and photo pairing are outside Phase 7. Treat the link as private. The first non-host identity to claim it gets the spot. Opening the page alone does not claim it. The random token travels in the URL fragment and is submitted only when accepting. Only its SHA-256 digest is stored in the invitation table.

Keep the handoff screen open to retain the host controls. Closing, navigating away, retaking or refreshing can lose access to them. Revoke before leaving if needed. Acceptance survives in the database until expiry, but guest UI state is in memory. Revocation does not retract information already seen.

Links expire after 24 hours. Expired rows are deleted on the next successful creation. There is a limit of 10 creations per anonymous user in that period. Before opening to the public, configure abuse controls for anonymous signup, plan cleanup for inactive Auth users and expired records, and verify privileges and expiry in a staging Supabase project. See [anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) and [database functions](https://supabase.com/docs/guides/database/functions).

## Using the booth

Open /booth?mode=solo or /booth?mode=together. Opening the booth requests camera access automatically (video only). Photos start when you select Start capture. Defaults are four unfiltered frames (Original) with a five-second timer, freestyle poses and no audio. Optional music is a locally synthesized instrumental pattern. Camera filters may retain or tint photo colors when selected.

After capture, Solo opens the editor directly. In Together Apart, open the invitation on this device and pass it to the second participant. Keep the same tab open. The second turn ends with an automatic paired print. Choose Surprise Reveal before the first turn to hide the first set during the second turn.

Select any thumbnail to retake a frame. Cancel a retake to recover the previous photos. Customize strip opens the optional frame, border, caption, sticker and branding controls. Only requested branding appears in exports.

## Print layouts

Choose a layout before or after capture. Strip stacks all four poses. Grid uses two rows. Polaroid crops one pose square. Film adds perforated edges. Mini uses three poses. Story fits a 9:16 page. Before capture, Polaroid takes one photo per person, Mini takes three and other layouts take four. The editor supports layouts that fit the captured set and preserves all originals. Together Apart keeps both participants adjacent for each selected pose.

## Local data and exports

The browser stores validated preferences in sessionStorage. Photos, generated files and captions stay in memory until the user leaves the camera route or refreshes the page. Download before leaving. The browser handles user-initiated file sharing. There is no account, backend, photo upload or gallery.

Captures are 1280×960 PNGs. The canvas composer uses these filtered frames without reapplying filters. Classic Solo strips are 1440×4320. Other dimensions depend on the layout and border. The JPEG print sheet uses 300 dpi metadata for a portrait or landscape 4×6-inch print. Classic Solo strips print twice per sheet. Other prints are centered with white margins as needed.

## Source layout

- src/booth defines settings, defaults and validation.
- src/camera manages permissions, streams, capture, cancellation, handoff and retakes.
- src/strip handles canvas composition, customization and local downloads.
- src/components contains shared navigation and photostrip previews.
- src/styles/index.css contains the Tailwind theme. Fonts are bundled locally.
- src/assets/friends.jpg is an AI-generated sample used on the landing page.


