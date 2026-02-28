"""Nano Banana JSON → SVG / PNG renderer (pure Python, no external tools)."""

from __future__ import annotations

import io
import math
import xml.etree.ElementTree as ET
from typing import Any

from sage.models import NanoBananaEdge, NanoBananaNode, NanoBananaSchema

# ---------------------------------------------------------------------------
# Theme palette
# ---------------------------------------------------------------------------

_DARK_BG = "#0f172a"
_DEFAULT_COLORS = [
    "#38bdf8",  # sky-400
    "#818cf8",  # indigo-400
    "#a78bfa",  # violet-400
    "#f472b6",  # pink-400
    "#fb923c",  # orange-400
    "#34d399",  # emerald-400
    "#facc15",  # yellow-400
    "#22d3ee",  # cyan-400
]
_EDGE_COLOR = "#64748b"
_TEXT_COLOR = "#f8fafc"
_FONT = "system-ui, -apple-system, sans-serif"

# Layout constants
_NODE_W = 180
_NODE_H = 60
_COLS = 4
_PAD_X = 60
_PAD_Y = 80
_MARGIN = 40


# ---------------------------------------------------------------------------
# Layout helpers
# ---------------------------------------------------------------------------


def _grid_layout(
    nodes: list[NanoBananaNode],
) -> dict[str, tuple[float, float]]:
    """Simple grid layout returning centre coordinates per node id."""
    positions: dict[str, tuple[float, float]] = {}
    for idx, node in enumerate(nodes):
        col = idx % _COLS
        row = idx // _COLS
        cx = _MARGIN + col * (_NODE_W + _PAD_X) + _NODE_W / 2
        cy = _MARGIN + row * (_NODE_H + _PAD_Y) + _NODE_H / 2
        positions[node.id] = (cx, cy)
    return positions


def _canvas_size(positions: dict[str, tuple[float, float]]) -> tuple[int, int]:
    if not positions:
        return 400, 300
    max_x = max(x for x, _ in positions.values()) + _NODE_W / 2 + _MARGIN
    max_y = max(y for _, y in positions.values()) + _NODE_H / 2 + _MARGIN
    return int(max_x), int(max_y)


# ---------------------------------------------------------------------------
# Shape renderers (append SVG elements to parent)
# ---------------------------------------------------------------------------


def _draw_rect(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    rx = 8
    ET.SubElement(
        parent,
        "rect",
        x=str(cx - _NODE_W / 2),
        y=str(cy - _NODE_H / 2),
        width=str(_NODE_W),
        height=str(_NODE_H),
        rx=str(rx),
        fill=fill,
        opacity="0.85",
    )
    _draw_label(parent, cx, cy, label)


def _draw_circle(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    r = max(_NODE_W, _NODE_H) / 2.2
    ET.SubElement(parent, "circle", cx=str(cx), cy=str(cy), r=str(r), fill=fill, opacity="0.85")
    _draw_label(parent, cx, cy, label)


def _draw_diamond(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    hw, hh = _NODE_W / 2, _NODE_H / 2
    points = f"{cx},{cy - hh} {cx + hw},{cy} {cx},{cy + hh} {cx - hw},{cy}"
    ET.SubElement(parent, "polygon", points=points, fill=fill, opacity="0.85")
    _draw_label(parent, cx, cy, label, max_width=_NODE_W - 40)


def _draw_cylinder(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    x, y = cx - _NODE_W / 2, cy - _NODE_H / 2
    w, h = _NODE_W, _NODE_H
    ry = 10
    d = (
        f"M{x},{y + ry} "
        f"A{w / 2},{ry} 0 0,1 {x + w},{y + ry} "
        f"V{y + h - ry} "
        f"A{w / 2},{ry} 0 0,1 {x},{y + h - ry} Z"
    )
    ET.SubElement(parent, "path", d=d, fill=fill, opacity="0.85")
    d_top = f"M{x},{y + ry} A{w / 2},{ry} 0 0,0 {x + w},{y + ry}"
    ET.SubElement(parent, "path", d=d_top, fill="none", stroke=_TEXT_COLOR, **{"stroke-width": "1", "opacity": "0.4"})
    _draw_label(parent, cx, cy + 4, label)


def _draw_hexagon(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    hw, hh = _NODE_W / 2, _NODE_H / 2
    indent = hw * 0.25
    points = (
        f"{cx - hw + indent},{cy - hh} {cx + hw - indent},{cy - hh} "
        f"{cx + hw},{cy} {cx + hw - indent},{cy + hh} "
        f"{cx - hw + indent},{cy + hh} {cx - hw},{cy}"
    )
    ET.SubElement(parent, "polygon", points=points, fill=fill, opacity="0.85")
    _draw_label(parent, cx, cy, label)


def _draw_pill(parent: ET.Element, cx: float, cy: float, fill: str, label: str) -> None:
    rx = _NODE_H / 2
    ET.SubElement(
        parent,
        "rect",
        x=str(cx - _NODE_W / 2),
        y=str(cy - _NODE_H / 2),
        width=str(_NODE_W),
        height=str(_NODE_H),
        rx=str(rx),
        fill=fill,
        opacity="0.85",
    )
    _draw_label(parent, cx, cy, label)


_SHAPE_DISPATCH = {
    "rect": _draw_rect,
    "circle": _draw_circle,
    "diamond": _draw_diamond,
    "cylinder": _draw_cylinder,
    "hexagon": _draw_hexagon,
    "pill": _draw_pill,
}


def _draw_label(
    parent: ET.Element,
    cx: float,
    cy: float,
    text: str,
    max_width: int | None = None,
) -> None:
    max_w = max_width or (_NODE_W - 20)
    approx_char_w = 7.5
    max_chars = int(max_w / approx_char_w)
    lines: list[str] = []
    for raw_line in text.split("\n"):
        while len(raw_line) > max_chars:
            split = raw_line[:max_chars].rfind(" ")
            if split <= 0:
                split = max_chars
            lines.append(raw_line[:split])
            raw_line = raw_line[split:].lstrip()
        lines.append(raw_line)

    line_height = 16
    start_y = cy - (len(lines) - 1) * line_height / 2
    for i, line in enumerate(lines):
        txt = ET.SubElement(
            parent,
            "text",
            x=str(cx),
            y=str(start_y + i * line_height),
            fill=_TEXT_COLOR,
            **{
                "text-anchor": "middle",
                "dominant-baseline": "central",
                "font-family": _FONT,
                "font-size": "13",
                "font-weight": "500",
            },
        )
        txt.text = line


# ---------------------------------------------------------------------------
# Edge rendering
# ---------------------------------------------------------------------------

_DASH_PATTERNS = {
    "solid": "none",
    "dashed": "8,4",
    "dotted": "2,4",
}


def _draw_edge(
    parent: ET.Element,
    edge: NanoBananaEdge,
    positions: dict[str, tuple[float, float]],
    marker_id: str,
) -> None:
    if edge.source not in positions or edge.target not in positions:
        return
    sx, sy = positions[edge.source]
    tx, ty = positions[edge.target]

    color = edge.color or _EDGE_COLOR
    dash = _DASH_PATTERNS.get(edge.style, "none")

    attrs: dict[str, str] = {
        "x1": str(sx),
        "y1": str(sy),
        "x2": str(tx),
        "y2": str(ty),
        "stroke": color,
        "stroke-width": "2",
        "marker-end": f"url(#{marker_id})",
    }
    if dash != "none":
        attrs["stroke-dasharray"] = dash

    ET.SubElement(parent, "line", **attrs)

    if edge.label:
        mx, my = (sx + tx) / 2, (sy + ty) / 2
        bg = ET.SubElement(
            parent,
            "rect",
            x=str(mx - len(edge.label) * 3.5 - 4),
            y=str(my - 10),
            width=str(len(edge.label) * 7 + 8),
            height="20",
            rx="4",
            fill=_DARK_BG,
            opacity="0.9",
        )
        lbl = ET.SubElement(
            parent,
            "text",
            x=str(mx),
            y=str(my),
            fill=color,
            **{
                "text-anchor": "middle",
                "dominant-baseline": "central",
                "font-family": _FONT,
                "font-size": "11",
            },
        )
        lbl.text = edge.label


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def render_to_svg(schema: dict[str, Any]) -> str:
    """Render a Nano Banana JSON schema dict to an SVG string."""
    parsed = NanoBananaSchema.model_validate(schema)
    positions = _grid_layout(parsed.nodes)
    w, h = _canvas_size(positions)

    svg = ET.Element(
        "svg",
        xmlns="http://www.w3.org/2000/svg",
        width=str(w),
        height=str(h),
        viewBox=f"0 0 {w} {h}",
    )

    ET.SubElement(svg, "rect", width=str(w), height=str(h), fill=_DARK_BG)

    title_el = ET.SubElement(
        svg,
        "text",
        x=str(w / 2),
        y="24",
        fill=_TEXT_COLOR,
        **{
            "text-anchor": "middle",
            "font-family": _FONT,
            "font-size": "16",
            "font-weight": "700",
            "opacity": "0.9",
        },
    )
    title_el.text = parsed.title

    defs = ET.SubElement(svg, "defs")
    marker = ET.SubElement(
        defs,
        "marker",
        id="arrowhead",
        markerWidth="10",
        markerHeight="7",
        refX="10",
        refY="3.5",
        orient="auto",
    )
    ET.SubElement(marker, "polygon", points="0 0, 10 3.5, 0 7", fill=_EDGE_COLOR)

    edges_g = ET.SubElement(svg, "g", id="edges")
    for edge in parsed.edges:
        _draw_edge(edges_g, edge, positions, "arrowhead")

    nodes_g = ET.SubElement(svg, "g", id="nodes")
    for idx, node in enumerate(parsed.nodes):
        cx, cy = positions[node.id]
        fill = node.color or _DEFAULT_COLORS[idx % len(_DEFAULT_COLORS)]
        shape_fn = _SHAPE_DISPATCH.get(node.type, _draw_rect)
        shape_fn(nodes_g, cx, cy, fill, node.label)

    ET.indent(svg, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(svg, encoding="unicode")


def render_to_png(schema: dict[str, Any]) -> bytes:
    """Render a Nano Banana schema to PNG via Pillow (raster fallback)."""
    from PIL import Image, ImageDraw, ImageFont

    parsed = NanoBananaSchema.model_validate(schema)
    positions = _grid_layout(parsed.nodes)
    w, h = _canvas_size(positions)
    scale = 2
    img = Image.new("RGB", (w * scale, h * scale), color=_DARK_BG)
    draw = ImageDraw.Draw(img)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13 * scale)
        font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11 * scale)
    except OSError:
        font = ImageFont.load_default()
        font_small = font

    def _hex_to_rgb(h: str) -> tuple[int, int, int]:
        h = h.lstrip("#")
        return tuple(int(h[i: i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]

    draw.text(
        (w * scale // 2, 24 * scale),
        parsed.title,
        fill=_TEXT_COLOR,
        font=font,
        anchor="mm",
    )

    for edge in parsed.edges:
        if edge.source in positions and edge.target in positions:
            sx, sy = positions[edge.source]
            tx, ty = positions[edge.target]
            color = edge.color or _EDGE_COLOR
            draw.line(
                [(int(sx * scale), int(sy * scale)), (int(tx * scale), int(ty * scale))],
                fill=color,
                width=2 * scale,
            )
            if edge.label:
                mx, my = (sx + tx) / 2, (sy + ty) / 2
                draw.text(
                    (int(mx * scale), int(my * scale)),
                    edge.label,
                    fill=color,
                    font=font_small,
                    anchor="mm",
                )

    for idx, node in enumerate(parsed.nodes):
        cx, cy = positions[node.id]
        fill_hex = node.color or _DEFAULT_COLORS[idx % len(_DEFAULT_COLORS)]
        fill_rgb = _hex_to_rgb(fill_hex)
        x0, y0 = int((cx - _NODE_W / 2) * scale), int((cy - _NODE_H / 2) * scale)
        x1, y1 = int((cx + _NODE_W / 2) * scale), int((cy + _NODE_H / 2) * scale)
        if node.type == "circle":
            r = int(max(_NODE_W, _NODE_H) / 2.2 * scale)
            draw.ellipse(
                [int(cx * scale) - r, int(cy * scale) - r, int(cx * scale) + r, int(cy * scale) + r],
                fill=fill_rgb,
            )
        else:
            draw.rounded_rectangle([x0, y0, x1, y1], radius=8 * scale, fill=fill_rgb)
        draw.text(
            (int(cx * scale), int(cy * scale)),
            node.label,
            fill=_TEXT_COLOR,
            font=font,
            anchor="mm",
        )

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
