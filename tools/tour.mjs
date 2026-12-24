// Pictures along the routes: node tools/tour.mjs out.png "hour=9.5&q=high" 133:3300 147:2100 ... (route:metres), put together in one sheet. VIEW=cockpit for the driver's seat.
import { spawnSync } from 'node:child_process'; import os from 'node:os'; import path from 'node:path';
const [out, query, ...at] = process.argv.slice(2), js = at.map((a) => { const [id, s] = a.split(':'); return `const r=game.world.routes.find(r=>r.id==='${id}'),p=r.path;let c=0,k=0;while(k<p.length/3-4){const d=Math.hypot(p[k*3+3]-p[k*3],p[k*3+5]-p[k*3+2]);if(c+d>${s})break;c+=d;k++;}await game.teleport(p[k*3],p[k*3+2],Math.atan2(p[k*3+9]-p[k*3],p[k*3+11]-p[k*3+2]));${process.env.VIEW ? `game.view='${process.env.VIEW}';` : ''}await new Promise(r=>setTimeout(r,2500));return '${a}'`; });
spawnSync('node', [new URL('./ev.mjs', import.meta.url).pathname, `/?free&mute&${query}`, out, ...js], { stdio: 'inherit', env: { ...process.env, GAP: '600' } });
spawnSync(path.join(os.homedir(), '.cache/sg-bus/venv/bin/python'), ['-c', `
from PIL import Image
n=${at.length}; o='${out}'; im=[Image.open(o.replace('.png',f'_{i}.png')).convert('RGB') for i in range(n)] if n>1 else [Image.open(o).convert('RGB')]
w,h=im[0].size; k=1000/w if w>h else 420/w; a,b=int(w*k),int(h*k); c=2 if w>h else 4; s=Image.new('RGB',(a*c,b*((n+c-1)//c)))
for i,m in enumerate(im): s.paste(m.resize((a,b)),((i%c)*a,(i//c)*b))
s.save(o)`], { stdio: 'inherit' });
