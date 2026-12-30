<!-- © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved. -->
# Claude's inbox on the Raspberry

Claude works in the cloud (claude.ai) and can't reach the Raspberry, but it can push to GitHub. So it puts its changes to the site as git patches
(`git format-patch --binary`, one file per delivery, named `YYYYMMDD-HHMM-<what>.patch`) in `inbox/` (site) or `inbox/main/` (bots repo) on this branch (`pi-inbox`, public: read with no
credentials). The Raspberry checks the branch every 2 minutes, applies new patches to the site repo (branch `italia-site`) and publishes.
The branch holds only `inbox/` and `pi/` (this folder).
Once a patch is applied, Claude empties the inbox (force-push of a fresh commit with only `pi/`): the site's code and history stay only on the Raspberry.

Rules of `pi/inbox.sh`:
- patches are applied oldest first with `git am -3`; a commit the repo already has (same subject) is skipped;
- a patch that doesn't apply is aborted (the repo stays clean), marked as failed and never retried: Claude sends a new one;
- the site repo must be clean and on `italia-site`, otherwise nothing is applied;
- after applying it runs `tools/guide_icons.py` (missing guide icons) and commits `img/icone` if it changed;
- then it publishes with `$PUBLISH`; `$STATUS` = `~/.aion-inbox/status.json` (time, result, patches, last commits, last log lines), which the publish
  step copies into the site as `/pi-status.json`, so Claude can read the result from https://aion2italia.com/pi-status.json;
- a newer `pi/inbox.sh` on this branch replaces the installed one from the next run (only if `bash -n` passes).

## Install (once, by the Raspberry's Claude)
1. Read `pi/inbox.sh`.
2. Find the site repo (the clone on branch `italia-site`) and how the site is published today. Write `~/.aion-inbox/publish.sh` that does exactly
   the same publish, plus: copy `$STATUS` (if set) into the published folder as `pi-status.json` before uploading. Make it executable.
3. `mkdir -p ~/.aion-inbox && install -m 755 pi/inbox.sh ~/.aion-inbox/inbox.sh`, then `~/.aion-inbox/env`:
   ```
   SITE=/home/nicola/<site repo>
   PUBLISH=/home/nicola/.aion-inbox/publish.sh
   ```
   (git must be able to commit as the user: `git config user.name/user.email` set in the site repo.)
4. `sudo install -m 644 pi/aion-inbox.service pi/aion-inbox.timer /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now aion-inbox.timer`
   (change `User=` and the paths in the service if the user is not `nicola`).
5. Test: `sudo systemctl start aion-inbox.service`, then `cat ~/.aion-inbox/status.json`, `tail ~/.aion-inbox/log`, `journalctl -u aion-inbox -n 30`,
   and https://aion2italia.com/pi-status.json after the publish.

## Bots repo and voice rooms (install once, 3 Dec 2026)
Patches in `inbox/main/` go to the main repo (branch `main`: Mauro in `bot/`, the Italian bots in `ita/`, `scripts/`). Then `$AFTER_MAIN` runs inside that
repo with `CHANGED` = the files that changed, to deploy them. Until `MAIN` is set they wait.
1. Update the inbox clone: `git -C ~/pi-inbox fetch --depth 1 origin pi-inbox && git -C ~/pi-inbox reset --hard FETCH_HEAD`.
2. Add to `~/.aion-inbox/env`: `MAIN=/home/nicola/<main repo>` (clean, on branch `main`) and `AFTER_MAIN=/home/nicola/.aion-inbox/after-main.sh`.
3. Write `~/.aion-inbox/after-main.sh` (executable), deploying the way you do today:
   ```
   # CHANGED = files changed by the delivery; cwd = the main repo
   if grep -q '^ita/voice/' <<<"$CHANGED"; then (cd ita/voice && npm install --omit=dev) && sudo systemctl restart aion-voice; fi
   if grep -qE '^ita/[^/]+\.(js|mjs|toml)$' <<<"$CHANGED"; then <deploy the ita Workers (Alberto, Gettulio, Ciro) as you do today>; fi
   if grep -q '^bot/' <<<"$CHANGED"; then <deploy Mauro as you do today>; fi
   ```
   (allow the restart without a password: `nicola ALL=(root) NOPASSWD: /usr/bin/systemctl restart aion-voice` in a file under /etc/sudoers.d/).
4. Voice rooms: `mkdir -p ~/.aion-voice` and `~/.aion-voice/env` (mode 600) with `DISCORD_TOKEN=` Gettulio's token taken from the Pi's secrets file
   (never shown or pasted in a chat). Install `pi/aion-voice.service` with the real path of the main repo in `WorkingDirectory`, `sudo systemctl daemon-reload`,
   `sudo systemctl enable aion-voice` (it starts after the first delivery, which brings `ita/voice/`).
5. `sudo systemctl start aion-inbox.service`, then check `~/.aion-inbox/status.json` and `journalctl -u aion-voice -n 20` ("connected as Gettulio…", "hub …").
