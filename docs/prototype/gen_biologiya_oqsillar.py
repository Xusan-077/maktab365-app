# Biologiya 9-sinf, 27-mavzu «Oqsillarning funksiyalari» taqdimoti — biyalogiya.html shablonidan.
# Ishga tushirish (repo ildizidan): python docs/prototype/gen_biologiya_oqsillar.py .
# Natija: docs/prototype/biologiya-oqsillar.html va frontend/public/presentations/biologiya-oqsillar/index.html
import pathlib
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
src = (root / "docs/prototype/biyalogiya.html").read_text(encoding="utf-8")
head = src[: src.index('    <div id="wrap">')]
head = head.replace(head[head.index("<title>"): head.index("</title>") + 8],
                    "<title>Biologiya 9-sinf · 27-mavzu. Oqsillarning funksiyalari</title>")

EXTRA_CSS = """
      html.embed, html.embed body { background: transparent; }
      html.embed #bar { display: none; }
      html.embed #wrap { inset: 0; }
      .h { position: absolute; left: 0; right: 0; top: 118px; text-align: center;
        font: 400 88px/1 "Archivo Black"; color: #000; white-space: nowrap; }
      .h.l { left: 240px; right: auto; text-align: left; }
      .tag { display: inline-block; background: #8edda8; padding: 12px 36px; border-radius: 40px;
        font: 400 30px "Archivo Black"; letter-spacing: .2em; color: #000; }
      .main { position: absolute; left: 240px; width: 1440px; top: 270px; bottom: 120px;
        display: flex; flex-direction: column; gap: 28px; }
      .main > * { flex-shrink: 0; }
      .body { font: 500 38px/1.45 "Quicksand"; color: #111; }
      .body b, .card b { color: #5f3fcb; font-weight: 700; }
      .term { display: inline-block; align-self: flex-start; background: #774fd0; color: #fff;
        font: 400 72px/1 "Archivo Black"; padding: 22px 48px; border-radius: 36px; }
      .note { background: #f1ecfd; border-left: 10px solid #774fd0; border-radius: 0 28px 28px 0;
        padding: 24px 34px; font: 500 33px/1.45 "Quicksand"; color: #2b1d57; }
      .note.pink { background: #fdeef5; border-left-color: #e0508f; color: #5a1838; }
      .grid { display: grid; gap: 28px; }
      .card { background: #f4fbf6; border: 3px solid #e1efe5; border-radius: 36px; padding: 30px 34px;
        font: 500 31px/1.45 "Quicksand"; color: #111; }
      .card .t { font: 400 38px/1.15 "Archivo Black"; margin: 16px 0 10px; color: #000; }
      .dot { width: 70px; height: 70px; border-radius: 50%; }
      .row { display: flex; gap: 40px; align-items: center; }
      .step { display: flex; gap: 26px; align-items: center; margin-top: 18px; }
      .step .n { flex: none; width: 64px; height: 64px; border-radius: 50%; background: #774fd0; color: #fff;
        font: 400 30px/64px "Archivo Black"; text-align: center; }
      .ans { background: #8edda8; border-radius: 28px; padding: 22px 34px; font: 600 38px/1.4 "Quicksand"; }
      .ans b { font-family: "Archivo Black"; font-weight: 400; color: #000; }
      ul.bl { list-style: none; }
      ul.bl li { position: relative; padding-left: 50px; margin-top: 16px; }
      ul.bl li::before { content: ""; position: absolute; left: 6px; top: 18px; width: 22px; height: 22px;
        border-radius: 50%; background: var(--c, #774fd0); }
      .lv { font: 500 34px "Quicksand"; padding: 14px 34px; border-radius: 50px; border: 3px solid #774fd0;
        background: #fff; color: #5f3fcb; cursor: pointer; transition: background .2s, color .2s; }
      .lv b { font-family: "Archivo Black"; font-weight: 400; }
      .lv:hover { background: #f1ecfd; }
      .lv.on { background: #774fd0; color: #fff; }
      #flist button { display: flex; gap: 22px; align-items: baseline; width: 100%; text-align: left;
        background: none; border: 0; border-bottom: 3px solid #e8eee9; padding: 11px 8px;
        font: 500 36px "Quicksand"; color: #111; cursor: pointer; transition: background .2s, padding .2s; }
      #flist button i { font-style: normal; color: #774fd0; font-weight: 700; min-width: 44px; }
      #flist button:hover, #flist button.on { background: #edf9f1; padding-left: 22px; }
      #fpanel .big { font: 400 64px/1.05 "Archivo Black"; margin: 22px 0 18px; }
      .ring { stroke-dasharray: 0 1300; transition: stroke-dasharray 1.3s cubic-bezier(.3,.7,.2,1); }
      .slide.on .ring { stroke-dasharray: var(--d); }
"""
head = head.replace("    </style>", EXTRA_CSS + "    </style>", 1)

VB = {"cell": (300, 260), "bact": (170, 400), "neuron": (420, 240), "mito": (380, 220),
      "virus": (240, 240), "chloro": (300, 190)}


def u(sym, x, y, w, rot=0):
    vw, vh = VB[sym]
    h = round(w * vh / vw)
    tr = f";transform:rotate({rot}deg)" if rot else ""
    return (f'<svg class="abs" style="left:{x}px;top:{y}px{tr}" width="{w}" height="{h}" '
            f'viewBox="0 0 {vw} {vh}"><use href="#{sym}"/></svg>')


# Bezaklar faqat karta chekkalarida (shablondagidek, yarmi yashil hoshiyaga chiqib turadi).
DECOS = [
    [u("chloro", -70, -10, 330, -24), u("virus", 1720, 800, 260)],
    [u("cell", -130, 760, 330), u("neuron", 1480, -30, 480)],
    [u("mito", -110, -40, 380, 18), u("bact", 1780, 600, 150, 14)],
    [u("virus", -70, 820, 250), u("chloro", 1640, -40, 330, 20)],
]


def slide(content, deco=0, on=False):
    d = "".join(DECOS[deco % len(DECOS)])
    return (f'<section class="slide{" on" if on else ""}"><div class="layer" data-d="10">{d}</div>'
            f'<div class="layer" data-d="22">{content}</div></section>')


S = []

# 1 — sarlavha
S.append(slide("""
<div class="layer" data-d="0"></div>
<div class="abs" style="left:0;right:0;top:300px;text-align:center"><span class="tag">BIOLOGIYA · 9-SINF · 27-MAVZU</span></div>
<div class="abs" style="left:0;right:0;top:400px;text-align:center;font:400 200px/1 'Archivo Black';color:#000">Oqsillar</div>
<div class="abs" style="left:460px;width:1000px;top:650px;text-align:center;font:500 44px/1.4 'Quicksand';color:#111">Oqsillarning tuzilishi va <b style="color:#5f3fcb">funksiyalari</b></div>
""".replace('<div class="layer" data-d="0"></div>\n', ''), 0, on=True)
    .replace(DECOS[0][0] + DECOS[0][1],
             u("virus", 260, 70, 300) + u("neuron", 800, 30, 480) + u("cell", 1500, 110, 420)
             + u("bact", 20, 320, 210) + u("mito", 1200, 780, 520) + u("chloro", 560, 810, 320)))

# 2 — ta'rif
S.append(slide("""
<div class="h l">Oqsillar nima?</div>
<div class="main">
  <span class="term">Oqsillar</span>
  <div class="body">Aminokislotalardan tuzilgan <b>yuqori molekulyar biopolimerlar</b>. Ular hujayra tarkibidagi organik moddalar ichida eng ko‘p uchraydi.</div>
  <div class="row" style="gap:28px">
    <div class="card" style="flex:1"><div class="t" style="margin-top:0">20 xil</div>aminokislota oqsillarning «g‘ishtchalari» bo‘lib xizmat qiladi.</div>
    <div class="card" style="flex:1"><div class="t" style="margin-top:0">Peptid bog‘</div>aminokislotalarni zanjirga — <b>polipeptidga</b> — bog‘laydi.</div>
  </div>
  <div class="note">Aminokislotalarning soni va ketma-ketligi har xil bo‘lgani uchun oqsillar <b>juda xilma-xil</b> bo‘ladi.</div>
</div>
""", 1))

# 3 — tuzilish darajalari (interaktiv)
S.append(slide("""
<div class="h">Tuzilish darajalari</div>
<div class="abs" id="lvls" style="left:0;right:0;top:250px;display:flex;gap:20px;justify-content:center">
  <button class="lv on" data-l="0"><b>1</b> Birlamchi</button><button class="lv" data-l="1"><b>2</b> Ikkilamchi</button><button class="lv" data-l="2"><b>3</b> Uchlamchi</button><button class="lv" data-l="3"><b>4</b> To‘rtlamchi</button>
</div>
<div class="abs" id="ldesc" style="left:240px;top:420px;width:620px;font:500 38px/1.5 'Quicksand';color:#111"></div>
<div class="abs" style="left:920px;top:380px;width:760px;height:540px;background:#f4fbf6;border:3px solid #e1efe5;border-radius:40px">
  <svg id="chain" width="760" height="540" viewBox="0 0 760 540"><g id="subs" style="transition:opacity .5s;opacity:0"><ellipse cx="250" cy="160" rx="105" ry="92" fill="#e5dcfb"/><ellipse cx="510" cy="160" rx="105" ry="92" fill="#ffe0ec"/><ellipse cx="250" cy="380" rx="105" ry="92" fill="#ffe0ec"/><ellipse cx="510" cy="380" rx="105" ry="92" fill="#e5dcfb"/></g><polyline id="cline" fill="none" stroke="#c9bdf0" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/></svg>
</div>
""", 2))

# 4 — denaturatsiya
S.append(slide("""
<div class="h l">Denaturatsiya</div>
<div class="main" style="width:900px">
  <div class="body">Oqsil tabiiy fazoviy tuzilishining <b>buzilishi</b>. Bunda oqsil o‘z funksiyasini yo‘qotadi.</div>
  <div class="body" style="font-size:34px"><ul class="bl">
    <li>Sabablari: yuqori <b>harorat</b>, kislota va ishqorlar, spirt, nurlanish.</li>
    <li style="--c:#e0508f">Misol: tuxum oqi qaynatilganda oqarib <b>qotadi</b>.</li>
  </ul></div>
  <div class="note">Sharoit tiklansa, oqsil tuzilishi qayta tiklanishi mumkin — <b>renaturatsiya</b> (agar birlamchi tuzilish buzilmagan bo‘lsa).</div>
</div>
<svg class="abs" style="left:1210px;top:330px" width="480" height="560" viewBox="0 0 480 560">
  <path d="M240 40 c-90 0 -120 70 -70 100 s110 10 90 -50 s-130 -30 -150 40 s40 120 120 110 s120 -60 80 -120" fill="none" stroke="url(#gPurple)" stroke-width="22" stroke-linecap="round"/>
  <text x="240" y="290" text-anchor="middle" font-family="Quicksand" font-weight="700" font-size="30" fill="#5f3fcb">tabiiy oqsil</text>
  <path d="M240 315 v60" stroke="#e0508f" stroke-width="10" stroke-linecap="round"/><path d="M215 355 l25 30 l25 -30" fill="none" stroke="#e0508f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="290" y="360" font-family="Quicksand" font-weight="700" font-size="26" fill="#e0508f">t°</text>
  <path d="M30 440 q30 -40 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" fill="none" stroke="url(#gPink)" stroke-width="22" stroke-linecap="round"/>
  <text x="240" y="530" text-anchor="middle" font-family="Quicksand" font-weight="700" font-size="30" fill="#c0306f">denaturatsiyalangan</text>
</svg>
""", 3))

# 5 — funksiyalar (interaktiv)
S.append(slide("""
<div class="h" style="top:100px">Oqsillarning funksiyasi</div>
<div class="abs" id="flist" style="left:200px;top:225px;width:640px"></div>
<div class="abs" id="fpanel" style="left:900px;top:250px;width:820px;min-height:560px;background:#f4fbf6;border:3px solid #e1efe5;border-radius:40px;padding:44px 50px;font:500 36px/1.5 'Quicksand';color:#111"></div>
""", 0))

# 6 — katalizatorlik: fermentlar (darslik, 71-bet)
S.append(slide("""
<div class="h l">Fermentlar</div>
<div class="main">
  <div class="body">Oqsillarning muhim xususiyati — <b>katalizatorlik</b>. Hujayra katalizatorlari <b>fermentlar</b> deb ataladi.</div>
  <div class="grid" style="grid-template-columns:repeat(3,1fr)">
    <div class="card"><div class="dot" style="background:radial-gradient(circle at 35% 30%,#cff5e5,#6fcbaa)"></div><div class="t">Oqsil tabiatli</div>Barcha fermentlar oqsil bo‘lib, <b>hujayraning o‘zida</b> sintezlanadi.</div>
    <div class="card"><div class="dot" style="background:radial-gradient(circle at 35% 30%,#ffb8d5,#e0488f)"></div><div class="t">Juda tez</div>Bir vaqtning o‘zida <b>yuzlab minglab</b> reaksiyalarni tezlatadi.</div>
    <div class="card"><div class="dot" style="background:radial-gradient(circle at 35% 30%,#fff39a,#e9c93a)"></div><div class="t">Tanlab ta’sir</div>Har bir reaksiya uchun <b>alohida ferment</b> kerak bo‘ladi.</div>
  </div>
  <div class="note">Fermentlar hujayradagi <b>moddalar almashinuvi</b> jarayonini ta’minlab beradi.</div>
</div>
""", 1))

# 7 — gemoglobin
S.append(slide("""
<div class="h l">Gemoglobin</div>
<div class="main" style="width:860px">
  <div class="body">Eritrotsitlardagi oqsil — <b>transport</b> funksiyasining namunasi.</div>
  <div class="body" style="font-size:34px"><ul class="bl">
    <li>Kislorodni biriktirib, <b>barcha to‘qima va organlarga</b> tashiydi.</li>
    <li style="--c:#1e9a3e">Hosil bo‘lgan <b>karbonat angidridni</b> o‘pkaga olib keladi.</li>
    <li style="--c:#e0508f">4 ta polipeptid zanjirdan iborat — <b>to‘rtlamchi</b> tuzilish.</li>
      </ul></div>
</div>
<svg class="abs" style="left:1160px;top:300px" width="540" height="560" viewBox="0 0 540 560">
  <circle cx="270" cy="280" r="250" fill="#f4fbf6" stroke="#e1efe5" stroke-width="4"/>
  <ellipse cx="190" cy="200" rx="110" ry="95" fill="url(#gPurple)"/><ellipse cx="350" cy="200" rx="110" ry="95" fill="url(#gPink)"/>
  <ellipse cx="190" cy="360" rx="110" ry="95" fill="url(#gPink)"/><ellipse cx="350" cy="360" rx="110" ry="95" fill="url(#gPurple)"/>
  <g fill="#E5513A" stroke="#fff" stroke-width="4"><rect x="168" y="178" width="34" height="34" transform="rotate(45 185 195)"/><rect x="338" y="178" width="34" height="34" transform="rotate(45 355 195)"/><rect x="168" y="338" width="34" height="34" transform="rotate(45 185 355)"/><rect x="338" y="338" width="34" height="34" transform="rotate(45 355 355)"/></g>
  <text x="270" y="545" text-anchor="middle" font-family="Quicksand" font-weight="700" font-size="28" fill="#111">4 zanjir · 4 gem (Fe)</text>
</svg>
""", 2))

# 8 — himoya (darslik, 71–72-bet)
S.append(slide("""
<div class="h l">Himoya funksiyasi</div>
<div class="main">
  <div class="body">Organizmga yot zarrachalar, begona oqsillar yoki mikroorganizmlar tushganda:</div>
  <div class="grid" style="grid-template-columns:repeat(3,1fr)">
    <div class="card"><span class="tag" style="font-size:22px;padding:8px 22px">1</span><div class="t">Leykositlar</div>Begona zarrachalarga qarshi <b>kurashni</b> boshlaydi.</div>
    <div class="card"><span class="tag" style="font-size:22px;padding:8px 22px;background:#ffd3e4">2</span><div class="t">Antitana va antitoksinlar</div>Leykositlar ularni <b>ishlab chiqaradi</b>.</div>
    <div class="card"><span class="tag" style="font-size:22px;padding:8px 22px;background:#d1c4f5">3</span><div class="t">Immunitet</div>Antitana va antitoksinlar ta’sirida <b>immunitet</b> hosil bo‘ladi.</div>
  </div>
</div>
""", 3))

# 9 — energetik funksiya va gormon (darslik, 72-bet)
S.append(slide("""
<div class="h l">Energiya va gormonlar</div>
<div class="main">
  <div class="row" style="gap:28px;align-items:stretch">
    <div class="card" style="flex:1"><span class="tag" style="font-size:22px;padding:8px 22px;background:#ffe2a8">ENERGETIK</span><div class="t" style="font-size:64px;margin:20px 0">17,6 kJ</div>1 g oqsil kislorod ta’sirida <b>to‘liq parchalanganda</b> ajraladigan energiya.</div>
    <div class="card" style="flex:1"><span class="tag" style="font-size:22px;padding:8px 22px;background:#d1c4f5">GORMON</span><div class="t" style="font-size:64px;margin:20px 0">Insulin</div>Oqsil tabiatli gormon — qonda <b>glukoza miqdorini</b> nazorat qilib turadi.</div>
  </div>
  <div class="note">Tirik organizmlarga xos barcha vazifalarni bajarish <b>oqsil molekulalari</b> tomonidan amalga oshiriladi.</div>
</div>
""", 0))

# 10 — masala
S.append(slide("""
<div class="h l">Masala</div>
<div class="main">
  <div class="body">15–16 yoshli o‘quvchi bir kecha-kunduzda <b>100 g</b> oqsil iste’mol qildi. U to‘liq parchalansa, qancha energiya ajraladi?</div>
  <div class="body" style="font-size:36px">
    <div class="step"><div class="n">1</div><div>1 g oqsil parchalanganda <b>17,6 kJ</b> energiya ajraladi.</div></div>
    <div class="step"><div class="n">2</div><div>E = 100 g × 17,6 kJ/g</div></div>
    <div class="step"><div class="n">3</div><div>E = <b>1760 kJ</b></div></div>
  </div>
  <div class="ans">Javob: <b>1760 kJ</b>. Darslikdagi 4-masalada yog‘ va uglevod uchun ham hisoblang.</div>
</div>
""", 1))

# 12 — yakun
S.append(slide("""
<div class="h">Bugun o‘rgandik</div>
<div class="abs body" style="left:300px;width:1320px;top:260px;font-size:35px"><ul class="bl">
  <li>Oqsillar — <b>20 xil aminokislotadan</b> peptid bog‘lar orqali tuzilgan biopolimerlar.</li>
  <li style="--c:#e0508f">To‘rt tuzilish darajasi bor; tuzilish buzilsa — <b>denaturatsiya</b>.</li>
  <li style="--c:#3f93c9">Funksiyalari: qurilish, katalizatorlik, signal, harakat, transport, himoya, zaxira, energetik, gormon.</li>
  <li style="--c:#1e9a3e">1 g oqsil parchalanganda <b>17,6 kJ</b> energiya ajraladi.</li>
</ul></div>
<div class="abs note" style="left:300px;width:1320px;top:690px;font-size:31px"><b>Uyga vazifa:</b> 27-§ (71–72-bet), darslikdagi 1–4-savollarga javob yozish.</div>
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
 if(e.key==="ArrowRight")go(cur+1);if(e.key==="ArrowLeft")go(cur-1);});
addEventListener("message",e=>{if(e.source!==parent)return;
 const m=e.data;if(m&&m.type==="pd-go"&&Number.isInteger(m.index)&&m.index!==cur)go(m.index);});
const still=matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(pointer: coarse)").matches;
if(!still)addEventListener("mousemove",e=>{const nx=(e.clientX/innerWidth-.5)*2,ny=(e.clientY/innerHeight-.5)*2;
 document.querySelectorAll(".slide.on .layer").forEach(l=>{const d=+l.dataset.d;l.style.transform="translate("+(-nx*d).toFixed(1)+"px,"+(-ny*d).toFixed(1)+"px)";});});

/* 3-slayd: tuzilish darajalari — 24 ta aminokislota «munchog'i» bir shakldan boshqasiga o'tadi. */
const N=24,SVGNS="http://www.w3.org/2000/svg",chain=document.getElementById("chain"),cline=document.getElementById("cline");
const AA=["#774FD0","#E0508F","#3F93C9","#1E9A3E","#E9C93A","#E5513A"],SUB=["#774FD0","#E0508F","#774FD0","#E0508F"];
const beads=[...Array(N)].map((_,i)=>{const c=document.createElementNS(SVGNS,"circle");c.setAttribute("r","14");
 c.setAttribute("stroke","#fff");c.setAttribute("stroke-width","4");c.style.transition="fill .6s";chain.appendChild(c);return c;});
const LV=[
 i=>[52+i*28,270+22*Math.sin(i*.9)],
 i=>[60+i*27,270+95*Math.sin(i*.75)],
 i=>{const a=i*.62,r=28+i*6.2;return[380+r*Math.cos(a),270+r*Math.sin(a)*.9];},
 i=>{const g=Math.floor(i/6),k=i%6,cx=[250,510,250,510][g],cy=[160,160,380,380][g],a=k*1.15,r=14+k*10;return[cx+r*Math.cos(a),cy+r*Math.sin(a)];}];
const LD=[
 "<b style='color:#5f3fcb'>Birlamchi</b> — aminokislotalarning zanjirdagi <b>ketma-ketligi</b>. Ular peptid bog‘lar bilan bog‘langan.",
 "<b style='color:#5f3fcb'>Ikkilamchi</b> — zanjir <b>spiral</b> shaklida buraladi. Uni vodorod bog‘lar ushlab turadi.",
 "<b style='color:#5f3fcb'>Uchlamchi</b> — spiral <b>globula</b> (koptokcha) bo‘lib taxlanadi. Shu shakl oqsil funksiyasini belgilaydi.",
 "<b style='color:#5f3fcb'>To‘rtlamchi</b> — bir necha globula <b>birlashadi</b>. Misol: gemoglobin — 4 ta zanjir."];
let pts=[...Array(N)].map((_,i)=>LV[0](i)),anim=0;
function draw(p,lv){beads.forEach((c,i)=>{c.setAttribute("cx",p[i][0].toFixed(1));c.setAttribute("cy",p[i][1].toFixed(1));});
 cline.setAttribute("points",p.map(q=>q[0].toFixed(1)+","+q[1].toFixed(1)).join(" "));cline.style.opacity=lv===3?0:1;document.getElementById("subs").style.opacity=lv===3?1:0;}
function setLevel(lv){const from=pts.map(q=>q.slice()),to=[...Array(N)].map((_,i)=>LV[lv](i));
 beads.forEach((c,i)=>c.setAttribute("fill",lv===3?SUB[Math.floor(i/6)]:AA[i%AA.length]));
 document.getElementById("ldesc").innerHTML=LD[lv];
 document.querySelectorAll("#lvls .lv").forEach(b=>b.classList.toggle("on",+b.dataset.l===lv));
 const t0=performance.now(),id=++anim;
 (function step(now){if(id!==anim)return;const k=Math.min(1,(now-t0)/700),e=1-Math.pow(1-k,3);
  pts=from.map((q,i)=>[q[0]+(to[i][0]-q[0])*e,q[1]+(to[i][1]-q[1])*e]);draw(pts,lv);if(k<1)requestAnimationFrame(step);})(t0);}
document.querySelectorAll("#lvls .lv").forEach(b=>b.onclick=()=>setLevel(+b.dataset.l));
draw(pts,0);setLevel(0);

/* 5-slayd: funksiyalar ro'yxati. */
const FN=[
 ["Qurilish","#1E9A3E","Oqsillar hujayra va organoidlar membranasini hamda membranasiz organoidlarni hosil qilishda ishtirok etadi. Oqsil membrananing ajralmas qismidir.","hujayra membranasi"],
 ["Katalizatorlik","#774FD0","Hujayra katalizatorlari — fermentlar. Ular moddalar almashinuvi jarayonini ta’minlaydi; har bir ferment alohida birikmaga tanlab ta’sir qiladi.","fermentlar — barchasi oqsil tabiatli"],
 ["Signal","#3EC1B3","Membrana yuzasidagi oqsillar tashqi muhit ta’sirida uchlamchi strukturasini o‘zgartiradi va hujayraga axborot beradi.","rodopsin molekulalari"],
 ["Harakat","#E5513A","Hujayralarning harakat turlari, kiprikchalar tebranishi, xivchinlar harakati qisqaruvchi oqsillar tufayli amalga oshadi.","maxsus qisqaruvchi oqsillar"],
 ["Transport","#3F93C9","Oqsillar kimyoviy elementlar va biologik faol moddalarni biriktirib, to‘qima va organlarga yetkazadi.","gemoglobin — kislorod va karbonat angidridni tashiydi"],
 ["Himoya","#E0508F","Organizmga yot zarrachalar yoki mikroorganizmlar tushganda leykositlar antitana va antitoksinlar ishlab chiqib, ularga qarshi kurashadi.","antitanalar → immunitet"],
 ["Zaxira","#6FCBAA","Ayrim oqsillar zaxira holatda to‘planib, embrion va murtak uchun ozuqa sifatida sarflanadi.","sut, tuxum, o‘simlik donlari oqsillari"],
 ["Energetik","#E9A23A","Oqsillar muhim energiya manbayi: 1 g oqsil kislorod ta’sirida to‘liq parchalanganda 17,6 kJ energiya ajraladi.","1 g oqsil → 17,6 kJ"],
 ["Gormon","#B58A12","Ayrim gormonlar oqsil tabiatli bo‘lib, organizmdagi jarayonlarni nazorat qiladi.","insulin qonda glukoza miqdorini nazorat qiladi"]];
const flist=document.getElementById("flist"),fpanel=document.getElementById("fpanel");
FN.forEach((f,i)=>{const b=document.createElement("button");b.innerHTML="<i>"+(i+1)+".</i>"+f[0];b.onclick=()=>pickF(i);flist.appendChild(b);});
function pickF(i){const f=FN[i];[...flist.children].forEach((b,k)=>b.classList.toggle("on",k===i));
 fpanel.innerHTML='<span class="tag" style="background:'+f[1]+';color:#fff">'+(i+1)+'-FUNKSIYA</span><div class="big">'+f[0]+'</div><div>'+f[2]+
 '</div><div style="margin-top:26px;padding-top:22px;border-top:3px solid #e1efe5"><b style="color:#5f3fcb">Misol:</b> '+f[3]+'</div>';}
pickF(0);

go(0);tell({type:"pd-ready",count:slides.length});
</script>
"""

html = (head + '    <div id="wrap"><div id="stage"><div id="card"></div>\n' + "\n".join(S) +
        '\n</div></div>\n<div id="bar"><button id="prev">← Oldingi</button><span id="num"></span>'
        '<button id="next">Keyingi →</button></div>\n' + SCRIPT + "</body>\n</html>\n")
(root / "docs/prototype/biologiya-oqsillar.html").write_text(html, encoding="utf-8")
pub = root / "frontend/public/presentations/biologiya-oqsillar"
pub.mkdir(parents=True, exist_ok=True)
(pub / "index.html").write_text(html, encoding="utf-8")
print("ok", len(html), "slides:", len(S))
