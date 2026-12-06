# Geografiya 9-sinf, 25-§ «Yevropa mamlakatlarining iqtisodiyoti» taqdimoti — geografiya.html shablonidan.
# Mazmun: darslik365.uz, 9-sinf Geografiya darsligi, 72–74-bet.
# Ishga tushirish (repo ildizidan): python docs/prototype/gen_geografiya_yevropa.py .
# Natija: docs/prototype/geografiya-yevropa.html va frontend/public/presentations/geografiya-yevropa/index.html
import pathlib
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
src = (root / "docs/prototype/geografiya.html").read_text(encoding="utf-8")
head = src[: src.index('    <div id="wrap">')]
head = head.replace(head[head.index("<title>"): head.index("</title>") + 8],
                    "<title>Geografiya 9-sinf · 25-§. Yevropa mamlakatlarining iqtisodiyoti</title>")

EXTRA_CSS = """
      html.embed, html.embed body { background: transparent; }
      html.embed #bar { display: none; }
      html.embed #wrap { inset: 0; }
      .kraft .fill { background-color: #b98d5c; }
      .ttl { position: absolute; font: 900 74px/1 "Londrina Solid"; letter-spacing: .05em; color: #2a2622;
        white-space: nowrap; text-align: center; }
      .txt { font: 500 38px/1.45 "Quicksand"; color: #2a2622; }
      .txt b, .note b, .li b { font-weight: 700; color: #7a3b36; }
      .hand { font: 400 64px/1 "Caveat Brush"; color: #7a3b36; }
      .lbl { font: 900 40px/1.1 "Londrina Solid"; letter-spacing: .05em; color: #2a2622; }
      .chips { display: flex; flex-wrap: wrap; gap: 16px; }
      .chip { background: #2a2622; color: #f6ede0; font: 700 30px/1 "Quicksand"; padding: 14px 24px; border-radius: 6px; }
      .chip.l { background: #f6ede0; color: #2a2622; border: 3px solid #2a2622; }
      .chip.r { background: #7a3b36; }
      .note { background: #fffaf0; padding: 26px 32px; font: 500 33px/1.45 "Quicksand"; color: #2a2622;
        box-shadow: 0 6px 12px rgba(0,0,0,.22); }
      .li { position: relative; padding-left: 40px; font: 500 34px/1.42 "Quicksand"; color: #2a2622; margin-bottom: 18px; }
      .li.n { padding-left: 0; }
      .li.n::before { display: none; }
      .li::before { content: ""; position: absolute; left: 4px; top: .55em; width: 14px; height: 14px;
        border-radius: 50%; background: #2a2622; }
      .tabs { display: flex; gap: 18px; }
      .tabb { font: 900 36px/1 "Londrina Solid"; letter-spacing: .05em; color: #2a2622; background: #f6ede0;
        border: 4px solid #2a2622; padding: 16px 30px; cursor: pointer; transition: transform .2s, background .2s; }
      .tabb:hover { transform: rotate(-2deg) scale(1.04); }
      .tabb.on { background: #2a2622; color: #f6ede0; transform: rotate(-2deg); }
      .pop { animation: pop .45s ease-out both; }
      @keyframes pop { from { opacity: 0; transform: translateY(14px) rotate(-1deg); } to { opacity: 1; transform: none; } }
      .bar { height: 74px; background: #7a3b36; transition: width .9s cubic-bezier(.2,.8,.2,1); width: 0; }
"""
head = head.replace("    </style>", EXTRA_CSS + "    </style>", 1)


def piece(cls, seed, x, y, w, h, rot=0, amp=14, step=26, inner=""):
    tr = f"transform: rotate({rot}deg);" if rot else ""
    return (f'<div class="piece {cls}" data-tear="{seed}" data-amp="{amp}" data-step="{step}" '
            f'style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{tr}"><div class="fill"></div>{inner}</div>')


def news(seed, x, y, w, h, rot=0):
    return piece("news", seed, x, y, w, h, rot, inner=f'<div class="newsprint" data-seed="{seed}"></div>')


def tape(x, y, w, rot, color="rgba(178,172,150,.62)"):
    return f'<div class="tape" style="left:{x}px;top:{y}px;width:{w}px;transform:rotate({rot}deg);background:{color}"></div>'


def polaroid(sym, x, y, w, h, rot, vb):
    return (f'<div class="polaroid" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;transform:rotate({rot}deg)">'
            f'<svg width="100%" height="100%" viewBox="{vb}" preserveAspectRatio="xMidYMid slice"><use href="#{sym}"/></svg></div>')


def fern(x, y, w=200, rot=0):
    return (f'<svg class="abs" style="left:{x}px;top:{y}px;transform:rotate({rot}deg)" width="{w}" height="{w*2}" '
            f'viewBox="0 0 200 400"><use href="#fern"/></svg>')


def stamp(x, y, w=330):
    return f'<svg class="abs" style="left:{x}px;top:{y}px" width="{w}" height="{w*160//300}" viewBox="0 0 300 160"><use href="#stamp"/></svg>'


def title(seed, text, x, y, w, rot=-1):
    return (piece("brush", seed, x, y, w, 130, 0, 7, 18) +
            f'<div class="ttl" style="left:{x}px;top:{y+26}px;width:{w}px;transform:rotate({rot}deg)">{text}</div>')


def box(x, y, w, inner, h=None, cls=""):
    hh = f"height:{h}px;" if h else ""
    return f'<div class="abs {cls}" style="left:{x}px;top:{y}px;width:{w}px;{hh}">{inner}</div>'


BGS = ["terra", "maroon", "copper"]


def content_slide(n, sid, ttl, body, deco="", ttl_w=1000, bg=None):
    """Standart slayd: rangli fon, krem varaq, cho'tka chizig'idagi sarlavha."""
    bg = bg or BGS[n % 3]
    s = n * 10
    return f'''<section class="slide" id="{sid}">
  <div class="layer" data-d="6">{piece(bg, s+1, -30, -30, 1980, 1140, 0, 10, 40)}
    {piece("cream", s+2, 80, 170, 1760, 860)}</div>
  <div class="layer" data-d="14">{deco}</div>
  <div class="layer" data-d="22">{title(s+3, ttl, 130, 90, ttl_w)}
    {body}</div>
</section>'''


S = []

# 1 — muqova
S.append('''<section class="slide on" id="g1">
  <div class="layer" data-d="6">
    <div class="piece photo" data-tear="21" data-amp="12" data-step="24" style="left:-60px;top:760px;width:2040px;height:340px">
      <div class="fill"><svg width="100%" height="100%" viewBox="0 0 600 340" preserveAspectRatio="xMidYMax slice"><use href="#land2"/></svg></div></div>
    ''' + piece("cream", 11, 230, 100, 1470, 790) + '''
    ''' + piece("kraft", 12, 110, 50, 300, 300, 0, 10, 22,
                inner='<svg class="abs" style="left:0;top:70px" width="300" height="160" viewBox="0 0 300 160"><use href="#stamp"/></svg>') + '''
  </div>
  <div class="layer" data-d="14">
    <div class="piece photo" data-tear="22" data-amp="12" data-step="24" style="left:1560px;top:420px;width:440px;height:360px">
      <div class="fill"><svg width="100%" height="100%" viewBox="0 0 400 560" preserveAspectRatio="xMidYMax slice"><use href="#land1"/></svg></div></div>
    ''' + piece("grid", 23, 1330, 925, 540, 220, -5, 8, 26) + tape(1450, 60, 380, 26) + '''
  </div>
  <div class="layer" data-d="22">
    <div class="abs lbl" style="left:230px;width:1470px;top:190px;text-align:center;font-size:46px;letter-spacing:.14em">GEOGRAFIYA · 9-SINF · 25-MAVZU</div>
    <div class="abs" style="left:230px;width:1470px;top:270px;text-align:center;font:400 150px/1.05 'Caveat Brush';color:#2a2622;transform:rotate(-2deg)">Yevropa<br>mamlakatlarining</div>
    ''' + piece("brush", 24, 470, 640, 980, 130, 0, 7, 18) + '''
    <div class="abs" style="left:470px;width:980px;top:662px;text-align:center;font:italic 900 84px/1 'Londrina Solid';letter-spacing:.1em;color:#2a2622">IQTISODIYOTI</div>
    <svg id="compass" class="abs" style="left:50px;top:420px;transform:rotate(-14deg)" width="320" height="384" viewBox="0 0 300 360">
      <defs><linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0D58A"/><stop offset=".5" stop-color="#C79A3A"/><stop offset="1" stop-color="#8E6620"/></linearGradient></defs>
      <circle cx="150" cy="325" r="30" fill="none" stroke="url(#brass)" stroke-width="9"/>
      <rect x="132" y="62" width="36" height="28" rx="8" fill="url(#brass)"/>
      <circle cx="150" cy="200" r="126" fill="url(#brass)"/>
      <circle cx="150" cy="200" r="104" fill="#F4E8CB" stroke="#7a5518" stroke-width="4"/>
      ''' + "".join(f'<line x1="150" y1="104" x2="150" y2="{118 if a % 30 == 0 else 112}" stroke="#6b4f1d" stroke-width="{3 if a % 30 == 0 else 2}" transform="rotate({a} 150 200)"/>' for a in range(0, 360, 6)) + '''
      <g font-family="Londrina Solid" font-weight="900" fill="#2A2622" text-anchor="middle" font-size="26">
        <text x="150" y="146">N</text><text x="150" y="272">S</text><text x="94" y="209">W</text><text x="206" y="209">E</text></g>
      <g id="needle" style="transform-origin:150px 200px;transform-box:view-box;transition:transform .35s ease-out">
        <polygon points="150,118 138,200 162,200" fill="#C23B2E"/>
        <polygon points="150,282 138,200 162,200" fill="#F7F3EA" stroke="#9a8f78" stroke-width="2"/>
        <circle cx="150" cy="200" r="9" fill="#2A2622"/></g>
    </svg>
  </div>
</section>''')

# 2 — tayanch tushunchalar
S.append(content_slide(2, "g2", "TAYANCH TUSHUNCHALAR",
    box(190, 330, 1100, '''<div class="chips" style="gap:22px">
      <span class="chip">Rivojlangan davlatlar</span><span class="chip r">O‘tish iqtisodiyotidagi davlatlar</span>
      <span class="chip">Yevropa Ittifoqi</span><span class="chip l">Xalqaro mehnat taqsimoti</span>
      <span class="chip r">Ixtisoslashuv</span><span class="chip l">Sanoat</span>
      <span class="chip">Qishloq xo‘jaligi</span><span class="chip r">Turizm</span></div>
      <div class="txt" style="margin-top:56px">Yevropa jahonda iqtisodiy va texnologik salohiyatining <b>ulkanligi</b> va <b>serqirraligi</b>,
      sanoatning yuqori darajada rivojlanganligi bilan alohida ajralib turadi.</div>''') +
    "",
    deco=polaroid("land1", 1390, 250, 380, 520, 4, "0 0 400 560") +
         box(1390, 700, 420, '<div class="lbl" style="color:#fff;text-align:center;font-size:36px;transform:rotate(4deg)">DARSLIK: 72–74-BET</div>') +
         fern(-10, 640, 210), ttl_w=920))

# 3 — ikki guruh davlatlar
S.append(content_slide(3, "g3", "IKKI GURUH DAVLATLAR",
    box(180, 300, 760, '''<div class="note pop" style="transform:rotate(-1.5deg);min-height:520px">
      <div class="hand" style="margin-bottom:18px">Rivojlangan</div>
      <div class="li"><b>Shimoliy</b>, <b>G‘arbiy</b> va <b>Janubiy</b> Yevropa davlatlari.</div>
      <div class="li">Rivojlangan davlatlar blokiga mansub.</div></div>''') +
    box(1000, 300, 760, '''<div class="note pop" style="transform:rotate(1.5deg);min-height:520px;animation-delay:.15s">
      <div class="hand" style="margin-bottom:18px">O‘tish iqtisodiyotidagi</div>
      <div class="li"><b>1990-yillar</b> boshida sotsialistik tuzum va rejali iqtisodiyotdan voz kechgan.</div>
      <div class="li"><b>Bozor iqtisodiyotini</b> shakllantirishga kirishgan.</div>
      <div class="li">Xususan, Yevropadagi <b>sobiq Ittifoq</b> respublikalari.</div></div>''') +
    tape(130, 290, 200, -32) + tape(1640, 290, 200, 32),
    deco=fern(1720, 640, 200, 8), ttl_w=920))

# 4 — Yevropa Ittifoqi (interaktiv)
S.append(content_slide(4, "g4", "YEVROPA ITTIFOQI",
    box(180, 290, 1560, '''<div class="txt" style="font-size:34px">Jahondagi eng yirik <b>integratsion uyushma</b> —
      yagona savdo-bojxona makoniga ega. Bosqichni tanlang:</div>
      <div class="tabs" id="eutabs" style="margin-top:30px">
        <button class="tabb on" data-i="0">1950-yillar</button><button class="tabb" data-i="1">XXI asr boshi</button>
        <button class="tabb" data-i="2">2018-yil</button></div>''') +
    box(180, 520, 330, '<div id="eunum" class="abs" style="left:0;top:0;width:330px;text-align:center;font:400 300px/1 \'Caveat Brush\';color:#7a3b36">6</div>'
        '<div id="eunuml" class="lbl" style="position:absolute;top:300px;width:330px;text-align:center">TA DAVLAT</div>', 400) +
    box(560, 540, 1180, '<div id="eubody"></div>'),
    deco=stamp(1500, 900, 330), ttl_w=820))

# 5 — Katta yettilik va yetakchilik
S.append(content_slide(5, "g5", "JAHON XO‘JALIGIDA",
    box(180, 300, 900, '''<div class="txt">Yevropa quyidagilar bo‘yicha <b>yetakchi o‘rinlarni</b> egallaydi:</div>
      <div style="margin-top:26px">
      <div class="li">sanoat va qishloq xo‘jaligi ishlab chiqarishi;</div>
      <div class="li">mahsulot va xizmatlar eksporti;</div>
      <div class="li">xalqaro turizm rivojlanganligi.</div></div>''') +
    box(1150, 290, 620, '''<div class="note" style="transform:rotate(2deg)">
      <div class="lbl" style="margin-bottom:12px">«KATTA YETTILIK»KA KIRUVCHI DAVLATLAR</div>
      <div class="txt" style="font-size:30px;margin-bottom:22px">Mintaqaning iqtisodiy salohiyatini birinchi navbatda belgilaydi:</div>
      <div class="chips"><span class="chip">Germaniya</span><span class="chip r">Buyuk Britaniya</span>
      <span class="chip">Fransiya</span><span class="chip r">Italiya</span></div></div>''') +
    tape(1660, 270, 190, 34),
    deco='<div class="piece photo" data-tear="57" data-amp="12" data-step="24" style="left:180px;top:700px;width:880px;height:270px;transform:rotate(-2deg)"><div class="fill"><svg width="100%" height="100%" viewBox="0 0 600 340" preserveAspectRatio="xMidYMax slice"><use href="#land2"/></svg></div></div>', ttl_w=880))

# 6 — mashinasozlik
S.append(content_slide(6, "g6", "MASHINASOZLIK",
    box(180, 290, 1560, '<div class="txt">Yevropa sanoatining <b>yetakchi tarmog‘i</b>. Ayniqsa <b>avtomobilsozlik</b> yuksak darajada rivojlangan.</div>') +
    box(180, 450, 600, '''<div class="note" style="transform:rotate(-2deg);display:flex;align-items:center;gap:26px">
      <span style="font:400 150px/1 'Caveat Brush';color:#7a3b36">1/2</span><span class="txt" style="font-size:32px">butun sanoat <b>mahsulotining</b></span></div>
      <div class="note" style="transform:rotate(1.5deg);display:flex;align-items:center;gap:26px;margin-top:34px">
      <span style="font:400 150px/1 'Caveat Brush';color:#7a3b36">2/3</span><span class="txt" style="font-size:32px"><b>eksportning</b></span></div>''') +
    box(870, 450, 900, '<div class="lbl" style="margin-bottom:22px">MASHHUR AVTOMOBIL KONSERNLARI</div><div id="cars" style="display:grid;grid-template-columns:1fr 1fr;gap:18px"></div>'),
    ttl_w=760))

# 7 — kimyo va neft-kimyo
S.append(content_slide(7, "g7", "KIMYO VA NEFT-KIMYO",
    box(180, 290, 1000, '''<div class="txt">Mashinasozlikdan keyin <b>ikkinchi o‘rinda</b>.</div>
      <div class="note" style="margin-top:30px;transform:rotate(-1deg)"><div class="lbl" style="margin-bottom:10px">II JAHON URUSHIGACHA</div>
      Kon-kimyo xomashyosiga asoslangan: <b>kaliy</b> va <b>osh tuzlari</b>, <b>oltingugurt</b>.</div>
      <div class="note" style="margin-top:30px;transform:rotate(1deg)"><div class="lbl" style="margin-bottom:10px">NEFT VA GAZ OCHILGACH</div>
      Neft-kimyo rivojlandi. Daryolar quyilishidagi <b>port shaharlarida</b> neftni qayta ishlovchi markazlar barpo etildi.</div>''') +
    box(1250, 290, 520, '''<div class="lbl" style="margin-bottom:18px">DARYOLAR</div>
      <div class="chips"><span class="chip l">Temza</span><span class="chip l">Sena</span><span class="chip l">Reyn</span>
      <span class="chip l">Elba</span><span class="chip l">Rona</span></div>
      <div class="note" style="margin-top:40px;transform:rotate(3deg);background:#2a2622;color:#f6ede0">
      <div class="hand" style="color:#f2cba0">Rotterdam</div>
      <div style="font:500 30px/1.4 Quicksand;margin-top:10px">Niderlandiya — eng yirik neft-kimyo majmuasi</div></div>'''),
    deco=fern(1740, 650, 190, 6), ttl_w=900))

# 8 — yoqilg'i-energetika
S.append(content_slide(8, "g8", "YOQILG‘I-ENERGETIKA",
    box(180, 290, 1560, '<div class="txt" style="font-size:34px">Aksariyat davlatlar balansida <b>neft va tabiiy gaz</b> muhim o‘rin egallaydi. '
        'Rossiyani hisobga olmaganda, eng yirik neft-gaz rayoni — <b>Shimoliy dengiz</b>.</div>') +
    box(180, 470, 500, '''<div class="note" style="transform:rotate(-1.5deg);min-height:440px"><div class="lbl" style="margin-bottom:14px">NEFT VA GAZ IMPORTI</div>
      <div class="li">Rossiya</div><div class="li">Shimoliy Afrika</div><div class="li">Fors ko‘rfazi davlatlari</div></div>''') +
    box(720, 470, 500, '''<div class="note" style="transform:rotate(1deg);min-height:440px"><div class="lbl" style="margin-bottom:14px">KO‘MIR QAZIB OLINADI</div>
      <div class="chips" style="gap:12px"><span class="chip">Germaniya</span><span class="chip">Rossiya</span><span class="chip">Ukraina</span>
      <span class="chip">Polsha</span><span class="chip">Chexiya</span></div>
      <div style="font:500 28px/1.4 Quicksand;margin-top:22px">Germaniya 2018-yildan ko‘mirning asosiy qismini <b>Avstraliyadan</b> import qiladi.</div></div>''') +
    box(1260, 470, 500, '''<div class="note" style="transform:rotate(-1deg);min-height:440px"><div class="lbl" style="margin-bottom:10px">ELEKTR STANSIYALARI</div>
      <div style="font:500 29px/1.4 Quicksand"><b>IES</b> — asosan dengiz portlari va katta shaharlarda.</div>
      <div style="font:500 29px/1.4 Quicksand;margin-top:16px"><b>GES</b> — Dunay va irmoqlari, Rona, Reyn, Dnepr, Volga daryolarida.</div></div>'''),
    ttl_w=940))

# 9 — metallurgiya (interaktiv)
S.append(content_slide(9, "g9", "METALLURGIYA",
    box(180, 290, 1560, '''<div class="tabs" id="mtabs"><button class="tabb on" data-i="0">Qora metallurgiya</button>
      <button class="tabb" data-i="1">Alyuminiy</button><button class="tabb" data-i="2">Mis</button></div>''') +
    box(180, 430, 1560, '<div id="mbody"></div>'),
    deco=polaroid("land1", 1420, 300, 340, 440, 4, "0 0 400 560") + stamp(1500, 880, 320), ttl_w=740))

# 10 — yengil sanoat va qishloq xo'jaligi
S.append(content_slide(10, "g10", "YENGIL SANOAT · QISHLOQ XO‘JALIGI",
    box(180, 300, 700, '''<div class="note" style="transform:rotate(-1.5deg);min-height:600px"><div class="hand" style="margin-bottom:16px">Yengil sanoat</div>
      <div style="font:500 31px/1.45 Quicksand">Oldingi ahamiyatini birmuncha yo‘qotdi.</div>
      <div class="lbl" style="margin:22px 0 12px;font-size:32px">ESKI TO‘QIMACHILIK RAYONLARI</div>
      <div class="li" style="font-size:31px"><b>Lankashir</b> va <b>Yorkshir</b> — Buyuk Britaniya</div>
      <div class="li" style="font-size:31px"><b>Lodz</b> — Polsha</div>
      <div style="font:500 31px/1.45 Quicksand;margin-top:8px">So‘nggi yillarda <b>Janubiy Yevropaga</b> ko‘chmoqda.</div></div>''') +
    box(940, 300, 820, '''<div class="note" style="transform:rotate(1deg);min-height:600px"><div class="hand" style="margin-bottom:16px">Qishloq xo‘jaligi</div>
      <div class="lbl" style="font-size:32px;margin-bottom:8px">SHIMOLIY VA G‘ARBIY YEVROPA</div>
      <div style="font:500 31px/1.45 Quicksand"><b>Ko‘p tarmoqli chorvachilik</b> yuqori darajada rivojlangan — xalqaro ixtisoslashuv tarmog‘i.</div>
      <div class="lbl" style="font-size:32px;margin:24px 0 8px">JANUBIY YEVROPA</div>
      <div style="font:500 31px/1.45 Quicksand"><b>Dehqonchilik</b> ustun. Italiya, Ispaniya, Portugaliya, Gretsiya — <b>zaytun</b>, <b>kungaboqar</b> va
      subtropik mevalar yetishtirishda dunyoda yetakchi.</div></div>''') +
    tape(130, 290, 200, -32) + tape(1640, 290, 200, 32),
    ttl_w=1380))

# 11 — turizm (ustunlar)
S.append(content_slide(11, "g11", "XALQARO TURIZM",
    box(180, 290, 1560, '<div class="txt">Yevropa turizm <b>yuqori darajada rivojlangan</b> mintaqa. Yiliga turistik sayohat qiladi:</div>') +
    box(180, 430, 1100, '''<div id="tour">
      <div class="lbl" style="margin-bottom:10px">FRANSIYA</div><div style="display:flex;align-items:center;gap:24px;margin-bottom:34px">
        <div class="bar" data-w="760"></div><span class="hand" style="font-size:56px;white-space:nowrap">70 mln dan ortiq</span></div>
      <div class="lbl" style="margin-bottom:10px">ITALIYA</div><div style="display:flex;align-items:center;gap:24px;margin-bottom:34px">
        <div class="bar" data-w="600" style="background:#b5603f"></div><span class="hand" style="font-size:56px;white-space:nowrap">50–60 mln</span></div>
      <div class="lbl" style="margin-bottom:10px">ISPANIYA</div><div style="display:flex;align-items:center;gap:24px">
        <div class="bar" data-w="600" style="background:#b5603f"></div><span class="hand" style="font-size:56px;white-space:nowrap">50–60 mln</span></div></div>''') +
    box(1340, 420, 430, '''<div class="note" style="transform:rotate(2.5deg)"><div class="lbl" style="margin-bottom:14px;font-size:32px">YIRIK TURISTIK MARKAZLAR HAM</div>
      <div class="li" style="font-size:30px;margin-bottom:8px">Shveysariya</div><div class="li" style="font-size:30px;margin-bottom:8px">Portugaliya</div>
      <div class="li" style="font-size:30px;margin-bottom:8px">Germaniya</div><div class="li" style="font-size:30px;margin-bottom:8px">Avstriya</div>
      <div class="li" style="font-size:30px;margin-bottom:8px">Buyuk Britaniya</div><div class="li" style="font-size:30px;margin-bottom:0">Gretsiya</div></div>''') +
    tape(1700, 375, 150, 38),
    ttl_w=800))

# 12 — savol va topshiriqlar (darslikdagi)
S.append(content_slide(12, "g12", "SAVOL VA TOPSHIRIQLAR",
    box(190, 310, 1100, '''<div class="txt" style="font-size:36px">
      <div class="li n" style="font-size:36px;margin-bottom:26px">1. Yevropadagi qaysi davlatlar <b>«Katta yettilik»</b> guruhiga kiradi?</div>
      <div class="li n" style="font-size:36px;margin-bottom:26px">2. <b>Yevropa Ittifoqiga</b> nechta davlat a’zo?</div>
      <div class="li n" style="font-size:36px;margin-bottom:26px">3. Yevropa davlatlarida <b>yoqilg‘i-energetika</b> majmuasining rivojlanishi haqida ma’lumot bering.</div>
      <div class="li n" style="font-size:36px;margin-bottom:0">4. Yevropadagi qaysi davlatlar xalqaro <b>turizmning</b> yirik markazlari hisoblanadi?</div></div>
      <div class="note" style="margin-top:44px;transform:rotate(-1deg);display:inline-block"><b>Uyga vazifa:</b> 25-§ (72–74-bet), savollarga yozma javob.</div>''') +
    "",
    deco=polaroid("land1", 1400, 270, 380, 520, -4, "0 0 400 560") + fern(1730, 660, 190, 4),
    ttl_w=900))

SCRIPT = r"""
<script>
/* Sayt ko'rgichi bilan protokol (frontend/src/lib/presentation-demo/embed.ts). */
const EMBED=new URLSearchParams(location.search).has("embed")&&parent!==window;
if(EMBED)document.documentElement.classList.add("embed");
function tell(m){if(EMBED)parent.postMessage(m,"*");}
const stage=document.getElementById("stage"),wrap=document.getElementById("wrap");
function fit(){const s=Math.min(wrap.clientWidth/1920,wrap.clientHeight/1080)*(EMBED?1:.98);stage.style.transform="translate(-50%,-50%) scale("+s+")";}
addEventListener("resize",fit);fit();
const slides=[...document.querySelectorAll(".slide")];let cur=0;
function go(i){cur=Math.max(0,Math.min(slides.length-1,i));slides.forEach((s,k)=>s.classList.toggle("on",k===cur));
 document.getElementById("num").textContent=cur+1+" / "+slides.length;onShow(slides[cur].id);tell({type:"pd-index",index:cur});}
document.getElementById("prev").onclick=()=>go(cur-1);document.getElementById("next").onclick=()=>go(cur+1);
addEventListener("keydown",e=>{
 if(EMBED){if(["ArrowRight","ArrowLeft","PageDown","PageUp","Home","End","f","F"].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();tell({type:"pd-key",key:e.key});}return;}
 if(e.key==="ArrowRight")go(cur+1);if(e.key==="ArrowLeft")go(cur-1);});
addEventListener("message",e=>{if(e.source!==parent)return;
 const m=e.data;if(m&&m.type==="pd-go"&&Number.isInteger(m.index)&&m.index!==cur)go(m.index);});
const still=matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(pointer: coarse)").matches;
if(!still)addEventListener("mousemove",e=>{const nx=(e.clientX/innerWidth-.5)*2,ny=(e.clientY/innerHeight-.5)*2;
 document.querySelectorAll(".slide.on .layer").forEach(l=>{const d=+l.dataset.d;l.style.transform="translate("+(-nx*d).toFixed(1)+"px,"+(-ny*d).toFixed(1)+"px)";});});

/* Yirtilgan qog'oz qirralari (shablondan). */
function rng(s){s=s*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280;};}
function tornPath(w,h,seed,amp,step){const r=rng(seed),pts=[];
 const edge=(x0,y0,x1,y1)=>{const n=Math.max(2,Math.round(Math.hypot(x1-x0,y1-y0)/step));
  for(let i=0;i<n;i++){const t=i/n,nx=-(y1-y0),ny=x1-x0,l=Math.hypot(nx,ny)||1,o=(r()-.5)*2*amp;pts.push([x0+(x1-x0)*t+nx/l*o,y0+(y1-y0)*t+ny/l*o]);}};
 edge(0,0,w,0);edge(w,0,w,h);edge(w,h,0,h);edge(0,h,0,0);
 return"polygon("+pts.map(p=>p[0].toFixed(1)+"px "+p[1].toFixed(1)+"px").join(",")+")";}
document.querySelectorAll("[data-tear]").forEach(el=>{const w=parseFloat(el.style.width),h=parseFloat(el.style.height),
 cp=tornPath(w,h,+el.dataset.tear,+el.dataset.amp,+el.dataset.step);el.querySelector(".fill").style.clipPath=cp;
 const np=el.querySelector(".newsprint");if(np){np.style.cssText="position:absolute;inset:0;clip-path:"+cp;const r=rng(+np.dataset.seed);let y=22,html="";
  while(y<h-16){const lw=w*(.45+r()*.5);html+='<div style="position:absolute;left:30px;top:'+y+'px;width:'+lw+'px;height:6px;background:#6d665b;opacity:.35"></div>';y+=15;if(r()<.12)y+=12;}
  np.innerHTML=html;}});

/* 1-slayd: kompas strelkasi sichqonchaga qaraydi. */
const needle=document.getElementById("needle"),comp=document.getElementById("compass");
addEventListener("mousemove",e=>{if(!document.getElementById("g1").classList.contains("on"))return;
 const r=comp.getBoundingClientRect(),cx=r.left+r.width*.5,cy=r.top+r.height*(200/360);
 needle.style.transform="rotate("+(Math.atan2(e.clientY-cy,e.clientX-cx)*180/Math.PI+90).toFixed(1)+"deg)";});

function chips(list,cls){return'<div class="chips">'+list.map(c=>'<span class="chip '+(cls||"")+'">'+c+'</span>').join("")+'</div>';}
function tabsOn(id,i){document.querySelectorAll("#"+id+" .tabb").forEach(b=>b.classList.toggle("on",+b.dataset.i===i));}

/* 4-slayd: Yevropa Ittifoqi bosqichlari (darslik, 72-bet). */
const EU=[
 ["6","TA DAVLAT","<div class='lbl' style='margin-bottom:18px'>ASOSCHILAR</div>"+chips(["GFR","Fransiya","Italiya","Belgiya","Niderlandiya","Lyuksemburg"])+
  "<div class='txt' style='margin-top:30px;font-size:33px'>Dastlab <b>1950-yillarda</b> 6 ta davlatni birlashtirgan holda shakllana boshladi.</div>"],
 ["+","KENGAYISH","<div class='lbl' style='margin-bottom:18px'>SOBIQ SOTSIALISTIK DAVLATLAR QO‘SHILDI</div>"+chips(["Chexiya","Slovakiya","Vengriya","Latviya","Litva","Estoniya","va boshqalar"],"r")+
  "<div class='txt' style='margin-top:30px;font-size:33px'>YI bir nechta kengayish to‘lqinini boshidan kechirdi; ayniqsa <b>XXI asrning birinchi o‘n yilligida</b> ancha kengaydi.</div>"],
 ["28","TA DAVLAT","<div class='txt' style='font-size:34px'>2018-yil holatiga ko‘ra YI tarkibida <b>28 ta davlat</b>, shu jumladan <b>Osiyoda</b> joylashgan <b>Kipr</b> ham bor.</div>"+
  "<div class='note' style='margin-top:30px;transform:rotate(-1deg)'><b>Buyuk Britaniya</b> YI tarkibidan bosqichma-bosqich chiqib ketmoqda.</div>"]];
function euSet(i){const e=EU[i];tabsOn("eutabs",i);document.getElementById("eunum").textContent=e[0];document.getElementById("eunuml").textContent=e[1];
 const b=document.getElementById("eubody");b.innerHTML='<div class="pop">'+e[2]+'</div>';}
document.querySelectorAll("#eutabs .tabb").forEach(b=>b.onclick=()=>euSet(+b.dataset.i));euSet(0);

/* 6-slayd: avtomobil konsernlari. */
document.getElementById("cars").innerHTML=[["«Reno»","Fransiya"],["«Folksvagen»","GFR"],["«Mersedes-Benz»","GFR"],["«Fiat»","Italiya"],["«Volvo»","Shvetsiya"],["«Tatra»","Chexiya"]]
 .map((c,i)=>'<div class="note" style="padding:18px 24px;transform:rotate('+[-1.5,1,-.5,1.5,-1,.8][i]+'deg)"><div class="lbl" style="font-size:38px">'+c[0]+'</div><div style="font:500 28px Quicksand;margin-top:6px">'+c[1]+'</div></div>').join("");

/* 9-slayd: metallurgiya (darslik, 73-bet). */
const MT=[
 ["Temir rudasi va toshko‘mir zaxiralari mavjud bo‘lgan davlatlarda rivojlangan.",["Germaniya","Buyuk Britaniya","Fransiya","Ispaniya","Belgiya","Lyuksemburg","Polsha","Chexiya"],""],
 ["Rangli metallurgiyaning asosiy tarmog‘i. <b>Xomashyo</b> va <b>elektr energiyasi</b> bilan yaxshi ta’minlangan davlatlarda rivojlangan.",["Norvegiya","Islandiya","Fransiya","Vengriya","Ruminiya"],
  "So‘nggi paytlarda alyuminiy korxonalari asosan <b>rivojlanayotgan mamlakatlardan</b> olib kelinadigan xomashyoga tayanmoqda."],
 ["Rangli metallurgiyaning ikkinchi asosiy tarmog‘i.",["Germaniya","Fransiya","Buyuk Britaniya","Italiya","Belgiya","Polsha","Bosniya va Gersogovina"],""]];
function mtSet(i){const m=MT[i];tabsOn("mtabs",i);document.getElementById("mbody").innerHTML='<div class="pop"><div class="txt" style="max-width:1150px">'+m[0]+
 '</div><div style="margin-top:40px;max-width:1150px">'+chips(m[1],i===1?"r":"")+'</div>'+(m[2]?'<div class="note" style="margin-top:44px;max-width:1100px;transform:rotate(-1deg)">'+m[2]+'</div>':'')+'</div>';}
document.querySelectorAll("#mtabs .tabb").forEach(b=>b.onclick=()=>mtSet(+b.dataset.i));mtSet(0);

/* 11-slayd: ustunlar slayd ochilganda o'sadi. */
function onShow(id){const bars=document.querySelectorAll("#tour .bar");
 if(id==="g11")requestAnimationFrame(()=>requestAnimationFrame(()=>bars.forEach(b=>b.style.width=b.dataset.w+"px")));
 else bars.forEach(b=>b.style.width="0");}

go(0);tell({type:"pd-ready",count:slides.length});
</script>
"""

html = (head + '    <div id="wrap"><div id="stage"><div id="crumple"></div>\n' + "\n".join(S) +
        '\n</div></div>\n<div id="bar"><button id="prev">← Oldingi</button><span id="num"></span>'
        '<button id="next">Keyingi →</button></div>\n' + SCRIPT + "</body>\n</html>\n")
(root / "docs/prototype/geografiya-yevropa.html").write_text(html, encoding="utf-8")
pub = root / "frontend/public/presentations/geografiya-yevropa"
pub.mkdir(parents=True, exist_ok=True)
(pub / "index.html").write_text(html, encoding="utf-8")
print("ok", len(html), "slides:", len(S))
