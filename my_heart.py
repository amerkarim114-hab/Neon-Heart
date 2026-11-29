import sys
import numpy as np
import matplotlib
if "--save" in sys.argv:
    matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter
from matplotlib.collections import LineCollection
from matplotlib.colors import hsv_to_rgb
from matplotlib.path import Path
rng = np.random.default_rng(5)

# The reel shows the imports and heart_curve. Everything else is rebuilt from the video:
# a pen drawn by a chain of rotating circles (Fourier epicycles) traces the heart, then
# nested copies fade in with a blue to coral gradient, over a purple glow and tiny floating hearts.
BG = "#05000f"

def heart_curve(t):
    x = 16 * np.sin(t) ** 3
    y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    return (x) / 17, (y + 2.5) / 17 - 0.0

N = 480
T = np.linspace(0, 2 * np.pi, N, endpoint=False)
hx, hy = heart_curve(T)
z = hx + 1j * hy
coef = np.fft.fft(z) / N
freqs = np.fft.fftfreq(N, d=1 / N)
order = np.argsort(-np.abs(coef))[:9]          # biggest 9 circles
order = order[np.argsort(-np.abs(coef[order]))]

def pen_chain(frac):
    """Positions of the circle centres and pen tip at time frac (0..1)."""
    t = frac * 2 * np.pi
    pts = [0j]
    for k in order:
        pts.append(pts[-1] + coef[k] * np.exp(1j * freqs[k] * t))
    return np.array(pts)

def trail(frac, n=360):
    ts = np.linspace(0, frac, max(2, int(n * frac)))
    out = []
    for f in ts:
        out.append(pen_chain(f)[-1])
    return np.array(out)

fig = plt.figure(figsize=(6, 6), facecolor=BG)
ax = fig.add_axes([0, 0, 1, 1])
ax.set_facecolor(BG)
ax.set_xlim(-1.3, 1.3)
ax.set_ylim(-1.35, 1.25)
ax.axis("off")

# soft radial glow
gy, gx = np.mgrid[-1.35:1.25:200j, -1.3:1.3:200j]
r = np.sqrt((gx) ** 2 + (gy - 0.05) ** 2)
glow_img = np.clip(1 - r / 1.35, 0, 1) ** 2
rgb = np.zeros((200, 200, 4))
rgb[..., 0], rgb[..., 1], rgb[..., 2] = 0.55, 0.1, 0.8
rgb[..., 3] = glow_img * 0.28
glow_im = ax.imshow(rgb, extent=(-1.3, 1.3, -1.35, 1.25), origin="lower", zorder=0)

# dust
dust = rng.uniform([-1.3, -1.35], [1.3, 1.25], size=(150, 2))
ax.scatter(dust[:, 0], dust[:, 1], s=rng.uniform(0.3, 2.5, 150), c="#c8b4ff", alpha=0.4, linewidths=0, zorder=1)

# little hearts that float up at the end
heart_marker = Path([(0, -1), (-1.2, 0.1), (-0.6, 1), (0, 0.4), (0.6, 1), (1.2, 0.1), (0, -1)],
                    [Path.MOVETO] + [Path.CURVE3, Path.CURVE3] * 3)
nh = 22
hpos = np.column_stack([rng.uniform(-1.2, 1.2, nh), rng.uniform(-1.3, 0.2, nh)])
hspeed = rng.uniform(0.002, 0.006, nh)
hsize = rng.uniform(10, 40, nh)
hcol = [hsv_to_rgb((rng.uniform(0.85, 1.0), 0.6, 1.0)) for _ in range(nh)]
hearts = ax.scatter(hpos[:, 0], hpos[:, 1], s=hsize, marker=heart_marker, c=hcol, alpha=0, linewidths=0, zorder=3)

LAYERS = 22
layer_cols = []
for k in range(LAYERS):
    u = k / (LAYERS - 1)
    layer_cols.append(u)

def layer_lc(k):
    s = 1 - k * 0.04
    x, y = heart_curve(T)
    x, y = x * s, (y - 0.2) * s + 0.2
    pts = np.column_stack([np.append(x, x[0]), np.append(y, y[0])])
    segs = np.stack([pts[:-1], pts[1:]], axis=1)
    return segs

pen_circles = [ax.plot([], [], lw=0.6, color="#ffffff", alpha=0.18, zorder=4)[0] for _ in range(len(order))]
pen_arm, = ax.plot([], [], lw=0.8, color="#ffffff", alpha=0.55, zorder=4)
pen_dot, = ax.plot([], [], "o", ms=5, color="white", zorder=5)
trail_lc = LineCollection([], linewidths=3.4, capstyle="round", zorder=3)
trail_glow = LineCollection([], linewidths=10, alpha=0.2, zorder=2)
ax.add_collection(trail_glow)
ax.add_collection(trail_lc)
layer_lcs = []
for k in range(LAYERS):
    lc = LineCollection(layer_lc(k), linewidths=1.2, alpha=0, zorder=3)
    u = k / (LAYERS - 1)
    # outer: blue/violet, middle: magenta, centre: coral/orange
    stops = np.array([[0.30,0.85,1.0],[0.55,0.45,1.0],[0.78,0.35,0.95],[1.0,0.45,0.55],[1.0,0.6,0.25]])
    xs = np.linspace(0, 1, len(stops))
    col = tuple(np.interp(u, xs, stops[:, i]) for i in range(3))
    lc.set_color(col)
    ax.add_collection(lc)
    layer_lcs.append(lc)

DRAW, BUILD, HOLD = 70, 50, 20
FRAMES = DRAW + BUILD + HOLD

def trail_colors(n):
    u = np.linspace(0, 1, n)
    hue = (0.98 - 0.30 * u) % 1.0          # red -> magenta -> blue-violet
    return hsv_to_rgb(np.column_stack([hue, np.full(n, 0.75), np.full(n, 1.0)]))

def update(f):
    if f < DRAW:
        frac = (f + 1) / DRAW
        pts = trail(frac)
        segs = np.stack([np.column_stack([pts.real, pts.imag])[:-1], np.column_stack([pts.real, pts.imag])[1:]], axis=1)
        trail_lc.set_segments(segs); trail_lc.set_color(trail_colors(len(segs)))
        trail_glow.set_segments(segs); trail_glow.set_color(trail_colors(len(segs)))
        ch = pen_chain(frac)
        for i, c in enumerate(pen_circles):
            rad = abs(ch[i + 1] - ch[i])
            th = np.linspace(0, 2 * np.pi, 60)
            c.set_data(ch[i].real + rad * np.cos(th), ch[i].imag + rad * np.sin(th))
        pen_arm.set_data(ch.real, ch.imag)
        pen_dot.set_data([ch[-1].real], [ch[-1].imag])
    else:
        for c in pen_circles: c.set_data([], [])
        pen_arm.set_data([], []); pen_dot.set_data([], [])
        full = trail(1.0, 480)
        full = np.append(full, full[:1])
        p = np.column_stack([full.real, full.imag])
        segs = np.stack([p[:-1], p[1:]], axis=1)
        trail_lc.set_segments(segs); trail_lc.set_color(trail_colors(len(segs)))
        trail_glow.set_segments(segs); trail_glow.set_color(trail_colors(len(segs)))
        b = (f - DRAW + 1) / BUILD
        for k, lc in enumerate(layer_lcs):
            lc.set_alpha(float(np.clip(b * LAYERS - k, 0, 1)) * 0.95)
        hearts.set_alpha(float(np.clip(b, 0, 1)) * 0.8)
        hp = hpos.copy()
        hp[:, 1] += hspeed * (f - DRAW) * 6
        hearts.set_offsets(hp)
    return []

anim = FuncAnimation(fig, update, frames=FRAMES, interval=40, blit=False)

if "--save" in sys.argv:
    anim.save("heart.gif", writer=PillowWriter(fps=25), savefig_kwargs={"facecolor": BG})
    update(DRAW - 12)
    fig.savefig("heart_drawing.png", facecolor=BG, dpi=110)
    update(FRAMES - 1)
    fig.savefig("heart.png", facecolor=BG, dpi=110)
    print("saved heart.gif, heart.png, heart_drawing.png")
else:
    plt.show()
