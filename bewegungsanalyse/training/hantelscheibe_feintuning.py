"""Rezept: Detektor für Hantelscheiben mit eigenen, gelabelten Bildern feinjustieren.

UNGEPRÜFT – es gibt noch keine gelabelten Bilder. Das Skript ist das Rezept,
damit der Schritt später ohne Neuplanung gemacht werden kann.

Modell: torchvision Faster R-CNN (MobileNetV3-Large FPN), vortrainiert auf
COCO, neuer Kopf mit 2 Klassen (Hintergrund, Hantelscheibe).
  Lizenz torchvision-Code: BSD-3-Clause. Die COCO-Gewichte: Anmerkungen von
  COCO stehen unter CC BY 4.0, die Bilder unter verschiedenen Flickr-Lizenzen –
  vor einer Nutzung im Produkt prüfen (offen).
Abhängigkeiten (nicht in requirements.txt, nur für das Training):
  .venv/bin/pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

DATENFORMAT (COCO-JSON, so exportiert auch Roboflow):
  daten/
    bilder/…jpg
    annotationen.json   {"images":[{"id":1,"file_name":"x.jpg","width":W,"height":H}],
                         "annotations":[{"id":1,"image_id":1,"category_id":1,
                                         "bbox":[x,y,breite,hoehe]}],
                         "categories":[{"id":1,"name":"hantelscheibe"}]}
  Regeln fürs Labeln:
    * Kasten um die GANZE sichtbare Scheibe auf der Kameraseite (Außenrand),
      auch wenn sie unscharf ist; die Scheibe auf der Gegenseite nicht labeln.
    * Seitenansicht wie bei der Messung; verschiedene Studios, Licht,
      Scheibenfarben (Bumper bunt/schwarz, Eisen), Kleidung, Bewegungsunschärfe.
    * Richtwert: ≥ 300 Bilder aus ≥ 20 Videos, 20 % der VIDEOS (nicht Bilder)
      als Prüfmenge zurückhalten, sonst misst die Prüfung Auswendiglernen.
    * Lizenz jedes Fremddatensatzes notieren (z. B. Roboflow Universe:
      „drax_“, „BarbellD“, „NKUST_Barbell“ zeigen dort CC BY 4.0 – vor Nutzung
      auf der Seite selbst prüfen und Namensnennung übernehmen).

Aufruf:
  .venv/bin/python training/hantelscheibe_feintuning.py daten/ --epochen 20 --ausgabe modelle/hantelscheibe.onnx
Danach:
  .venv/bin/python -m bewegung hantel video.mp4 --detektor modelle/hantelscheibe.onnx
Die Verfeinerung (Ellipse), die Plausibilität (Handgelenke) und der
Kalman-Filter bleiben gleich; das Modell ersetzt nur die Hough-Kandidaten.
Vor dem Einsatz: `python -m bewegung pruefung` und ein Vergleich an Videos mit
bekanntem Weg (z. B. Lineal/Messband im Bild) – der Detektor allein sagt
nichts über die Genauigkeit der Geschwindigkeit.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path


def lade_coco(ordner: Path):
    daten = json.loads((ordner / "annotationen.json").read_text(encoding="utf-8"))
    kaesten = {}
    for a in daten["annotations"]:
        x, y, w, h = a["bbox"]
        kaesten.setdefault(a["image_id"], []).append([x, y, x + w, y + h])
    bilder = [(ordner / "bilder" / b["file_name"], kaesten.get(b["id"], [])) for b in daten["images"]]
    return bilder


def main():
    import torch
    import torchvision
    from PIL import Image
    from torchvision.models.detection import fasterrcnn_mobilenet_v3_large_fpn
    from torchvision.models.detection.faster_rcnn import FastRCNNPredictor
    from torchvision.transforms.functional import to_tensor

    ap = argparse.ArgumentParser()
    ap.add_argument("daten")
    ap.add_argument("--epochen", type=int, default=20)
    ap.add_argument("--ausgabe", default="modelle/hantelscheibe.onnx")
    ap.add_argument("--pruefanteil", type=float, default=0.2)
    a = ap.parse_args()

    bilder = lade_coco(Path(a.daten))
    random.seed(0)
    random.shuffle(bilder)   # besser: nach Video trennen (Dateinamen-Präfix), siehe oben
    n_pruef = int(len(bilder) * a.pruefanteil)
    pruef, lern = bilder[:n_pruef], bilder[n_pruef:]

    modell = fasterrcnn_mobilenet_v3_large_fpn(weights="DEFAULT")
    ein = modell.roi_heads.box_predictor.cls_score.in_features
    modell.roi_heads.box_predictor = FastRCNNPredictor(ein, 2)
    opt = torch.optim.SGD([p for p in modell.parameters() if p.requires_grad], lr=0.005,
                          momentum=0.9, weight_decay=1e-4)

    def beispiel(pfad, kaesten, spiegeln):
        bild = Image.open(pfad).convert("RGB")
        x = to_tensor(bild)
        k = torch.tensor(kaesten, dtype=torch.float32).reshape(-1, 4)
        if spiegeln:
            x = x.flip(-1)
            w = x.shape[-1]
            k = k[:, [2, 1, 0, 3]] * torch.tensor([-1, 1, -1, 1]) + torch.tensor([w, 0, w, 0])
        return x, {"boxes": k, "labels": torch.ones(len(k), dtype=torch.int64)}

    for ep in range(a.epochen):
        modell.train()
        random.shuffle(lern)
        summe = 0.0
        for i in range(0, len(lern), 4):
            stapel = [beispiel(p, k, random.random() < 0.5) for p, k in lern[i:i + 4]]
            verlust = modell([s[0] for s in stapel], [s[1] for s in stapel])
            v = sum(verlust.values())
            opt.zero_grad()
            v.backward()
            opt.step()
            summe += float(v)
        print(f"Epoche {ep + 1}: Verlust {summe:.3f}")

    # Prüfmenge: Anteil gefundener Scheiben (IoU >= 0,5)
    modell.eval()
    treffer = gesamt = 0
    with torch.no_grad():
        for p, kaesten in pruef:
            x, ziel = beispiel(p, kaesten, False)
            aus = modell([x])[0]
            gut = aus["boxes"][aus["scores"] > 0.4]
            for k in ziel["boxes"]:
                gesamt += 1
                if len(gut) and float(torchvision.ops.box_iou(k[None], gut).max()) >= 0.5:
                    treffer += 1
    print(f"Prüfmenge: {treffer}/{gesamt} Scheiben gefunden (IoU ≥ 0,5)")

    Path(a.ausgabe).parent.mkdir(parents=True, exist_ok=True)
    beispielbild = torch.rand(3, 720, 1280)
    torch.onnx.export(modell, ([beispielbild],), a.ausgabe, opset_version=17,
                      input_names=["bild"], output_names=["boxes", "labels", "scores"],
                      dynamic_axes={"bild": {1: "h", 2: "w"}})
    print(f"Gespeichert: {a.ausgabe}")


if __name__ == "__main__":
    main()
