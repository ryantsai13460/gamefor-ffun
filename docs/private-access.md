# Move Gamefor Ffun to private access

The private deployment uses a Cloudflare Worker to check sign-in and membership before serving Gamefor Ffun. Cloudflare Access verifies the visitor’s identity. The Worker then uses D1 to check whether that identity has been approved. An eligible visitor can request approval in the lobby or enter an invitation code from the owner.

The existing GitHub Pages link remains public until the repository owner unpublishes it. Keep it available during the save transfer and acceptance checks. Once the protected site works and players have saved what they need, unpublish the old site. A public GitHub repository remains readable and can be self-hosted by anyone. Publisher-hosted games and media operate under their own access rules.

## 1. Back up progress from the old site

On the original GitHub Pages site, open Petverse Online, enter solo play, and go to **Settings → Save Management**. Use **Export Save** for each adventure you want to keep. Save the JSON files somewhere private on your device. The old site already has Export Save.

After signing in and getting approved on the new site, open the same menu and select **Import Save**. Choose one Petverse adventure JSON file at a time. Petverse loads the imported adventure and keeps the existing saves. It uses a vacant slot if one exists and can hold up to five adventures. Import runs in your browser. Verify each adventure’s pets, Gold, and rebirths before closing the old site. Keep the backups in case you need to restore again.

After this update has reached the old Pages site, use **Settings → Arcade progress → Export arcade progress** there. On the protected site, use **Import arcade progress** in the same menu. The import combines favorites and recent games with what is already there, keeps the higher local play count, and preserves the best Skyline and Pocket Circuit times. The backup excludes sign-ins and search history. Other device preferences stay at the old address.

Blip chats can be moved separately using the JSON download and restore controls in **Chat tools**. Backups can contain messages and attachment excerpts. Keep all backup files off GitHub and out of group chats.

### Petverse private rooms

Private-room profiles live in the multiplayer server’s SQLite database. Keep the same service, WebSocket address, and durable database. Before cutover, ask affected players to rejoin once from their existing browser on the old site and confirm that their room profile still loads. A new hostname has separate browser storage, so even with the same verified email, a player on the new hostname may need a recovery step for their room profile.

For an affected private-room profile, work directly with the server operator to confirm ownership and arrange a controlled recovery before cutting over. Any manual transfer of an existing resume credential belongs in a private operator procedure with the profile owner using their trusted browser. A resume credential acts like a password. The solo export contains solo progress, and the game has no built-in private-room migration tool. Keep credentials and database backups in private storage. [Petverse server setup](../petverse-server/README.md)

## 2. Set up verified sign-in

1. In Cloudflare Zero Trust, add a **Self-hosted** Access application for your arcade hostname, such as `arcade.example.com`, covering every path. Use a hostname in a zone you control.
2. Enable an identity method such as Google, GitHub, or Cloudflare’s email One-Time PIN. One-Time PIN is sufficient for a small invited group.
3. Create an **Allow** policy for the owner’s exact verified email and the emails permitted to request access or redeem invitations. Add each invited email to this policy before sending the private link and code. Choose **Allow** to require verification at the sign-in page. Keep the policy limited to the intended group.
4. Copy the application’s **Audience (AUD) Tag** and the team’s `your-team.cloudflareaccess.com` hostname. Use the owner’s verified email when configuring Worker ownership.

[Protect a self-hosted app](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) · [Set up One-Time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)

## 3. Deploy the protected Worker

Use the Cloudflare account that manages your hostname. From the repository root, authenticate the Wrangler CLI and create the database.

```sh
npx wrangler login
npx wrangler d1 create gamefor-ffun-access
```

In `private-arcade/wrangler.toml`, replace the D1 database ID placeholder with the returned ID and keep the `ACCESS_DB` binding. Set `ACCESS_TEAM_DOMAIN` to the Access team hostname, `ACCESS_AUD` to the application’s audience tag, and `ACCESS_APP_ORIGIN` to the full site origin, such as `https://arcade.example.com`, with no path or trailing slash. Set the route’s pattern to the same hostname with `custom_domain = true`. Keep `workers_dev = false`, `preview_urls = false`, and `run_worker_first = true`. The last setting makes each static asset request go through the Worker.

```sh
node private-arcade/build.mjs
npx wrangler d1 migrations apply ACCESS_DB --remote --config private-arcade/wrangler.toml
npx wrangler deploy --config private-arcade/wrangler.toml
npx wrangler secret put ACCESS_ADMIN_EMAILS --config private-arcade/wrangler.toml
```

Enter the owner’s exact verified address at the secret prompt. For multiple owners, enter the trusted owner addresses separated by commas. Keep the list in the Worker secret. The owner dashboard opens at `/access/admin` after verified owner sign-in.

Small deployments can fit Cloudflare’s free Access, Workers, and D1 allowances. Check the current limits in the owner’s account first. A registered domain may have a separate annual fee. Existing multiplayer, remote-browser, and AI services can have separate hosting or provider charges. Get the account owner’s approval before starting a paid plan or purchasing anything. [Access pricing](https://www.cloudflare.com/plans/zero-trust-services/) · [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

[Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Workers asset binding](https://developers.cloudflare.com/workers/static-assets/binding/) · [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)

### Connect any existing optional services

Add the new exact origin to `PETVERSE_CLIENT_ORIGINS` for Petverse private rooms, `CLOUD_CLIENT_ORIGINS` for the cloud browser, and the gateway’s `ALLOWED_ORIGINS` for connected search and AI. The origin includes `https://` and the hostname. Use current private service settings and credentials, and remove the old Pages origin after cutover. Preserve separate service authentication and existing authorized destination settings. [Petverse server](../petverse-server/README.md) · [Cloud browser](../cloud-browser/README.md) · [Search and AI gateway](../server/README.md)

## 4. Verify access and switch links

1. In a signed-out browser window, open the new home page and a direct asset such as `/assets/petverse/index.html`. Confirm that signed-out visitors are sent to verified sign-in and cannot load protected content.
2. Use an allowed test email to request access. Check that the account can see its pending status, and that a direct asset and `/access/admin` remain protected.
3. Sign in as the owner at `/access/admin`. Approve the test account, then verify that it can open the arcade and play Petverse. Test an invitation with a second eligible address, then test its single-use behavior, a suspension, and a temporary closure. Confirm owner access still works during closure. Reopen the arcade when finished.
4. Have players import and verify their backups at the new address. Check any optional private rooms and connected services you use.
5. In the GitHub repository, open **Settings → Pages**. Use the menu beside the published site to select **Unpublish site**, then disable the Pages publishing source so future pushes to `main` cannot republish the public copy. Confirm in a signed-out browser that the old home and `/gamefor-ffun/assets/petverse/index.html` stop serving the arcade while the protected hostname stays available. Share the new hostname privately with eligible members. [GitHub’s unpublish instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site)

## What the owner can see

The dashboard shows verified account email addresses and membership status, invitation activity, site availability, and aggregate arcade counts. An approved member counts as online if their arcade checked in within two minutes. A return after 30 minutes of inactivity counts as a new visit. The chart covers seven UTC days including today. Game counts cover known in-page games opened by approved members, with at least 10 seconds between counted launches per account. The app stores aggregate counters and one recent activity record per approved member. It prunes older aggregates as visits are recorded. The app excludes private-room progress, chat text, full browsing URLs, and IP addresses from its analytics. Cloudflare separately processes network requests and sign-in according to the account’s settings. Keep dashboard access and database backups limited to authorized owners.
