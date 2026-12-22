# Sicherung des alten Arbeitszweigs `cloud/r-daten-leistung`

Erzeugt mit `scripts/referenzdb/sicherung.py`. Alter Stand `ab455832b78e`, verglichen mit `7fe342dbd552` auf `cloud/r-daten-verzeichnis`; gemeinsame Basis `38366a70224e`.
Erfasst sind alle Dateien, die der alte Zweig seit der Basis in irgendeinem Commit angelegt oder geändert hat. Alles andere stammt aus der Basis und liegt ohnehin im gemeinsamen Zweig.

46 Dateien: 15 gleich übernommen, 29 in neuerer Fassung, 2 absichtlich nicht.

Unabhängig gegengeprüft (KI, eigenes Skript): Vollständigkeit, Prüfsummen und Inhalt bestätigt, kein zulässiger Inhalt verloren. Danach kamen nur die Auflagen aus PRUEFUNG.md §7 hinzu.

Prüfsummen: SHA-256 des Dateiinhalts. «–»: im Stand nicht vorhanden.

| Datei | Verbleib | SHA-256 alt | SHA-256 neu |
|---|---|---|---|
| `.gitignore` | übernommen, Byte für Byte gleich | `e184ae3cd86d1cb7d401068bbb0636adf627cddf36e2c00265e7ad6366c291fd` | `e184ae3cd86d1cb7d401068bbb0636adf627cddf36e2c00265e7ad6366c291fd` |
| `docs/forschung/referenzdb/PROTOKOLLE.md` | neuere Fassung; Zahlen der gesperrten Sprintdaten entfernt, Einstufung der Sprunghöhe Schottland berichtigt | `bdd209b5719b959a9f49a8c8289a84dd49e83b6b2791c516ca1f7a7804c76064` | `0f6db5fe618760a9c7af7929ab208c13f6bd9145acadc40b0731b9510699261b` |
| `docs/forschung/referenzdb/PRUEFUNG.md` | neuere Fassung mit §6; Zahlen der gesperrten Schwimm- und Sprintdaten entfernt | `53ebeb2ec51fb0e67a90e1d9fcb37cf743601fe4a451133806aebfc0a7d2ece2` | `9e6e1f023386c68333ec458114f16bf4f39a715ff806ff650bdaa1611f89025f` |
| `docs/forschung/referenzdb/README.md` | Zähler neu erzeugt | `0b9acc2c30a9244751906d93c631b29ba5ab07a4a295a21f17f738f6ce3eb747` | `e9a58b167da54aba5783655668dabc8977bcce9989daa8c967b784022336b17b` |
| `docs/forschung/referenzdb/SCHEMA.md` | neuere Fassung: Darstellungsstufen des Betreibers, Erklärung zu «frei» | `3c55e1054141b1b93c6a2f39afc7c598a897a5e9d7134bcbdafcd555659d1783` | `6f538ad02e3d89efc2ab756679040f4ce256f4bdc170a255501bf3d2e2aa19a8` |
| `docs/forschung/referenzdb/STATISTIKPLAN.md` | neuere Fassung mit Nachtrag 10 und 11 | `1e13603e7b8d94ec1f60e161f7fca50918a257a5c9e365dc513678a73c33426e` | `a7750c02d0feb34ee7ee34c8ba86615169457e83391e1a35d8659a71ff539217` |
| `docs/forschung/referenzdb/teil-inventur.json` | neuere Fassung: Copyleft gilt nicht mehr als frei | `ec6edd311ba5f0284e2b1d7bc548d573e3204b81f9b4763bd74fdd9a609a042a` | `4f3c747f6168d53dbbf2f23930519d6a163bfa81c26e70222c365746a6bf39d5` |
| `docs/forschung/referenzdb/teil-kern.json` | übernommen ohne den Verweis auf die Schwimmwerte | `69c14e9d86665e07420283790a17ef1a7a5d2248e5f947dd363a4f76948b9b32` | `0cc81d2df9532ba290e28f495c429485355d26b1ab207e8e9f5d0dbab56c0233` |
| `docs/forschung/referenzdb/teil-quellen.json` | neuere Fassung: zwei offene Einträge entschieden | `283610b91cdc55a2b3a6363debe446c85e499a28f875023f4c52af87b5eb2259` | `6fd79a7bdcc686c1ae32dbc8a39db7be2cc16ccfe9e8904938551a866df09a9e` |
| `docs/forschung/referenzdb/teil-suche-ausdauer.json` | übernommen, Byte für Byte gleich | `4b315190dddb429f2ce2c0ac0ae2eda8d812266bea7a6453d6998ea2c9812f5d` | `4b315190dddb429f2ce2c0ac0ae2eda8d812266bea7a6453d6998ea2c9812f5d` |
| `docs/forschung/referenzdb/teil-suche-kraft.json` | neuere Fassung: Ergebnis der unabhängigen Prüfung | `2e4978fdb85ebb792b30a1f9bcfadcd1dbe26cc93f3c0f51abe820d7ced97d09` | `a79926e97244bf65a7cf1b84f01a393b4245c76e85d46d0cb0072f2535701ca0` |
| `docs/forschung/referenzdb/verzeichnis.json` | aus den Teildateien neu erzeugt | `bb4dc2abde83c4c268758d46bf7aea7a8dd3d53395270a297a098239d8d7e70c` | `ed3499e1b954965be9b4b8ab1053870d6d81db0dd8f063a1fc0e5469b7035da4` |
| `docs/forschung/referenzdb/werte/china-studierende-20293.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `9a2645b32ccf568a3e1b558e4b7d1e3fd79c43e4812f704f0dc00449fde24aa5` | `49b08886bae7d3fb58bcc4d1f8255fc5eef0d0189eb2eab329d573be7a2f9b57` |
| `docs/forschung/referenzdb/werte/cmj-15525532.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `fdb383d99c2daa27ec5d1350671f7ebb93521cb1fe59da7c1a12de47ff15c82f` | `c57ed6b860485f6a1a8b5f6e52d55078d32b17dba67c8aef1a2811e0f1d06fd7` |
| `docs/forschung/referenzdb/werte/conte-college-15-meilen.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `da192a6ef54844d81be210563431d49e5afaa07d4b6bd66a83498cfbfd601fad` | `167ec1223d9edb0dc963dd316b4b1720d782d3b9c18d750c188e8ee277fad9f6` |
| `docs/forschung/referenzdb/werte/fussball-elite-pmc9080430.json` | gleiche Werte; nur Quellen- und Begleittext geändert | `c4ce2db775e044d054a6f48164421f15b197f94f95a1a568a5272ee56d0f488e` | `878acce0916f38be6aaa2299b061aec858b16eb08e4b1e341a07a769ead9edb1` |
| `docs/forschung/referenzdb/werte/irland-plank-235293.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `e6dc275394df5c226bb5d7634adcf2a87648a9474645a62e404e662e52a628d2` | `04b5194222268f8a30d284af1359f6ca46eff4f761ba83f7c942b6e25936a75d` |
| `docs/forschung/referenzdb/werte/jugend-14518979.json` | übernommen, Byte für Byte gleich | `9812361da77a4ed4647d2a40dce78a3f870a2c8c30e1a22c2e71bb5adc07d317` | `9812361da77a4ed4647d2a40dce78a3f870a2c8c30e1a22c2e71bb5adc07d317` |
| `docs/forschung/referenzdb/werte/katalonien-20m-shuttle.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `9be68fdec71c19198964c5a5bb3a7563e7d04bba7e51641ac001c20ac108a440` | `9417b75f856163b2a12dea59cad588df0a7d6acdff551f0d882a2eb79b79c5ac` |
| `docs/forschung/referenzdb/werte/kroatien-u15-327878.json` | gleiche Werte; nur Quellen- und Begleittext geändert | `e11a17118050ffc19e39a9d84f35417d2f0742f4cc39fd8580d054f50de96c6a` | `797fc4820ee4396b8a362f69e7a9221c9413aade889913766ad8f628b868a437` |
| `docs/forschung/referenzdb/werte/laas-fussball-laengsschnitt-15542515.json` | gleiche Werte; sechs Sprunggruppen von `direkt` auf `nicht` gesetzt, Bedingungen und Gründe geändert | `62c42b3251a8823ef6dedaba62cd6d80b8d054ffae5a51371f2291cf9a1e3397` | `82289358c6008427f5d931d0bd07f79011570060289406cbe77084f66f0864a3` |
| `docs/forschung/referenzdb/werte/openpowerlifting.json` | neu gerechnet nach Nachtrag 11 bis 13: vertauschte Namen zusammengeführt (Mediane höchstens 2,5 % anders), Orientierungswerte, Hinweise, Stufen und Gründe | `946c116c1641917841c1e52279c1880cd5a4c8aba50b83e68ef1957f8a50f8c6` | `3e4a27d13186cbaacdb03cffd374a537a403ea20f5f4bc7135ed02670d8205fe` |
| `docs/forschung/referenzdb/werte/rubin-tschechien-fitness-jugend.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `8790c2b9db5ab1ec9e4662193525e1ed514267c6ac3c5b9a228473dafd65949b` | `99de3a3fc75d43cf13b8b0c8a1d6c7bb2a373ccf267fc1f6f34518e8526d1261` |
| `docs/forschung/referenzdb/werte/rugby-league-u15-155047.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `54f94192fdd99c9aa2acf6feff23c1e08c3b706ba65ad352a04c15ea26b9cbd7` | `70d17469754776934072227398814a76bff14d3d1b53a5845332cefd97912ae2` |
| `docs/forschung/referenzdb/werte/schwimmen-born.json` | **absichtlich nicht**: Rechte an der Ausgangsdatenbank (Rangliste) offen, Betreiber: vorerst keine Nutzung | `1d32d93ca4564ab57b077f2d83482cf1dc0bde0a2625dec2cc079cb7b35399d3` | `–` |
| `docs/forschung/referenzdb/werte/sprint-pjonbm.json` | **absichtlich nicht**: lag nur in früheren Commits; Rechte widersprüchlich, sehr kleine Gruppen | `–` | `–` |
| `docs/forschung/referenzdb/werte/sprung-untrainiert-17298.json` | gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11 | `065b788db377151780a9aab3fdfd88f37950b1785af1056ddfe0e4411a6d8b0f` | `50090642f9fca84cada6033bcd6c90a7925e0a775664f8e2affbdf201dc5d9c8` |
| `docs/offen.md` | nicht als Datei: gilt die Fassung des gemeinsamen Zweigs; die noch offenen Punkte des alten Abschnitts stehen dort | `e0ea454ae4bc7b421d7b64d7d173924818cc387f491bbae6c839ed16a00a0de6` | `15efe21750f72af3a63c4c9f25d6b4a4004d908921e73bc5674ec14628b960de` |
| `scripts/referenzdb/abgleich.py` | übernommen, Byte für Byte gleich | `0838a6234769e9e63dff4848ba80841a0d885ccf35a55c0967865b8a98351b99` | `0838a6234769e9e63dff4848ba80841a0d885ccf35a55c0967865b8a98351b99` |
| `scripts/referenzdb/cmj_bremsimpuls.py` | neuere Fassung (Nachtrag 11) | `457e80f3a06741b2551ece22ccb04fec22c4a24d7533fb2ca42470b1e5bddc6f` | `840d709b6a5047e420c0c9bf0a344fefe4c0bbec333525dc15c875b8d55d35ec` |
| `scripts/referenzdb/college_lauf.py` | übernommen, Byte für Byte gleich | `9c77962f202902542d3734e4534c03ce5c819b78013b8c46cd4b6aa16d327936` | `9c77962f202902542d3734e4534c03ce5c819b78013b8c46cd4b6aa16d327936` |
| `scripts/referenzdb/gemeinsam.py` | neuere Fassung (Nachtrag 11) | `f0ed62a08148d065114b46416d702bf7bed32e4c2558fe4db4a60a2bb1f01c4a` | `702558f3f127a33c1ffca911755e4fc6786cc2483adc6d0d67224339c70908bc` |
| `scripts/referenzdb/jugendfussball.py` | übernommen, Byte für Byte gleich | `6ae6eb46bb7f117b7c3dc4c445b7817045e228fb291b8606dceb4a0bae42014d` | `6ae6eb46bb7f117b7c3dc4c445b7817045e228fb291b8606dceb4a0bae42014d` |
| `scripts/referenzdb/kontrolle_ausdauer.py` | übernommen, Byte für Byte gleich | `89006b8fa8b3a7c784d4fff15f306b08ad68b40d5262e52a09c547c82dfe3280` | `89006b8fa8b3a7c784d4fff15f306b08ad68b40d5262e52a09c547c82dfe3280` |
| `scripts/referenzdb/kontrolle_klein.py` | übernommen, Byte für Byte gleich | `7f8fe459eb53caa38bc9c582a2a069d42431017babd347b7a5e9083b37346d26` | `7f8fe459eb53caa38bc9c582a2a069d42431017babd347b7a5e9083b37346d26` |
| `scripts/referenzdb/kontrolle_opl.py` | übernommen, Byte für Byte gleich | `1fdf20f84c753ebaeb0cbb4a7212658ce7eca4ef991c51926325be847d6c2076` | `1fdf20f84c753ebaeb0cbb4a7212658ce7eca4ef991c51926325be847d6c2076` |
| `scripts/referenzdb/kontrolle_sprung.py` | übernommen, Byte für Byte gleich | `e4f421d79533f467ca3b7cce42884341da7298a58a959f17a569c701ba05161f` | `e4f421d79533f467ca3b7cce42884341da7298a58a959f17a569c701ba05161f` |
| `scripts/referenzdb/laden.py` | übernommen, Byte für Byte gleich | `f34e3fa7f1099b9cb78216d677b0680e00c8122659e037391c774be35195ff18` | `f34e3fa7f1099b9cb78216d677b0680e00c8122659e037391c774be35195ff18` |
| `scripts/referenzdb/opl.py` | neuere Fassung (Nachtrag 11) | `701d2bb0474f7f39b488473ef9597795dbcce2f2bfe043351e63f53af184d6e9` | `6bf21c0e44fb0f743177baf571fe152796b261ebee7cd10c8a035b334bacb17d` |
| `scripts/referenzdb/schwimmen.py` | neuere Fassung: Satz gesperrt, schreibt keine Werte | `89c60845ff4a66f701621a9917024739812632046a5721d0daee8fc867a029ee` | `9c16903ac786171b54d9fabe915b49c1ea5c120420fa29969710feec29b25c1d` |
| `scripts/referenzdb/shuttle_katalonien.py` | übernommen, Byte für Byte gleich | `5d291e6aef22bdae941fd75bc5dfe92ab7c8007c8f16d2b304f58a22414114d0` | `5d291e6aef22bdae941fd75bc5dfe92ab7c8007c8f16d2b304f58a22414114d0` |
| `scripts/referenzdb/shuttle_tschechien.py` | übernommen, Byte für Byte gleich | `0ac18d64ad89760f086a91111a918cfe175343edd98f50878aae190ca0936fb2` | `0ac18d64ad89760f086a91111a918cfe175343edd98f50878aae190ca0936fb2` |
| `scripts/referenzdb/sprint.py` | übernommen, Byte für Byte gleich | `bb400fe135a327fe6f058061781d082556f737cd5ae634f7f115357bf42cfc51` | `bb400fe135a327fe6f058061781d082556f737cd5ae634f7f115357bf42cfc51` |
| `scripts/referenzdb/sprung_sprint.py` | neuere Fassung: Gründe nach der unabhängigen Prüfung | `85c8369ac344bc64d8e2bc76f4ba2a17640084d149123568b30c7130a65715e7` | `b4fa0548662cde8b6b0593ba9a51f08d63720df5fde890d1d4a43186b01fbc2b` |
| `scripts/referenzdb/spss.py` | übernommen, Byte für Byte gleich | `becb7a694c648ebb5929b40c84505fc2025eea7d446e65176c858b6d87301e78` | `becb7a694c648ebb5929b40c84505fc2025eea7d446e65176c858b6d87301e78` |
| `scripts/referenzdb/verzeichnis.py` | neuere Fassung (Nachtrag 11) | `bef60e617b712c42c07d84218623ed5ae8e048967a95c09964f2239bd9f0efa1` | `83d90909e622cdfd076139682c2651a23d1a36fa1e5a51a966378d10d7ad91ed` |
