# écrit vr/js/layout.js depuis plan.py
import json, plan as P
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
out = ['// Généré par manoir/gen.py depuis manoir/plan.py (le même plan sert à Blender pour la lumière cuite)']
for k in ['ROOMS', 'PROPS', 'SIZE', 'SLEEP', 'ART', 'LAMPS', 'PROBES', 'COLL', 'SURF', 'GLASS', 'WATER', 'ANCH', 'NOEL', 'RBOX']:
    out.append('export const %s = %s;' % (k, J(getattr(P, k))))
import os
out.append('export const LOCAL_MODELS = %s;' % J(sorted(f[:-4] for f in os.listdir('/home/claude/rubby/vr/assets/models') if f.endswith('.glb') and f != '01_rubby.glb')))
open('/home/claude/rubby/vr/js/layout.js', 'w').write('\n'.join(out) + '\n')
print('ok', len(P.COLL), 'collisions')
