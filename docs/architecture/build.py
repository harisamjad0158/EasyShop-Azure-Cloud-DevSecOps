"""Builds the sketchnote (SVG, HTML, GIF), five detailed diagrams and the Draw.io file.

  pip install pillow resvg-py fonttools brotli && npm pack @fontsource/comic-neue
  python3 docs/architecture/build.py <folder with the two .woff2 files of Comic Neue>

Font: Comic Neue, SIL Open Font License 1.1. The icons are drawn here and are not product logos.
"""
import base64, glob, io, os, random, re, sys
import xml.etree.ElementTree as ET
from html import escape as esc
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
IMG = 'docs/images/'
def put(path, text):
    with open(path, 'w', encoding='utf8') as f: f.write(text)

# ---------- Sketchnote ----------
INK, RED, TEAL, ORANGE = '#252b30', '#c9473f', '#50b7b0', '#f28c28'
BL, GR, YE, OR, PI, WH = '#a5d8f3', '#9bdcb0', '#f6cf7f', '#f0a070', '#f4a3a3', '#fffdf6'
rnd = random.Random(7)
j = lambda v, a=.9: round(v + rnd.uniform(-a, a), 1)
def line(points, fill='none', close=False, color=INK, width=2.6):
    """A line that looks drawn by hand: every part bends a little."""
    p = points + ([points[0]] if close else []); d = f'M{j(p[0][0])} {j(p[0][1])}'
    for (a, b), (x, y) in zip(p, p[1:]): d += f'Q{j((a+x)/2, 1.3)} {j((b+y)/2, 1.3)} {j(x)} {j(y)}'
    return f'<path d="{d}{"Z" if close else ""}" fill="{fill}" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'
rect = lambda x, y, w, h, f=WH: line([(x, y), (x+w, y), (x+w, y+h), (x, y+h)], f, True)
circ = lambda x, y, r, f=WH: f'<ellipse cx="{j(x,.4)}" cy="{j(y,.4)}" rx="{j(r,.5)}" ry="{j(r,.5)}" fill="{f}" stroke="{INK}" stroke-width="2.6"/>'
path = lambda d, f='none': f'<path d="{d}" fill="{f}" stroke="{INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
def drum(f): return path('M-20 -16V16C-20 27 20 27 20 16V-16', f) + path('M-20 0C-20 10 20 10 20 0') + f'<ellipse cy="-16" rx="20" ry="8" fill="{WH}" stroke="{INK}" stroke-width="2.6"/>'
tick = lambda: line([(-9, 1), (-2, 9), (11, -9)], width=3.4)
ICON = {
 'code': lambda: rect(-26, -20, 52, 40, BL) + line([(-10, -8), (-18, 0), (-10, 8)]) + line([(10, -8), (18, 0), (10, 8)]) + line([(4, -11), (-4, 11)]),
 'net': lambda: line([(0, -14), (-17, 14)]) + line([(0, -14), (17, 14)]) + line([(-17, 14), (17, 14)]) + circ(0, -15, 8, YE) + circ(-18, 14, 8, BL) + circ(18, 14, 8, GR),
 'cloud': lambda: path('M-18 16C-34 14 -30 -8 -16 -6C-14 -24 12 -24 14 -8C32 -10 32 16 16 16Z', BL),
 'user': lambda: circ(0, -12, 10, YE) + path('M-20 22C-20 -2 20 -2 20 22Z', BL),
 'git': lambda: line([(-11, -14), (-11, 14)]) + path('M-11 6C4 6 12 2 12 -8') + circ(-11, -16, 6, OR) + circ(-11, 16, 6, OR) + circ(13, -11, 6, OR),
 'gear': lambda: ''.join(f'<g transform="rotate({a})">' + line([(0, -17), (0, -25)], width=6) + '</g>' for a in range(0, 360, 45)) + circ(0, 0, 18, PI) + circ(0, 0, 7),
 'box': lambda: line([(0, -23), (22, -11), (22, 13), (0, 24), (-22, 13), (-22, -11)], YE, True) + line([(-22, -11), (0, 1), (22, -11)]) + line([(0, 1), (0, 24)]),
 'test': lambda: path('M-7 -22V-6L-20 18C-22 24 -18 24 -14 24H14C18 24 22 24 20 18L7 -6V-22', GR) + line([(-11, -22), (11, -22)]) + line([(-13, 8), (13, 8)]),
 'api': lambda: rect(-26, -20, 52, 40, GR) + line([(-26, -9), (26, -9)]) + line([(-9, 5), (-2, 12), (11, -3)], width=3.4),
 'lock': lambda: path('M-11 -4V-13C-11 -27 11 -27 11 -13V-4') + rect(-18, -4, 36, 27, YE) + line([(0, 6), (0, 13)], width=4),
 'gauge': lambda: path('M-24 14C-24 -26 24 -26 24 14Z', GR) + line([(0, 12), (11, -7)], width=3.4) + circ(0, 12, 3, INK),
 'shield': lambda: path('M0 -24L21 -16C21 6 14 17 0 24C-14 17 -21 6 -21 -16Z', GR) + tick(),
 'list': lambda: rect(-18, -23, 36, 46) + ''.join(line([(-10, y), (10, y)], color='#52656b') for y in (-12, -3, 6, 15)),
 'ok': lambda: circ(0, 0, 22, YE) + tick(),
 'hash': lambda: rect(-22, -20, 44, 40, BL) + line([(-5, -11), (-8, 11)]) + line([(8, -11), (5, 11)]) + line([(-13, -4), (14, -4)]) + line([(-14, 5), (13, 5)]),
 'sync': lambda: circ(0, 0, 23, OR) + path('M-12 2C-12 -14 8 -15 11 -4M12 -2C12 14 -8 15 -11 4') + line([(11, -13), (12, -3), (3, -4)]) + line([(-11, 13), (-12, 3), (-3, 4)]),
 'pods': lambda: rect(-25, -20, 23, 20, BL) + rect(3, -20, 23, 20, BL) + rect(-11, 3, 23, 20, GR),
 'server': lambda: rect(-23, -22, 46, 20, PI) + rect(-23, 1, 46, 20, PI) + circ(-13, -12, 3, INK) + circ(-13, 11, 3, INK),
 'shop': lambda: rect(-22, -6, 44, 29, BL) + line([(-20, -22), (20, -22), (27, -5), (-27, -5)], OR, True) + rect(-6, 6, 13, 17),
 'db': lambda: drum(GR), 'disk': lambda: drum(BL),
 'graph': lambda: rect(-25, -20, 50, 40, YE) + line([(-17, 10), (-6, -3), (3, 5), (17, -11)], width=3.2),
 'bars': lambda: rect(-25, -20, 50, 40) + rect(-16, 2, 8, 12, BL) + rect(-4, -7, 8, 21, GR) + rect(8, -13, 8, 27, OR),
 'bell': lambda: path('M-20 14C-13 8 -16 -4 -13 -11C-9 -24 9 -24 13 -11C16 -4 13 8 20 14Z', YE) + path('M-6 19C-3 24 3 24 6 19'),
 'chat': lambda: path('M-25 -20H25V11H2L-10 23V11H-25Z', PI) + ''.join(circ(x, -4, 2.5, INK) for x in (-11, 0, 11)),
 'photo': lambda: rect(-25, -14, 50, 34, BL) + rect(-9, -22, 18, 8, BL) + circ(0, 3, 10),
 'same': lambda: rect(-26, -18, 24, 36, GR) + rect(3, -18, 24, 36, GR) + line([(-5, -4), (6, -4)], width=3.4) + line([(-5, 4), (6, 4)], width=3.4),
}
# Row: title, nodes (icon, label), labels of the steps between them. A label that starts with < points to the left.
ROWS = [
 ('Provision', [('code', 'Terraform'), ('net', 'Network, IAM, NAT'), ('cloud', 'GKE, Jenkins VM')], ['apply by hand', 'then create']),
 ('Source\nand CI', [('user', 'Developer'), ('git', 'GitHub'), ('gear', 'Jenkins')], ['push', 'checkout']),
 ('Build\nand test', [('box', 'Docker image'), ('test', 'Unit tests'), ('api', 'Live API tests')], ['lint, types, tests', 'start a copy']),
 ('Quality\nand security', [('lock', 'Gitleaks, first'), ('gauge', 'SonarQube gate'), ('shield', 'Trivy'), ('list', 'SBOM')], ['no secrets', 'gate passed', 'no HIGH']),
 ('Publish', [('ok', 'Approval 1'), ('box', 'Artifact Registry'), ('hash', 'Image digest')], ['push', 'read back']),
 ('GitOps\ndeploy', [('ok', 'Approval 2'), ('sync', 'Argo CD and Git'), ('pods', 'GKE'), ('box', 'Artifact Registry')], ['request sync', 'apply', '<pull digest']),
 ('Customer\nrequest', [('user', 'Authorized user'), ('server', 'Jenkins VM'), ('shop', 'EasyShop'), ('db', 'MongoDB')], ['IAP tunnel', 'HTTP', 'query']),
 ('Monitor\nand notify', [('bars', 'Grafana'), ('graph', 'Prometheus'), ('bell', 'Alertmanager'), ('chat', 'Slack')], ['queries', 'alerts', 'messages']),
 ('Back up\nand restore', [('disk', 'MongoDB disk'), ('photo', 'Snapshot'), ('disk', 'Temporary disk'), ('same', 'Same counts')], ['snapshot', 'restore test', 'compare']),
]
def text(x, y, s, size, bold=0, fill=INK, anchor='middle'):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{700 if bold else 400}" text-anchor="{anchor}" fill="{fill}">{esc(s)}</text>'
def sketch():
    o, moves, tops = [], [], []
    for _ in range(420): o.append(f'<circle cx="{rnd.randrange(1080)}" cy="{rnd.randrange(1350)}" r="{rnd.choice([.6,.9,1.3])}" fill="#9d927e" opacity=".{rnd.choice([18,28,38])}"/>')
    for dx, c in ((5, TEAL), (0, INK)): o.append(text(540+dx, 66+dx, 'EasyShop: GCP Cloud DevSecOps', 54, 1, c))
    o.append(text(540, 104, 'From a commit to a monitored release on a private platform', 24))
    def step(points, label, n, at):
        o.append(f'<path d="M{" L".join(f"{x} {y}" for x, y in points)}" fill="none" stroke="#8a949a" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>')
        (a, b), (x, y) = points[-2:]; dx, dy = (x > a) - (x < a), (y > b) - (y < b)
        o.append(line([(x-9*dx-7*dy, y-9*dy-7*dx), (x, y), (x-9*dx+7*dy, y-9*dy+7*dx)], color='#6d787e', width=3))
        tops.append(f'<circle cx="{at[0]}" cy="{at[1]}" r="12" fill="{RED}"/>' + text(at[0], at[1]+5.5, str(n), 16, 1, 'white')); o.append(text(at[0], at[1]-18, label, 17))
        moves.append(points)
    def node(x, y, icon, label): o.append(f'<g transform="translate({x} {y})">{ICON[icon]()}</g>' + text(x, y+46, label, 20, 1))
    y = 124
    for i, (title, nodes, steps) in enumerate(ROWS):
        h = 208 if i == 7 else 108
        o.append(f'<rect x="222" y="{y}" width="824" height="{h}" rx="12" fill="#e4f1f7" stroke="#8fbfd2" stroke-width="2"/>')
        o.append(text(36, y+30, f'{i+1:02}', 23, 1, RED, 'start') + ''.join(text(36, y+58+26*k, t, 24, 1, INK, 'start') for k, t in enumerate(title.split('\n'))))
        xs, my = ([330, 634, 938] if len(nodes) == 3 else [306, 526, 746, 966]), y+50
        for (icon, label), x in zip(nodes, xs): node(x, my, icon, label)
        for k, label in enumerate(steps):
            p = [(xs[k]+36, my), (xs[k+1]-36, my)]
            step(p[::-1] if label[0] == '<' else p, label.lstrip('<'), k+1, ((xs[k]+xs[k+1])//2, my))
        if i == 7:
            low = y+148; node(306, low, 'shop', 'Shop, GKE, data'); node(966, low, 'gear', 'Jenkins')
            step([(342, low), (526, low), (526, my+56)], 'metrics', 4, (430, low)); step([(930, low), (746, low), (746, my+56)], 'result of each run', 5, (842, low))
        y += h+10
    o.append(text(540, 1332, 'Logical workflows, not network routes. No public endpoint. Secret Manager supplies the passwords as files.', 19, 0, '#52656b'))
    return ''.join(o), moves, ''.join(tops)
def fonts(folder, chars):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    css, ttf = '', []
    for w in (400, 700):
        f = TTFont(glob.glob(f'{folder}/**/comic-neue-latin-{w}-normal.woff2', recursive=True)[0]); s = subset.Subsetter(); s.populate(text=chars); s.subset(f)
        b = io.BytesIO(); f.flavor = 'woff2'; f.save(b); css += f'@font-face{{font-family:Sketch;font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()})}}'
        f.flavor = None; ttf.append(f'/tmp/sketch-{w}.ttf'); f.save(ttf[-1])
    return css, ttf
def sketchnote(folder):
    import resvg_py
    from PIL import Image, ImageDraw
    body, moves, tops = sketch(); css, ttf = fonts(folder, ''.join(re.findall(r'>([^<]+)<', body+tops)) + '&')
    family = TTName(ttf[0]); label = 'Nine logical workflows of EasyShop, from provisioning to backup'
    head = lambda extra='': f'<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-label="{label}" font-family="Sketch, {family}, cursive"><style>{css}</style><rect width="1080" height="1350" fill="#faf6e9"/>{body}{extra}{tops}</svg>'
    put(IMG+'architecture-sketchnote.svg', head())
    phase = lambda k, m: (k*.37 % 1 + m/2) % 1
    dots = ''.join(f'<circle class="dot" r="6" fill="{ORANGE}" stroke="{INK}" stroke-width="1.2"><animateMotion dur="4s" begin="-{phase(k,m)*4:.2f}s" repeatCount="indefinite" path="M{" L".join(f"{x} {y}" for x, y in p)}"/></circle>' for k, p in enumerate(moves) for m in (0, 1))
    put('docs/architecture/architecture-animated.html', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>EasyShop animated architecture</title><style>body{margin:0;background:#faf6e9}svg{display:block;width:min(100%,1080px);height:auto;margin:auto}@media(prefers-reduced-motion:reduce){.dot{display:none}}</style>' + head(dots) + '</html>\n')
    png = resvg_py.svg_to_bytes(svg_string=head().replace('Sketch, ', ''), font_files=ttf, skip_system_fonts=True)
    base = Image.open(io.BytesIO(bytes(png))).convert('RGB'); big = Image.new('RGBA', (64, 64)); ImageDraw.Draw(big).ellipse((8, 8, 56, 56), ORANGE, INK, 5); dot = big.resize((16, 16), Image.LANCZOS)
    def where(p, t):
        parts = [abs(c-a)+abs(d-b) for (a, b), (c, d) in zip(p, p[1:])]; left = t*sum(parts)
        for (a, b), (c, d), n in zip(p, p[1:], parts):
            if left <= n: return a+(c-a)*left/n, b+(d-b)*left/n
            left -= n
        return p[-1]
    spots = [tuple(map(int, c)) for c in re.findall(r'cx="(\d+)" cy="(\d+)" r="12"', tops)]; disc = Image.new('L', (104, 104)); ImageDraw.Draw(disc).ellipse((4, 4, 99, 99), 255); disc = disc.resize((26, 26), Image.LANCZOS)
    frames = []
    for i in range(50): # 50 frames of 80 ms are four seconds
        f = base.copy()
        for k, p in enumerate(moves):
            for m in (0, 1): x, y = where(p, (i/50+phase(k, m)) % 1); f.paste(dot, (round(x)-8, round(y)-8), dot)
        for x, y in spots: f.paste(base.crop((x-13, y-13, x+13, y+13)), (x-13, y-13), disc)
        frames.append(f)
    pal = frames[0].quantize(64, dither=Image.Dither.NONE); frames = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    frames[0].save(IMG+'architecture-animated.gif', save_all=True, append_images=frames[1:], duration=80, loop=0, optimize=True, disposal=1)
def TTName(path):
    from fontTools.ttLib import TTFont
    return TTFont(path)['name'].getBestFamilyName()

# ---------- Detailed diagrams ----------
B, T, G, A, R = '#1d6fb8', '#0d9488', '#64748b', '#b45309', '#be185d' # blue, teal, gray, amber, rose
CSS = '.bg{fill:#fff}.zone{fill:#f8fafc;stroke-width:1.5}.box{fill:#fff;stroke:#94a3b8;stroke-width:1.2}.h{fill:#0f2a47;font-size:17px;font-weight:600}.s{fill:#475569;font-size:14px}.z{font-size:16px;font-weight:600}.f{fill:none;stroke-width:2;marker-end:url(#a)}.c text{text-anchor:middle}.n{fill:#0f2a47}.k{fill:#fff;font-size:14px;font-weight:700;text-anchor:middle}'
def legend(items, y):
    o, x = '', 30
    for c, t in items:
        dash = ' stroke-dasharray="6 5"' if c[-1] == '-' else ''; c = c.rstrip('-')
        o += f'<path d="M{x} {y-5}h34" stroke="{c}" stroke-width="3"{dash}/><text class="s" x="{x+42}" y="{y}">{esc(t)}</text>'; x += 66+len(t)*7.4
    return o
def diagram(name, title, sub, h, zones, boxes, flows, keys):
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1490 {h}" role="img" aria-label="{esc(title)}" font-family="Segoe UI, Helvetica, Arial, sans-serif">',
     f'<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker><style>{CSS}</style></defs>',
     f'<rect class="bg" width="1490" height="{h}"/><text x="30" y="44" class="h" style="font-size:24px">{esc(title)}</text><text x="30" y="68" class="s">{esc(sub)}</text>']
    for x, y, w, q, c, t in zones: o.append(f'<rect class="zone" x="{x}" y="{y}" width="{w}" height="{q}" rx="8" stroke="{c}"/><text x="{x+16}" y="{y+26}" class="z" fill="{c}">{esc(t)}</text>')
    o.append('<g class="c">')
    for x, y, w, t, s, *c in boxes:
        style = f' style="stroke:{c[0].rstrip("-")}{";stroke-dasharray:6 5" if c[0][-1] == "-" else ""}"' if c else ''
        o.append(f'<rect class="box" x="{x}" y="{y}" width="{w}" height="70" rx="6"{style}/><text class="h" x="{x+w//2}" y="{y+30}">{esc(t)}</text><text class="s" x="{x+w//2}" y="{y+52}">{esc(s)}</text>')
    o.append('</g>')
    for i, (c, d, at) in enumerate(flows, 1):
        dash = ' stroke-dasharray="6 5"' if c[-1] == '-' else ''
        o.append(f'<path class="f" stroke="{c.rstrip("-")}" d="{d}"{dash}/><circle class="n" cx="{at[0]}" cy="{at[1]}" r="12"/><text class="k" x="{at[0]}" y="{at[1]+5}">{i}</text>')
    put(IMG+name+'.svg', '\n'.join(o)+'\n'+legend(keys, h-16)+'\n</svg>\n')
def detailed():
    diagram('gcp-infrastructure', 'Infrastructure as code', 'Two Terraform roots. An arrow means: is used by.', 590,
     [(30, 90, 320, 440, G, 'Root 1: bootstrap, local state'), (390, 90, 1070, 440, B, 'Root 2: environments/dev, state in the bucket')],
     [(50, 140, 280, 'Project', 'no default network'), (50, 270, 280, 'Google APIs', '13 services'), (50, 400, 280, 'State bucket', 'versions, no public access'),
      (410, 140, 230, 'VPC and subnet', 'ranges for pods, services'), (675, 140, 230, 'Cloud NAT', 'outgoing traffic only'), (940, 140, 230, 'Firewall', 'SSH, metrics, portals'), (1205, 140, 235, 'IAP and OS Login', 'one operator'),
      (410, 270, 230, 'GKE cluster', 'zonal, private nodes'), (675, 270, 230, 'Node pool', 'one e2-standard-4'), (940, 270, 230, 'Jenkins VM', 'e2-standard-4, 60 GB'), (1205, 270, 235, 'Service accounts', 'nodes, Jenkins'),
      (410, 400, 230, 'Secret Manager', 'five secrets, no values'), (675, 400, 230, 'Artifact Registry', 'tags cannot change'), (940, 400, 230, 'Snapshot schedule', 'daily, seven days'), (1205, 400, 235, 'Budget alert', 'mail only, no limit')],
     [(G, 'M190 210V268', (190, 238)), (G, 'M190 340V398', (190, 368)), (B, 'M330 435H388', (358, 435)), (B, 'M640 175H673', (656, 156)), (B, 'M525 210V268', (525, 238)), (B, 'M640 305H673', (656, 286)), (T, 'M525 340V398', (525, 368)), (B, 'M1055 210V268', (1055, 238)), (T, 'M1205 305H1172', (1188, 286)), (T, 'M1322 210V228H1110V268', (1220, 228))],
     [(G, 'bootstrap, run once'), (B, 'network, compute, state'), (T, 'identity and access')])
    diagram('gcp-kubernetes', 'Kubernetes workloads', 'One zonal cluster, one node. The shop and the database run without root and with a read-only file system.', 850,
     [(20, 90, 1450, 590, G, 'GKE cluster easyshop, private nodes'), (40, 130, 960, 530, T, 'Namespace easyshop-gcp: Pod Security "restricted", traffic closed by default, quota of 8 pods'), (1020, 130, 430, 230, B, 'Namespace argocd'), (1020, 380, 430, 280, G, 'Namespace monitoring')],
     [(60, 180, 250, 'Service app', 'ClusterIP, port 3000'), (370, 180, 270, 'Deployment app', '2 pods, one replaced at a time'), (710, 180, 270, 'StatefulSet mongodb', '1 pod, headless Service :27017'),
      (60, 300, 250, 'PodDisruptionBudget', 'one shop pod stays'), (370, 300, 270, 'HorizontalPodAutoscaler', '2 to 3 pods, 600m CPU'), (710, 300, 270, 'Claim data-mongodb-0', '10 GB, one writer'),
      (60, 420, 250, 'CronJob retention', '03:30 UTC, not deployed yet', A+'-'), (370, 420, 270, 'Job migration', 'imports the catalogue'), (710, 420, 270, 'Class easyshop-retain', 'disk survives its claim'),
      (60, 540, 250, 'ServiceAccounts', 'app, mongodb, no API token'), (370, 540, 270, 'ConfigMaps', 'launcher, mongodb-init'), (710, 540, 270, 'SecretProviderClass', 'app, mongodb'),
      (1040, 180, 190, 'Argo CD', 'manual sync'), (1245, 180, 190, 'Role jenkins-sync', 'two applications'), (1040, 270, 395, 'Eight applications', 'four for the shop, four for monitoring'),
      (1040, 430, 190, 'Prometheus', '7 days, 10 GB'), (1245, 430, 190, 'Alertmanager', 'sends to Slack'), (1040, 520, 190, 'Grafana', 'dashboard from Git'), (1245, 520, 190, 'Exporters', 'HTTP, MongoDB, node'),
      (60, 710, 250, 'Artifact Registry', 'images by digest'), (710, 710, 270, 'Secret Manager', 'Workload Identity')],
     [(B, 'M310 215H368', (338, 215)), (B, 'M505 300V252', (505, 278)), (T, 'M640 215H708', (672, 215)), (T, 'M845 250V298', (845, 273)), (T, 'M845 370V418', (845, 393)), (T, 'M640 455H685V235H708', (685, 340)), (G, 'M185 710V682', (215, 696)), (G, 'M845 710V612', (845, 640))],
     [(B, 'requests and scaling'), (T, 'data'), (G, 'images and secrets from Google Cloud'), (A+'-', 'in Git, not deployed yet')])
    diagram('gcp-data-flow', 'Application and data flow', 'The browser never talks to MongoDB. Prices, totals and stock come from the server.', 640,
     [(290, 90, 660, 480, T, 'Shop pod: Next.js 16 on Node.js 24'), (1010, 90, 450, 300, B, 'MongoDB 8.0, replica set with one member'), (1010, 420, 450, 150, A, 'Outside services, not connected on Google Cloud')],
     [(30, 250, 200, 'Customer', 'browser, private tunnel'),
      (320, 140, 270, 'Pages', 'server rendering, CSP nonce'), (650, 140, 270, 'Catalogue', 'search, filters, suggestions'), (320, 250, 270, 'API routes', 'origin and input checks'), (650, 250, 270, 'Cart and orders', 'prices, stock, no double orders'),
      (320, 360, 270, 'Session', 'signed cookie, 30 days'), (650, 360, 270, 'Privacy functions', 'export, deletion, not live yet', A+'-'), (320, 470, 270, 'Metrics', 'port 9464, Prometheus only'), (650, 470, 270, 'Secret files', 'signing key, database address'),
      (1030, 140, 200, 'products', '516, with stock'), (1240, 140, 200, 'carts', 'one for each account'), (1030, 270, 200, 'users', 'bcrypt hash, wishlist'), (1240, 270, 200, 'orders', 'items, address, state'),
      (1030, 475, 200, 'Google sign-in', 'local stand-in tested', A+'-'), (1240, 475, 200, 'PayPal', 'local stand-in tested', A+'-')],
     [(B, 'M230 270H260V175H318', (260, 215)), (B, 'M230 295H318', (274, 295)), (T, 'M590 285H648', (619, 285)), (T, 'M455 320V358', (485, 339)), (T, 'M590 175H648', (619, 175)), (T, 'M920 175H1008', (965, 175)), (T, 'M920 285H1008', (965, 285)), (A+'-', 'M950 505H1008', (979, 484))],
     [(B, 'HTTP through the tunnel'), (T, 'inside the pod, and MongoDB protocol with login'), (A+'-', 'not live on Google Cloud')])
    diagram('gcp-access', 'Service access', 'Two ways in, both with Google login and IAM. The browser only opens addresses on 127.0.0.1.', 590,
     [(30, 90, 290, 440, G, 'Operator or Cloud Shell'), (380, 90, 290, 440, A, 'Google identity check'), (730, 90, 290, 440, B, 'Jenkins VM'), (1080, 90, 380, 440, T, 'GKE cluster')],
     [(50, 140, 250, 'Browser', '127.0.0.1, fixed ports'), (50, 420, 250, 'kubectl, gcloud', 'short-lived token'), (400, 140, 250, 'Identity-Aware Proxy', 'tunnel role, SSH only'), (400, 420, 250, 'GKE DNS endpoint', 'TLS, IAM at each request'),
      (750, 140, 250, 'SSH, port 22', 'OS Login, forwards the ports'), (750, 240, 250, 'Jenkins :8080', 'local port 8080'), (750, 330, 250, 'SonarQube :9000', 'local port 9000'),
      (1100, 140, 165, 'Shop', 'local port 3400'), (1275, 140, 165, 'Argo CD', 'local port 8443'), (1100, 240, 165, 'Grafana', 'local port 3000'), (1275, 240, 165, 'Prometheus', 'local port 9090'), (1100, 330, 340, 'Alertmanager', 'local port 9093'), (1100, 420, 340, 'Kubernetes API', 'IP endpoint is off')],
     [(A, 'M300 175H398', (350, 175)), (A, 'M650 175H748', (700, 175)), (B, 'M1000 175H1078', (1040, 175)), (B, 'M875 210V238', (905, 224)), (A, 'M300 455H398', (350, 455)), (T, 'M650 455H1098', (875, 455))],
     [(A, 'checked by Google'), (B, 'SSH tunnel'), (T, 'Kubernetes API over HTTPS')])
    diagram('gcp-backup', 'Backup and recovery', 'The restore test reads a copy. It never touches the live database.', 560,
     [(30, 340, 1430, 160, G, 'Everything else can be built again')],
     [(30, 190, 250, 'MongoDB disk', '10 GB, encrypted'), (390, 110, 290, 'Daily snapshot', '02:00 UTC, kept for 7 days'), (390, 240, 290, 'Snapshot by hand', 'kept until you delete it'), (790, 240, 290, 'Temporary disk and pod', 'read-only copy, deleted after'), (1190, 240, 270, 'Compare', 'counts equal on 27 December'), (790, 110, 290, 'Replace the live disk', 'by hand, not rehearsed', A+'-'),
      (50, 390, 330, 'Git', 'Terraform, manifests, dashboards'), (400, 390, 330, 'State bucket', 'older versions are kept'), (750, 390, 330, 'Artifact Registry', 'tagged images are never deleted'), (1100, 390, 340, 'Catalogue file', '516 products, imported by a job')],
     [(B, 'M280 215H335V145H388', (335, 180)), (B, 'M280 235H335V275H388', (335, 262)), (T, 'M680 275H788', (735, 275)), (T, 'M1080 275H1188', (1135, 275)), (A+'-', 'M680 145H788', (735, 145))],
     [(B, 'backup'), (T, 'tested restore'), (A+'-', 'described, not tested')])

# ---------- Draw.io: one page for each SVG ----------
PAGES = ['gcp-architecture', 'gcp-infrastructure', 'gcp-network', 'gcp-access', 'gcp-pipeline', 'gcp-gitops', 'gcp-kubernetes', 'gcp-data-flow', 'gcp-monitoring', 'gcp-backup']
def drawio():
    out = ['<mxfile host="app.diagrams.net">']
    for name in PAGES:
        raw = open(IMG+name+'.svg', encoding='utf8').read(); root = ET.fromstring(raw); W, H = root.get('viewBox').split()[2:]
        css = dict(re.findall(r'\.(\w)\{stroke:(#\w+)\}', raw)); flat = [e for e in root.iter() if 'defs' not in e.tag]; cells = []
        tag = lambda e: e.tag.split('}')[-1]; num = lambda e, k: float(e.get(k, 0))
        def cell(val, style, x, y, w, h): cells.append(f'<mxCell id="{len(cells)+2}" value="{esc(val)}" style="{style}" vertex="1" parent="1"><mxGeometry x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" as="geometry"/></mxCell>')
        top = []
        for i, e in enumerate(flat):
            c, style = (e.get('class') or '').split(), e.get('style') or ''; stroke = (re.search(r'stroke:(#\w+)', style) or [0, e.get('stroke')])[1]; dash = 'dashed=1;' if 'dasharray' in style or e.get('stroke-dasharray') else ''
            if tag(e) == 'rect' and 'zone' in c:
                t = flat[i+1]; cell(t.text, f'rounded=1;arcSize=2;html=1;fillColor=#f8fafc;strokeColor={stroke};fontColor={t.get("fill")};fontSize=16;fontStyle=1;align=left;verticalAlign=top;spacingLeft=10;spacingTop=4;', num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height'))
            elif tag(e) == 'rect' and 'box' in c:
                cell(f'<b>{esc(flat[i+1].text)}</b><br><font color="#475569" style="font-size:12px">{esc(flat[i+2].text)}</font>', f'rounded=1;arcSize=8;html=1;whiteSpace=wrap;fillColor=#ffffff;strokeColor={stroke or "#94a3b8"};fontColor=#0f2a47;fontSize=14;{dash}', num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height'))
            elif tag(e) == 'path' and 'f' in c:
                color = stroke or css.get((c+[''])[1], B); p, x, y = [], 0, 0
                for o, a, b in re.findall(r'([MHV])([\d.]+)(?: ([\d.]+))?', e.get('d')):
                    x, y = (a, b) if o == 'M' else (a, y) if o == 'H' else (x, a); p.append((x, y))
                pt = lambda q, s='': f'<mxPoint x="{q[0]}" y="{q[1]}"{s}/>'
                cells.append(f'<mxCell id="{len(cells)+2}" style="html=1;rounded=0;endArrow=block;endFill=1;strokeWidth=2;strokeColor={color};{dash}" edge="1" parent="1"><mxGeometry relative="1" as="geometry">' + pt(p[0], ' as="sourcePoint"') + pt(p[-1], ' as="targetPoint"') + ('<Array as="points">' + ''.join(map(pt, p[1:-1])) + '</Array>' if p[2:] else '') + '</mxGeometry></mxCell>')
            elif tag(e) == 'path' and (e.get('d') or '').endswith('h34'):
                x, y = re.findall(r'[\d.]+', e.get('d'))[:2]; cells.append(f'<mxCell id="{len(cells)+2}" style="html=1;endArrow=none;strokeWidth=3;strokeColor={stroke};{dash}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="{x}" y="{y}" as="sourcePoint"/><mxPoint x="{float(x)+34:g}" y="{y}" as="targetPoint"/></mxGeometry></mxCell>')
                cell(flat[i+1].text, 'text;html=1;fontColor=#475569;fontSize=12;align=left;verticalAlign=middle;', float(x)+40, float(y)-10, 330, 20)
            elif tag(e) == 'circle': top.append((flat[i+1].text, num(e, 'cx'), num(e, 'cy')))
            elif tag(e) == 'text' and e.get('x') == '30' and num(e, 'y') < 80:
                big = num(e, 'y') < 50; cell(e.text, f'text;html=1;fontColor={"#0f2a47" if big else "#475569"};fontSize={24 if big else 14};fontStyle={int(big)};align=left;verticalAlign=middle;', 30, num(e, 'y')-24 if big else 54, 1300, 32 if big else 20)
        for t, x, y in top: cell(t, 'ellipse;html=1;fillColor=#0f2a47;strokeColor=none;fontColor=#ffffff;fontSize=13;fontStyle=1;', x-12, y-12, 24, 24)
        out.append(f'<diagram id="{name}" name="{esc(root.get("aria-label") or "EasyShop on Google Cloud")}"><mxGraphModel dx="1490" dy="{H}" grid="1" gridSize="10" page="1" pageWidth="{W}" pageHeight="{H}" background="#ffffff" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>\n' + '\n'.join(cells) + '\n</root></mxGraphModel></diagram>')
    put('docs/architecture/easyshop-gcp.drawio', '\n'.join(out) + '\n</mxfile>\n')

if __name__ == '__main__':
    detailed(); drawio()
    if len(sys.argv) > 1: sketchnote(sys.argv[1])
