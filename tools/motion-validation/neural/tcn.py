"""Kleiner kausaler TCN-Wiederholungszähler (Verfahren C) – eigene Implementierung der Architektur von
devstar9981/pose-rep-counter (Apache-2.0-Code; deren Gewichte werden NICHT verwendet, siehe
docs/r13/klassifikationsverfahren.md, Abschnitt «Neuronaler Zähler»).

Architektur wie im Original: Eingangsfaltung 1×1 → Residualblöcke (ReLU → kausale dilatierte Faltung k=3 →
BatchNorm → ReLU → 1×1) → Kopf 1×1. Ausgaben je Bild: aktiv (Logit), Phase (cos, sin). Ohne Übungskopf:
der Zähler ist hier übungsspezifisch (Kreuzheben); fremde Bewegungen lernt er als «nicht aktiv».

Training nur mit PyTorch-CPU in /home/user/kydon-daten/_venv-neural; gespeichert wird als npz OHNE Objekte
(BatchNorm gefaltet), Inferenz und Streaming-Messung in reinem numpy (`NumpyTCN`).
"""

from __future__ import annotations

import math

import numpy as np

KERNEL = 3


def receptive_field(dilations) -> int:
    return 1 + (KERNEL - 1) * sum(dilations)


def baue_torch(eingaenge: int, kanaele: int, dilations, dropout: float = 0.1):
    import torch
    from torch import nn

    class CausalConv(nn.Conv1d):
        def __init__(self, c, d):
            super().__init__(c, c, KERNEL, dilation=d)
            self.links = (KERNEL - 1) * d

        def forward(self, x):
            return super().forward(nn.functional.pad(x, (self.links, 0)))

    class Block(nn.Module):
        def __init__(self, c, d):
            super().__init__()
            self.conv = CausalConv(c, d)
            self.norm = nn.BatchNorm1d(c)
            self.mix = nn.Conv1d(c, c, 1)
            self.drop = nn.Dropout(dropout)

        def forward(self, x):
            y = self.norm(self.conv(torch.relu(x)))
            return x + self.drop(self.mix(torch.relu(y)))

    class RepTCN(nn.Module):
        def __init__(self):
            super().__init__()
            self.dilations = tuple(dilations)
            self.inp = nn.Conv1d(eingaenge, kanaele, 1)
            self.blocks = nn.Sequential(*[Block(kanaele, d) for d in dilations])
            self.head = nn.Conv1d(kanaele, 3, 1)

        def forward(self, x):
            return self.head(torch.relu(self.blocks(self.inp(x))))

    return RepTCN()


def exportiere(model) -> dict[str, np.ndarray]:
    """Torch-Modell → flache numpy-Arrays (BatchNorm in die Faltung gefaltet), speicherbar mit np.savez."""
    sd = {k: v.detach().cpu().numpy() for k, v in model.state_dict().items()}
    aus = {"inp_w": sd["inp.weight"][:, :, 0], "inp_b": sd["inp.bias"], "head_w": sd["head.weight"][:, :, 0],
           "head_b": sd["head.bias"], "dilations": np.array(model.dilations, np.int32)}
    for i in range(len(model.dilations)):
        p = f"blocks.{i}."
        w, b = sd[p + "conv.weight"], sd[p + "conv.bias"]
        g, beta = sd[p + "norm.weight"], sd[p + "norm.bias"]
        mu, var = sd[p + "norm.running_mean"], sd[p + "norm.running_var"]
        s = g / np.sqrt(var + 1e-5)
        aus[f"b{i}_conv_w"] = (w * s[:, None, None]).astype(np.float32)
        aus[f"b{i}_conv_b"] = ((b - mu) * s + beta).astype(np.float32)
        aus[f"b{i}_mix_w"] = sd[p + "mix.weight"][:, :, 0]
        aus[f"b{i}_mix_b"] = sd[p + "mix.bias"]
    return aus


def parameterzahl(gew: dict[str, np.ndarray]) -> int:
    return int(sum(v.size for k, v in gew.items() if k != "dilations"))


class NumpyTCN:
    """Inferenz ohne PyTorch (Gewichte aus npz). `ganz` = ganze Folge, `schritt` = ein neues Bild (Streaming)."""

    def __init__(self, gew: dict[str, np.ndarray]):
        self.g = {k: np.asarray(v) for k, v in gew.items()}
        self.d = [int(x) for x in self.g["dilations"]]
        self.reset()

    def reset(self):
        c = self.g["inp_b"].shape[0]
        # je Block: Puffer der letzten (k−1)·d Eingänge der kausalen Faltung (nach ReLU)
        self.puffer = [np.zeros(((KERNEL - 1) * d + 1, c), np.float32) for d in self.d]

    def ganz(self, x: np.ndarray) -> np.ndarray:
        """x [T, F] → [T, 3]."""
        g = self.g
        h = x @ g["inp_w"].T + g["inp_b"]
        for i, d in enumerate(self.d):
            r = np.maximum(h, 0)
            w = g[f"b{i}_conv_w"]  # [C, C, K]
            pad = np.concatenate([np.zeros(((KERNEL - 1) * d, r.shape[1]), np.float32), r])
            y = g[f"b{i}_conv_b"] + sum(pad[k * d: k * d + len(r)] @ w[:, :, k].T for k in range(KERNEL))
            y = np.maximum(y, 0) @ g[f"b{i}_mix_w"].T + g[f"b{i}_mix_b"]
            h = h + y
        return np.maximum(h, 0) @ g["head_w"].T + g["head_b"]

    def schritt(self, x: np.ndarray) -> np.ndarray:
        """Ein Bild x [F] → [3]; hält je Block nur die nötigen vergangenen Eingänge."""
        g = self.g
        h = g["inp_w"] @ x + g["inp_b"]
        for i, d in enumerate(self.d):
            r = np.maximum(h, 0)
            p = self.puffer[i]
            p[:-1] = p[1:]
            p[-1] = r
            w = g[f"b{i}_conv_w"]
            y = g[f"b{i}_conv_b"] + sum(w[:, :, k] @ p[k * d] for k in range(KERNEL))
            y = g[f"b{i}_mix_w"] @ np.maximum(y, 0) + g[f"b{i}_mix_b"]
            h = h + y
        return g["head_w"] @ np.maximum(h, 0) + g["head_b"]


def zaehle(aktiv: np.ndarray, phase: np.ndarray, schwelle: float = 0.5, versatz: float = 0.25) -> tuple[int, list[tuple[int, int]]]:
    """Phasenzähler wie im Original (Runden des Phasenwinkels, solange aktiv). Gibt auch die Bildindizes
    (Beginn, Ende) jeder gezählten Wiederholung zurück: Beginn = erster aktiver Index der Runde."""
    runden = 0.0
    vorher = None
    gezeigt = 0
    reps: list[tuple[int, int]] = []
    beginn = None
    for i in range(len(aktiv)):
        if aktiv[i] >= schwelle:
            winkel = (math.atan2(float(phase[i, 1]), float(phase[i, 0])) / (2 * math.pi)) % 1.0
            if vorher is not None:
                runden += ((winkel - vorher + 0.5) % 1.0) - 0.5
            vorher = winkel
            if beginn is None:
                beginn = i
        else:
            vorher = None
        neu = max(gezeigt, math.floor(runden + versatz))
        if neu > gezeigt:
            for _ in range(neu - gezeigt):
                reps.append((beginn if beginn is not None else i, i))
                beginn = i
            gezeigt = neu
        if aktiv[i] < schwelle:
            beginn = None
    return gezeigt, reps
