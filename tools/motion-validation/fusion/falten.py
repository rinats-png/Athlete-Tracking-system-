"""Personengruppierte Kreuzvalidierung (R13.9) über alle Herkünfte gleichzeitig.

Falte i hält heraus: MyDeadlift-Person P[i] (real + deren zusammengesetzte Folgen), Generator-Körperbau K[i]
(synthetisch) und die Datensatz-C-Personen mit Index ≡ i (mod 5). Innere Validierung (Epoche, Schwelle):
die jeweils nächste Gruppe (i + 1 mod 5) – nie die herausgehaltene.
"""

from __future__ import annotations

PERSONEN = ["S01", "S02", "S03", "S05", "S06"]
KOERPER = ["mittel", "langbeinig", "langer_rumpf", "gross_langarmig", "klein_breit"]
C_PERS = list("ABCDEFGHIJKLMNOPQRS")


def falte_von(person: str) -> int:
    if person in PERSONEN:
        return PERSONEN.index(person)
    if person.startswith("SYN:"):
        return KOERPER.index(person[4:])
    if person.startswith("C:"):
        p = person[2:]
        return C_PERS.index(p) % 5 if p in C_PERS else 0
    if person.startswith("M:"):
        return int(person[3:]) % 5 if person[3:].isdigit() else 0
    raise ValueError(person)


def teile(folgen, i: int):
    """→ (training, innere_validierung, test) für Falte i."""
    innen = (i + 1) % 5
    tr, va, te = [], [], []
    for f in folgen:
        k = falte_von(f.person)
        (te if k == i else va if k == innen else tr).append(f)
    return tr, va, te
