# Regénère js/rubbyai/mind-data.js depuis data.py :  python3 tools/mind/build.py
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__)); import data
out = os.path.join(os.path.dirname(__file__), '../../js/rubbyai/mind-data.js')
open(out, 'w').write("/* phrases d'entraînement du cerveau de Rubby (générées depuis tools/mind/data.py) */\nwindow.RUBBY_MIND_DATA = " + json.dumps(data.D, ensure_ascii=False, separators=(',', ':')) + ";\n")
print(sum(len(v) for v in data.D.values()), 'phrases,', len(data.D), 'intentions')
