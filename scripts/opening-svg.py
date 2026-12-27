"""Writes the timing in src/assets/library.svg. The drawing itself isn't touched. Run it from the repo's root."""
import re, sys

COLUMNS = [71, 137, 202, 267, 332, 396, 542]  # where each bay ends, out from the door
LEFT, WIDTH = -539.8, 1081.9                  # the drawing's box
def pct(x): return round((x - LEFT) / WIDTH * 100, 1)
def ease(t): t = max(0, min(1, t)); return 1 - (1 - t) ** 2.2

# Ink runs down one bay after another, from the door out.
edges = [-c for c in reversed(COLUMNS)] + COLUMNS
bays = [(edges[i], edges[i + 1], abs(i - len(COLUMNS) + 1)) for i in range(len(edges) - 1)]
N, WAIT, FALL = 14, .1, .4
frames = []
for k in range(N + 1):
    t = k / N
    pts = ['0% -2%']
    for a, b, i in bays:
        y = round(ease((t - i * WAIT) / FALL) * 104 - 2, 1)
        pts += [f'{pct(a)}% {y}%', f'{pct(b)}% {y}%']
    frames.append(f'{round(t * 100, 1)}%{{clip-path:polygon({",".join(pts + ["100% -2%"])})}}')

CSS = '''.lib-lib{--lib-ink:#1d1a17;--lib-paper:#fff;--sp:1}
.lib-pen path{stroke-dasharray:1 1.2;animation:lib-pen calc(.5s*var(--sp)) cubic-bezier(.45,0,.2,1) calc(var(--t)*1.7*var(--sp)) both}@keyframes lib-pen{from{stroke-dashoffset:1.03}to{stroke-dashoffset:0}}
.lib-pen .lib-rev{animation-name:lib-rev}@keyframes lib-rev{from{stroke-dashoffset:-1.03}to{stroke-dashoffset:0}}
.lib-pen .lib-mid{animation-name:lib-mid;animation-duration:calc(.9s*var(--sp))}@keyframes lib-mid{from{stroke-dasharray:0 2;stroke-dashoffset:-.5}to{stroke-dasharray:1 2;stroke-dashoffset:0}}
.lib-art{animation:lib-art calc(.8s*var(--sp)) linear calc(.42s*var(--sp)) both}@keyframes lib-art{%s}
.lib-pane{animation:lib-in calc(.24s*var(--sp)) ease-out calc((.98s + var(--t)*1.1)*var(--sp)) both}@keyframes lib-in{from{opacity:0}}
.lib-name{animation:lib-name calc(.45s*var(--sp)) cubic-bezier(.2,.8,.2,1) calc(.95s*var(--sp)) both}@keyframes lib-name{from{opacity:0;transform:translateY(10px)}}
.lib-sway{transform-box:fill-box;transform-origin:50%% 60%%;animation:lib-sw 5s ease-in-out calc(1.7s*var(--sp)) infinite}@keyframes lib-sw{0%%,100%%{transform:none}30%%{transform:rotate(1.6deg)}75%%{transform:rotate(-1.4deg)}}
@media (prefers-reduced-motion:reduce){.lib-lib *{animation:none!important}}''' % ''.join(frames)

f = 'src/assets/library.svg'
s = open(f).read()
s = re.sub(r'(?s)<style>.*?</style>', lambda _: f'<style>{CSS}</style>', s, count=1)
open(f, 'w').write(s)
print(len(CSS), 'bytes of timing')
