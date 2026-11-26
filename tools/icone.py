"""Genera le icone PNG di Gym: disco bumper da 25 kg visto di fronte su gomma a scaglie.

Uso (dalla radice del progetto):  python tools/icone.py
"""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

GOMMA = (29, 31, 35)
ROSSO = (217, 38, 46)
ROSSO_SCURO = (150, 22, 30)
MAGNESITE = (241, 242, 238)
ACCIAIO = (185, 190, 198)
BUIO = (12, 14, 18)

S = 1024  # lato di lavoro, poi si riduce (antialias)


def disegna(scala_disco: float) -> Image.Image:
    img = Image.new("RGB", (S, S), GOMMA)
    d = ImageDraw.Draw(img)
    rnd = random.Random(7)
    # scaglie della gomma
    for _ in range(900):
        x, y, r = rnd.randrange(S), rnd.randrange(S), rnd.choice([2, 2, 3, 4])
        col = rnd.choice([(60, 63, 70), (52, 70, 120), (110, 40, 44), (70, 72, 78)])
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)

    c = S / 2
    R = S * scala_disco / 2
    # ombra
    ombra = Image.new("L", (S, S), 0)
    ImageDraw.Draw(ombra).ellipse([c - R, c - R + R * 0.06, c + R, c + R + R * 0.06], fill=150)
    ombra = ombra.filter(ImageFilter.GaussianBlur(R * 0.06))
    img.paste((0, 0, 0), mask=ombra)
    d = ImageDraw.Draw(img)

    def cerchio(r, fill, outline=None, w=0):
        d.ellipse([c - r, c - r, c + r, c + r], fill=fill, outline=outline, width=w)

    cerchio(R, ROSSO)                       # gomma rossa del disco
    cerchio(R * 0.965, None, ROSSO_SCURO, int(R * 0.012))
    cerchio(R * 0.62, ROSSO_SCURO)          # gradino verso la flangia
    cerchio(R * 0.58, (40, 42, 48))         # flangia scura
    cerchio(R * 0.56, None, (70, 74, 82), int(R * 0.01))
    cerchio(R * 0.30, ACCIAIO)              # mozzo metallico
    cerchio(R * 0.27, (150, 156, 165))
    cerchio(R * 0.17, BUIO)                 # foro

    # riflesso
    riflesso = Image.new("L", (S, S), 0)
    ImageDraw.Draw(riflesso).arc([c - R * 0.9, c - R * 0.9, c + R * 0.9, c + R * 0.9], 200, 250, fill=90, width=int(R * 0.06))
    riflesso = riflesso.filter(ImageFilter.GaussianBlur(R * 0.02))
    img.paste(MAGNESITE, mask=riflesso)

    # tre luci dei giudici sotto il foro, sulla flangia
    for i in (-1, 0, 1):
        x, y, r = c + i * R * 0.13, c + R * 0.42, R * 0.045
        d.ellipse([x - r, y - r, x + r, y + r], fill=MAGNESITE)
    return img


def main():
    cartella = Path(__file__).resolve().parent.parent / "icons"
    cartella.mkdir(exist_ok=True)
    normale = disegna(0.84)
    maschera = disegna(0.66)  # contenuto dentro l'80% centrale
    for lato in (180, 192, 512):
        normale.resize((lato, lato), Image.LANCZOS).save(cartella / f"icon-{lato}.png", optimize=True)
    maschera.resize((512, 512), Image.LANCZOS).save(cartella / "icon-512-maskable.png", optimize=True)
    print("icone generate in", cartella)


if __name__ == "__main__":
    main()
