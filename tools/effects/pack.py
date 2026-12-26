"""pack exported .efk files into public/fx/effects.json: {name: base64}"""
import base64, glob, json, os, sys
src, out = sys.argv[1], sys.argv[2]
fx = {os.path.basename(f)[:-4]: base64.b64encode(open(f, 'rb').read()).decode() for f in sorted(glob.glob(os.path.join(src, '*.efk')))}
bad = [k for k, v in fx.items() if len(v) < 1200]
if bad: sys.exit('empty exports (use absolute paths): ' + ', '.join(bad))
json.dump(fx, open(out, 'w'), separators=(',', ':'))
print(len(fx), 'effects,', os.path.getsize(out) // 1024, 'KB')
