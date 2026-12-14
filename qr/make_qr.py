"""Zaria Court Academy QR code, in the approved Zaria Court QR style.

Same design as the guest directory QR (November 2026): QR version 6 (41 x 41 modules),
error correction H, navy #0A3254 modules, square finder eyes, 4-module quiet zone,
full-colour Zaria symbol on a cleared 9 x 9 centre pad.

Usage:
    pip install segno
    python make_qr.py https://zariacourtacademy.netlify.app/?src=qr
    python make_qr.py https://zariacourtacademy.netlify.app/?src=reception --name academy-qr-reception

Writes <name>.svg (for print). For a PNG, open the SVG in a browser or run:
    rsvg-convert -w 2450 <name>.svg -o <name>.png

Give every place a QR goes its own ?src= value, so the Sheet shows which ones bring registrations.
"""
import argparse
import os
import re

import segno

NAVY = "#0A3254"
QUIET = 4
PAD = 9          # cleared centre square, in modules
VERSION = 6
HERE = os.path.dirname(os.path.abspath(__file__))
MARK = os.path.join(HERE, "..", "site", "img", "zaria-mark.svg")


def matrix_for(url, mask=None):
    qr = segno.make_qr(url, error="h", version=VERSION, mask=mask, boost_error=False)
    return qr, [list(row) for row in qr.matrix]


def clear_centre(m):
    n = len(m)
    start = (n - PAD) // 2
    for y in range(start, start + PAD):
        for x in range(start, start + PAD):
            m[y][x] = 0
    return start


def modules_path(m):
    """One SVG path for all dark modules, joining runs along each row."""
    parts = []
    for y, row in enumerate(m):
        x = 0
        n = len(row)
        while x < n:
            if row[x]:
                start = x
                while x < n and row[x]:
                    x += 1
                parts.append("M%d %dh%dv1h-%dz" % (start + QUIET, y + QUIET, x - start, x - start))
            else:
                x += 1
    return "".join(parts)


def mark_svg(x, y, height):
    src = open(MARK, encoding="utf-8").read()
    vb = re.search(r'viewBox="([^"]+)"', src).group(1)
    _, _, w, h = [float(v) for v in vb.split()]
    width = height * w / h
    inner = re.sub(r"^.*?<svg[^>]*>", "", src, count=1, flags=re.S)
    inner = re.sub(r"</svg>\s*$", "", inner.strip())
    return '<svg x="%.3f" y="%.3f" width="%.3f" height="%.3f" viewBox="%s">%s</svg>' % (
        x - width / 2, y, width, height, vb, inner)


def build_svg(url, mask=None):
    qr, m = matrix_for(url, mask)
    n = len(m)
    start = clear_centre(m)
    size = n + 2 * QUIET
    centre = QUIET + start + PAD / 2
    logo_h = PAD - 2                     # one module of white around the symbol
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" '
        'shape-rendering="crispEdges">'
        '<title>QR code: %s</title>'
        '<rect width="%d" height="%d" fill="#FFFFFF"/>'
        '<path fill="%s" d="%s"/>'
        '<g shape-rendering="geometricPrecision">%s</g>'
        "</svg>\n"
    ) % (size, size, size * 50, size * 50, url.replace("&", "&amp;"), size, size, NAVY,
         modules_path(m), mark_svg(centre, QUIET + start + 1, logo_h))
    return svg, qr


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("url")
    ap.add_argument("--name", default="zaria-court-academy-qr")
    ap.add_argument("--mask", type=int, default=None, help="0-7; leave out to let segno choose")
    args = ap.parse_args()
    svg, qr = build_svg(args.url, args.mask)
    out = os.path.join(HERE, args.name + ".svg")
    with open(out, "w", encoding="utf-8") as f:
        f.write(svg)
    print("wrote %s  (version %s, error %s, mask %s)" % (out, qr.version, qr.error, qr.mask))


if __name__ == "__main__":
    main()
