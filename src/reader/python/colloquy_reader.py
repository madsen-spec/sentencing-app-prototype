"""What the app asks of Charge Reader 1.8.1. The reader itself is unchanged; it stands beside this file.

Everything stays in the memory of one worker. No file is written and nothing is sent.
"""

import io
import json
import math

import cv2
import numpy as np
from pa_charge_reader import proof
from pa_charge_reader.commands import doctor
from pa_charge_reader.reader import MAX_PIXELS, InputError, extract, visible_image
from pa_charge_reader.reviewed import apply_review
from PIL import Image
from pyodide.ffi import to_js

PREVIEW = 1700
THUMB = 420


def _data(buffer):
    return buffer.to_bytes() if hasattr(buffer, "to_bytes") else bytes(buffer)


def _plain(value):
    return json.dumps(value, ensure_ascii=False)


def _jpeg(image, quality):
    out = io.BytesIO()
    image.save(out, format="JPEG", quality=quality, subsampling=0)
    return out.getvalue()


def _thumb(image):
    small = image.copy()
    small.thumbnail((THUMB, THUMB), Image.BILINEAR)
    return _jpeg(small.convert("RGB"), 80)


def _open(data):
    """The picture as a person sees it, with the turn that the camera noted already done."""
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > MAX_PIXELS:
            raise InputError("The picture has too many pixels.")
        return visible_image(source).convert("RGB")


def check():
    return _plain(doctor())


def pages(buffer):
    """How many pages a PDF has, before the time to read them is spent."""
    import pypdfium2

    with pypdfium2.PdfDocument(_data(buffer)) as document:
        total = len(document)
        page = document[0]
        try:
            bitmap = page.render(scale=THUMB / max(page.get_size()))
            thumb = _jpeg(bitmap.to_pil().convert("RGB"), 80)
        finally:
            page.close()
    return to_js([total, thumb])


def read(buffer, kind, progress):
    result = extract(_data(buffer), format=kind, progress=lambda page, total: progress(page, total))
    return _plain(result)


def page(buffer, result, number):
    """One original page as the reader sees it, for the check by eye."""
    for _, image in proof._render(_data(buffer), json.loads(result), [int(number)]):
        short = min(image.size)
        if short > PREVIEW:
            ratio = PREVIEW / short
            image = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.LANCZOS)
        return to_js(_jpeg(image, 85))
    raise InputError("No such page.")


def apply(extraction, review):
    return _plain(apply_review(json.loads(extraction), json.loads(review)))


# ---- one photographed page ----


def _order(points):
    """Top left, top right, bottom right, bottom left."""
    points = np.asarray(points, np.float32).reshape(4, 2)
    center = points.mean(0)
    around = points[np.argsort(np.arctan2(points[:, 1] - center[1], points[:, 0] - center[0]))]
    return np.roll(around, -int(np.argmin(around.sum(1))), 0)


def _square(quad):
    """The largest cosine of its four corners. 0 is a right angle."""
    worst = 0
    for i in range(4):
        a, b = quad[i - 1] - quad[i], quad[(i + 1) % 4] - quad[i]
        worst = max(worst, abs(float(a @ b)) / (float(np.linalg.norm(a) * np.linalg.norm(b)) + 1e-6))
    return worst


def _edges(image):
    """The four corners of a sheet that lies on something darker or lighter. None where there is no clear one."""
    width, height = image.size
    ratio = 720 / max(width, height)
    small = np.asarray(image.resize((max(1, round(width * ratio)), max(1, round(height * ratio))), Image.BILINEAR))
    h, w = small.shape[:2]
    gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY)
    # Print on the sheet must not break its outline, so the page is first smoothed over its text.
    flat = cv2.morphologyEx(cv2.GaussianBlur(gray, (5, 5), 0), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    masks = [cv2.threshold(flat, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]]
    for low in (20, 45):
        lines = cv2.Canny(flat, low, low * 3)
        masks.append(cv2.morphologyEx(lines, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)))
    best, score = None, 0
    for mask in masks:
        found, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for contour in sorted(found, key=cv2.contourArea, reverse=True)[:4]:
            hull = cv2.convexHull(contour)
            around = cv2.arcLength(hull, True)
            for slack in (0.02, 0.035, 0.05):
                quad = cv2.approxPolyDP(hull, slack * around, True)
                if len(quad) == 4:
                    break
            else:
                continue
            quad = _order(quad)
            share = cv2.contourArea(quad) / (w * h)
            filled = cv2.contourArea(hull) / max(1.0, cv2.contourArea(quad))
            long = max(np.linalg.norm(quad[0] - quad[1]), np.linalg.norm(quad[1] - quad[2]))
            short = min(np.linalg.norm(quad[0] - quad[1]), np.linalg.norm(quad[1] - quad[2]))
            if share < 0.28 or _square(quad) > 0.42 or not 0.88 < filled < 1.12 or long / max(short, 1) > 2.4:
                continue
            value = share * (1 - _square(quad))
            if value > score:
                best, score = quad, value
    if best is None:
        return None
    result = best / np.array([w, h], np.float32)
    # A sheet lies wholly inside the picture, with something else around it. An edge that runs along the border of
    # the picture can be the edge of a shadow just as well, and a cut there would take a part of the page away.
    if result.min() < 0.012 or result.max() > 0.988 or _print_outside(gray, best):
        return None
    return result


def _print_outside(gray, quad):
    """Whether something that looks like print lies beyond the four corners. Then they are not those of the sheet."""
    ground = cv2.morphologyEx(gray, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32)
    strokes = ((ground - gray) > np.maximum(10, 0.22 * ground)).astype(np.float32)
    mask = np.ones(gray.shape, np.uint8)
    center = quad.mean(0)
    cv2.fillConvexPoly(mask, np.round(center + (quad - center) * 1.03).astype(np.int32), 0)
    size, found = 36, 0
    for top in range(0, gray.shape[0] - size + 1, size // 2):
        for left in range(0, gray.shape[1] - size + 1, size // 2):
            part = slice(top, top + size), slice(left, left + size)
            if mask[part].all() and 0.05 < float(strokes[part].mean()) < 0.6:
                found += 1
    return found >= 3


def _sides(quad):
    """The width and the height of the sheet between four corners, the longer of each pair."""
    side = lambda a, b: float(np.linalg.norm(quad[a] - quad[b]))
    return max(side(0, 1), side(3, 2)), max(side(0, 3), side(1, 2))


def _light(gray):
    """The brightness of the paper across the sheet, without its print."""
    h, w = gray.shape
    ratio = 300 / max(h, w)
    small = cv2.resize(gray, (max(8, round(w * ratio)), max(8, round(h * ratio))), interpolation=cv2.INTER_AREA)
    paper = cv2.medianBlur(cv2.dilate(small, np.ones((9, 9), np.uint8)), 21)
    return paper


def _quality(image, corners):
    """How sharp, how dark and how evenly lit the sheet is, each measured at the same size."""
    gray = np.asarray(image.convert("L"))
    h, w = gray.shape
    quad = np.array([[0, 0], [w, 0], [w, h], [0, h]], np.float32)
    if corners is not None:
        quad = np.asarray(corners, np.float32) * np.array([w, h], np.float32)
    wide, high = _sides(quad)
    short = min(wide, high)
    ratio = 1200 / short
    wide, high = max(8, round(wide * ratio)), max(8, round(high * ratio))
    if corners is None:
        sample = cv2.resize(gray, (wide, high), interpolation=cv2.INTER_AREA)
    else:
        # A little smoothing first, because this way of drawing skips points when it makes a picture smaller.
        soft = cv2.GaussianBlur(gray, (0, 0), 0.45 / ratio) if ratio < 0.9 else gray
        target = np.array([[0, 0], [wide, 0], [wide, high], [0, high]], np.float32)
        sample = cv2.warpPerspective(soft, cv2.getPerspectiveTransform(quad, target), (wide, high))
    sample = cv2.GaussianBlur(sample, (3, 3), 0)
    paper = _light(sample)
    paper = paper[paper.shape[0] // 12 : -(paper.shape[0] // 12), paper.shape[1] // 12 : -(paper.shape[1] // 12)]
    dim, middle, bright = np.percentile(paper, (4, 50, 96))
    # Only tiles with print on them say whether print is sharp. Both directions count: a hand that moved blurs only one.
    size, edges = 100, []
    across, down = (np.abs(cv2.Sobel(sample, cv2.CV_32F, *way)) / 4 for way in ((1, 0), (0, 1)))
    for top in range(0, sample.shape[0] - size + 1, size):
        for left in range(0, sample.shape[1] - size + 1, size):
            part = slice(top, top + size), slice(left, left + size)
            low, high = np.percentile(sample[part], (2, 90))
            if high - low >= max(12, 0.2 * high):
                # The steepest steps of the print, as a share of its own contrast.
                edges.append([float(np.percentile(way[part], 99)) / float(high - low) for way in (across, down)])
    return {
        "short": int(short),
        "paper": round(float(middle), 1),
        "even": round(float(dim) / max(1.0, float(bright)), 3),
        "sharp": round(float(np.percentile(np.array(edges), 75, axis=0).min()), 4) if edges else None,
        "printed": len(edges),
        # A lamp or the light of the phone on the paper: a white spot on a sheet that is not that white elsewhere.
        "burnt": round(float((paper >= 252).mean()), 4) if middle < 240 else 0,
    }


def look(buffer, cut=True):
    """cut: whether the edges are looked for. A page from the scanner of the phone has been cut already."""
    image = _open(_data(buffer))
    corners = _edges(image) if cut else None
    about = {
        "width": image.width,
        "height": image.height,
        "corners": None if corners is None else [[round(float(a), 5), round(float(b), 5)] for a, b in corners],
        "quality": _quality(image, corners),
    }
    return to_js([_plain(about), _thumb(image)])


def fix(buffer, corners, turn, even):
    """The sheet cut out along its corners and laid flat, turned, and lit evenly. Gives a new picture and leaves the photo alone."""
    image = _open(_data(buffer))
    points = json.loads(corners)
    if points:
        size = np.array([image.width, image.height], np.float32)
        quad = np.clip(np.asarray(points, np.float32), 0, 1) * size
        if quad.shape != (4, 2) or cv2.contourArea(quad) < size[0] * size[1] * 0.02 or not cv2.isContourConvex(quad):
            raise InputError("The four corners do not make a page.")
        wide, high = _sides(quad)
        w, h = max(1, math.ceil(wide)), max(1, math.ceil(high))
        target = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], np.float32)
        flat = cv2.warpPerspective(
            np.asarray(image),
            cv2.getPerspectiveTransform(quad, target),
            (w, h),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE,
        )
        image = Image.fromarray(flat)
    if int(turn) % 4:
        image = image.rotate(-90 * (int(turn) % 4), expand=True)
    if even:
        gray = np.asarray(image.convert("L"))
        # _light widens what is bright. Taken back here, so the edge of a shadow stays where it is on the sheet.
        paper = cv2.erode(_light(gray), np.ones((9, 9), np.uint8))
        paper = cv2.resize(paper, (gray.shape[1], gray.shape[0]), interpolation=cv2.INTER_LINEAR)
        paper = np.maximum(cv2.GaussianBlur(paper, (0, 0), max(gray.shape) / 400), 8).astype(np.float32)
        image = Image.fromarray(np.clip(gray.astype(np.float32) * (245 / paper), 0, 255).astype(np.uint8)).convert("RGB")
    about = {"width": image.width, "height": image.height, "quality": _quality(image, None)}
    return to_js([_plain(about), _thumb(image), _jpeg(image, 95)])
