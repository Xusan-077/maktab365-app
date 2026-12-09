import uuid

from django.conf import settings
from django.db import models

from apps.content.storage import covers_storage
from apps.core.models import TimeStampedModel, UUIDModel

from .themes import THEMES


class Source(models.TextChoices):
    TEMPLATE = "template", "Template"
    JSON = "json", "JSON"
    PDF = "pdf", "PDF"
    HTML = "html", "HTML"


class Status(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"


class ConversionStatus(models.TextChoices):
    NONE = "none", "None"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    READY = "ready", "Ready"
    FAILED = "failed", "Failed"


class RenderStatus(models.TextChoices):
    """PPTX shablonli taqdimot: `.pptx` yasash va PDF'ga aylantirish (Celery)."""

    NONE = "none", "None"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    READY = "ready", "Ready"
    FAILED = "failed", "Failed"


class TemplateKind(models.TextChoices):
    """`legacy` — 8 ta maket va nomlangan joylar (eski JSON); `design` — shablon faqat fon beradi,
    slaydni kod chizadi (`deck/`)."""

    LEGACY = "legacy", "Legacy"
    DESIGN = "design", "Design"


class LayoutFill(models.TextChoices):
    """Shablon slayd maketining kelib chiqishi: `pending` — asosiy shablondan avtomatik
    to'ldirilishi kutilmoqda (fon tayyor bo'lgach), `auto` — to'ldirilgan (tekshirilmagan bo'lishi
    mumkin), `manual` — admin muharrirda saqlagan; bo'sh — standart maket."""

    NONE = "", "None"
    PENDING = "pending", "Pending"
    AUTO = "auto", "Auto"
    MANUAL = "manual", "Manual"


def template_upload_to(instance: "PptxTemplate", _filename: str) -> str:
    return f"deck-templates/{instance.pk}/{uuid.uuid4().hex}.pptx"


class PptxTemplate(UUIDModel, TimeStampedModel):
    """Admin yuklagan PowerPoint shablon (`pptx_rules` qoidalari bo'yicha tekshirilgan).

    Fayl ommaviy `covers` saqlashida (taxmin qilib bo'lmaydigan nom), metadata shu yerda."""

    name = models.CharField(max_length=120)
    subject_slug = models.CharField(max_length=80, db_index=True)
    file = models.FileField(storage=covers_storage, upload_to=template_upload_to, max_length=255)
    size = models.PositiveIntegerField(default=0)
    # Maket → topilgan matn joylari; shablondagi shriftlar va serverda yo'qlari.
    layouts = models.JSONField(default=dict, blank=True)
    kind = models.CharField(
        max_length=10, choices=TemplateKind.choices, default=TemplateKind.LEGACY
    )
    # `design` shablon sozlamasi (`deck.settings.DesignSettings`): fon manbasi, xavfsiz hudud
    # va matn ohangi — titul va oddiy slayd uchun alohida.
    design = models.JSONField(default=dict, blank=True)
    fonts = models.JSONField(default=list, blank=True)
    missing_fonts = models.JSONField(default=list, blank=True)
    # Kartadagi rasm: titul slayd namunasi (WebP, covers saqlashida); bo'sh — hali yo'q/chizilmadi.
    preview = models.CharField(max_length=255, blank=True, default="")
    # HTML renderer temasi (`deck.html_theme`): titul va oddiy slayd uchun uslub, xavfsiz hudud,
    # fon rangi va fon rasmi kaliti (`background`, covers saqlashida). Bo'sh — hali chizilmagan
    # yoki `legacy` shablon.
    html_theme = models.JSONField(default=dict, blank=True)
    # HTML slayd elementlari joylashuvi va matn uslubi: `{slide_type: {element: {x,y,w,h,visible,
    # style}}}` (foizda; `deck.layouts` tekshiradi). Bo'sh — renderer'ning standart maketi.
    slide_layouts = models.JSONField(default=dict, blank=True)
    # Slayd turi bo'yicha fon: `{slide_type: {mode: template|image|color|gradient, …, overlay}}`
    # (`deck.layouts.clean_backgrounds` tekshiradi). Turi yo'q — shablonning o'z foni.
    slide_backgrounds = models.JSONField(default=dict, blank=True)
    # Asosiy (base) maket: yangi shablon maketi shundan avtomatik to'ldiriladi. Bittadan ko'p emas.
    is_base_layout = models.BooleanField(default=False)
    layout_fill = models.CharField(
        max_length=10, choices=LayoutFill.choices, default=LayoutFill.NONE, blank=True
    )
    # Avtomatik to'ldirish manbasi (asosiy shablon yoki yuklashda tanlangani).
    layout_source = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )

    class Meta:
        ordering = ["name", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["is_base_layout"],
                condition=models.Q(is_base_layout=True),
                name="presentations_one_base_template",
            ),
        ]

    def __str__(self) -> str:
        return self.name


ThemeChoices = models.TextChoices("ThemeChoices", [(theme, theme) for theme in THEMES])


def pdf_upload_to(instance: "Presentation", _filename: str) -> str:
    """Taxmin qilib bo'lmaydigan nom (HTML fayl kabi): `presentations/<id>/<32 hex>.pdf`."""
    return f"presentations/{instance.pk}/{uuid.uuid4().hex}.pdf"


class Presentation(UUIDModel, TimeStampedModel):
    """Mavzu (mundarija bo'limi) prezentatsiyasi: shablon slaydlar (`slides`), PDF fayl
    (`pdf_file`) yoki tayyor interaktiv HTML fayl (`html_file`); fayllarda slaydlar soni
    `page_count` da.

    Bitta bo'limga bitta prezentatsiya. `subject` — tema kaliti (yaratishda kitob fanidan olinadi),
    `theme_override` bo'lsa u ustun.
    """

    # Darslik mavzusi (mundarija bo'limi): admin «Taqdimot qo'shish» modalida tanlanadi.
    chapter = models.ForeignKey(
        "content.PdfBookChapter",
        on_delete=models.CASCADE,
        related_name="presentations",
        null=True,
        blank=True,
    )
    # Yangi tizim: erkin mavzu nomi va fan slug'i (`content.Subject.slug`).
    # 0007 da `subject_slug` -> `subject`, `grade` va `topic` yagona manba bo'ladi.
    topic = models.CharField(max_length=200, blank=True, default="")
    subject_slug = models.CharField(max_length=80, blank=True, default="", db_index=True)
    # PPTX shablon (JSON manba uchun yagona ko'rinish): JSON shu shablonga joylanadi, natija
    # `.pptx` (`pptx_file`) va undan PDF (`pdf_file`, `page_count`, `page_cover`) — fonda.
    pptx_template = models.ForeignKey(
        PptxTemplate,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="decks",
    )
    pptx_file = models.TextField(blank=True, default="", editable=False)
    pptx_size = models.PositiveIntegerField(default=0, editable=False)
    render_status = models.CharField(
        max_length=12, choices=RenderStatus.choices, default=RenderStatus.NONE
    )
    render_error = models.CharField(max_length=64, blank=True, default="")
    # Har yangi navbatga yangi token: eski (kechikkan) task natijasi yozilmaydi.
    render_token = models.CharField(max_length=32, blank=True, default="", editable=False)
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=80, unique=True, editable=False)
    subject = models.CharField(max_length=16, choices=ThemeChoices.choices, default="default")
    theme_override = models.CharField(
        max_length=16, choices=ThemeChoices.choices, blank=True, default=""
    )
    grade = models.PositiveSmallIntegerField(default=1)
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.TEMPLATE)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    slides = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    # PDF manba: fayl ommaviy `covers` saqlashida, brauzerda pdf.js bilan sahifama-sahifa chiziladi.
    pdf_file = models.FileField(
        storage=covers_storage, upload_to=pdf_upload_to, max_length=255, blank=True, editable=False
    )
    pdf_size = models.PositiveBigIntegerField(default=0, editable=False)
    # Tugallanmagan to'g'ridan-to'g'ri (R2/S3 multipart) yuklash: `upload-complete` gacha.
    pdf_pending_file = models.TextField(blank=True, default="", editable=False)
    pdf_pending_upload_id = models.TextField(blank=True, default="", editable=False)
    page_count = models.PositiveIntegerField(default=0, editable=False)
    # ESKIRGAN (ishlatilmaydi): server PDF'ni WebP rasmlarga aylantirardi. Endi pleer PDF'ni o'zi
    # (pdf.js) chizadi. Ustunlar ma'lumot yo'qolmasligi uchun hozircha qoldirilgan — R2'dagi WebP
    # fayllar tozalangach alohida migratsiya bilan olib tashlanadi. Yangi kodda ishlatmang.
    page_images = models.JSONField(default=list, blank=True, editable=False)
    conversion_status = models.CharField(
        max_length=12, choices=ConversionStatus.choices, default=ConversionStatus.NONE
    )
    conversion_progress = models.PositiveSmallIntegerField(default=0)
    conversion_error = models.CharField(max_length=64, blank=True, default="")
    # HTML manba: o'z-o'zidan ishlaydigan taqdimot fayli va muqova — ommaviy `covers` saqlashida,
    # taxmin qilib bo'lmaydigan nom bilan (`presentations/<id>/<32 hex>.html`).
    html_file = models.TextField(blank=True, default="", editable=False)
    html_size = models.PositiveIntegerField(default=0, editable=False)
    cover_image = models.TextField(blank=True, default="", editable=False)
    # PDF manba: 1-sahifadan avtomatik muqova — admin sahifasi uni brauzerda (pdf.js) chizib
    # yuklaydi (`page-cover/`); `cover_image` (admin yuklagan rasm) bo'lsa u ustun.
    page_cover = models.TextField(blank=True, default="", editable=False)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["chapter"], name="presentations_one_per_chapter"),
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def theme(self) -> str:
        return self.theme_override or self.subject

    @property
    def slide_count(self) -> int:
        if self.pptx_template_id and self.page_count:
            return self.page_count
        return (
            len(self.slides) if self.source in (Source.TEMPLATE, Source.JSON) else self.page_count
        )


class PresentationProgress(TimeStampedModel):
    """O'quvchi jarayoni: oxirgi slayd, ko'rilgan slaydlar (id) va test natijalari.

    `client_updated_at` — qat'iy yangiroq mijoz vaqti yutadi (`learning.apply_pdf_progress` kabi).
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="presentation_progress"
    )
    presentation = models.ForeignKey(
        Presentation, on_delete=models.CASCADE, related_name="progress"
    )
    last_slide = models.PositiveSmallIntegerField(default=0)
    completed_slides = models.JSONField(default=list, blank=True)
    quiz_scores = models.JSONField(default=dict, blank=True)
    client_updated_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "presentation"], name="presentations_progress_unique"
            ),
        ]


class PresentationDailyStat(models.Model):
    """Taqdimot bo'yicha kunlik ochilishlar soni (anonim, faqat son; `analytics.BookDailyStat`
    kabi). Kun — `settings.LOCAL_TIME_ZONE` bo'yicha."""

    presentation = models.ForeignKey(
        Presentation, on_delete=models.CASCADE, related_name="daily_stats"
    )
    day = models.DateField(db_index=True)
    opens = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["presentation", "day"], name="presentations_daily_stat_unique"
            )
        ]

    def __str__(self):
        return f"{self.presentation_id} {self.day}"


class DeckPreview(UUIDModel, TimeStampedModel):
    """Saqlashdan oldin ko'rish: JSON + shablon → `.pptx` va PDF (vaqtinchalik, 1 kun).

    Eski ko'rinishlar yangisi yaratilganda o'chiriladi (`pptx_services.purge_previews`)."""

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    template = models.ForeignKey(
        PptxTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    topic = models.CharField(max_length=200, blank=True, default="")
    slides = models.JSONField(default=list)
    render_status = models.CharField(
        max_length=12, choices=RenderStatus.choices, default=RenderStatus.QUEUED
    )
    render_error = models.CharField(max_length=64, blank=True, default="")
    pptx_file = models.CharField(max_length=255, blank=True, default="")
    pdf_file = models.CharField(max_length=255, blank=True, default="")
    page_count = models.PositiveIntegerField(default=0)
    # Eng kichik shriftda ham sig'magan matnlar: `[{"slide": 0, "text": "..."}]` (slayd 0 dan).
    warnings = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["-created_at"]
