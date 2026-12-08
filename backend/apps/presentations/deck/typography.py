"""Yagona tipografika shkalasi.

Qiymatlar 20 × 11.25" slayd (Canva/PowerPoint «katta» 16:9) pt'ida yoziladi — dizayn shu o'lchamda
o'ylanadi. Renderer ichida o'lchamlar 7.5" bo'yli slayd shkalasida (`Canvas.pt` uni haqiqiy slayd
bo'yiga ko'paytiradi), shuning uchun bu yerda `ref()` bilan o'giriladi: 54pt → 36 (×1.5 = 54pt
20 × 11.25" slaydda, 36pt 13.33 × 7.5" slaydda — nisbat bir xil).

Qoida: matn `FLOOR` (22pt) dan kichik chizilmaydi — `Canvas.text` va `Canvas.fit_pt` buni o'zi
ta'minlaydi. Yagona istisno: schema chegarasidagi juda uzun matn 22pt da sig'masa, kartadan
chiqib ketmasligi uchun `EMERGENCY` (16pt) gacha kichrayadi; undan ham sig'masa `overflows`.
"""

DESIGN_HEIGHT_IN = 11.25
REFERENCE_HEIGHT_IN = 7.5


def ref(pt: float) -> float:
    """20 × 11.25" slayd pt'i → renderer shkalasi."""
    return pt * REFERENCE_HEIGHT_IN / DESIGN_HEIGHT_IN


FLOOR = ref(22)  # eng kichik matn (izoh, belgi, diagramma yozuvlari ham)
EMERGENCY = ref(16)  # faqat 22pt da sig'maydigan eng uzun matn uchun

SLIDE_TITLE = ref(54)  # slayd sarlavhasi
SLIDE_TITLE_MIN = ref(36)  # juda uzun sarlavha shu yergacha kichrayadi
COVER_TITLE = ref(72)  # titul slayd sarlavhasi
COVER_SUBTITLE = ref(32)

CARD_TITLE = ref(32)  # karta / ustun / qator sarlavhasi
BODY_MAX = ref(30)  # asosiy matn (karta, ro'yxat)
BODY = ref(26)
LEAD = ref(32)  # uzun abzats va kichik sarlavha (`subtitle_description`, `definition`)
LARGE = ref(40)  # bitta asosiy fikr (`key_takeaway`, `quote`, savol)

NUMBER = ref(80)  # statistika qiymati (katta, accent)
DATE = ref(40)  # timeline sanasi (katta, accent)
DATE_MIN = ref(28)

TABLE_MIN = ref(24)  # jadval katagi
BADGE_MAX = ref(30)  # raqam doirasi ichidagi belgi
