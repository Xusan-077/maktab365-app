# Generates docs/prototype/kimyo-metallar.html from the kimyo.html template (head, fonts, SVG symbols).
import sys, pathlib

root = pathlib.Path(sys.argv[1])
src = (root / "docs/prototype/kimyo.html").read_text(encoding="utf-8")
head = src[: src.index('    <div id="wrap">')]
head = head.replace("<title>Kimyo shabloni (kodda)</title>",
                    "<title>Kimyo 9-sinf · 15-§. Metallarning tabiatda tarqalishi, olinishi va ishlatilishi</title>")

EXTRA_CSS = """
      .h {
        position: absolute; left: 300px; right: 220px; top: 200px; white-space: nowrap;
        font: 400 84px/1.05 "Marcellus"; color: #4a7c86;
      }
      .h.c { left: 0; right: 0; text-align: center; }
      .kick { font: 700 30px "Quicksand"; letter-spacing: 3px; color: #7aa3ab; text-transform: uppercase; }
      .body { position: absolute; left: 300px; width: 1320px; font: 500 38px/1.5 "Quicksand"; color: #4a7c86; }
      .body b { color: #2f5f69; font-weight: 700; }
      .body ul { list-style: none; }
      .body li { position: relative; padding-left: 50px; margin-top: 18px; }
      .body li::before {
        content: ""; position: absolute; left: 8px; top: 20px; width: 20px; height: 20px;
        border-radius: 50%; background: var(--dot, #3ec1b3);
      }
      .card {
        background: #fff; border: 3px solid #cfe0e4; border-radius: 34px; padding: 34px 36px;
        color: #4a7c86; font: 500 32px/1.45 "Quicksand";
      }
      .card .t { font: 700 40px/1.2 "Quicksand"; color: #2f5f69; margin: 14px 0 10px; }
      .tag {
        display: inline-block; font: 700 26px "Quicksand"; color: #fff; padding: 6px 22px; border-radius: 40px;
      }
      .term {
        display: inline-block; font: 400 84px "Marcellus"; color: #fff; background: #4a7c86;
        padding: 10px 50px 16px; border-radius: 30px;
      }
      .note {
        border-left: 10px solid #f8c63a; background: #fff8e1; border-radius: 0 26px 26px 0;
        padding: 24px 34px; font: 500 34px/1.45 "Quicksand"; color: #6b5a1e;
      }
      .eq {
        background: #fff; border: 3px solid #cfe0e4; border-radius: 30px; padding: 14px 34px;
        font: 600 40px/1.3 "Quicksand"; color: #2f5f69; display: flex; align-items: center; gap: 30px;
      }
      .eq small { font: 600 28px "Quicksand"; color: #7aa3ab; min-width: 300px; }
      .eq sub { font-size: 0.62em; }
      .ar { color: #ef6b5e; padding: 0 10px; }
      .step { display: flex; gap: 28px; align-items: flex-start; margin-top: 16px; }
      .step .n {
        flex: none; width: 66px; height: 66px; border-radius: 50%; background: #4a7c86; color: #fff;
        font: 700 34px/66px "Quicksand"; text-align: center;
      }
      .chip {
        width: 96px; height: 112px; border-radius: 22px; border: 3px solid transparent; cursor: pointer;
        font: 700 40px/1 "Quicksand"; color: #fff; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 8px; transition: transform .2s, border-color .2s;
      }
      .chip span { font-size: 14px; white-space: nowrap; font-weight: 600; opacity: .85; }
      .chip:hover { transform: translateY(-6px); }
      .chip.on { border-color: #2f5f69; transform: translateY(-10px); box-shadow: 0 10px 0 -4px #2f5f69; }
      #minfo { transition: opacity .25s; }
      .main { position: absolute; left: 300px; width: 1320px; top: 335px; bottom: 150px;
        display: flex; flex-direction: column; gap: 28px; }
      .main > * { position: static !important; flex-shrink: 0; }
      .card { font-size: 30px !important; }
      /* ?embed=1 — sayt ko'rgichi ichida: o'z paneli yo'q, sahna iframe'ni to'liq egallaydi. */
      html.embed, html.embed body { background: transparent; }
      html.embed #bar { display: none; }
      html.embed #wrap { inset: 0; }
      .grid { position: absolute; left: 300px; width: 1320px; display: grid; gap: 30px; }
"""
head = head.replace("    </style>", EXTRA_CSS + "    </style>", 1)

BG = """<div class="layer" data-d="6"><svg class="abs" style="left:0;top:0" width="1920" height="1080" viewBox="0 0 1920 1080">
<path d="M0 0 H1920 V170 C1560 270 1330 90 960 180 S330 100 0 190Z" fill="#E4EDEF"/>
<path d="M0 1080 V930 C380 830 700 980 1100 900 S1720 860 1920 930 V1080Z" fill="#E4EDEF"/>
<path d="M0 1080 V990 C300 940 640 1030 1000 980 S1600 950 1920 1000 V1080Z" fill="#DAE6E9"/></svg></div>"""

VB = {"fPink": (120, 130), "fYellow": (120, 130), "fGreen": (120, 130), "fTeal": (120, 130),
      "tPink": (90, 250), "tGreen": (90, 250), "tYel": (70, 140), "dna": (120, 220),
      "splat": (120, 120), "mol": (290, 210), "mag": (170, 230), "coral": (180, 220), "leafs": (120, 90)}


def u(sym, x, y, w, rot=0):
    vw, vh = VB[sym]
    h = round(w * vh / vw)
    tr = f";transform:rotate({rot}deg)" if rot else ""
    return (f'<svg class="abs" style="left:{x}px;top:{y}px{tr}" width="{w}" height="{h}" '
            f'viewBox="0 0 {vw} {vh}"><use href="#{sym}"/></svg>')


# Decorations stay in the corners so the 300..1620 x 190..900 text area stays clear.
DECOS = [
    [u("mol", 1590, 30, 280), u("splat", 40, 230, 110), u("tPink", -40, 720, 150, 38),
     u("tGreen", 110, 790, 120, 18), u("fYellow", 1720, 830, 150)],
    [u("dna", 1760, 50, 100, -12), u("splat", 1760, 560, 100), u("fGreen", -30, 760, 200, -14),
     u("fTeal", 1700, 820, 180)],
    [u("leafs", 60, 60, 110, -8), u("tYel", 1760, 40, 80, 10), u("splat", 1780, 480, 90),
     u("coral", 20, 790, 170, -20), u("mag", 1720, 790, 150, -8)],
    [u("fPink", 1700, 40, 150), u("splat", 60, 120, 100), u("mol", 20, 840, 230),
     u("tPink", 1780, 760, 110, 14)],
]


def slide(content, deco=0, on=False):
    d = DECOS[deco % len(DECOS)]
    return (f'<section class="slide{" on" if on else ""}">{BG}'
            f'<div class="layer" data-d="16">{"".join(d)}</div>'
            f'<div class="layer" data-d="26">{content}</div></section>')


def F(s):  # chemical formula: digits after a letter/paren become subscripts
    out, prev = "", ""
    for ch in s:
        if ch.isdigit() and (prev.isalpha() or (prev and prev in ")]") or (out.endswith("</sub>") and prev.isdigit())):
            out += f"<sub>{ch}</sub>"
        else:
            out += ch
        prev = ch
    return out.replace("</sub><sub>", "")


def eq(left, right, label="", cond=""):
    arrow = f'<span class="ar">{"<sup style=font-size:.55em>" + cond + "</sup>" if cond else ""}→</span>'
    lab = f"<small>{label}</small>" if label else ""
    return f'<div class="eq">{lab}<div>{left} {arrow} {right}</div></div>'


S = []

# 1 — title
S.append(slide(f"""
<div class="abs" style="left:0;right:0;top:250px;text-align:center" class="kick"><span class="kick">Kimyo · 9-sinf · 15-§</span></div>
<div class="abs" style="left:0;right:0;top:320px;text-align:center;font:400 124px/1.05 'Marcellus';color:#4a7c86">METALLARNING<br/>TABIATDA TARQALISHI</div>
<div class="abs" style="left:0;right:0;top:620px;text-align:center;font:500 48px 'Quicksand';color:#4a7c86">olinishi va ishlatilishi</div>
""".replace('style="left:0;right:0;top:250px;text-align:center" class="kick"', 'style="left:0;right:0;top:250px;text-align:center"'), 0, on=True))

# 2 — how metals occur in nature (cards)
S.append(slide(f"""
<div class="h">Metallar tabiatda qanday uchraydi?</div>
<div class="main"><div class="grid" style="top:360px;grid-template-columns:repeat(3,1fr)">
  <div class="card"><span class="tag" style="background:#f4bd3b">Erkin holda</span>
    <div class="t">Tug‘ma metallar</div>Kimyoviy faolligi <b>past</b> metallar: <b>Au, Pt, Ag</b>, ba’zan <b>Cu, Hg</b>. Ular sof bo‘lak (yombi, zarracha) holida topiladi.</div>
  <div class="card"><span class="tag" style="background:#ef6b5e">Birikma holida</span>
    <div class="t">Minerallar va rudalar</div>Faol va o‘rtacha faol metallar faqat <b>oksid, sulfid, karbonat, xlorid</b> kabi birikmalar tarkibida uchraydi.</div>
  <div class="card"><span class="tag" style="background:#3ec1b3">Eritma holida</span>
    <div class="t">Tabiiy suvlarda</div>Dengiz va ko‘l suvlarida <b>Na⁺, K⁺, Mg²⁺, Ca²⁺</b> ionlari tuzlar holida erigan bo‘ladi.</div>
</div>
<div class="body" style="top:820px;font-size:32px">Er po‘stlog‘ida eng ko‘p tarqalgan metallar: <b>Al</b> (≈ 8 %), <b>Fe</b> (≈ 5 %), <b>Ca, Na, K, Mg</b>.</div></div>
""", 1))

# 3 — interactive activity series
S.append(slide("""
<div class="h c" style="top:180px">Faollik qatori va tabiat</div>
<div class="abs" style="left:0;right:0;top:300px;text-align:center;font:500 30px 'Quicksand';color:#7aa3ab">Metallni bosing — u tabiatda qanday holda uchraydi?</div>
<div class="abs" id="chips" style="left:0;right:0;top:370px;display:flex;gap:14px;justify-content:center"></div>
<div class="abs" style="left:310px;right:310px;top:510px;display:flex;justify-content:space-between;font:700 26px 'Quicksand';color:#7aa3ab">
  <span>← faolroq: faqat birikmalarda</span><span>kam faol: erkin holda ham →</span></div>
<div class="abs card" id="minfo" style="left:400px;width:1120px;top:580px;min-height:280px"></div>
""", 2))

# 4 — definitions: mineral, ore
S.append(slide("""
<div class="h">Asosiy tushunchalar</div>
<div class="main"><div class="abs" style="left:300px;top:340px"><span class="term">Ruda</span></div>
<div class="body" style="top:480px">Tarkibida metall yoki uning birikmasi ko‘p bo‘lib, undan metallni olish <b>iqtisodiy jihatdan foydali</b> bo‘lgan tabiiy mineral xomashyo.</div>
<div class="abs note" style="left:300px;width:1320px;top:700px"><b>Mineral</b> — tarkibi va tuzilishi ma’lum bo‘lgan tabiiy kimyoviy birikma. Rudada foydali mineral bilan birga keraksiz tog‘ jinsi (<b>puch jins</b>) ham bo‘ladi.</div></div>
""", 3))

# 5 — ore types
S.append(slide(f"""
<div class="h">Rudalarning turlari</div>
<div class="main"><div class="grid" style="grid-template-columns:1fr 1fr;gap:24px">
  <div class="card" style="padding:24px 32px"><span class="tag" style="background:#ef6b5e">Oksidli</span> <b style="font:700 34px Quicksand;color:#2f5f69;margin-left:12px">Oksidlar</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-top:14px"><div>{F("Fe2O3")} — gematit</div><div>{F("Fe3O4")} — magnetit</div><div>{F("Al2O3")}·nH<sub>2</sub>O — boksit</div><div>{F("SnO2")} — kassiterit</div></div></div>
  <div class="card" style="padding:24px 32px"><span class="tag" style="background:#f4bd3b">Sulfidli</span> <b style="font:700 34px Quicksand;color:#2f5f69;margin-left:12px">Sulfidlar</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-top:14px"><div>{F("ZnS")} — rux aldamasi</div><div>{F("PbS")} — galenit</div><div>{F("Cu2S")} — mis yaltirog‘i</div><div>{F("HgS")} — kinovar</div></div></div>
  <div class="card" style="padding:24px 32px"><span class="tag" style="background:#3c80de">Karbonatli</span> <b style="font:700 34px Quicksand;color:#2f5f69;margin-left:12px">Karbonatlar</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-top:14px"><div>{F("CaCO3")} — ohaktosh</div><div>{F("MgCO3")} — magnezit</div><div>{F("FeCO3")} — siderit</div></div></div>
  <div class="card" style="padding:24px 32px"><span class="tag" style="background:#6bbf8a">Xloridli</span> <b style="font:700 34px Quicksand;color:#2f5f69;margin-left:12px">Galogenidlar</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-top:14px"><div>NaCl — osh tuzi</div><div>KCl — silvin</div><div>KCl·{F("MgCl2")}·6H<sub>2</sub>O — karnallit</div></div></div>
</div></div>
""", 0))

# 6 — metallurgy definition + stages
S.append(slide("""
<div class="h">Metallarni olish</div>
<div class="main"><div class="abs" style="left:300px;top:320px"><span class="term" style="font-size:68px">Metallurgiya</span></div>
<div class="body" style="top:445px">Rudalardan metallar va qotishmalar olish haqidagi fan va sanoat tarmog‘i.</div>
<div class="body" style="top:540px;font-size:34px">
  <div class="step"><div class="n">1</div><div><b>Boyitish</b> — rudadan puch jinsni ajratish (masalan, <b>flotatsiya</b>).</div></div>
  <div class="step"><div class="n">2</div><div><b>Tayyorlash</b> — sulfid va karbonatlarni kuydirib, <b>oksidga</b> aylantirish.</div></div>
  <div class="step"><div class="n">3</div><div><b>Qaytarish</b> — metall ionini erkin metallgacha qaytarish: M<sup>n+</sup> + n e⁻ → M<sup>0</sup></div></div>
</div></div>
""", 1))

# 7 — interactive methods
S.append(slide("""
<div class="h c" style="top:170px">Olinish usullari</div>
<div class="abs" id="mpills" style="left:0;right:0;top:310px;display:flex;gap:26px;justify-content:center">
  <button class="pill on" data-m="pyro">Pirometallurgiya</button><button class="pill" data-m="hydro">Gidrometallurgiya</button><button class="pill" data-m="electro">Elektrometallurgiya</button>
</div>
<div class="abs" style="left:300px;width:1320px;top:430px;display:flex;flex-direction:column;gap:30px">
<div id="mdesc" style="font:500 36px/1.45 'Quicksand';color:#4a7c86"></div>
<div id="meqs" style="display:flex;flex-direction:column;gap:18px"></div></div>
""", 2))

# 8 — reducing agents (formula slide)
S.append(slide(f"""
<div class="h">Qaytaruvchilar</div>
<div class="main"><div class="body" style="font-size:34px">Yuqori haroratda oksiddan metallni qaytaradi:</div>
<div class="abs" style="left:300px;width:1320px;display:flex;flex-direction:column;gap:16px">
  {eq(F("Fe2O3 + 3CO"), F("2Fe + 3CO2"), "is gazi (CO)", "t°")}
  {eq(F("ZnO + C"), F("Zn + CO"), "ko‘mir (C)", "t°")}
  {eq(F("WO3 + 3H2"), F("W + 3H2O"), "vodorod (H₂)", "t°")}
  {eq(F("Cr2O3 + 2Al"), F("2Cr + Al2O3"), "alyuminotermiya", "t°")}
</div></div>
""", 3))

# 9 — example: zinc from sphalerite
S.append(slide(f"""
<div class="h">Misol: rux aldamasidan rux</div>
<div class="main"><div class="body" style="top:320px;font-size:36px">Sulfidli ruda avval kuydiriladi, so‘ng hosil bo‘lgan oksid ko‘mir bilan qaytariladi.</div>
<div class="body" style="top:420px;font-size:36px">
  <div class="step"><div class="n">1</div><div><b>Kuydirish:</b> {F("2ZnS + 3O2")} <span class="ar">→</span> {F("2ZnO + 2SO2")}↑</div></div>
  <div class="step"><div class="n">2</div><div><b>Qaytarish:</b> {F("ZnO + C")} <span class="ar">→</span> Zn + CO↑</div></div>
</div>
<div class="abs note" style="left:300px;width:1320px;top:700px;border-left-color:#3ec1b3;background:#e3f6f3;color:#2f5f69">Ajralib chiqqan <b>SO<sub>2</sub></b> havoni ifloslantirmasligi uchun undan <b>sulfat kislota</b> ishlab chiqariladi.</div></div>
""", 0))

# 10 — uses (cards)
S.append(slide("""
<div class="h">Metallarning ishlatilishi</div>
<div class="main"><div class="grid" style="top:330px;grid-template-columns:repeat(3,1fr);gap:24px">
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#7a8a99">Fe</span><div class="t" style="font-size:34px">Temir</div>Cho‘yan va po‘lat: mashina, ko‘prik, bino karkasi.</div>
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#3c80de">Al</span><div class="t" style="font-size:34px">Alyuminiy</div>Yengil: samolyot, idish, elektr simlari.</div>
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#e8873a">Cu</span><div class="t" style="font-size:34px">Mis</div>Elektr o‘tkazuvchanligi yuqori: sim va kabellar.</div>
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#3ec1b3">Ti</span><div class="t" style="font-size:34px">Titan</div>Mustahkam, zanglamaydi: raketa, tibbiy implantlar.</div>
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#ef6b5e">W</span><div class="t" style="font-size:34px">Volfram</div>Eng qiyin suyuqlanadi: lampa tolasi, kesuvchi asbob.</div>
  <div class="card" style="padding:26px 32px"><span class="tag" style="background:#f4bd3b">Au · Ag</span><div class="t" style="font-size:34px">Oltin, kumush</div>Zargarlik, elektronika, tangalar.</div>
</div></div>
""", 1))

# 11 — Uzbekistan
S.append(slide("""
<div class="h">O‘zbekistonda metallurgiya</div>
<div class="main"><div class="grid" style="top:340px;grid-template-columns:repeat(3,1fr)">
  <div class="card"><span class="tag" style="background:#e8873a">Olmaliq</span><div class="t">Olmaliq KMK</div>Mis, rux, qo‘rg‘oshin, shuningdek oltin va kumush ishlab chiqariladi.</div>
  <div class="card"><span class="tag" style="background:#f4bd3b">Navoiy</span><div class="t">Navoiy KMK</div>Muruntov — dunyodagi eng yirik oltin konlaridan biri.</div>
  <div class="card"><span class="tag" style="background:#7a8a99">Bekobod</span><div class="t">Metallurgiya kombinati</div>Qora metallurgiya: po‘lat va prokat ishlab chiqaradi.</div>
</div></div>
""", 2))

# 12 — end
S.append(slide("""
<div class="h c" style="top:180px">Bugun o‘rgandik</div>
<div class="body" style="top:330px;left:380px;width:1160px;font-size:33px"><ul>
  <li style="--dot:#f4bd3b">Kam faol metallar (Au, Pt, Ag) tabiatda <b>erkin holda</b>, faollari — <b>birikmalar</b> holida uchraydi.</li>
  <li style="--dot:#ef6b5e"><b>Ruda</b> — metall olish foydali bo‘lgan mineral xomashyo: oksidli, sulfidli, karbonatli, xloridli.</li>
  <li style="--dot:#3c80de">Usullar: <b>piro-</b>, <b>gidro-</b> va <b>elektrometallurgiya</b>.</li>
  <li style="--dot:#6bbf8a">Qaytaruvchilar: C, CO, H<sub>2</sub>, Al, Mg; eng faol metallar — <b>elektroliz</b> bilan.</li>
</ul></div>
<div class="abs note" style="left:380px;width:1160px;top:720px;font-size:30px"><b>Uyga vazifa:</b> 15-§ ni o‘qish, darslikdagi savol va topshiriqlarni bajarish.</div>
""", 3))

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
document.getElementById("num").textContent=cur+1+" / "+slides.length;tell({type:"pd-index",index:cur});}
document.getElementById("prev").onclick=()=>go(cur-1);document.getElementById("next").onclick=()=>go(cur+1);
addEventListener("keydown",e=>{
 if(EMBED){if(["ArrowRight","ArrowLeft","PageDown","PageUp","Home","End","f","F"].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();tell({type:"pd-key",key:e.key});}return;}
 if(e.key==="ArrowRight"||e.key===" ")go(cur+1);if(e.key==="ArrowLeft")go(cur-1);});
addEventListener("message",e=>{if(e.source!==parent)return;
 const m=e.data;if(m&&m.type==="pd-go"&&Number.isInteger(m.index)&&m.index!==cur)go(m.index);});
go(0);tell({type:"pd-ready",count:slides.length});
const still=matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(pointer: coarse)").matches;
if(!still)addEventListener("mousemove",e=>{const nx=(e.clientX/innerWidth-.5)*2,ny=(e.clientY/innerHeight-.5)*2;
document.querySelectorAll(".slide.on .layer").forEach(l=>{const d=+l.dataset.d;l.style.transform="translate("+(-nx*d).toFixed(1)+"px,"+(-ny*d).toFixed(1)+"px)";});});

/* faollik qatori: metall → tabiatda uchrashi */
const M=[
 ["K","Kaliy","Faqat birikmalarda","KCl — silvin, KCl·MgCl<sub>2</sub>·6H<sub>2</sub>O — karnallit","Suyuqlanmasini elektroliz qilish"],
 ["Ca","Kalsiy","Faqat birikmalarda","CaCO<sub>3</sub> — ohaktosh, bo‘r, marmar","CaCl<sub>2</sub> suyuqlanmasini elektroliz qilish"],
 ["Na","Natriy","Faqat birikmalarda","NaCl — osh tuzi (dengiz suvi, tuz konlari)","2NaCl (suyuqlanma) → 2Na + Cl<sub>2</sub>↑ — elektroliz"],
 ["Mg","Magniy","Faqat birikmalarda","MgCO<sub>3</sub> — magnezit, dengiz suvidagi Mg<sup>2+</sup>","MgCl<sub>2</sub> suyuqlanmasini elektroliz qilish"],
 ["Al","Alyuminiy","Faqat birikmalarda","Al<sub>2</sub>O<sub>3</sub>·nH<sub>2</sub>O — boksit","Al<sub>2</sub>O<sub>3</sub> ning kriolitdagi suyuqlanmasini elektroliz qilish"],
 ["Zn","Rux","Faqat birikmalarda","ZnS — rux aldamasi","Kuydirish, so‘ng ko‘mir bilan qaytarish"],
 ["Fe","Temir","Faqat birikmalarda (meteoritlar bundan mustasno)","Fe<sub>2</sub>O<sub>3</sub> — gematit, Fe<sub>3</sub>O<sub>4</sub> — magnetit","Domna pechida CO bilan qaytarish"],
 ["Sn","Qalay","Birikmalarda","SnO<sub>2</sub> — kassiterit","Ko‘mir bilan qaytarish"],
 ["Pb","Qo‘rg‘oshin","Birikmalarda","PbS — galenit","Kuydirish, so‘ng ko‘mir bilan qaytarish"],
 ["Cu","Mis","Asosan birikmalarda, ba’zan erkin holda","Cu<sub>2</sub>S — mis yaltirog‘i, CuFeS<sub>2</sub> — xalkopirit","Pirometallurgiya yoki gidrometallurgiya"],
 ["Hg","Simob","Birikmalarda, ba’zan erkin tomchilar","HgS — kinovar","Kinovarni havoda kuydirish"],
 ["Ag","Kumush","Erkin holda va birikmalarda","Ag<sub>2</sub>S — argentit","Gidrometallurgiya"],
 ["Pt","Platina","Erkin holda (tug‘ma)","Tug‘ma platina donachalari","Boyitish va tozalash"],
 ["Au","Oltin","Erkin holda (tug‘ma)","Tug‘ma oltin — yombi va qum zarrachalari","Boyitish, sianid eritmasi bilan ajratish"]];
const chips=document.getElementById("chips"),minfo=document.getElementById("minfo");
M.forEach((m,i)=>{const t=i/(M.length-1);const c="hsl("+(4+t*42)+","+(72-t*10)+"%,"+(56+t*4)+"%)";
 const b=document.createElement("button");b.className="chip";b.style.background=c;b.innerHTML=m[0]+"<span>"+m[1]+"</span>";
 b.onclick=()=>pick(i);chips.appendChild(b);});
function pick(i){const m=M[i];[...chips.children].forEach((b,k)=>b.classList.toggle("on",k===i));
 minfo.innerHTML='<div class="t" style="margin-top:0">'+m[1]+' ('+m[0]+')</div>'+
 '<div><b>Tabiatda:</b> '+m[2]+'</div><div><b>Asosiy minerali:</b> '+m[3]+'</div><div><b>Olinishi:</b> '+m[4]+'</div>';}
pick(13);

/* olinish usullari */
const ar=' <span class="ar">→</span> ';
const MT={
 pyro:["<b>Pirometallurgiya</b> — yuqori haroratda oksidlardan metallni C, CO, H<sub>2</sub> yoki faolroq metall bilan qaytarish. Temir, rux, qo‘rg‘oshin shunday olinadi.",
  [["is gazi bilan","Fe<sub>2</sub>O<sub>3</sub> + 3CO"+ar+"2Fe + 3CO<sub>2</sub>"],["magniytermiya","TiCl<sub>4</sub> + 2Mg"+ar+"Ti + 2MgCl<sub>2</sub>"]]],
 hydro:["<b>Gidrometallurgiya</b> — rudadagi metall birikmasini eritmaga o‘tkazib, so‘ng eritmadan faolroq metall yoki elektroliz yordamida ajratish.",
  [["eritmaga o‘tkazish","CuO + H<sub>2</sub>SO<sub>4</sub>"+ar+"CuSO<sub>4</sub> + H<sub>2</sub>O"],["siqib chiqarish","CuSO<sub>4</sub> + Fe"+ar+"FeSO<sub>4</sub> + Cu"]]],
 electro:["<b>Elektrometallurgiya</b> — birikmalar suyuqlanmasi yoki eritmasidan elektr toki yordamida metall olish. Eng faol metallar (Na, K, Ca, Mg, Al) faqat shunday olinadi.",
  [["NaCl suyuqlanmasi","2NaCl"+ar+"2Na + Cl<sub>2</sub>↑"],["Al<sub>2</sub>O<sub>3</sub> (kriolitda)","2Al<sub>2</sub>O<sub>3</sub>"+ar+"4Al + 3O<sub>2</sub>↑"]]]};
function setM(k){document.getElementById("mdesc").innerHTML=MT[k][0];
 document.getElementById("meqs").innerHTML=MT[k][1].map(e=>'<div class="eq"><small>'+e[0]+'</small><div>'+e[1]+'</div></div>').join("");
 document.querySelectorAll("#mpills .pill").forEach(b=>b.classList.toggle("on",b.dataset.m===k));}
document.querySelectorAll("#mpills .pill").forEach(b=>b.onclick=()=>setM(b.dataset.m));setM("pyro");
</script>
"""

html = (head + '    <div id="wrap"><div id="stage">\n' + "\n".join(S) +
        '\n</div></div>\n<div id="bar"><button id="prev">← Oldingi</button><span id="num"></span>'
        '<button id="next">Keyingi →</button></div>\n' + SCRIPT + "</body>\n</html>\n")
out = root / "docs/prototype/kimyo-metallar.html"
out.write_text(html, encoding="utf-8")
(root / "frontend/public/presentations/kimyo-metallar/index.html").write_text(html, encoding="utf-8")
print(out, len(html), "slides:", len(S))
