import json
from paint import W,ROOT
R=str(ROOT)+'/'
d=json.load(open(W+'build/atlas.json'))
open(R+'src/shared/storybook/atlas.js','w',newline='\n').write("// Picture positions inside the painted atlases, in pixels: [x, y, width, height]. Written by blender/storybook/write_atlas.py.\nexport default {\n"+",\n".join(f"  {k}: {{ w: {v['w']}, h: {v['h']}, r: {json.dumps(v['r'],separators=(',',':'))} }}" for k,v in d.items())+"\n};\n")
