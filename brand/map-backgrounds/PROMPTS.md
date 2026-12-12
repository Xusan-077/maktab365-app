# Kitob xaritasi fonlari — AI promptlar

Har fanning xarita sahifasi (`/darsliklar/<sinf>/<slug>/xarita`) orqasida o'z manzarasi turadi.
Rasm sahifa eniga cho'ziladi va pastga **takrorlanadi**, shuning uchun:

- format **tik 9:16** (kamida 1536 × 2752 px; 756 px kabi kichik rasm desktopda xira chiqadi);
- **o'rtadagi 40%** bo'sh va tekis bo'lsin — u yerdan mavzular yo'li o'tadi;
- manzara faqat chap va o'ng chetlarda;
- **pastki va yuqori chekka bir-biriga ulanadi** (seamless vertical tile) — rasm takrorlanganda chok ko'rinmasin;
- matn, harf, raqam, odam yuzi yo'q.

## Saytga qo'shish

1. Rasmni WebP'ga o'giring (sifat ~78, 300 KB dan oshmasin) va `frontend/public/map-bg/<fan slug>.webp` nomi bilan saqlang.
2. `frontend/src/lib/book-map/backgrounds.ts` dagi `WITH_BACKGROUND` ro'yxatiga slug'ni qo'shing.

Ro'yxatda yo'q fan umumiy fonni oladi (`map-bg/default.webp` — tabiat manzarali xarita). Tungi rejimda rasm ustiga
avtomatik qorong'i parda tushadi — alohida tungi rasm kerak emas.

## Umumiy uslub (har promptning oxiriga qo'shiladi)

```
Style: soft hand-drawn storybook map illustration, top-down bird's-eye view, gentle pastel colors,
clean thin outlines, flat shading with light paper texture, calm and friendly, for a children's
education website. Composition: vertical 9:16 poster. Keep the central vertical band (about 40% of
the width) almost empty — a plain, softly textured meadow-colored ground with no objects, so cards
can be placed on it. All scenery sits along the left and right edges. The image must tile
seamlessly from top to bottom: elements cut at the top edge continue exactly at the bottom edge.
No text, no letters, no numbers, no people, no watermark, no frame.
```

## Fanlar bo'yicha promptlar

Har prompt — **sahna + ranglar**, keyin umumiy uslub bloki.

### Aniq fanlar (ko'k guruh)

**`matematika`** — Matematika (1–7)

```
A playful land of numbers and shapes: hills shaped like cubes, cones and pyramids, a river that
bends like a smooth curve, wooden counting abacus fences, building-block towers, ruler-shaped
bridges, compass-rose garden, pebble paths arranged in neat geometric patterns. Palette: sky blue,
soft cobalt, butter yellow accents, mint grass.
```

**`algebra`** — Algebra (7–11)

```
A valley of graphs: rolling hills that follow parabola and sine-wave silhouettes, a winding river
shaped like a smooth function curve, stepping-stone paths in arithmetic progression (growing
spacing), terraced fields like bar charts, small balance-scale monuments, coordinate-grid tiled
plazas. Palette: deep periwinkle blue, soft indigo, pale sky, sand accents.
```

**`geometriya`** — Geometriya (7–11)

```
An architect's landscape: perfect triangular mountains, circular ponds with concentric ripples,
hexagonal stone plazas, a lighthouse and towers made of prisms and cylinders, protractor-shaped
garden arches, straight canals meeting at precise angles, compass-drawn arcs as paths. Palette:
cornflower blue, slate, warm sand, soft white stone.
```

**`informatika-va-axborot-texnologiyalari`** — Informatika va AT

```
A friendly tech valley: rivers drawn as glowing circuit traces, little server-rack houses, satellite
dishes on hills, a pixel-art forest of square trees, cable bridges, wind turbines and solar panels,
small robots' gardens with square hedges, Wi-Fi tower on a hill. Palette: soft cyan, electric blue
accents, cool grey, lime highlights.
```

### Tabiiy fanlar (yashil-firuza guruh)

**`tabiiy-fanlar`** — Tabiiy fanlar (1–6)

```
A gentle nature discovery trail: meadows with flowers and butterflies, a pond with frogs and lily
pads, a small greenhouse, a weather vane and rain gauge, magnifying-glass shaped ponds, birdhouses,
seasonal trees (spring blossom on one side, autumn on the other). Palette: fresh green, teal water,
blossom pink, sunflower yellow.
```

**`fizika`** — Fizika (7–11)

```
A land of forces and energy: windmills and water wheels on a river, a pendulum clock tower, a
magnet-shaped rock arch, rainbow prism waterfall splitting light, gears turning in a hill workshop,
a hot-air balloon, a small observatory with a telescope, lightning-rod tower. Palette: deep teal,
electric turquoise, warm amber light, soft graphite.
```

**`kimyo`** — Kimyo (7–11)

```
An alchemy-garden laboratory landscape: ponds shaped like round flasks with colored liquids,
crystal formations growing from hills, bubbling hot springs, test-tube greenhouses, a small
distillation tower with copper pipes, molecule-shaped hedges (balls connected by sticks), mineral
cave entrances. Palette: aqua, emerald, violet crystal accents, copper.
```

**`biologiya`** — Biologiya (7–11)

```
A lush living ecosystem: giant leaves and ferns, mushrooms, a beehive meadow, a river with fish,
coral-like tide pools, a tree with visible roots, a microscope-shaped greenhouse, DNA-helix vine
climbing an arch, birds' nests, a small botanical garden with labeled-looking beds (no text).
Palette: leaf green, moss, teal water, coral pink, warm soil brown.
```

**`geografiya`** — Geografiya (6–11)

```
A classic explorer's map world: mountains with snowy peaks, a desert with dunes and an oasis,
a coastline with waves and a lighthouse, a volcano, contour-line hills, a compass rose stone
plaza, a ship on the river, a small globe monument, palm trees and pine forests in different
climate zones along the edges. Palette: ocean teal, sand beige, forest green, terracotta mountains.
```

### Til va adabiyot (to'q sariq guruh)

**`ona-tili`** — Ona tili (1–11)

```
A warm Uzbek village of words: houses with carved wooden doors and blue-tiled domes, a mulberry
tree avenue, a chaykhana platform (tapchan) by a stream, pomegranate and apricot orchards, paper
scroll-shaped paths, inkwell-shaped pond, a library tower. No letters or writing. Palette: warm
apricot, terracotta, turquoise tile accents, cream.
```

**`oqish-savodxonligi`** — O'qish savodxonligi (1–4)

```
A storybook meadow for young readers: giant open-book hills with pages forming the slopes,
bookmark-shaped flags, a reading tree-house, lantern-lit paths, a cozy cottage with round windows,
paper boats on a stream, owls on branches. No letters or writing. Palette: honey orange, soft
peach, sky blue, leaf green.
```

**`adabiyot`** — Adabiyot (5–11)

```
A poetic landscape of classic tales: an old caravanserai, a garden with nightingales and roses,
a quill-shaped tower, a moonlit pond, a stone bridge from a fairy tale, a castle on a far hill,
ancient book-stack cliffs, lanterns along paths. No letters or writing. Palette: burnt orange,
deep rose, twilight lilac, antique gold.
```

**`rus-tili`** — Rus tili (2–11)

```
A gentle northern village: birch-tree groves, wooden izba houses with carved window frames, a
small onion-dome chapel on a hill, a frozen pond on one edge and a summer meadow on the other,
matryoshka-shaped haystacks, a river with a wooden bridge. No letters or writing. Palette: warm
orange, birch white, soft red accents, pine green.
```

**`ingliz-tili`** — Ingliz tili (1–11)

```
A friendly island of world travel: a red double-decker bus on a road, a clock tower, a lighthouse
on a cliff, a cottage garden with a picket fence, a little harbor with sailboats, a red telephone
box, hot-air balloons. No letters or writing. Palette: coral orange, navy blue, grass green,
cream.
```

### Ijtimoiy fanlar (binafsha guruh)

**`tarbiya`** — Tarbiya (1–11)

```
A caring community park: a family home with a garden, children's playground, a tree of friendship
with many hands-shaped leaves, a small bridge connecting two neighborhoods, a community garden,
a water fountain plaza, benches under shady trees. No people, no text. Palette: soft lavender,
warm peach, leaf green, sky blue.
```

**`tarixdan-hikoyalar`** — Tarixdan hikoyalar

```
A storybook path through time: ancient ruins on one edge, a medieval fortress, a caravan of
camels on the Silk Road, old windmills, a hourglass-shaped tower, scrolls tied with ribbons as
path markers, a sunset sky gradient. No people, no text. Palette: plum, dusty violet, sand, gold.
```

**`ozbekiston-tarixi`** — O'zbekiston tarixi

```
The Silk Road through Uzbekistan in storybook style: turquoise-domed madrasas and minarets inspired
by Samarkand and Bukhara (generic, not exact copies), a caravanserai, camel caravans, cotton
fields, the Amu Darya river, mountains of the east, mulberry trees, a fortress wall. No people,
no text. Palette: royal purple accents, lapis blue domes, sand, warm brick.
```

**`jahon-tarixi`** — Jahon tarixi

```
A world-history landscape: pyramids and a sphinx-like rock, a Greek temple with columns, a Roman
aqueduct over the river, a Great-Wall-like wall on far hills, a Viking ship, a medieval castle,
a pagoda, all as small generic monuments along the edges. No people, no text. Palette: deep
violet, stone grey, sand, olive green.
```

**`tarix`** — Tarix

```
A timeline valley: monuments from different eras placed along the edges — stone age cave, ancient
temple, medieval castle, old clock tower, steam train — connected by a river that flows through
them, hourglass-shaped rocks, scroll banners without writing. No people, no text. Palette:
amethyst, parchment beige, brick, moss green.
```

**`davlat-va-huquq-asoslari`** — Davlat va huquq asoslari

```
A calm civic city park: a classical courthouse with columns, a parliament-like domed building,
balance-scale fountain, tidy streets with trees, a town square with flags (no symbols), a library,
stone paths in orderly patterns. No people, no text. Palette: deep violet, marble white, soft
gold, garden green.
```

**`iqtisodiy-bilim`** — Iqtisodiy bilim

```
A lively market town: bazaar stalls with fruits and fabrics, a small bank building with columns,
coin-shaped ponds, a factory with a windmill, delivery carts, growing bar-chart-like terraced
fields, a harbor with cargo boats. No people, no text, no currency symbols. Palette: violet, coin
gold, fresh green, warm orange.
```

### San'at, texnologiya va sport (pushti guruh)

**`musiqa-madaniyati`** — Musiqa madaniyati

```
A musical garden: a river shaped like flowing music staff lines (no notes or symbols), a bandstand
gazebo, doira and dutor-shaped rocks and ponds, piano-key stepping stones, trumpet-shaped flowers,
bell towers, birds singing in trees. No text. Palette: magenta pink, deep berry, gold, mint.
```

**`tasviriy-sanat`** — Tasviriy san'at

```
An artist's landscape: paint-palette-shaped ponds of different colors, brush-shaped trees, an
easel on a hill, a rainbow river made of paint strokes, sculpture garden with simple shapes,
colored pencil fences, splashes of color in the meadows. No text. Palette: raspberry pink, cobalt,
sunny yellow, leaf green — joyful but soft.
```

**`texnologiya`** — Texnologiya

```
A maker's workshop valley: carpentry workshop with stacked wood, a sewing-room cottage, gears and
cogwheel bridges, a pottery kiln, tool-shaped signposts (no text), a small garden with irrigation
canals, a solar-powered windmill. Palette: rose pink, warm wood brown, steel grey, mint.
```

**`chizmachilik`** — Chizmachilik

```
A blueprint landscape: hills drawn with clean technical lines and isometric shading, buildings in
isometric projection, compass-arc paths, set-square shaped rocks, drafting table on a hill, grid
paper texture on the ground edges. No text, no dimensions. Palette: soft pink-magenta lines on
pale blueprint blue, white, graphite.
```

**`jismoniy-tarbiya`** — Jismoniy tarbiya

```
An active sports park: a running track curving along the edge, a football field, basketball court,
swimming pool, climbing wall on a hill, bicycles path, finish-line flags (no text), trees and
water fountains. No people. Palette: hot pink accents, grass green, track red-orange, pool blue.
```

**`chaqiruvga-qadar-boshlangich-tayyorgarlik`** — Chaqiruvga qadar boshlang'ich tayyorgarlik

```
A peaceful training camp in nature: tents in a pine forest, an obstacle course with logs and
ropes, a map-and-compass orienteering field, a first-aid tent with a cross-free white flag, a
watchtower on a hill, a campfire area, a river crossing bridge. No weapons, no people, no text.
Palette: dusty rose accents, olive green, khaki, slate blue.
```
