# Formelstand vor dem externen Abgleich

Gesichert am 23.12.2026, 06:01 UTC, bevor in diesem Arbeitsbereich etwas geändert und bevor das externe Paket «Formelvergleich V2» gelesen wurde. Es lag zu diesem Zeitpunkt nicht vor; hier steht nichts über seinen Inhalt.

Zweck: Unsere bisherigen Ergebnisse bleiben nachweisbar so, wie sie vor dem Vergleich waren. Die Dateien selbst liegen unverändert in den genannten Commits; die Prüfsummen (SHA-256) belegen es.

## Stand der drei Zweige

| Zweig | Commit | Stand (UTC) | Registereinträge |
|---|---|---|---|
| `cloud/integration` | `7bfa4c201da1fbe67fff6672610537666c81cc9e` | 23.12. 05:58 | 52 |
| `cloud/s-korrektur-register` | `f1daecdcdad39f52499405644a5fe2e044310838` | 23.12. 05:47 | 53 |
| `cloud/s-korrektur-mathe` | `e2e98d18f66ac64d86bb34a086602368cecb9aee` | 23.12. 05:39 | 52 |

Beide Korrekturzweige zweigen bei `03c1b743` von der Integration ab und sind noch nicht übernommen.

## Bisherige Ergebnisse (unverändert übernommen)

| Zählweise | Umfang | Ergebnis vor dem Abgleich | Beleg |
|---|---|---|---|
| Registereinträge | 52 auf der Integration; 53 auf `cloud/s-korrektur-register` (dort neu: `swft_index`) | 51 von 52 gegen Quellen gelesen. `race_station_change` kam erst danach ins Register und hat noch keine Quellenlesung | `docs/forschung/formeln/formeln.json`, `formeln.md`, `GEGENPRUEFUNG-1.md`, `korrektur-zehn.md` |
| Identifizierte Rechenwege | 342 | 290 stimmen, 36 weichen ab, 16 offen | `docs/sprint/MATHEMATIK-PRUEFUNG.md` |
| Externe Kennzahlenschlüssel | laut Auftrag 100, dazu 331 Prüffälle | noch nicht gelesen | — |

Die drei Zählweisen werden nicht ineinander umgerechnet.

## Prüfsummen

Ein Strich heisst: Die Datei gibt es auf diesem Zweig nicht. «gleich» heisst: byteweise wie auf der Integration.

| Datei | `cloud/integration` | `cloud/s-korrektur-register` | `cloud/s-korrektur-mathe` |
|---|---|---|---|
| `docs/forschung/formeln/GEGENPRUEFUNG-1.md` | `e4aa208faddefdf288caa2c9182ff6bfe360e68257a42a594928c8f1cbe809ce` | gleich | gleich |
| `docs/forschung/formeln/formeln.json` | `5f3567bfa0f1707eaaeea9808b32ba7da152395fb8e6525ab63262149f3b9a0b` | gleich | gleich |
| `docs/forschung/formeln/formeln.md` | `b335758464bf94f3d2784933f21f64501fad542538d1ff062b420e652a684260` | gleich | gleich |
| `docs/forschung/formeln/korrektur-zehn.md` | `7cb3de6f0a2007259f1ae8976cc8e08e24f106a01e5f611903c75e58ccd4c50f` | gleich | gleich |
| `docs/sprint/MATHEMATIK-PRUEFUNG.md` | `6219b16a9c585dea5b7eca02a7f1ee72dde26c7c03d2aca2fca7f0e0dac3c31e` | gleich | gleich |
| `src/data/measurementError.ts` | `b5d99acc395a67335a6778b4067882cf762375c8aaefa88c11733a241f1516cf` | gleich | gleich |
| `src/data/metricDirection.ts` | `5f97c956982666947926f2df915517f38f184af9f15712b564892b1ea9b4973c` | gleich | gleich |
| `src/data/references.ts` | `e12a2c919d58271de83bfcd62f1ec50cb8f397719113379950f3aaef0f3639dd` | gleich | gleich |
| `src/data/testCatalog.ts` | `35ce8520331a2d5c7a80fe75f98882837a076b508c29c8cd2184a90c1f1c78eb` | gleich | gleich |
| `src/data/testCatalogAdditions.ts` | `5bd4b2312ef5021fd9dd04c44799412af0a78c288b653302857e25e71b91d23d` | gleich | gleich |
| `src/data/testCatalogDocument.ts` | `73faa5e18fbbd7159a106d45a29f12377eddb1b55f0dca27ebf21138f2824077` | gleich | gleich |
| `src/data/testCatalogExtended.ts` | `9e05d283e36a7eab840ade95981f55443dc935ac76d308826e79c961e3ecff9a` | gleich | `a4920a39f325f6fedf87d50735b23ac9cb3f4c3458e9f0096b9783d4da91ed59` |
| `src/data/testCatalogFieldV2.ts` | `4c3f4bb063763412c2768fa5e13d59c2dc2d10cf4bffb65441c9cc7a1e195dc8` | gleich | gleich |
| `src/data/testCatalogLibrary.ts` | `3b5172b20f73543be2787d07ef2be45352a4f2bd9ded8bf851774d65ca0ab0fd` | gleich | gleich |
| `src/data/testCatalogProgram.ts` | `65a0cee8a70e3f20c4e986c154b5cb2ee2d16d95f56aa6bbf5b577af19677ccc` | gleich | gleich |
| `src/data/testCatalogRaceSim.ts` | `35bf9200632964a47c32a502da833ccee2b373c28bdea8b2795553e75c9a3aac` | gleich | gleich |
| `src/data/testCatalogReaction.ts` | `cfb17309dd9c180a8b8faa827aa61323095c34958a1ff96989db1da493ce0504` | gleich | gleich |
| `src/data/testCatalogSportSpecific.ts` | `52a628f8e312547a4a759fd6f2eeef6f2b299001a4db6c70a54d83965fda75e7` | gleich | gleich |
| `src/data/testDeriveShared.ts` | `17169ac6901461245f39ff2fa172c370cd75cdbc483b43c2843e7f0c350b740c` | gleich | gleich |
| `src/domain/analytics.ts` | `3bd37729852f88665b5c9248e822b03a5241a84f8e8731ee4beff2cb41abf369` | gleich | gleich |
| `src/domain/change.ts` | `b924f816aa9949d57f178d9d18f5f5a8e22854c367cc616aee5f893f1b691f92` | gleich | gleich |
| `src/domain/combinedMetrics.ts` | `ee42b670876593d9eaf930e0b2cb8258de8af9b3aebc92e8df283e5ff0630277` | `b6e0565baa4440f7a9085726341e53cbb4e8813d4caafc7a5d6efb89211cd453` | gleich |
| `src/domain/dataQuality.ts` | `70ca4020d0e2698d81072f049daf8086e73f4331ce8a8769597c46c67ce5cf9d` | gleich | `c62d2c5d1a2e865c5d67bf9fff915fd2f7f102e8a099855ef16a0b8e3127e459` |
| `src/domain/diary.ts` | `2fc5e66e80674acfed6e3c3d43c01b7d07ca2567b2b84936c1ebe5f442ee3e59` | `8a82e84a712f386b882d0551e4d06b6343c723fa613318900e90a0e529bc409e` | gleich |
| `src/domain/fieldPhysiology.ts` | `cb41c8ae5bf1916706436dbe2d72681dda08d62f8bf88ad29c81acbeb527de15` | `e3869a4f543e0a4b651d0551509e3ab50b80d03277f5c49b9d323ae4e628d23e` | gleich |
| `src/domain/formulaRegistry.ts` | `761e34691b52f63648b3c766c4c9549b60f24a398ca59c334f065a9a06431500` | `267b5d0308ca24b57f661c4e4c7df93a38b9e0a83ce492635bfbc81df8cd4849` | gleich |
| `src/domain/fuel.ts` | `5ea3c566f2e251031d96a6711278434d15d7626dad579bdff247dbf779fbc1d0` | `1ee5003c3eca55129a63dd47517eda841d5781dc42f0b61d84f0ab3388ae1cb2` | gleich |
| `src/domain/fueling.ts` | `aab9a2fc0acdc3a98493969206484add06fe1a0fc33a9699515b515341bdfd54` | `6c1034d0ad2db4e098ab42ab5c738decad83333c7359ebb5d8587866d6d83978` | gleich |
| `src/domain/gait.ts` | `691754af44a85999ef321218aa2ad68e5af0432085914c153ec8fd2210b54301` | gleich | `837648549a2a984b4ad1565a91e73b6d71c20cd9c1e77ec60c50de94acc1664d` |
| `src/domain/groupCompare.ts` | `ad1233fb746b9426e81258313bc9b3fa38a0260954e3efb43d558dc9973f0156` | `cc2419b01ec5cf2ad25954e1ad4059d736c4eeab9b557f57a076f0ed00b16886` | `ac6c0e12d153069f141fd80987a159ef59ad5a11b05cf943d1a447abe20ec742` |
| `src/domain/groupHeatmap.ts` | `cab16ffe21af12ec325831c27cdecb52614dfa4fb1ccca7f05a20b412acec2a9` | gleich | `12c6247bcbcddf64dcc1cc155a6fd4c209caec7619094eb46fd10f59937a195d` |
| `src/domain/hrv.ts` | `2d70baa4df32eba074a19aaae18b2f034356722ece26c99e0c0f6656546c3268` | `1087a589410b54f7a2a3407ca6cb83f5339f458a9afd25b2cc44e36eae7325a0` | `31e2a3f857878d89aa56a1f149a34f9f6d39c5b6fdefa7276e5e9f733d00bb19` |
| `src/domain/jump.ts` | `7be1c02a439ff317474d88c0cf44d69fc1e4bb8baa3a4868eb8846613c6bf1d8` | gleich | gleich |
| `src/domain/load.ts` | `67c3ed021814c188bf099b57e7df9b218013836c2748bfd10c02cb4a7758468c` | gleich | gleich |
| `src/domain/metricContract.ts` | `92984b99c19430e83575f2abfacbc91dc7d78b9179df90ead999d5604d162264` | `f7eaf48459835fa99db60be158af0eab0f379d43ad1e32e29c965cb3f40117c6` | gleich |
| `src/domain/motionRecord.ts` | `d1615eebba6e3731e6369ecd450e7580587c9680800f8a82c3b113a17faa770a` | gleich | `1617d7d5d11d62db68894208dc815b54fb6cecc0ff9156558beb675984bb6507` |
| `src/domain/raceSim.ts` | `148413bb56e906c19347aaff00ee9c6a8b3b3d63ff7867ddbb79b4470986297d` | gleich | gleich |
| `src/domain/requirementGap.ts` | `76f50b493a24d00171ed1b1b659bdff258ce77b912dfc041c30db9a83d1df63d` | `e64882daab6f529e1c2958a65c31989b5be942e75d38c6035d03832ced0df3d9` | gleich |
| `src/domain/resultCaveats.ts` | — | `433b6e753833a9a584ee029397581fa7b9394cc8ffeeb3e4743c6e69a102f252` | gleich |
| `src/domain/retiredMetrics.ts` | `febda5b0ce6ed99644d60008d29b12cbaa570a4f395917216df202e18c7a5fce` | `1fac2eb6f3cff8378149df66daa880b3c36d147b6f87047d06da5a5e22c11c1c` | gleich |
| `src/domain/runMetrics.ts` | `af86aa8e65edf0c031ddcc7745003e034477ce0f1892e922e1a1d88e5962915a` | `71fcafa29b21f230357a4e87ba143551a13aa2b2560e87d97e4db903c3241f17` | gleich |
| `src/domain/setLog.ts` | `0f370cb23e27533f244092f72af0e1ae9b3492e13d32cf482139eb52f1562425` | gleich | gleich |
| `src/domain/sideDifference.ts` | `86df835c5676028ff2df1008bb1ed4c2fe3795e0b5c2c68151da348d2a7ad8ab` | gleich | gleich |
| `src/domain/sportModule.ts` | `1c8b083913ff57ecc3ea11d59cc4af55f43cc52bd9ab458790d8cc4f23bacce7` | gleich | gleich |
| `src/domain/sportScores.ts` | `f908cee9772989985e8570ccf83484c24a7c22eacad43ec3810812e29a94ff90` | gleich | gleich |
| `src/domain/superset.ts` | `3b265b5fa456d072f4b24a147235700f470dd8f98056f5b36ac975b751e1c30a` | gleich | `13284798deb884b35e9e55bb1d42075dfdf41957f3fd1db442e21b4eb8b571b9` |
| `src/domain/training.ts` | `f23dcf0f091aba70d4b41515dd7e27b2c0590872853fededd761eff41f295f2b` | gleich | gleich |
| `src/domain/workoutImport.ts` | `b5fdc4a05524b7e9240e664ddbae7dab899e52d1fd50ab2f661b436ad52c6271` | gleich | `fc8bdb9d5ac567f6655c6d110257cddfab9ffa04400acabe64b32cefff067e62` |
| `src/lib/metrics/derive.ts` | `676c884182dd8565a33e62923ade37283e48943eb9e265db80de2addda2ecc7b` | `0377011138931e3d0659e138cec5b36a58f8e89f87bc9bf18cabeccc49a21c68` | gleich |
| `src/lib/metrics/endurance.ts` | `24bd40f13908a63417f111a44a10ed7f8f731319fa2eae95c6d80ab9bb2e539b` | gleich | gleich |
| `src/lib/metrics/index.ts` | `0147c60691e26e543d0a6c41c6ae69de87996037c4f2409e9946a1cfaa1db143` | `66293b0bef4e83d463ab47474a4fc0fb3d98c23683298961748cc72dbebe02cc` | gleich |
| `src/lib/metrics/strength.ts` | `e2b7253f1df271f5da6ebc3242169c6effa3fd8da918f40fe12ee33b7b9b0baa` | gleich | gleich |
| `src/lib/scoring.ts` | `794076ec1a06e438ed6618a44acf4c0551a61c8bec8d8c3b4ad268604308d69b` | `89133b6739bc2f0cffd67b69779c2046664b5a70bc8e8aece0b2eabba804bbcf` | `3f89404bb05545a8abda3d62b7fcbbe7347d658ac51ef16182348eec88359f07` |
| `tests/formelNamen.spec.ts` | `91de7632558a9576c1b976c7eff54121f46e1db545ccf62aa18c11e13b454e7f` | gleich | gleich |
| `tests/formeln-korrektur-schirm.spec.ts` | `f14815b4f0bd67a86aca8216c82d5a95c22b3107ca6992140991383c06d6c0fe` | gleich | gleich |
| `tests/formeln-korrektur.spec.ts` | `7dc41b08c53d7719eacd083f46a9e49a8159f4b29b2ca8f4d80f7ca3c8882967` | gleich | gleich |
| `tests/formeln-register.spec.ts` | — | `adab98ddf56e33efe4cd595a66bc8fe3b60bed71126fee5d70bd9e8790132d1d` | gleich |
| `tests/mathematik-a.spec.ts` | `e2655f9f71f097935af7dd92f0563afde915ce33f1780fb51043fb7169ebd71b` | gleich | `4c1bea8214f3769f6e41936cfdc0b48022076658f3a8cea6bd1dae9a2665c803` |
| `tests/mathematik-b.spec.ts` | `0cc14231f09bcf6bb061803cec060178d760d4fd177efd977129bd1da726a848` | `ecdda06cbfea46d52830f6ea97756b038ff37294347a3e951543276976762216` | `ed01da7b73032e99a62353380ef1bd90f75a57e4198158dcb4614d7711584a8e` |
| `tests/mathematik-c.spec.ts` | `db52cf3edaf120627eba91c35fc3a3e7101bad273f36124f5007717deccb26f9` | `bfff943f1cf900b3c74f0382926d230664d9dc5967e63745a6f89bd6d1c4ba79` | `1da3858b1dfc18e6a97ef3a4cf15e232f168ee456065a65a5045b21287c962bd` |
| `tests/mathematik-d.spec.ts` | `7e2bd444e530e18a324c96cc1bcc217fd08e4453965b199c2a7279e112a1b345` | `a3a80953e83c9344dbd3e249cdef42f78d331e2d9929713c849346eaf175eefc` | `4ac5766e98452655ac27db2629d7c4088da856a8e9a725ec34cbd600e6663448` |
| `tests/mathematik-e.spec.ts` | `6be928f6d1199d07700250dbbae6d6981dc3fba0a0dbb92fe604aca20473ef81` | gleich | `7b321ed9ffd8f05851ff1e04c4333fb76a6bc2d1ff6c53b1acc776de055e6973` |
| `tests/mathematik-oberflaeche.spec.ts` | `b62e1b202c0802c1a1765d7733d647600c8631482fcce23f26a39a8dd2fe2b4e` | gleich | gleich |
| `tests/metricContract.spec.ts` | `a5a6b690bceff8f98583ff4666113ffb40769342760f4e775aac64e9d6075f45` | gleich | gleich |
| `tests/punktwerte-aus.spec.ts` | — | `18347c68826112d5340a0722dfad9396bb55fc60859f3b94a2fd36b5009aa3da` | gleich |
| `tests/register-nachpruefung.spec.ts` | — | `2ccb94f6074f9e7ffeaaa8644ca117a7ac7ef112d7378843c01f6e35b2536718` | gleich |
| `tests/register-paket2.spec.ts` | — | `a263b96624e54b1688e7f169be093c0bbd00308703203e5254048a42faa3150e` | gleich |
| `tests/runMetrics.spec.ts` | `b469ba934979d737a92ab5eb6c9f14e7b5d4d20abdedd75a4b2a63f60e89c1a1` | gleich | gleich |
| `tests/sportmodul-namen.spec.ts` | — | `dc20b0bb454397b55e7ca2bcbdc4f25f41337344dbf539a8fc9a44f766947c1f` | gleich |

## Verzeichnisse als Ganzes

Git-Kennungen der Verzeichnisbäume; sie ändern sich, sobald sich darin irgendeine Datei ändert.

| Verzeichnis | `cloud/integration` | `cloud/s-korrektur-register` | `cloud/s-korrektur-mathe` |
|---|---|---|---|
| `src/domain` | `d48e1f91eeffddf0b8df9d9c25d3846ca9908d8a` | `218386b535a2a9b0f363fab0623980d3251fb2a7` | `6f7ab3f042db2c5e2a42c26ebf30e255287e5cc6` |
| `src/data` | `77f6e6904762fb2cd82f23993ee0d02afdd29281` | `7ca087d009670dc1d6e8405b3a2b9650786d8637` | `37c40e0a0a617168e5f31e4ac4963000a4734fd6` |
| `src/lib/metrics` | `0801685e73e2c98fc4226b302c1f0ab9227a69f7` | `b585e70dc93e7a530daf002346f5c7ed95936a86` | `0801685e73e2c98fc4226b302c1f0ab9227a69f7` |
| `docs/forschung/formeln` | `e38a2286ae4d3eec8b0970134b5975868336c7cc` | `e38a2286ae4d3eec8b0970134b5975868336c7cc` | `e38a2286ae4d3eec8b0970134b5975868336c7cc` |
| `tests` | `5912ca1b9be2be977cfcbfe92674e7edb847e861` | `1df32eac9b3b5607dfb2a7f351ffb688135dc115` | `663bc4b88c5205f653997505f5a04b1ddfc604e8` |

Nachprüfen: `git show <Commit>:<Datei> | sha256sum` und `git rev-parse <Commit>:<Verzeichnis>`.
