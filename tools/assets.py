"""Makes the images and the credits of the landing from the catalog of the app.
   python3 tools/assets.py ~/Documents/Progetti/chambr
Only people who died before 2015: the page sells something, so nobody who is alive or died in the last years is on it."""
import html, json, re, sys
from pathlib import Path
from PIL import Image, ImageOps

app, out = Path(sys.argv[1]).expanduser(), Path(__file__).resolve().parent.parent / "assets"
catalog = json.loads((app / "data/catalog.json").read_text())
def died(p):
    m = re.search(r"(\d+)( BC)?$", p["years"])
    return 9999 if p["living"] or not m else -int(m[1]) if m[2] else int(m[1])
people = [p for p in catalog if p["portrait"] and p.get("credit") and died(p) < 2015]
LARGE = "Q319331 Q446490 Q313744 Q5586 Q6527 Q7186 Q313348 Q193871 Q11641 Q4604 Q101638 Q191004 Q237173 Q6512 Q9387".split()  # the ones that the scenes in main.js show
SIDE, COLS = 80, 18

def face(p, w, h):
    im = ImageOps.exif_transpose(Image.open(app / f"data/portraits/{p['id']}.jpg")).convert("L")
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (im.width - w) // 2, min(im.height - h, max(0, round(im.height * .36 - h / 2)))  # the eyes sit about a third from the top
    im = im.crop((x, y, x + w, y + h))
    s = sorted(im.tobytes()); lo, hi = s[int(len(s) * .03)], s[int(len(s) * .97)]  # old photographs are flat
    return im.point(lambda v: round(255 * min(1, max(0, (v - lo) / ((hi - lo) or 1))) ** .9))

rows = -(-len(people) // COLS)
atlas = Image.new("L", (COLS * SIDE, rows * SIDE), 255)
for i, p in enumerate(people): atlas.paste(face(p, SIDE, SIDE), (i % COLS * SIDE, i // COLS * SIDE))
atlas.save(out / "faces.webp", quality=72, method=6)
for p in people:
    if p["id"] in LARGE: face(p, 320, 300).save(out / f"{p['id']}.webp", quality=78, method=6)
(out / "faces.json").write_text(json.dumps({"cols": COLS, "rows": rows, "people": [[p["id"], p["name"]] for p in people]}, ensure_ascii=False, separators=(",", ":")))

# The catalog lost the author of these photos. The names are from their pages on Wikimedia Commons.
AUTHORS = {
    "Alda Merini": "Giuliano Grittini, CC BY-SA 3.0", "Alexandra David-Néel": "Preus museum, CC BY 2.0", "Emmy Noether": "Unknown author, Public domain",
    "Herodotus": "The Metropolitan Museum of Art, CC0", "Joseph Beuys": "Ronald Feldman Fine Arts, CC BY-SA 3.0", "Louise Bourgeois": "© Oliver Mark, CC BY-SA 4.0",
    "Omar Khayyam": "Alireza Javaheri, CC BY 3.0", "Paracelsus": "Wellcome Collection, CC BY 4.0",
}
for p in people: p["credit"] = AUTHORS.get(p["name"], p["credit"])
bare = [p["name"] for p in people if re.match(r"\s*(CC|GFDL)[^,]*$", p["credit"]) or "&lt;" in p["credit"]]
assert not bare, f"no author: {bare}"
plain = lambda s: html.escape(html.unescape(re.sub(r"<[^>]+>", "", s)).strip())
items = "\n".join(f'<li><b>{html.escape(p["name"])}</b> ' + (f'<a href="{html.escape(p["creditUrl"])}" rel="noreferrer">{plain(p["credit"])}</a>' if p.get("creditUrl") else plain(p["credit"])) + "</li>" for p in sorted(people, key=lambda p: p["name"]))
page = out.parent / "credits.html"
page.write_text(re.sub(r"(<!-- list -->).*(<!-- /list -->)", lambda m: f"{m[1]}\n{items}\n{m[2]}", page.read_text(), flags=re.S))
assert set(LARGE) <= {p["id"] for p in people}, set(LARGE) - {p["id"] for p in people}
print(len(people), "faces,", len(catalog), "in the catalog")
