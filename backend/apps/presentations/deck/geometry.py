"""Qutilar slayd o'lchamiga nisbatan ulushda (0..1): `x`, `w` — enidan, `y`, `h` — bo'yidan.

Oraliqlar (`gap`) slayd bo'yidan ulushda beriladi va enida `aspect` (en / bo'y) bilan
qayta hisoblanadi — shunda gorizontal va vertikal oraliq ko'zga bir xil ko'rinadi.
"""

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class Box:
    x: float
    y: float
    w: float
    h: float

    @property
    def right(self) -> float:
        return self.x + self.w

    @property
    def bottom(self) -> float:
        return self.y + self.h

    def inner(self, x: float, y: float, w: float, h: float) -> "Box":
        """Shu quti ichidagi qism: argumentlar shu qutining ulushida."""
        return Box(self.x + x * self.w, self.y + y * self.h, w * self.w, h * self.h)

    def below(self, top: float) -> "Box":
        """`top` (slayd bo'yidan ulush) dan pastdagi qism."""
        return Box(self.x, top, self.w, max(self.bottom - top, 0.0))

    def shrink(self, dx: float, dy: float) -> "Box":
        """Har tomondan `dx` (endan) va `dy` (bo'ydan) ulushga ichkariga."""
        return Box(self.x + dx, self.y + dy, max(self.w - 2 * dx, 0.0), max(self.h - 2 * dy, 0.0))


def row(box: Box, count: int, gap: float, aspect: float) -> list[Box]:
    """Bir qatorda `count` ta teng quti (oraliq — slayd bo'yidan ulush)."""
    gap_x = gap / aspect
    width = (box.w - gap_x * (count - 1)) / count
    return [Box(box.x + index * (width + gap_x), box.y, width, box.h) for index in range(count)]


def column(box: Box, count: int, gap: float) -> list[Box]:
    height = (box.h - gap * (count - 1)) / count
    return [Box(box.x, box.y + index * (height + gap), box.w, height) for index in range(count)]


def grid(box: Box, count: int, cols: int, gap: float, aspect: float) -> list[Box]:
    """`cols` ustunli to'r. Oxirgi qatordagi kam elementlar markazda, kengligi o'zgarmaydi —
    bo'sh katak qolmaydi (3 ta → 2 + 1 markazda)."""
    cols = max(1, min(cols, count))
    rows = math.ceil(count / cols)
    gap_x = gap / aspect
    width = (box.w - gap_x * (cols - 1)) / cols
    height = (box.h - gap * (rows - 1)) / rows
    boxes: list[Box] = []
    for index in range(count):
        line, col = divmod(index, cols)
        in_line = min(cols, count - line * cols)
        offset = (box.w - (in_line * width + (in_line - 1) * gap_x)) / 2
        boxes.append(
            Box(
                box.x + offset + col * (width + gap_x),
                box.y + line * (height + gap),
                width,
                height,
            )
        )
    return boxes


def centered_offset(space: float, block: float, limit: float = 0.3) -> float:
    """Blokni bo'sh joyda vertikal markazlash uchun siljish; sarlavhadan juda uzoqlashmaydi
    (bo'sh joyning ko'pi bilan `limit` ulushi)."""
    return max(0.0, min((space - block) / 2, space * limit))
