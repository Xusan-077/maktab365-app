"""`uv run python manage.py seed_vocabulary` — har til va daraja uchun 10 tadan namuna so'z.

Idempotent: bazada bor so'z o'zgartirilmaydi.
"""

from django.core.management.base import BaseCommand

from apps.vocabulary import words
from apps.vocabulary.models import VocabularyWord

# "so'z=tarjima" juftliklari.
SEED = {
    "en": {
        "A1": "apple=olma;book=kitob;water=suv;house=uy;school=maktab;mother=ona;green=yashil;"
        "table=stol;banana=banan;window=deraza",
        "A2": "ice-cream=muzqaymoq;weather=ob-havo;village=qishloq;holiday=ta'til;"
        "breakfast=nonushta;library=kutubxona;mountain=tog';journey=sayohat;"
        "neighbour=qo'shni;healthy=sog'lom",
        "B1": "environment=atrof-muhit;experience=tajriba;knowledge=bilim;"
        "government=hukumat;improve=yaxshilamoq;opinion=fikr;success=muvaffaqiyat;"
        "pollution=ifloslanish;century=asr;decision=qaror",
        "B2": "achievement=yutuq;challenge=sinov;evidence=dalil;awareness=xabardorlik;"
        "reliable=ishonchli;consequence=oqibat;resource=manba;purchase=xarid qilmoq;"
        "ancient=qadimiy;majority=ko'pchilik",
        "C1": "comprehensive=har tomonlama;ambiguous=ikki ma'noli;meticulous=sinchkov;"
        "resilience=chidamlilik;inevitable=muqarrar;scrutiny=sinchiklab tekshirish;"
        "plausible=ishonsa bo'ladigan;deteriorate=yomonlashmoq;advocate=himoya qilmoq;"
        "profound=chuqur",
        "C2": "ubiquitous=hamma joyda uchraydigan;ephemeral=qisqa umrli;"
        "conundrum=jumboq;obfuscate=chalkashtirmoq;quintessential=eng yorqin namuna;"
        "serendipity=baxtli tasodif;magnanimous=olijanob;juxtapose=yonma-yon qo'ymoq;"
        "recalcitrant=o'jar;sycophant=laganbardor",
    },
    "ru": {
        "A1": "яблоко=olma;книга=kitob;вода=suv;дом=uy;школа=maktab;мама=ona;"
        "стол=stol;окно=deraza;молоко=sut;ёлка=archa",
        "A2": "погода=ob-havo;деревня=qishloq;завтрак=nonushta;библиотека=kutubxona;"
        "гора=tog';путешествие=sayohat;сосед=qo'shni;здоровье=salomatlik;"
        "праздник=bayram;кто-нибудь=kimdir",
        "B1": "окружающий=atrofdagi;опыт=tajriba;знание=bilim;правительство=hukumat;"
        "улучшить=yaxshilamoq;мнение=fikr;успех=muvaffaqiyat;загрязнение=ifloslanish;"
        "столетие=asr;решение=qaror",
        "B2": "достижение=yutuq;испытание=sinov;доказательство=dalil;"
        "осведомлённость=xabardorlik;надёжный=ishonchli;последствие=oqibat;"
        "источник=manba;приобрести=sotib olmoq;древний=qadimiy;большинство=ko'pchilik",
        "C1": "всесторонний=har tomonlama;двусмысленный=ikki ma'noli;"
        "скрупулёзный=sinchkov;стойкость=chidamlilik;неизбежный=muqarrar;"
        "пристальный=sinchkov nazarli;правдоподобный=ishonsa bo'ladigan;"
        "усугубить=og'irlashtirmoq;ходатайствовать=iltimos qilmoq;"
        "основополагающий=asos bo'luvchi",
        "C2": "вездесущий=hamma joyda hoziru nozir;мимолётный=o'tkinchi;"
        "головоломка=jumboq;витиеватый=balandparvoz;квинтэссенция=eng muhim mohiyat;"
        "наитие=ilhom;великодушие=olijanoblik;краеугольный=tamal;"
        "строптивый=o'jar;подхалим=laganbardor",
    },
}


class Command(BaseCommand):
    help = "So'z o'yini uchun namuna so'zlar."

    def handle(self, *args, **options):
        created = 0
        for language, levels in SEED.items():
            for level, pairs in levels.items():
                for pair in pairs.split(";"):
                    word, translation = pair.split("=", 1)
                    _, new = VocabularyWord.objects.get_or_create(
                        language=language,
                        word_key=words.normalize(word),
                        defaults={"word": word, "translation": translation, "level": level},
                    )
                    created += new
        self.stdout.write(self.style.SUCCESS(f"Yaratildi: {created}"))
