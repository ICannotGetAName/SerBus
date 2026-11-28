"""Makes serbus-film-phone.html: the phone walkthrough from demo_17_30.html, in a form
serbus-film.html can show on top of its 3D city. Run again after demo_17_30.html changes:

    python make_phone_embed.py

Only three things change: the page goes transparent and fills its frame, every scene
except the phone walkthrough is switched off, and it takes its time from the film
(a message carrying `serbusT`, in this page's own seconds) instead of playing by itself.
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent
page = (HERE / "demo_17_30.html").read_text(encoding="utf8")


def swap(old, new):
    global page
    if old not in page:
        raise SystemExit(f"demo_17_30.html no longer contains: {old[:60]!r}")
    page = page.replace(old, new, 1)


swap("</style>", """
/* --- embedded in serbus-film.html --- */
html, body { background: transparent !important; }
body { padding: 0 !important; display: block !important; }
#controls, #s-open, #s-prod, #s-line, #s-map, #s-end { display: none !important; }
#stage { background: transparent !important; }
</style>""")
swap("const w = window.innerWidth - 32, h = window.innerHeight - 76;", "const w = window.innerWidth, h = window.innerHeight;")
swap("const start = () => render(now);", """addEventListener("message", (e) => {
  if (e.data && typeof e.data.serbusT === "number") { now = e.data.serbusT; fit(); render(now); }
});
const start = () => render(now);""")
swap("let now = 0, playing = false, last = 0;", "let now = 34.9, playing = false, last = 0;")

(HERE / "serbus-film-phone.html").write_text("<!-- Made by make_phone_embed.py from demo_17_30.html. Edit that file, not this one. -->\n" + page, encoding="utf8")
print("wrote serbus-film-phone.html")
