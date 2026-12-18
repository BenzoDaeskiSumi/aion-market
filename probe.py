import traceback, sys
try:
    # © 2026 BenzoDaeskiSumi — Aion 2 Market. Tutti i diritti riservati / All rights reserved.
    import json, subprocess, urllib.request, time
    API = 'https://aion2.exchange/api'
    def get(p):
        err = None
        for t in range(4):
            try:
                r = urllib.request.Request(API + p, headers={'User-Agent': 'aion-market probe (+https://aion2italia.com)'})
                return json.load(urllib.request.urlopen(r, timeout=60))
            except Exception as e:
                err = e; time.sleep(5)
        raise err
    health = get('/health')
    servers = get('/servers')['servers']
    eu = [s for s in servers if s.get('region') == 'EU' and s.get('has_data')]
    old = json.loads(subprocess.check_output(['git', 'show', 'origin/data:data/catalog.json']))
    oldnames = set(old.keys()) if isinstance(old, dict) else set()
    res, lines, seen_new = {'health': health, 'servers': {}}, [], {}
    for s in eu:
      try:
          sid = s['server_id']; items, off = [], 0
          while True:
              pg = get(f'/items?server={sid}&limit=1000&offset={off}')
              items += pg['items']; off += len(pg['items'])
              if not pg['items'] or off >= pg.get('total', 0): break
          noname = [it for it in items if not it.get('name')]
          new = [it for it in items if it.get('name') and it['name'] not in oldnames]
          res['servers'][s['name'] + ' ' + s['faction']] = {'n': len(items), 'noname': len(noname), 'new': len(new)}
          for it in new + noname:
              k = it.get('name') or f"{it.get('category')} #{it.get('item_key')}"
              d = seen_new.setdefault(k, {'name': it.get('name'), 'key': it.get('item_key'), 'cat': it.get('category'), 'servers': 0, 'listed': 0, 'prices': []})
              d['servers'] += 1
              if it.get('listed') and it.get('price'): d['listed'] += 1; d['prices'].append(int(it['price']))
          if sid == 12305: res['sample'] = items[:2]
      except Exception as e:
        res['servers'][s.get('name','?')] = {'error': repr(e)[:300]}
    res['new'] = sorted(seen_new.values(), key=lambda d: (d['cat'] or '', d['name'] or ''))
    json.dump(res, open('out.json', 'w'), ensure_ascii=False, indent=1)
    for d in res['new']:
        p = sorted(d['prices']); med = p[len(p)//2] if p else 0
        lines.append(f"{d['cat']}\t{d['name'] or '(senza nome) #' + str(d['key'])}\tserver {d['servers']}\tin vendita {d['listed']}\tmediana {med}")
    open('out.txt', 'w').write(f"snapshot {health.get('latest_snapshot_at')}\nold catalog {len(oldnames)}\n" + '\n'.join(lines) + '\n')

except Exception:
    open('out.txt','w').write(traceback.format_exc()); open('out.json','w').write('{}')
