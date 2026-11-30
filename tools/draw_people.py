"""Author the islanders' pixel atlas offline: python3 tools/draw_people.py (Pillow)."""
import json
import math
from pathlib import Path
from typing import NamedTuple

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / "src/assets"
SPEC = json.loads((ASSETS / "people.json").read_text())
INK, BOOT, SOLE = "#292e39", "#443c3d", "#a89577"


class Outfit(NamedTuple):
    coat: str
    shade: str
    trim: str
    jeans: str
    knee: str
    skin: str
    light: str
    hair: str


# Romy's aloha shirt, a net mender, a visitor, a bike courier, a deputy.
OUTFITS = {
    "player": Outfit("#198e9a", "#225e71", "#ffe37c", "#d3b17a", "#f6d8a0", "#b77656", "#ecc09a", "#543334"),
    "dockhand": Outfit("#bc7754", "#935c42", "#f4b979", "#384e53", "#617679", "#985d48", "#d59166", "#403539"),
    "tourist": Outfit("#d75d66", "#9e4655", "#ffdf9a", "#748576", "#aab99c", "#cf9168", "#ffd5a3", "#764c41"),
    "courier": Outfit("#6aae9d", "#397978", "#d9f5cd", "#544461", "#867495", "#ae6b50", "#e7a77b", "#463045"),
    "officer": Outfit("#6888a1", "#405970", "#ffcf6c", "#354151", "#566679", "#ae785d", "#efb990", "#453b35"),
}

# Windup / extension / recovery. Each key is (body lean, body rise, striking
# hand, other hand); hand coordinates are forward, across, height above ground.
KEYS = {
    "punch": [
        (-1, -1, (1, 5, 15), (4, -4, 15)),
        (-2, -2, (-2, 6, 18), (5, -3, 16)),
        (3, 0, (14, 2, 17), (1, -5, 15)),
        (2, -1, (10, 3, 16), (2, -5, 14)),
        (0, 0, (4, 4, 14), (3, -4, 14)),
    ],
    "swing": [
        (-1, 0, (1, 6, 15), (3, -4, 14)),
        (-2, 0, (-3, 6, 20), (4, -3, 15)),
        (-1, 1, (-1, 8, 22), (3, -3, 15)),
        (3, -1, (12, 3, 15), (-2, -5, 13)),
        (2, -2, (8, -5, 11), (-1, -5, 14)),
        (1, -1, (4, 2, 12), (2, -4, 13)),
    ],
    "shoot": [
        (1, -1, (9, 3, 16), (6, 1, 15)),
        (-2, 0, (8, 3, 18), (5, 1, 17)),
        (-1, 0, (5, 4, 17), (4, 1, 16)),
        (1, -1, (8, 3, 16), (5, 1, 15)),
    ],
    "hurt": [
        (-4, 1, (3, 7, 20), (1, -7, 18)),
        (-3, -2, (6, 5, 14), (4, -5, 17)),
        (-1, -1, (3, 4, 12), (3, -4, 14)),
    ],
}


def figure(look, heading, clip, key):
    w, h = SPEC["width"], SPEC["height"]
    im = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(im)
    p = OUTFITS[look]
    angle = heading * math.tau / SPEC["headings"]
    cs, sn = math.cos(angle), math.sin(angle)
    front, side = sn >= -0.05, 1 if cs > 0 else -1
    fall = [0.12, 0.50, 1.05, 1.50][key] if clip == "down" else 0

    def pt(f, s, z):
        if fall:
            f, z = f * math.cos(fall) - z * 0.66 * math.sin(fall), z * math.cos(fall)
        return round(w / 2 + cs*f - sn*s), round(SPEC["footY"] + (sn*f + cs*s)*0.65 - z)

    def blob(at, rx, ry, color):
        x, y = at
        d.ellipse((x-rx, y-ry, x+rx, y+ry), fill=color)

    def stroke(a, b, width, color):
        d.line((a, b), fill=color, width=width)
        r = (width-1)//2
        if r:
            blob(a, r, r, color)
            blob(b, r, r, color)

    gait = clip in ("walk", "run")
    phase = key * math.tau / 8 if gait else 0
    stride = (7 if clip == "run" else 4.8) * math.cos(phase) if gait else 0
    lean = 2.3 if clip == "run" else 0
    rise = round(abs(math.sin(phase)) * (2 if clip == "run" else 1))
    combat = clip in KEYS
    if combat:
        lean, rise, hand, guard = KEYS[clip][key]
    if clip == "down":
        rise = -2

    # Pixel shadow is planted at the contact point, not attached to the raised boot.
    shadow = "#293a4365"
    blob(pt(-4 if fall else 1, 1, 0), 8 if fall else 6, 3, shadow)

    def leg(s):
        swing = -s * stride
        lift = max(0, -s * math.sin(phase)) * (5 if clip == "run" else 3) if gait else 0
        if combat:
            swing = -2.5*s
        hip = pt(0, s*2, 10 + rise)
        knee = pt(swing*0.55 + lift*0.65, s*2.3, 5 + lift + rise/2)
        heel = pt(swing, s*2.7, 1.5 + lift)
        toe = pt(swing+2.5, s*2.7, 0.8 + lift)
        shorts = look in ("player", "tourist")
        stroke(hip, knee, 5, INK)
        stroke(knee, heel, 4, INK)
        stroke(hip, knee, 3, p.jeans)
        stroke(knee, heel, 2, p.skin if shorts else p.jeans)
        d.point(knee, fill=p.knee)
        if look == "player":
            cuff = ((hip[0] + 2*knee[0])//3, (hip[1] + 2*knee[1])//3)
            stroke(hip, cuff, 4, p.jeans)
            d.line((cuff[0]-1, cuff[1], cuff[0]+1, cuff[1]), fill=p.knee)
        stroke(heel, toe, 4, BOOT)
        d.line((toe, (toe[0], toe[1]+1)), fill=SOLE)

    def arm(s):
        shoulder = pt(lean, s*4, 17+rise)
        if combat:
            f, a, z = hand if s == 1 else guard
        elif clip == "down":
            f, a, z = 3-s*2, s*7, 12
        else:
            f, a, z = 1+s*stride, s*4.5, 9.5+rise
            if clip == "run":
                f += 3
                z += 3+s*stride/3
        palm = pt(f, a, z)
        elbow = pt((lean+f)/2-2.5, (s*4+a)/2+s*1.1, (17+rise+z)/2-1.5)
        stroke(shoulder, elbow, 5, INK)
        stroke(elbow, palm, 4, INK)
        stroke(shoulder, elbow, 3, p.coat)
        if look == "player":
            sx, sy = shoulder
            # A second blossom stays visible on the sleeve in profile.
            d.line((sx-1, sy, sx+1, sy), fill="#ff6586")
            d.line((sx, sy-1, sx, sy+1), fill="#ff6586")
            d.point((sx, sy), fill=p.trim)
        stroke(elbow, palm, 2, p.skin)
        blob(palm, 1, 1, p.light)
        if s != 1:
            return
        if clip == "swing":
            df, da, dz = [(2,1,7),(-5,1,6),(-7,1,4),(7,1,-2),(5,-4,0),(4,1,4)][key]
            tip = pt(f+df, a+da, z+dz)
            stroke(palm, tip, 3, INK)
            stroke(pt(f+df*0.35,a+da*0.35,z+dz*0.35), tip, 2, "#dbb27e")
        elif clip == "shoot":
            tip = pt(f+5, a, z+1)
            stroke(palm, tip, 3, INK)
            d.line((pt(f+1,a,z+2), pt(f+5,a,z+2)), fill="#93a8ab")
            if key == 1:
                d.polygon([pt(f+6,a,z+2), pt(f+7,a-2,z+4), pt(f+12,a,z+3),
                           pt(f+7,a+2,z), pt(f+7,a,z-1)], fill="#ffbd63")
                d.line((pt(f+6,a,z+2), pt(f+9,a,z+3)), fill="#fff6cb")

    # Body and face stay upright in the oblique view, even when walking north.
    def torso():
        hx, hy = pt(lean*0.4, 0, 10+rise)
        sx, sy = pt(lean, 0, 18+rise)
        width = 4 if abs(sn) > 0.4 else 3
        poly = [(sx-width,sy),(sx-1,sy-1),(sx+width,sy),(sx+width+1,sy+2),
                (hx+3,hy),(hx+2,hy+1),(hx-3,hy+1),(hx-3,hy-2),(sx-width-1,sy+2)]
        d.polygon(poly, fill=p.coat, outline=INK)
        d.line((sx-width+1,sy+2,hx-2,hy-1), fill=p.shade, width=2)
        d.line((hx-2,hy,hx+2,hy), fill=p.shade)
        if look == "tourist":
            for dx,dy in [(-2,2),(2,4),(-1,6)]:
                d.line((sx+dx,sy+dy,sx+dx+1,sy+dy-1), fill=p.trim)
        elif look == "dockhand":
            d.polygon([(sx-2,sy+2),(sx+2,sy+2),(hx+3,hy),(hx-2,hy)], fill=p.jeans)
            for off in (-2,2):
                d.line((sx+off,sy,sx+off,sy+4),fill=p.knee)
            d.point((sx+1,sy+3),fill=p.trim)
        elif look == "courier":
            d.line((sx+3,sy+1,hx-2,hy-1), fill=INK, width=2)
            d.rectangle((hx-3,hy-3,hx,hy), fill="#d9934c")
        elif look == "officer":
            d.line((hx-2,hy-1,hx+2,hy-1), fill=INK, width=2)
            d.line((sx-width+1,sy+1,sx-2,sy+1), fill=p.jeans)
            if front:
                blob((sx+side,sy+2),1,1,p.trim)
            else:
                d.line((sx-2,sy+2,sx+2,sy+2), fill="#bcc8be")
        elif look == "player":
            # Place the print in shirt coordinates so it folds with the torso.
            def print_at(u, v):
                return round(sx + (hx-sx)*v + u*side), round(sy + (hy-sy)*v)
            if front:
                d.line((print_at(-2, 0), print_at(0, .28)), fill=p.trim)
                d.point(print_at(1, .12), fill=p.trim)
            # Coral hibiscus with a yellow centre and a pair of green leaves.
            for u, v in [(-2, .35), (-3, .48), (-1, .48), (-2, .61)]:
                d.point(print_at(u, v), fill="#ff6586")
            d.point(print_at(-2, .48), fill=p.trim)
            d.line((print_at(0, .69), print_at(2, .47)), fill="#91e277")
            d.point(print_at(1, .47), fill="#91e277")
            d.line((print_at(1, .88), print_at(2, .77)), fill="#ffae55")

    def head():
        x,y = pt(lean+0.4, 0, 22+rise)
        # Hairline, face, near ear, nose and brow are painted at native pixel size.
        blob((x,y), 4, 4, INK)
        blob((x,y), 3, 4, p.hair)
        offset = 0 if abs(cs) < 0.2 else side
        if front or abs(sn) < 0.9:
            fx = x+offset*(1 if front else 2)
            blob((fx,y+1), 2 if not front else 3, 3, p.skin)
            d.line((fx+offset*2,y,fx+offset*2,y+2), fill=p.light)
            if front:
                d.point((fx+offset,y+1),fill=INK)
                if not offset:
                    d.point((fx-2,y+1),fill=INK)
                d.point((fx+offset,y+3),fill=p.skin)
            if offset and abs(sn) < 0.9:
                d.point((fx+offset*3,y+2), fill=p.light)
            d.point((fx-offset*2,y+1),fill=p.light)
        if look == "tourist":
            d.line((x-5,y,x+4,y),fill="#865943")
            d.rectangle((x-4,y-4,x+3,y-2),fill="#f4cc7c")
            d.line((x-4,y-2,x+3,y-2),fill="#a35a47")
            stroke((x-6,y-1),(x+5,y-1),2,"#e4b666")
        elif look == "player":
            part = offset or 1
            blob((x-part, y-2), 3, 3, p.hair)
            d.line((x-part*3, y-2, x-part*3, y+1), fill=p.hair, width=2)
            d.line((x-part, y-4, x+part*2, y-3), fill="#9d6049", width=2)
            d.point((x+part*2, y-2), fill=p.hair)
            d.point((x-part*2, y-3), fill="#77454a")
            if front and not offset:
                d.point((x+1, y+1), fill=INK)
        elif look == "officer":
            cap,light = "#25344b","#63728d"
            d.polygon([(x-4,y-2),(x-5,y-4),(x-2,y-6),(x+2,y-6),
                       (x+5,y-4),(x+3,y-2)],fill=cap)
            d.line((x-2,y-4,x+1,y-4),fill=light)
            d.line((x-3,y-1,x+3,y-1),fill=INK)
            if front or abs(sn) < 0.4:
                d.line((x+offset*2,y-1,x+offset*5,y),fill=cap,width=2)
            if front:
                d.point((x+offset*2,y-3),fill=p.trim)
        elif look == "dockhand":
            blob((x,y-3),4,3,"#b9593d")
            d.line((x-3,y-4,x-1,y-5), fill="#ed9d60")
            d.line((x-4,y-2,x+3,y-2),fill="#8a443a",width=2)
        else:
            # Dark curly bun with a berry-coloured hair tie.
            blob((x-offset*3,y-4),3,3,p.hair)
            d.line((x-offset*3-1,y-3,x-offset*3+1,y-3),fill="#c66b81")
            d.point((x-offset*3-1,y-6),fill="#925d71")

    near_side = 1 if cs >= 0 else -1
    leg(-near_side)
    leg(near_side)
    # When facing the camera the striking arm crosses in front of the shirt.
    top_arm = 1 if combat and sn > 0.5 else near_side
    arm(-top_arm)
    torso()
    if sn < -0.5:
        arm(top_arm)
        head()
    else:
        head()
        arm(top_arm)
    return im


def sheet():
    clips, w, h = SPEC["clips"], SPEC["width"], SPEC["height"]
    looks, headings = SPEC["looks"], SPEC["headings"]
    atlas = Image.new("RGBA", (w*sum(clips.values()), h*len(looks)*headings))
    for row, look in enumerate(looks):
        for heading in range(headings):
            col = 0
            for clip, count in clips.items():
                for key in range(count):
                    frame = figure(look, heading, clip, key)
                    atlas.paste(frame, (col*w, (row*headings+heading)*h))
                    col += 1
    return atlas


if __name__ == "__main__":
    sheet().save(ASSETS / "people.png", optimize=True)
