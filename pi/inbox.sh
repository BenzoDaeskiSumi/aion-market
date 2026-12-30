#!/usr/bin/env bash
# © 2026 BenzoDaeskiSumi — Aion 2 Market Italia (aion2italia.com). Tutti i diritti riservati / All rights reserved.
# Claude's inbox on the Raspberry (3 Dec 2026, the user: 'troviamo una soluzione per farti scrivere direttamente sul raspberry').
# Claude (claude.ai, in the cloud) can't reach the Pi, but it can push to GitHub. It puts git patches (git format-patch --binary) on the 'pi-inbox' branch
# of github.com/BenzoDaeskiSumi/aion-market (public: read with no credentials) and empties it once they are applied (nothing of the code stays on GitHub).
#   inbox/*.patch       -> the site repo ($SITE, branch italia-site), then guide icons, then $PUBLISH
#   inbox/main/*.patch  -> the main repo ($MAIN, branch main: bots, scripts), then $AFTER_MAIN with CHANGED = the files that changed
# This script runs every 2 minutes (aion-inbox.timer). Commits already in a repo (same subject) are skipped; when only CLAUDE.md's context differs its
# new lines are appended at the end; a patch that doesn't apply is aborted, marked failed and never retried.
# Result for Claude: $STATE/status.json, copied by the publish step to the site as /pi-status.json.
set -uo pipefail
SITE=${SITE:-$HOME/aion}              # the site repo, on branch italia-site
MAIN=${MAIN:-}                        # the main repo (bots, scripts), on branch main; empty = main patches wait
INBOX=${INBOX:-$HOME/pi-inbox}        # clone of the pi-inbox branch
STATE=${STATE:-$HOME/.aion-inbox}     # done list, status.json, log, installed copy of this script
PUBLISH=${PUBLISH:-}                  # publishes the site (STATUS points at status.json); empty = no publish
AFTER_MAIN=${AFTER_MAIN:-}            # deploys what changed in the main repo (CHANGED = file list); empty = nothing
REPO=${REPO:-https://github.com/BenzoDaeskiSumi/aion-market.git}   # the public repo (read only, no credentials)
mkdir -p "$STATE"; touch "$STATE/done" "$STATE/log"
exec 9>"$STATE/lock"; flock -n 9 || exit 0
log() { printf '%s %s\n' "$(date -Is)" "$*" >> "$STATE/log"; }

# 1. fetch the inbox (first run: clone); a newer copy of this script takes over from the next run if it passes a syntax check
if [ ! -d "$INBOX/.git" ]; then git clone -q --depth 1 -b pi-inbox "$REPO" "$INBOX" || { log "clone failed"; exit 0; }; fi
git -C "$INBOX" fetch -q --depth 1 origin pi-inbox && git -C "$INBOX" reset -q --hard FETCH_HEAD || { log "fetch failed"; exit 0; }
if [ -f "$INBOX/pi/inbox.sh" ] && ! cmp -s "$INBOX/pi/inbox.sh" "$STATE/inbox.sh" && bash -n "$INBOX/pi/inbox.sh"; then
  install -m 755 "$INBOX/pi/inbox.sh" "$STATE/inbox.sh"; log "runner updated for the next run"
fi

# 2. new patches per target, oldest first (done list keyed by path under inbox/)
newfor() { local d=$1; for p in "$INBOX"/inbox/$d*.patch; do [ -e "$p" ] || continue; n=${p#"$INBOX"/inbox/}; grep -qxF "$n" "$STATE/done" || echo "$p"; done; }
mapfile -t SITE_NEW < <(newfor "")
mapfile -t MAIN_NEW < <(newfor "main/")
[ -z "$MAIN" ] && MAIN_NEW=()
# inbox/*.ping: no patch, just publish a fresh status (Claude reads the voice log this way)
mapfile -t PINGS < <(for p in "$INBOX"/inbox/*.ping; do [ -e "$p" ] || continue; n=${p#"$INBOX"/inbox/}; grep -qxF "$n" "$STATE/done" || echo "$n"; done)
[ ${#SITE_NEW[@]} -eq 0 ] && [ ${#MAIN_NEW[@]} -eq 0 ] && [ ${#PINGS[@]} -eq 0 ] && exit 0
for n in "${PINGS[@]}"; do echo "$n" >> "$STATE/done"; log "ping $n"; done

fallback() {   # the current commit didn't apply: everything but CLAUDE.md as usual, then CLAUDE.md 3-way, else its new lines appended at the end
  local d="$STATE/cur.diff"
  git am --show-current-patch=diff > "$d" 2>/dev/null || return 1
  if ! git apply --3way --exclude=CLAUDE.md "$d" >> "$STATE/log" 2>&1; then git reset -q --hard HEAD; return 1; fi
  if grep -q '^diff --git a/CLAUDE.md b/CLAUDE.md' "$d" && ! git apply --3way --include=CLAUDE.md "$d" >> "$STATE/log" 2>&1; then
    git checkout -q HEAD -- CLAUDE.md
    python3 - "$d" CLAUDE.md <<'PY'
import sys
d, target = sys.argv[1:3]
add, inside = [], False
for l in open(d, encoding='utf-8', errors='replace').read().split('\n'):
    if l.startswith('diff --git '): inside = l.startswith('diff --git a/CLAUDE.md ')
    elif inside and l.startswith('+') and not l.startswith('+++'): add.append(l[1:])
if add:
    with open(target, 'a', encoding='utf-8') as f: f.write('\n' + '\n'.join(add) + '\n')
PY
    log "CLAUDE.md differed here: the commit's new CLAUDE.md lines were appended at its end"
  fi
  local before; before=$(git rev-parse HEAD)
  git add -A && git am --continue >> "$STATE/log" 2>&1
  [ "$(git rev-parse HEAD)" != "$before" ]   # this commit is in, whatever happens to the next ones (the loop looks at them)
}
apply() {   # git am; a commit the repo already has (same subject) is skipped; 0 = applied
  git am -3 "$1" >> "$STATE/log" 2>&1 && return 0
  while [ -d "$(git rev-parse --git-path rebase-apply)" ]; do
    subj=$(git am --show-current-patch=raw 2>/dev/null | git mailinfo /dev/null /dev/null 2>/dev/null | sed -n 's/^Subject: //p')
    git log -1000 --format=%s > "$STATE/subjects" 2>/dev/null   # a file, not a pipe: grep -q + pipefail made the check fail at random (3 Dec)
    if [ -n "$subj" ] && grep -qxF -- "$subj" "$STATE/subjects"; then
      log "already in the repo, skipped: $subj"; git am --skip >> "$STATE/log" 2>&1 || true
    elif fallback; then
      log "applied without a clean 3-way: ${subj:-?}"
    else
      log "does not apply: ${subj:-?}"; git am --abort >> "$STATE/log" 2>&1; git reset -q --hard HEAD; return 1
    fi
  done
  return 0
}
ok=(); bad=(); CHANGED=""
target() {   # repo branch patches...
  local repo=$1 br=$2; shift 2
  [ $# -eq 0 ] && return 0
  cd "$repo" || { bad+=("no-repo:$repo"); return 1; }
  if [ "$(git rev-parse --abbrev-ref HEAD)" != "$br" ] || ! git diff --quiet || ! git diff --cached --quiet; then
    log "$repo not clean or not on $br: nothing applied there"; bad+=("not-clean:$br"); return 1
  fi
  local before; before=$(git rev-parse HEAD)
  for p; do n=${p#"$INBOX"/inbox/}
    if apply "$p"; then ok+=("$n"); log "applied $n"; else bad+=("$n"); fi
    echo "$n" >> "$STATE/done"
  done
  CHANGED=$(git diff --name-only "$before" HEAD)
}
target "$SITE" italia-site "${SITE_NEW[@]}"; SITE_CHANGED=$CHANGED; CHANGED=""
if [ -n "$SITE_CHANGED" ] && cd "$SITE" && [ -f tools/guide_icons.py ]; then   # icons the guides name but the repo doesn't have yet
  python3 tools/guide_icons.py >> "$STATE/log" 2>&1 || log "guide_icons.py reported missing icons"
  if [ -n "$(git status --porcelain img/icone 2>/dev/null)" ]; then git add img/icone && git commit -q -m "Guide icons (from the inbox)" && log "icons committed"; fi
fi
if [ ${#MAIN_NEW[@]} -gt 0 ]; then
  target "$MAIN" main "${MAIN_NEW[@]}"; MAIN_CHANGED=$CHANGED
  if [ -n "$MAIN_CHANGED" ] && [ -n "$AFTER_MAIN" ]; then
    (cd "$MAIN" && CHANGED="$MAIN_CHANGED" bash -c "$AFTER_MAIN") >> "$STATE/log" 2>&1 && log "after-main done" || { log "after-main FAILED"; bad+=("after-main"); }
  fi
fi

# 3. status (site + main: last commits, blob ids of the text files Claude edits, exported files) + publish
status() {   # result, patches, detail
  python3 - "$1" "$2" "$3" "$SITE" "$MAIN" "$STATE/log" "$INBOX/inbox" "${VOICELOG:-$HOME/.aion-voice/voice.log}" > "$STATE/status.json" <<'PY'
import json, sys, datetime, os, re, subprocess
r, p, d, site, main, logf, inbox, voicef = sys.argv[1:9]
def repo(path, keep, expf):
    if not path or not os.path.isdir(path): return None
    run = lambda *a: subprocess.run(['git', '-C', path, *a], capture_output=True, text=True).stdout
    tree = {}
    for l in run('ls-tree', '-r', 'HEAD').splitlines():
        meta, f = l.split('\t', 1)
        if keep(f): tree[f] = meta.split()[2][:10]
    exp = {}
    if os.path.exists(expf):
        for f in open(expf, encoding='utf-8').read().split():
            full = os.path.join(path, f)
            if '..' not in f and os.path.isfile(full) and os.path.getsize(full) < 400000: exp[f] = open(full, encoding='utf-8', errors='replace').read()
    return {'recent': run('log', '-12', '--format=%h %s').splitlines(), 'tree': tree, 'export': exp}
site_keep = lambda f: re.search(r'\.(js|css|html|py|mjs|md|json|txt|yml|sh)$', f) and not f.startswith(('img/', 'media/', 'fonts/', 'lib/'))
main_keep = lambda f: f == 'CLAUDE.md' or (f.startswith(('ita/', 'bot/', 'scripts/discord/')) and re.search(r'\.(js|mjs|py|json|toml|sql|md)$', f))
s = repo(site, site_keep, os.path.join(inbox, 'export.txt')) or {}
m = repo(main, main_keep, os.path.join(inbox, 'main', 'export.txt'))
tail = open(logf, encoding='utf-8', errors='replace').read().splitlines()[-15:]
voice = [re.sub(r'\d{15,}', '#', l) for l in open(voicef, encoding='utf-8', errors='replace').read().splitlines()[-30:]] if os.path.isfile(voicef) else []
print(json.dumps({'time': datetime.datetime.now().astimezone().isoformat(timespec='seconds'), 'result': r, 'patches': p.split(), 'detail': d,
                  'recent': s.get('recent', []), 'tree': s.get('tree', {}), 'export': s.get('export', {}), 'main': m, 'log': tail, 'voice': voice}, ensure_ascii=False, indent=1))
PY
}
if [ ${#bad[@]} -gt 0 ]; then status fail "${ok[*]} ${bad[*]}" "did not apply: ${bad[*]}"; else status ok "${ok[*]}" "applied"; fi
if [ -n "$PUBLISH" ]; then
  cd "$SITE" 2>/dev/null
  STATUS="$STATE/status.json" bash -c "$PUBLISH" >> "$STATE/log" 2>&1 && log "published" || { log "publish failed"; python3 - "$STATE/status.json" <<'PY'
import json, sys
f = sys.argv[1]; s = json.load(open(f)); s['result'] = 'publish failed'; json.dump(s, open(f, 'w'), ensure_ascii=False, indent=1)
PY
  }
fi
