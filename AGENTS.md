<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project decisions
- The product is the Expo phone app in `expo/`; the web app is its backend plus the `/invite` page the in-app QR code opens (store links live in `src/lib/invite.ts`). Why: the user chose a native app and wanted an invite page.
- User-facing text says BaitBounty (app) and BaitBucks (currency); code and database identifiers keep the older `baitcoin` name. Why: renaming tables and functions would risk the live data for no visible gain.
- `created_at` on catches, reports and events, and `host_rules_accepted_at`, are stamped by database triggers; catch photos have no storage UPDATE policy. Why: the security check found callers could backdate rows or swap approved photos.
- The map is an app-drawn satellite tile map (`expo/components/SatelliteMap.tsx`, Esri World Imagery tiles with Esri's place-name tiles on top, which exist only up to zoom 14), not a native maps package. Why: it needs no key and renders the same in Quick view and on phones.
- BaitBucks payout numbers, the 4-angler minimum and the diamond-sticker rule live in `src/lib/baitcoin.ts` and are mirrored in the database function `public.settle_event`; change both together. Why: the app shows prizes the database later pays.
- Photos are sent to the backend as base64 inside API operations and stored in the private `catch-photos` bucket; the phone gets signed links. Why: phone code may not call storage directly.
- Profiles, participants, catches, the BaitBucks ledger, badges and photos are readable directly only by their owner; what the app shows of other anglers is read with `publicRead` in `src/lib/fishing.server.ts` and mapped to each operation's output. Why: a security fix removed the open read rules; never re-add `USING (true)` on these.
- Fish pictures are CDN assets (pointers in `src/assets/fish/`); `species.image_url` holds the site path and the species operation returns the full address. Why: new fish can get a picture without a new app build.
- Leaderboard ranking and wallet totals are computed by database functions (`angler_leaderboard`, `baitcoin_balance`), not in route code. Why: totals must cover all rows, and `angler_leaderboard` is callable only by the server.
- Other anglers' profiles and the catches inside an event are returned to signed-in callers only; signed-out callers get the event and its catch count. Photo paths on profiles and catches must start with the owner's user id (enforced by the write policies). Why: the deep security check flagged both.
- Weight-proof links are returned only to the submitting angler, the event host, or an authorised admin reviewing reports. Why: evidence is not a public catch photo.
- BaitBucks is private to its owner: no operation may return another angler's balance, ledger or prize amount (event prizes are returned only on the caller's own entries; the leaderboard ranks by wins, heaviest catch or fish caught through `angler_ranking`). Why: the user's rule.
- Catches start as `pending` and count only once the host approves them (`review_catch`); reports are decided by the admin (`decide_report`), which writes `bans`. Ban durations live in `src/lib/moderation.ts` and are mirrored in `decide_report`; banned users are refused both in the routes (`assertNotBanned`) and in the insert policies. Why: host approval and owner punishments are the user's anti-cheating rules.
- Admins are rows in `public.user_roles`, checked with `has_role` as the caller before any `publicRead` use. Why: roles never live on profiles.
- Reported catches email the project owner with `notifyOwner` (one email per catch). Why: no email domain is set up, so mail to a typed address is not possible yet.
- Map gestures use the react-native-gesture-handler 3 hooks (`usePanGesture` etc.), not the `Gesture.Pan()` builders. Why: the builders' `onChange` never fired, so the map could not be dragged.
- Screen texts go through `t()` from `expo/lib/i18n.ts`; each language is a list in `expo/lib/i18n/` in the same order as `en.ts`, so add a new text at the same position in every list. Why: the English text is the lookup key and a missing line shifts every translation after it.
- Fish names and guide texts are translated on the phone with `t()`, keyed by the English text stored in `public.species`; when a species text changes or a fish is added, add or update its line in every list in `expo/lib/i18n/`. Why: fish names also arrive inside events and catches, and an untranslated fish falls back to English.
- Staff rights come from the rank functions in the database (`my_staff_rank`, `staff_guard`: creator 3, admin 2, moderator 1) and are mirrored in `accountChangeRefusal` in `src/lib/moderation.ts`; change both together. Why: the Admin tab only hides controls, the database decides.

