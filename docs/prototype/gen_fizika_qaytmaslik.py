# Fizika 9-sinf, 24-§ «Issiqlik jarayonlarining qaytmasligi. Termodinamikaning ikkinchi qonuni» — fizika.html shablonidan.
# Mazmun: darslik365.uz, 9-sinf Fizika darsligi, 72–73-bet.
# Ishga tushirish (repo ildizidan): python docs/prototype/gen_fizika_qaytmaslik.py .
# Natija: docs/prototype/fizika-qaytmaslik.html va frontend/public/presentations/fizika-qaytmaslik/index.html
import pathlib
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
src = (root / "docs/prototype/fizika.html").read_text(encoding="utf-8")
head = src[: src.index('    <div id="wrap">')]
head = head.replace(head[head.index("<title>"): head.index("</title>") + 8],
                    "<title>Fizika 9-sinf · 24-§. Issiqlik jarayonlarining qaytmasligi</title>")

EXTRA_CSS = """
      html.embed, html.embed body { background: transparent; }
      html.embed #bar { display: none; }
      html.embed #wrap { inset: 0; }
      .kick { position: absolute; font: 700 34px/1 "Quicksand"; letter-spacing: .22em; text-transform: uppercase; }
      .def { position: absolute; background: var(--paper); border: 6px solid var(--ink); box-shadow: 14px 14px 0 var(--ink);
        padding: 34px 42px; font: 500 40px/1.4 "Quicksand"; }
      .def b { font-weight: 700; }
      .def .tag { display: inline-block; background: var(--ink); color: var(--paper); font: 700 26px/1 "Quicksand";
        letter-spacing: .18em; padding: 10px 18px; margin-bottom: 20px; }
      .body b { font-weight: 700; }
      .card { position: absolute; border: 5px solid var(--ink); padding: 28px 32px; font: 500 34px/1.4 "Quicksand"; background: var(--paper); }
      .card b { font-weight: 700; }
      .card .n { font: 700 64px/1 "Rokkitt"; margin-bottom: 10px; }
      .btn { font: 700 32px/1 "Quicksand"; color: var(--paper); background: var(--ink); border: 5px solid var(--ink);
        padding: 18px 30px; cursor: pointer; transition: transform .15s; }
      .btn.o { background: var(--paper); color: var(--ink); }
      .btn:hover { transform: translate(-3px,-3px); box-shadow: 6px 6px 0 var(--ink); }
      .btns { position: absolute; display: flex; gap: 22px; }
      .no { position: absolute; border: 5px dashed var(--ink); padding: 22px 30px; font: 500 34px/1.4 "Quicksand";
        background: var(--paper); opacity: 0; transform: translateY(12px); transition: opacity .35s, transform .35s; }
      .no.on { opacity: 1; transform: none; }
      .no b { font-weight: 700; }
      .hatch { fill: url(#hatch); }
"""
head = head.replace("    </style>", EXTRA_CSS + "    </style>", 1)


def use(sym, x, y, w, h, vb, d="", cls="abs ink"):
    return f'<svg class="{cls}" style="left:{x}px;top:{y}px;{d}" width="{w}" height="{h}" viewBox="{vb}"><use href="#{sym}"/></svg>'


def hand(text, x, y, rot=-2, size=70):
    return f'<div class="hand" style="left:{x}px;top:{y}px;transform:rotate({rot}deg);font-size:{size}px">{text}</div>'


def slide(back, mid, front, on=False):
    return (f'<section class="slide{" on" if on else ""}">\n'
            f'  <div class="layer" data-d="8">{back}</div>\n'
            f'  <div class="layer" data-d="16">{mid}</div>\n'
            f'  <div class="layer" data-d="26">{front}</div>\n</section>')


def ttl(text, x=150, y=90, size=110):
    return f'<div class="title" style="left:{x}px;top:{y}px;font-size:{size}px">{text}</div>'


# Qo'shimcha siyoh rasmlar (original, kodda chizilgan).
SYMS = """
<svg width="0" height="0" style="position:absolute"><defs>
  <symbol id="thermo" viewBox="0 0 120 400">
    <g stroke="#161616" stroke-width="7" fill="none" stroke-linecap="round">
      <path d="M40 300 V40 A20 20 0 0 1 80 40 V300"/><circle cx="60" cy="335" r="42"/>
      <g stroke-width="5"><line x1="80" y1="80" x2="104" y2="80"/><line x1="80" y1="130" x2="96" y2="130"/>
      <line x1="80" y1="180" x2="104" y2="180"/><line x1="80" y1="230" x2="96" y2="230"/></g></g>
    <rect x="50" y="150" width="20" height="170" fill="#161616"/><circle cx="60" cy="335" r="30" fill="#161616"/>
  </symbol>
  <symbol id="flame" viewBox="0 0 200 240">
    <g stroke="#161616" stroke-width="7" stroke-linejoin="round" fill="none">
      <path d="M100 12 C140 70 178 100 170 160 C164 208 132 228 100 228 C68 228 36 208 30 160 C24 112 70 96 80 40 C96 70 110 80 100 12Z"/>
      <path d="M100 110 C120 140 136 156 130 184 C126 204 114 212 100 212 C86 212 74 204 70 184 C66 164 90 150 100 110Z" fill="url(#hatch)"/></g>
  </symbol>
  <symbol id="gear" viewBox="0 0 200 200">
    <g stroke="#161616" stroke-width="7" fill="none">
      <circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="22" fill="#161616"/>
      <g stroke-width="22" stroke-linecap="butt">""" + "".join(
        f'<line x1="100" y1="22" x2="100" y2="40" transform="rotate({a} 100 100)"/>' for a in range(0, 360, 45)) + """</g></g>
  </symbol>
</defs></svg>
"""

S = []

# 1 — titul
S.append(slide(
    use("gear", 40, 40, 260, 260, "0 0 200 200", "", "abs atom ink") + use("gear", 1640, 60, 220, 220, "0 0 200 200", "transform:rotate(20deg)"),
    use("thermo", 210, 560, 150, 500, "0 0 120 400") + use("flame", 1450, 640, 330, 396, "0 0 200 240"),
    hand("Q: issiq → sovuq", 460, 130, -4) + hand("ΔU = Q + A", 820, 905, -2) +
    '<div class="kick" style="left:566px;top:270px">Fizika · 9-sinf · 24-mavzu</div>' +
    ttl("Issiqlik<br>jarayonlarining<br>qaytmasligi", 560, 330, 140) +
    '<div class="body" style="left:566px;top:780px;font-size:50px">Termodinamikaning ikkinchi qonuni</div>',
    on=True))

# 2 — qaytar jarayonlar (interaktiv mayatnik va prujina, 31-rasm)
S.append(slide(
    use("hex", 1670, -60, 280, 280, "0 0 220 220", "transform:scaleX(-1)"),
    "",
    ttl("Qaytar jarayonlar") +
    '<div class="body" style="left:150px;top:250px;width:860px;font-size:40px">Tabiatda har qanday jarayon qaytmas. Ammo qaytar jarayonga '
    '<b>ancha yaqin</b> bo‘lgan mexanik jarayonlar ham bor.</div>'
    '<ul class="list" style="left:150px;top:500px;width:860px"><li style="font-size:38px"><b>Izolyatsiyalangan</b> sistemada</li>'
    '<li style="font-size:38px"><b>ishqalanish</b> va <b>noelastik deformatsiya</b> bo‘lmasa,</li>'
    '<li style="font-size:38px">mexanik jarayonlar <b>qaytar</b> bo‘ladi.</li></ul>'
    '<div class="body" style="left:150px;top:850px;width:860px;font-size:34px">Misol: matematik mayatnik va prujinadagi yukning tebranishi (31-rasm).</div>'
    '''<svg id="osc" class="abs ink" style="left:1080px;top:170px" width="720" height="640" viewBox="0 0 720 640">
      <g stroke="#161616" stroke-width="7" fill="none" stroke-linecap="round">
        <rect x="150" y="30" width="160" height="30" fill="url(#hatch)"/><line x1="230" y1="60" x2="230" y2="470" stroke-dasharray="10 12" stroke-width="4"/>
        <path d="M60 430 Q230 560 400 430" stroke-dasharray="6 14" stroke-width="5"/>
        <g id="pend"><line x1="230" y1="60" x2="230" y2="460"/><circle cx="230" cy="480" r="34" fill="#161616"/></g>
        <rect x="520" y="30" width="140" height="30" fill="url(#hatch)"/>
        <path id="spring" d=""/>
        <g id="load"><rect x="545" y="0" width="90" height="110" fill="url(#hatch)"/></g>
      </g></svg>'''
    '<div class="btns" style="left:1180px;top:860px"><button class="btn" id="oscbtn">▶ Tebrantirish</button></div>'))

# 3 — qaytar jarayon ta'rifi
S.append(slide(
    use("atom", 1620, 30, 260, 260, "0 0 200 200", "", "abs atom ink"),
    use("gear", 120, 760, 230, 230, "0 0 200 200"),
    ttl("Qaytar jarayon") +
    '<div class="def" style="left:150px;top:290px;width:1500px"><div class="tag">TA’RIF</div><br>Sistemada jarayon avvaliga bir yo‘nalishda, so‘ngra unga '
    '<b>teskari</b> yo‘nalishda sodir bo‘lib, u o‘zining <b>boshlang‘ich holatiga</b> qaytib kelganida <b>tashqi muhitda hech qanday o‘zgarish</b> '
    'sodir bo‘lmasa, bunday jarayon <b>qaytar jarayon</b> deyiladi.</div>' +
    hand("A → B → A, muhit o‘zgarmaydi", 700, 860, -2, 64)))

# 4 — issiqlik jarayonlari qaytmas: 1-misol (interaktiv)
S.append(slide(
    use("hex", 1670, -30, 300, 300, "0 0 220 220", "transform:scaleX(-1)"),
    "",
    '<div class="kick" style="left:150px;top:70px">1-misol</div>' + ttl("Isitilgan jism soviydi", 150, 120, 96) +
    '<div class="body" style="left:150px;top:250px;width:1600px;font-size:38px">Issiqlik jarayonlari mexanik jarayonlardan tubdan farq qiladi: '
    'ularning <b>barchasi qaytmas</b>. Isitilgan jism energiyasining bir qismini <b>sovuqroq</b> jismlarga berib, asta-sekin soviydi.</div>'
    '''<svg class="abs ink" style="left:150px;top:420px" width="1000" height="420" viewBox="0 0 1000 420">
      <g stroke="#161616" stroke-width="7" fill="none">
        <rect x="40" y="60" width="340" height="300" rx="10"/><rect id="hotfill" x="40" y="60" width="340" height="300" rx="10" fill="url(#hatch)"/>
        <rect x="620" y="60" width="340" height="300" rx="10"/><rect id="coldfill" x="620" y="360" width="340" height="0" fill="url(#hatch)"/>
        <g id="harrow"><line x1="410" y1="210" x2="580" y2="210"/><path d="M552 186 L586 210 L552 234"/></g></g>
      <text x="210" y="40" text-anchor="middle" font-family="Quicksand" font-weight="700" font-size="34">issiq jism</text>
      <text x="790" y="40" text-anchor="middle" font-family="Quicksand" font-weight="700" font-size="34">sovuq jism</text>
      <text x="495" y="185" text-anchor="middle" font-family="Caveat" font-weight="600" font-size="52">Q</text></svg>'''
    '<div class="btns" style="left:1230px;top:470px;flex-direction:column;width:500px">'
    '<button class="btn" id="heatgo">▶ Vaqt o‘tsin</button><button class="btn o" id="heatback">↺ Teskarisi bo‘ladimi?</button></div>'
    '<div class="no" id="heatno" style="left:1230px;top:700px;width:540px">Sovuq jismdan issiq jismga issiqlik <b>o‘z-o‘zidan</b> uzatish '
    '<b>hech qachon</b> yuz bermaydi.</div>'))

# 5 — 2-misol: gaz bo'sh idishga o'tadi (interaktiv)
S.append(slide(
    use("atom", 1640, 40, 240, 240, "0 0 200 200", "", "abs atom ink"),
    "",
    '<div class="kick" style="left:150px;top:70px">2-misol</div>' + ttl("Gaz bo‘sh idishga o‘tadi", 150, 120, 96) +
    '<div class="body" style="left:150px;top:250px;width:1600px;font-size:38px">Jo‘mrakli nay bilan tutashtirilgan gazli va gazsiz idishlar orasidagi '
    'jo‘mrakni ochsak, gazning bir qismi bo‘sh idishga o‘tadi va <b>bosimlar tenglashadi</b>.</div>'
    '''<svg class="abs ink" style="left:150px;top:420px" width="1040" height="420" viewBox="0 0 1040 420">
      <g stroke="#161616" stroke-width="7" fill="none">
        <rect x="30" y="40" width="400" height="340" rx="24"/><rect x="610" y="40" width="400" height="340" rx="24"/>
        <path d="M430 196 H610 M430 224 H610"/><circle cx="520" cy="210" r="34" fill="#f1f0ee"/>
        <line id="tap" x1="520" y1="180" x2="520" y2="240" stroke-width="10" style="transform-origin:520px 210px;transition:transform .5s"/></g>
      <g id="gas"></g></svg>'''
    '<div class="btns" style="left:1250px;top:470px;flex-direction:column;width:500px">'
    '<button class="btn" id="gasgo">▶ Jo‘mrakni ochish</button><button class="btn o" id="gasback">↺ Gaz qaytadimi?</button></div>'
    '<div class="no" id="gasno" style="left:1250px;top:700px;width:520px">Qancha vaqt o‘tmasin, gaz <b>o‘z-o‘zidan</b> avvalgi holatiga '
    '<b>qaytmaydi</b>.</div>'))

# 6 — 3-misol: o'q to'siqqa uriladi (interaktiv)
S.append(slide(
    use("hex", 1670, -30, 300, 300, "0 0 220 220", "transform:scaleX(-1)"),
    "",
    '<div class="kick" style="left:150px;top:70px">3-misol</div>' + ttl("O‘q to‘siqqa uriladi", 150, 120, 96) +
    '<div class="body" style="left:150px;top:250px;width:1600px;font-size:38px">Miltiqdan otilgan o‘q to‘siqqa urilib, o‘zini ham, to‘siqni ham '
    '<b>isitadi</b> — ularning <b>ichki energiyalari</b> ortadi.</div>'
    '''<svg class="abs ink" style="left:150px;top:430px" width="1100" height="360" viewBox="0 0 1100 360">
      <g stroke="#161616" stroke-width="7" fill="none" stroke-linecap="round">
        <rect x="900" y="30" width="120" height="300" fill="url(#hatch)"/>
        <g id="bullet" style="transition:transform .6s cubic-bezier(.5,0,1,1)"><path d="M40 160 H170 Q220 180 170 200 H40Z" fill="#161616"/></g>
        <g id="heat" style="opacity:0;transition:opacity .4s">
          <path d="M860 120 q-20 -20 0 -40 t0 -40"/><path d="M820 140 q-20 -20 0 -40 t0 -40"/><path d="M1060 120 q-20 -20 0 -40 t0 -40"/></g></g></svg>'''
    '<div class="btns" style="left:150px;top:820px"><button class="btn" id="shot">▶ Otish</button><button class="btn o" id="shotback">↺ O‘q qaytib uchadimi?</button></div>'
    '<div class="no" id="shotno" style="left:1080px;top:800px;width:700px">Ichki energiya o‘z-o‘zidan <b>mexanik energiyaga</b> aylanib, '
    'o‘qni qaytadan <b>harakatga keltirmaydi</b>.</div>'))

# 7 — qaytmas jarayon ta'rifi
S.append(slide(
    use("atom", 1630, 40, 240, 240, "0 0 200 200", "", "abs atom ink"),
    use("thermo", 1660, 520, 150, 500, "0 0 120 400"),
    ttl("Qaytmas jarayon", 150, 110) +
    '<div class="body" style="left:150px;top:260px;width:1450px;font-size:40px">Bu misollardan ko‘rinadiki, tabiatdagi barcha jarayonlar faqat '
    '<b>tayinli bir yo‘nalishda</b> sodir bo‘ladi. Ular o‘z-o‘zidan teskari yo‘nalishda sodir bo‘la olmaydi.</div>'
    '<div class="def" style="left:150px;top:480px;width:1400px"><div class="tag">TA’RIF</div><br>Sistemada jarayon sodir bo‘lib, o‘z holatidan '
    'chiqarilganda u <b>o‘z-o‘zidan</b> yoki tashqi muhitda biror o‘zgarish sodir qilmay, <b>boshlang‘ich holatiga qaytmasa</b>, bunday jarayon '
    '<b>qaytmas jarayon</b> deyiladi.</div>'))

# 8 — taqqoslash
S.append(slide(
    use("hex", 1670, -30, 300, 300, "0 0 220 220", "transform:scaleX(-1)"),
    "",
    ttl("Qaytar va qaytmas") +
    '<div class="card" style="left:150px;top:270px;width:760px;height:620px"><div class="n">Qaytar</div>'
    '<ul class="list" style="position:static;margin-top:20px"><li style="font-size:34px">Ikki yo‘nalishda sodir bo‘ladi</li>'
    '<li style="font-size:34px">Boshlang‘ich holatga qaytadi</li><li style="font-size:34px">Tashqi muhitda <b>o‘zgarish qolmaydi</b></li>'
    '<li style="font-size:34px">Ishqalanishsiz mexanik tebranishlar — <b>ancha yaqin</b> misol</li></ul></div>'
    '<div class="card" style="left:1010px;top:270px;width:760px;height:620px;background:#161616;color:#f1f0ee"><div class="n">Qaytmas</div>'
    '<ul class="list" style="position:static;margin-top:20px"><li style="font-size:34px">Faqat <b>bir yo‘nalishda</b></li>'
    '<li style="font-size:34px">O‘z-o‘zidan boshlang‘ich holatga <b>qaytmaydi</b></li>'
    '<li style="font-size:34px"><b>Barcha</b> issiqlik jarayonlari</li><li style="font-size:34px">Sovish, gazning tarqalishi, o‘qning to‘siqqa urilishi</li></ul></div>'
    '<style>.card[style*="#161616"] li::before{background:#f1f0ee}</style>'))

# 9 — ikkinchi qonun
S.append(slide(
    use("gear", 1650, 40, 220, 220, "0 0 200 200"),
    use("flame", 170, 800, 220, 264, "0 0 200 240"),
    ttl("Termodinamikaning<br>ikkinchi qonuni", 150, 80, 100) +
    '<div class="body" style="left:150px;top:300px;width:1500px;font-size:38px">Nemis olimi <b>R. Klauzius</b> qaytmas jarayonlar to‘g‘risidagi '
    'tasavvurlarni umumlashtirib, qonunni quyidagicha ta’riflagan:</div>'
    '<div class="def" style="left:150px;top:440px;width:1600px"><div class="tag">KLAUZIUS TA’RIFI</div><br>Agar sovuqroq sistema bilan issiqroq sistemaning '
    'ikkalasida yoki atrofdagi jismlarda <b>biror o‘zgarish bo‘lmasa</b>, sovuqroq sistemadan issiqroq sistemaga <b>issiqlik o‘tkazib bo‘lmaydi</b>.</div>' +
    hand("issiq → sovuq ✓", 560, 860, -3, 72) + hand("sovuq → issiq ✗", 1130, 860, 2, 72)))

# 10 — qonunning muhimligi
S.append(slide(
    use("atom", 1620, 30, 260, 260, "0 0 200 200", "", "abs atom ink"),
    use("thermo", 160, 560, 140, 466, "0 0 120 400"),
    ttl("Qonunning muhimligi", 150, 110) +
    '<div class="body" style="left:150px;top:270px;width:1500px;font-size:40px">Bu qonun faqat issiqlik uzatish jarayonining qaytmas ekanligi '
    'to‘g‘risidagina emas, balki <b>tabiatdagi boshqa jarayonlarning ham qaytmas</b> ekanligi to‘g‘risida xulosa chiqarish imkonini beradi.</div>'
    '<div class="def" style="left:420px;top:560px;width:1200px"><div class="tag">MASALAN</div><br>Kishi organizmining <b>qarish</b> jarayonini '
    'teskarisiga aylantirish mumkin emas.</div>'))

# 11 — savollar
S.append(slide(
    use("hex", 1670, -30, 300, 300, "0 0 220 220", "transform:scaleX(-1)"),
    use("beaker", 1440, 520, 360, 470, "0 0 260 340"),
    ttl("Savollar", 150, 110) +
    '<ul class="list" style="left:150px;top:290px;width:1200px">'
    '<li style="font-size:40px">1. Qaytar va qaytmas jarayonlarni ta’riflab, issiqlik jarayonlarining mexanik jarayonlardan farqini tushuntiring.</li>'
    '<li style="font-size:40px">2. Qaytmas issiqlik jarayonlariga misollar keltiring.</li>'
    '<li style="font-size:40px">3. Qaytmas jarayonlar uchun termodinamikaning ikkinchi qonunini ta’riflang.</li></ul>'
    '<div class="def" style="left:150px;top:800px;width:1150px;padding:26px 36px;font-size:36px"><b>Uyga vazifa:</b> 24-§ (72–73-bet), savollarga yozma javob.</div>'
    '<style>.slide ul.list li[style*="40px"]{padding-left:0}.slide ul.list li[style*="40px"]::before{display:none}</style>'))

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
 if(e.key==="ArrowRight")go(cur+1);if(e.key==="ArrowLeft")go(cur-1);});
addEventListener("message",e=>{if(e.source!==parent)return;
 const m=e.data;if(m&&m.type==="pd-go"&&Number.isInteger(m.index)&&m.index!==cur)go(m.index);});
const still=matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(pointer: coarse)").matches;
if(!still)addEventListener("mousemove",e=>{const nx=(e.clientX/innerWidth-.5)*2,ny=(e.clientY/innerHeight-.5)*2;
 document.querySelectorAll(".slide.on .layer").forEach(l=>{const d=+l.dataset.d;l.style.transform="translate("+(-nx*d).toFixed(1)+"px,"+(-ny*d).toFixed(1)+"px)";});});
const $=id=>document.getElementById(id);

/* 2-slayd: mayatnik va prujinali yuk (ishqalanishsiz — qaytar jarayonga yaqin). */
const pend=$("pend"),spring=$("spring"),load=$("load");let oscOn=false,t0=0,raf=0;
function springPath(len){let d="M590 60";const n=12,step=len/(n+1);for(let i=1;i<=n;i++)d+=" L"+(i%2?560:620)+" "+(60+i*step).toFixed(1);return d+" L590 "+(60+len).toFixed(1);}
function oscDraw(t){const a=oscOn?0.42*Math.cos(t*2.4):0.42;pend.setAttribute("transform","rotate("+(a*180/Math.PI).toFixed(2)+" 230 60)");
 const len=300+(oscOn?80*Math.sin(t*3.1):0);spring.setAttribute("d",springPath(len));load.setAttribute("transform","translate(0 "+(60+len)+")");}
function oscLoop(now){oscDraw((now-t0)/1000);if(oscOn)raf=requestAnimationFrame(oscLoop);}
$("oscbtn").onclick=()=>{oscOn=!oscOn;$("oscbtn").textContent=oscOn?"❚❚ To‘xtatish":"▶ Tebrantirish";if(oscOn){t0=performance.now();raf=requestAnimationFrame(oscLoop);}else{cancelAnimationFrame(raf);oscDraw(0);}};
oscDraw(0);

/* 4-slayd: issiq jism soviydi — issiqlik faqat issiqdan sovuqqa o'tadi. */
let heatAnim=0;
function heatSet(k){const hot=300-150*k,cold=150*k;$("hotfill").setAttribute("y",60+300-hot);$("hotfill").setAttribute("height",hot);
 $("coldfill").setAttribute("y",360-cold);$("coldfill").setAttribute("height",cold);$("harrow").style.opacity=k>=1?.25:1;}
$("heatgo").onclick=()=>{$("heatno").classList.remove("on");const s=performance.now(),id=++heatAnim;
 (function st(n){if(id!==heatAnim)return;const k=Math.max(0,Math.min(1,(n-s)/1600));heatSet(k);if(k<1)requestAnimationFrame(st);})(s);};
$("heatback").onclick=()=>$("heatno").classList.add("on");heatSet(0);

/* 5-slayd: jo'mrak ochilgach gazning bir qismi nay orqali bo'sh idishga o'tadi, bosimlar tenglashadi. */
const SVGNS="http://www.w3.org/2000/svg",gas=$("gas");let open=false,gasRaf=0,gasT0=0;
const L={x0:50,x1:410,y0:60,y1:360},Rb={x0:630,x1:990,y0:60,y1:360};
const P=[...Array(46)].map((_,i)=>{const c=document.createElementNS(SVGNS,"circle");c.setAttribute("r","11");c.setAttribute("fill","#161616");gas.appendChild(c);
 return{x:L.x0+Math.random()*(L.x1-L.x0),y:L.y0+Math.random()*(L.y1-L.y0),vx:(Math.random()-.5)*6,vy:(Math.random()-.5)*6,box:L,move:i%2===0,delay:i*60,ph:0,c};});
function bounce(p){const b=p.box;if(p.x<b.x0){p.x=b.x0;p.vx=Math.abs(p.vx);}if(p.x>b.x1){p.x=b.x1;p.vx=-Math.abs(p.vx);}
 if(p.y<b.y0){p.y=b.y0;p.vy=Math.abs(p.vy);}if(p.y>b.y1){p.y=b.y1;p.vy=-Math.abs(p.vy);}}
function toward(p,tx,ty,sp){const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);if(d<sp){p.x=tx;p.y=ty;return true;}p.x+=dx/d*sp;p.y+=dy/d*sp;return false;}
function gasStep(now){P.forEach(p=>{
 if(open&&p.move&&p.ph<3&&now-gasT0>p.delay){
  if(p.ph===0&&toward(p,415,210,9))p.ph=1;else if(p.ph===1&&toward(p,625,210,9))p.ph=2;
  else if(p.ph===2){p.box=Rb;p.ph=3;}}
 else{p.x+=p.vx;p.y+=p.vy;bounce(p);}
 p.c.setAttribute("cx",p.x.toFixed(1));p.c.setAttribute("cy",p.y.toFixed(1));});
 if(slides[cur].contains(gas))gasRaf=requestAnimationFrame(gasStep);else gasRaf=0;}
function gasKick(){if(!gasRaf)gasRaf=requestAnimationFrame(gasStep);}
$("gasgo").onclick=()=>{if(open)return;open=true;gasT0=performance.now();$("tap").style.transform="rotate(90deg)";$("gasno").classList.remove("on");gasKick();};
$("gasback").onclick=()=>$("gasno").classList.add("on");

/* 6-slayd: o'q to'siqqa uriladi va isitadi. */
$("shot").onclick=()=>{const b=$("bullet"),h=$("heat");$("shotno").classList.remove("on");b.style.transition="none";b.style.transform="none";h.style.opacity=0;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{b.style.transition="transform .6s cubic-bezier(.5,0,1,1)";b.style.transform="translateX(680px)";setTimeout(()=>h.style.opacity=1,600);}));};
$("shotback").onclick=()=>$("shotno").classList.add("on");

const _go=go;go=function(i){_go(i);gasKick();};
go(0);tell({type:"pd-ready",count:slides.length});
</script>
"""

html = (head + SYMS + '    <div id="wrap"><div id="stage">\n' + "\n".join(S) +
        '\n</div></div>\n<div id="bar"><button id="prev">← Oldingi</button><span id="num"></span>'
        '<button id="next">Keyingi →</button></div>\n' + SCRIPT + "</body>\n</html>\n")
(root / "docs/prototype/fizika-qaytmaslik.html").write_text(html, encoding="utf-8")
pub = root / "frontend/public/presentations/fizika-qaytmaslik"
pub.mkdir(parents=True, exist_ok=True)
(pub / "index.html").write_text(html, encoding="utf-8")
print("ok", len(html), "slides:", len(S))
