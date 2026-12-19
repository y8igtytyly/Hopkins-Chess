# Hopkins Chess

A small chess club site with original board art. Use nicknames. The public site never needs a student email, real name or payment information.

## Run on your computer

Install Node.js 24 or newer. In this folder run `npm ci`, then `npm start`. Visit http://127.0.0.1:8080. Run `npm test` for disposable two-player tests.

After registering, visit http://127.0.0.1:8080/#setup in that same tab. Paste the secret from data/owner-key.txt and claim the club once. That file is created on first local start. Never upload the data folder. Accounts and profiles stay in the local database unless you set up a hosted server. The hosted club has its own accounts and owner.

## Publish on GitHub Pages

1. Upload the contents of the source ZIP to a GitHub repository on main. Keep docs directly under the repository root. Do not upload node_modules, data, secrets or the ZIP itself.
2. In repository Settings → Pages choose Deploy from a branch, main, /docs and Save. Practice games are ready when Pages finishes. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. For login and online games, deploy this same repository as one Node web service. You can also skip Pages and use that service's own URL for the entire site. Use Node 24, build command `npm ci --omit=dev`, start command `npm start`. Set the environment values below. A persistent disk is required to keep players across deployments. [Render disk guide](https://render.com/docs/disks). Hosting may cost money. No paid services have been provisioned.
4. In docs/config.js set API to the web service's HTTPS origin, for example `export const API = 'https://your-service.onrender.com'`. Commit and wait for Pages. Use only a server you control. If using only the Node site leave API empty.
5. Create your player account, then append #setup to the website URL in the same tab. Claim Owner with your private OWNER_KEY. Remove OWNER_KEY from the host environment once claimed. Share the school invite separately. Do not put any secrets in docs or GitHub.

## Hosting variables

- HOST = 0.0.0.0 for the managed web service. Local default is loopback.
- DATA_DIR = the mounted persistent disk path, for example /var/data.
- SITE_ORIGIN = the Pages origin only, for example https://yourusername.github.io without any path or trailing slash.
- OWNER_KEY = a unique secret. Generate it privately with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
- INVITE = a separate registration code for club members. Leaving it blank permits public signup. The invite is a shared code and does not verify school membership.
- PORT is supplied by the host. Local default is 8080.

## Club controls

Authorized accounts can open Manage club in their profile or use Ctrl+Esc. Windows may take Ctrl+Esc for Start, so Ctrl+Shift+A is an alternate shortcut. Role changes, rating changes and profile picture removal are checked by the server. Only Owner can grant or remove Admin. Owner is reserved for the single first claim. Coach, Captain and Moderator are display roles. Each change records the account and timestamp. The site does not reveal passwords.

## Play and limits

Choose a time, then Find a match for the same clock or Play a friend for a private room code. An empty room expires after 30 minutes. Games use no increment. Refresh in the same tab to resume. A disconnected player's clock keeps running. Ratings start at 1200 with a K factor of 32. Practice games do not affect ratings. Club titles are cosmetic, with free reveals and direct purchases using earned coins. No cash, transfers or paid spins.

Designed for a small trusted club. The server stores club data as a single SQLite record, uses polling and has no email recovery, anti-cheat, automated photo screening or school identity integration. Use a dedicated HTTPS origin, configure rate limiting at the host, restrict registrations, back up the disk and obtain school approval before inviting students. Only allow suitable avatars. Profile images are visible to opponents. Use one server instance. The test suite is not a security audit.

Chess move validation uses chess.js. Its license is in docs/LICENSE-chess.txt.

## Learn and review

Learn has 12 interactive lessons with hints and device-local progress. The daily puzzle cycles through six positions at midnight UTC. After a game choose Review game to replay moves and download a PGN file before starting another match.

## Direct messages and moderation

Messages are visible to the two players and to the owner and admins for safety. A notice appears before sending. Players can block others and report a received message. Filtered content is hidden from recipients and a match triggers a 24-hour chat mute. Players can still play. The English word filter catches common variants but can miss abuse and can make mistakes. Review flags and reverse incorrect mutes promptly.

In Manage club choose Review messages and mutes. Filter by player, report or blocked text. Choose a player to mute or unmute. Admins cannot sanction the owner or each other. Staff reviews are logged. Messages and chat audit entries expire after 30 days and are pruned on the next API request. Only give staff access to trusted, school-approved moderators. Set INVITE before hosting for students. Use a private club domain, a clear reporting contact and a school-approved privacy policy before rollout.

### Staff access and exhibitions
Set STAFF_PIN privately on the server to require a shared PIN after staff sign-in. Local installs can instead store its SHA-256 hex digest in data/staff-pin.hash. Never commit either value. Without either setting the account role alone gates the panel. Unlock lasts 15 minutes. The first owner still uses the independent setup key and assigns admins.
Owners can host an unrated computer exhibition from Manage club. Guests see the bot before accepting. Bot ratings are approximate difficulty labels. Beginner levels include random moves. Higher levels use the server-side Stockfish 19 lite single engine installed by npm. No engine is bundled in docs.
