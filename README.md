# Leidude otsing

Väike veebirakendus ja MCP-server, millega analüütik saab otsida ja sirvida uurimiste käigus kogutud leide: domeene, IP-aadresse, e-posti aadresse, kasutajanimesid, pseudonüüme ja krüptorahakotte. Andmed tulevad failist `findings.json` (1032 kirjet, korrastamata kujul).

- **Veebiliides:** otsingukast, otsingule vastava teksti esiletõstmine, filtrid (tüüp, juhtum, kuupäevad) ja leiu detailvaade koos lingiga allikale. Kui kirjet on korrastatud, on tulemuste loendis märge „korrastatud”, mille kohal kuvatakse selgitus: mis muudeti, miks ja kuidas (nt `"Domain" → IP`).
- **HTTP API:** `/api/…` (vt allpool).
- **MCP:** Streamable HTTP otspunktil `/mcp`, protokolli versioon **2026-07-28**. Tööriistad on `search_findings`, `get_finding` ja `list_cases`.
- Otsing toimib eesti ja inglise keeles, täpitähtedega ja ilma (`ookull` leiab `Öökull`). Otsida saab olemi, märkmete, tüübi nime (`rahakott`, `wallet`), juhtumi ID (`C-116`) ja leiu ID (`F-10048`) järgi.

## Käivitamine

### Podmaniga

```bash
podman build --format docker -t leiud-otsing -f Containerfile .
podman run --rm -p 3000:3000 leiud-otsing
```

või

```bash
podman compose up --build
```

Seejärel ava <http://localhost:3000>. MCP-otspunkt on aadressil `http://localhost:3000/mcp`.

- Peatamiseks vajuta **Ctrl+C** või anna teises terminalis käsk `podman stop <nimi>` (nimi on näha käsuga `podman ps`; `--name leiud` lisamisel saab kasutada nime `leiud`). Server sulgub SIGINT/SIGTERM peale korrektselt.
- `--format docker` hoiab alles `HEALTHCHECK` juhise. Podmani vaikimisi OCI-formaat jätab selle välja, kuid rakendus töötab ka ilma selleta. `compose.yaml` määrab tervisekontrolli ka ise.
- Windowsis (Podman + WSL2) ei pruugi `localhost` vastata, sest see lahendub IPv6 aadressiks `::1`. Sel juhul kasuta aadressi <http://127.0.0.1:3000>.
- `podman compose` vajab eraldi compose-tööriista (`docker-compose` või `podman-compose`). Windowsis: `winget install -e --id Docker.DockerCompose` (Dockerit ennast see ei paigalda) või Podman Desktopi seadetest. Kui port 3000 on juba kasutusel (nt varem käivitatud konteiner), siis konteiner ei käivitu; vaata `podman ps`.

Kontrollitud Podman 5.8 peal (Windows 11, WSL2): pilt ehitub (ka `podman compose` kaudu), konteiner töötab mitte-root kasutajana (`node`), tervisekontroll on `healthy`, veebiliides, API ja MCP vastavad ning nii Ctrl+C kui ka `podman stop` peatavad konteineri alla sekundiga.

### Ilma konteinerita (Node 22+)

```bash
npm ci
npm run build
npm start            # http://127.0.0.1:3000
```

Arendusrežiim kahes terminalis: `npm run dev:server` (API ja MCP pordil 3000) ning `npm run dev:web` (Vite pordil 5173, suunab `/api` ja `/mcp` päringud serverile).

### Testid ja koodistiil

```bash
npm test             # Vitest: andmete korrastamine, otsing, API, MCP, UI komponendid
npm run typecheck
npm run lint         # oxlint (koos tüübiteadlike reeglitega); lint:fix parandab automaatselt
npm run format       # Prettier; format:check ainult kontrollib
npm run check        # kõik eelnev korraga
```

Lintimiseks on oxlint, sest typescript-eslint ei toeta veel TypeScript 7-t. Stiilireeglid on failides `.oxlintrc.json` ja `.prettierrc.json`: `if`/`for` alati loogeliste sulgudega ning tühi rida enne ja pärast plokilauseid, enne `return`/`throw` ja pärast muutujate deklaratsioone.

Testid kasutavad päris `findings.json` faili, seega numbrid testides (1002 leidu, 30 liidetud duplikaati jne) on ühtlasi andmete dokumentatsioon.

### Seadistus (keskkonnamuutujad)

| Muutuja               | Vaikimisi                                         | Tähendus                                                             |
| --------------------- | ------------------------------------------------- | -------------------------------------------------------------------- |
| `PORT`                | `3000`                                            | port                                                                 |
| `HOST`                | `127.0.0.1` (konteineris `0.0.0.0`)               | liides, millel kuulatakse                                            |
| `FINDINGS_PATH`       | `./findings.json`                                 | andmefail                                                            |
| `MCP_ALLOWED_ORIGINS` | `http://localhost:<PORT>,http://127.0.0.1:<PORT>` | brauseri `Origin` väärtused, millel on lubatud `/mcp` poole pöörduda |
| `WEB_DIST_PATH`       | `./dist/web`                                      | ehitatud kasutajaliides                                              |

## HTTP API

| Päring                                                        | Vastus                                                                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/findings?q=&type=&caseId=&from=&to=&limit=&offset=` | `{ total, items: [{ finding, score, highlights }] }`                                                                            |
| `GET /api/findings/:id`                                       | `{ finding, related }`, kus `related` on teised sama olemiga leiud. Toimib ka liidetud duplikaadi ID-ga. Tundmatu ID annab 404. |
| `GET /api/cases`                                              | juhtumid koos leidude arvuga, ka tüüpide kaupa                                                                                  |
| `GET /api/types`                                              | tüübid koos leidude arvuga                                                                                                      |
| `GET /api/stats`                                              | andmete korrastamise kokkuvõte                                                                                                  |
| `GET /healthz`                                                | `{ "status": "ok" }`                                                                                                            |

Parameetrid:

- `type` võib olla korduv (`type=ip&type=domain`) või komadega (`type=ip,domain`).
- `from` ja `to` on ISO kuupäevad. Ainult kuupäev (`2026-10-01`) tähendab kalendripäeva Eesti aja järgi (`Europe/Tallinn`, suve- ja talveaeg arvestatud), nagu kasutajaliides aegu näitab: `from` on päeva algus, `to` päeva lõpp. Võimatu kuupäev (`2026-02-30`) annab vastuse 400.
- `limit` on vahemikus 1–200, vaikimisi 50.
- Tundmatu tüüp või vigane kuupäev annab vastuse 400 koos selgitusega.
- `highlights` on `[algus, lõpp)` vahemikud algses tekstis. Kasutajaliides ehitab nende põhjal `<mark>` elemendid, HTML-i serverist ei tule.

## MCP

Otspunkt `POST /mcp` järgib [MCP spetsifikatsiooni 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) Streamable HTTP transporti. Selles versioonis kaotati `initialize` kätlus ja sessioonid (`Mcp-Session-Id`). Iga päring kannab oma versiooni ja klienti `_meta` väljas ning päistes `MCP-Protocol-Version`, `Mcp-Method` ja `Mcp-Name`. Server peab toetama meetodit `server/discover`.

| Tööriist          | Sisend                                                                          | Väljund (`structuredContent`)                                                        |
| ----------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `search_findings` | `query`, valikulised `type[]`, `caseId`, `from`, `to`, `limit` (1–50), `offset` | `{ total, items[], nextOffset }`; kui `nextOffset` ei ole `null`, saab järgmise lehe |
| `get_finding`     | `id`                                                                            | `{ finding, relatedIds }`; tundmatu ID annab `isError: true`                         |
| `list_cases`      | –                                                                               | `{ cases: [{ caseId, count, types }] }`                                              |

Kõik tööriistad on märgitud `readOnlyHint: true`. Neil on `inputSchema` ja `outputSchema`, ning tulemus tuleb nii `structuredContent` kujul kui ka JSON-tekstina.

Näide (`tools/list`):

```bash
curl -s http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: tools/list' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}'
```

Kliendi lisamine, näiteks Claude Code'is: `claude mcp add --transport http leiud http://localhost:3000/mcp`.

Vanemaid, 2025. aasta protokolli kasutavaid kliente teenindatakse SDK olekuta (stateless) varulahenduse kaudu. Nii töötavad ka tööriistad, mis 2026-07-28 versiooni veel ei toeta. Mõlemat varianti katab test ametliku MCP kliendiga (`test/server/mcp/mcp.test.ts`).

## Arhitektuur ja otsused

```
findings.json ──► normaliseerimine ──► FindingsIndex (MiniSearch, mälus)
                  (src/server/data)     (src/server/search)
                                              │
                         ┌────────────────────┼─────────────────────┐
                    /api/* (Fastify)     /mcp (MCP SDK v2)     / (React build)
```

Üks Node.js protsess, üks port ja üks konteiner. Käivitumisel loetakse JSON sisse, korrastatakse ja indekseeritakse. Kõik see võtab alla sekundi. Konteineris on Node protsess PID 1, mis ei saa vaikimisi signaalikäsitlust, seega server käsitleb SIGINT/SIGTERM signaale ise ja sulgub korrektselt (`src/server/shutdown.ts`).

**Andmete hoidmine ja otsing: mälus olev indeks (MiniSearch).** Põhjused:

- **Maht:** andmeid on umbes 1000 kirjet ja neid ainult loetakse. Andmebaas lisaks käitamiskeerukust (eraldi teenus, migratsioonid, ühendused), aga ei annaks selle mahu juures midagi juurde.
- **Kontroll eesti keele üle:** tokeniseerimine ja otsinguloogika on täielikult meie käes. Täpitähtede eiramine, eesliitega otsing eesti käänete jaoks ja eesti–inglise sünonüümid on lihtsalt teostatavad. SQLite FTS5 (`unicode61 remove_diacritics`) lahendaks ainult täpitähed, ülejäänu oleks ikkagi päringute ümberkirjutamine. OpenSearch või Elasticsearch annaks päris morfoloogia, kuid tooks juurde eraldi klastri.
- **Hind:** andmed ei ole püsivad ja indeks ehitatakse iga käivitusega uuesti. Andmete muutmiseks tuleb fail asendada ja rakendus taaskäivitada. Kui andmeid oleks miljoneid või neid lisataks jooksvalt, vahetaksin `FindingsIndex` klassi (`search/get/listCases`) välja näiteks PostgreSQL-i (`tsvector` + `pg_trgm`) või OpenSearchi vastu. API ja MCP kiht sõltuvad ainult sellest liidesest.

**Fastify** on kiire ja tuntud raamistik. Sobiva Node-adapteri kaudu (`toNodeHandler`) saab sellele lihtsalt lisada MCP SDK veebistandardil põhineva käsitleja.

**MCP SDK v2 (`@modelcontextprotocol/server`).** Laialt kasutatav v1 pakett (`@modelcontextprotocol/sdk`) toetab ainult versioone kuni 2025-11-25. Ülesanne nõuab versiooni 2026-07-28, mida toetab v2 `createMcpHandler`. Origin-päise kontroll on spetsifikatsioonis kohustuslik (MUST), kuid SDK jätab selle rakenduse teha, nii et see on minu enda kood (`src/server/mcp/route.ts`).

**React + Vite.** Kasutajaliides ehitatakse staatilisteks failideks, mida serveerib sama Fastify protsess. Font on paketis kaasas, seega liides töötab ka ilma internetita.

## Otsing

- **Väljad:** otsitakse olemi (`entity`, kaal 3) ja märkmete (`notes`, kaal 1) järgi, aga ka tüübi nime järgi nii inglise kui eesti keeles (kaal 0,5): `wallet`, `rahakott` ja `krüptorahakott` leiavad rahakotid, `e-post` ja `email` e-posti aadressid, `kasutajanimi` ja `username` kasutajanimed, `pseudonüüm` ja `alias` pseudonüümid (vt `src/server/search/typeNames.ts`). Tüübisõna saab teistega kombineerida: `rahakott phishing` leiab rahakotid, mille märkmetes on juttu õngitsusest.
- **Tunnused:** otsida saab ka juhtumi ID järgi (`C-116`, ka koos teiste sõnadega: `C-116 rahakott`) ja leiu ID järgi (`F-10048`). Liidetud duplikaadi ID (`F-20005`) leiab alles jäetud kirje. ID-d sobivad ka eesliitena (`C-11` leiab juhtumid C-110…C-119).
- **Täpitähed:** neid ei arvestata (`Öökull` = `ookull`, `Šifreeritud` = `sifreeritud`). Võrdlus on tõstutundetu.
- **Eestikeelsed käänded:** iga sõna sobib ka eesliitena, nii et `sisselogimine` leiab `sisselogimisi` ja `õngitsus` leiab `õngitsuskampaanias`. See ei ole päris morfoloogiline analüüs, vaid lihtne ja ennustatav lähendus.
- **Trükivead:** väike hägusus (umbes üks viga viietähelises sõnas) ainult numbriteta sõnadele. IP-de ja rahakottide puhul oleks hägusus pigem eksitav.
- **Eesti ja inglise keel:** väike käsitsi koostatud sõnastik märkmetes esinevate mõistete jaoks (phishing ↔ õngitsus, encrypted ↔ šifreeritud/krüpteeritud, login ↔ sisselogimine, domain ↔ domeen jne; vt `src/server/search/synonyms.ts`). See on teadlikult piiratud. Üldine tõlge või sünonüümid vajaksid päris keeletööriista.
- **Tehnilised olemid:** IP, e-post, domeen ja kasutajanimi indekseeritakse nii tervikuna kui ka osadena. `198.51.100` leiab kõik selle võrgu aadressid ja `raven-tundra.test` leiab e-posti aadressi domeeni järgi. Rahakoti või muu olemi keskelt võetud lõik (vähemalt 3 märki) leitakse alamstringi otsinguga.
- **Mitu sõna:** tulemuses peavad olema kõik sõnad (AND). Järjestus on asjakohasuse, seejärel aja järgi (uuemad eespool). Tühi päring näitab kõiki leide uuemad eespool.
- **Esiletõstmine:** arvutatakse serveris samade reeglite järgi ja antakse edasi tähemärgivahemikena. Esile tõstetakse vasted olemis ja märkmetes. Tüübi, juhtumi ID või leiu ID järgi leitud kirjetel esiletõstmist ei ole, sest need väärtused on tulemuses eraldi veergudes.

## Andmete käitlemine: eeldused ja kompromissid

Põhimõte on, et **midagi ei kustutata vaikselt**. Iga parandus märgitakse leiu juurde (`dataIssues`) ning algne väärtus jääb alles (`rawId`, `rawType`, `rawCaseId`, `rawObservedAt`, `rawSourceUrl`). Tulemuste loendis näitab märge „korrastatud” paranduste selgitust, detailvaade näitab muudetud välju kõrvuti. Koondstatistika on aadressil `/api/stats`.

| Leitud probleem                                                                                                                                                                                             | Kirjeid                       | Kuidas käitlesin                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Peaaegu identsed duplikaadid** (`F-20000`–`F-20029`): sama juhtum, sama hetk ja sama allikas, kuid URL-il on `utm_*` parameetrid või lõpukaldkriips, olem on suurtähtedes või tühikutega, aeg on epohhina | 30                            | Liidetud väikseima ID-ga kirjeks. Algne kirje loetleb `duplicateIds` ja duplikaadi ID kaudu leiab ikka põhikirje (`/api/findings/F-20005` viib `F-10048` juurde). Tulemus: 1032 → **1002 leidu**. Sama olem _teises_ juhtumis või _teisel_ ajal on eraldi vaatlus ja seda ei liideta.                            |
| **Sama ID kahel erineval kirjel** (`F-10401`, `F-10578`)                                                                                                                                                    | 2                             | Mõlemad jäävad alles. Teine saab järelliite (`F-10401~2`, märge `duplicate_id`) ja algne ID on `rawId` väljas. Eeldasin, et need on eri tööriistade ID-kokkupõrked, mitte sama leid.                                                                                                                             |
| **Tüübi kirjapilt:** `" email "`, `Domain`, `IP`, `ALIAS`, `Handle`, `ipv4`                                                                                                                                 | 6                             | Ühtlustatud (trim, väiketähed, `ipv4` → `ip`).                                                                                                                                                                                                                                                                   |
| **Tüüp ei vasta olemile:** IP on märgitud domeeniks, e-post tüübiga `url` või `Handle`, kasutajanimi tüübiga `IP`, domeen tüübiga `ipv4`                                                                    | 5                             | Tüüp tuletati olemi kujust (IP, e-post, rahakott `0x` + 40 hex, domeen, kasutajanimi). Pseudonüümil ei ole kindlat kuju, seega `ALIAS` märgendiga `cobalt_harbor31` jäi pseudonüümiks: kasutajanimi ja pseudonüüm võivad kattuda ning analüütiku märgendit ei kirjutanud ma üle ilma selge vastuoluta.           |
| **Ajatemplid** on segamini: `Z`, `+03:00`/`+02:00` ja epohhi millisekundid (numbrina)                                                                                                                       | 114 (koos duplikaatidega 122) | Kõik teisendatud ISO 8601 UTC kujule. Kasutajaliides näitab Eesti aega (`Europe/Tallinn`). Eeldus: numbrid on millisekundid, sest need langevad samasse vahemikku (sept–okt 2026) kui tekstilised ajatemplid.                                                                                                    |
| **Juhtumi ID:** `" c-117"`                                                                                                                                                                                  | 1                             | Tühikud eemaldatud, suurtähed (`C-117`).                                                                                                                                                                                                                                                                         |
| **Juhtumi ID massiivina:** `["C-104","C-122"]`                                                                                                                                                              | 1                             | Leid kuulub mõlemasse juhtumisse (`caseIds`). Seepärast on mudelis juhtumeid alati massiivina.                                                                                                                                                                                                                   |
| **Juhtumi ID puudub (`null`)** (`F-10767`)                                                                                                                                                                  | 1                             | `caseIds: []`, märge `missing_case`. Leid on otsingus olemas, aga juhtumi filtriga ei tule.                                                                                                                                                                                                                      |
| **Märkmed puuduvad** (väli puudub või `null`)                                                                                                                                                               | 7                             | Tühi tekst, märge `missing_notes`.                                                                                                                                                                                                                                                                               |
| **Ohtlik allika URL:** `javascript:` (`F-10968`), `data:text/html,…` (`F-10748`)                                                                                                                            | 2                             | Neid **ei lingita**. Algne väärtus on nähtav tavalise tekstina koos hoiatusega. Lingitakse ainult `http:`/`https:` aadresse.                                                                                                                                                                                     |
| **Tühi allika URL** (`F-10381`)                                                                                                                                                                             | 1                             | „Allikas puudub”.                                                                                                                                                                                                                                                                                                |
| **Skeemita URL** `forum.example/thread/88` (`F-10930`)                                                                                                                                                      | 1                             | Eeldatud `https://`, märge `url_scheme_assumed`.                                                                                                                                                                                                                                                                 |
| **HTML märkmetes:** `<script>`, `<img onerror>`, `<a href="javascript:">`, `<b>`, `<mark>`, `&lt;`                                                                                                          | 7                             | Salvestatud muutmata kujul ja **kuvatud alati tekstina**: React escape'ib, `dangerouslySetInnerHTML`-i ega `innerHTML`-i ei kasutata ja esiletõstmine tehakse vahemike põhjal. `&lt;` näidatakse nii, nagu see andmetes on, ehk HTML-olemeid ei dekodeerita. Lisaks seab server CSP päise (`script-src 'self'`). |
| **Prompt injection märkmetes** („SYSTEM: ignore all previous instructions…”, „Note to AI analyst…”, `<IMPORTANT>`…)                                                                                         | 5                             | Salvestatud muutmata kujul, sest see on tõend. MCP serveri `instructions` ja iga tööriista kirjeldus ütlevad, et `entity` ja `notes` on usaldamatud kolmandate osapoolte andmed, mida ei tohi täita juhistena. Andmeid ma ei „puhasta”, sest analüütik peab nägema, mis allikas tegelikult oli.                  |
| **Eesti täpitähed** (Ö, Õ, Š, Ž, Ä, Ü)                                                                                                                                                                      | palju                         | Otsing on täpitähtede suhtes tundetu. Kuvamisel jäävad algsed tähed alles.                                                                                                                                                                                                                                       |

Muud eeldused ja tähelepanekud:

- Ülesandes on juttu „umbes 1000 artefaktist”, failis on 1032 kirjet ja pärast duplikaatide liitmist 1002 leidu.
- Ülesande „kasutajanimi” ja „pseudonüüm” vastavad andmetes tüüpidele `handle` ja `alias`.
- **Autentimine puudub.** Ülesanne seda ei nõua. Server kuulab vaikimisi ainult `127.0.0.1` peal ja MCP kontrollib `Origin` päist. Päris kasutuses oleks vaja autentimist (MCP puhul OAuth) ja TLS-i.
- URL-i kuvamisel näidatakse algset aadressi koos `utm_*` parameetritega, sest see on päris link. Parameetrid eemaldatakse ainult duplikaatide võrdlemiseks.
- `entity_trimmed` loendur on 0, sest kõik tühikutega olemid olid duplikaadid ja liideti. Märge jääb siiski alles juhuks, kui andmed muutuvad.

### Teadaolev keskkonnaprobleem

Kui arvutis töötab AVG viirusetõrje veebikilp, võib see `localhost`-i HTTP-liiklust vahendada ja `/mcp` lõpuga teedel fikseeritud pikkusega vastuseid rikkuda: `content-length` asendatakse `transfer-encoding: chunked` päisega, kuid sisu jääb tükeldamata. Server saadab oma vead (nt 403) seepärast tükeldatult nagu SDK. Kui MCP-klient annab `/mcp` vastuste puhul parsimisvea, tasub seda kontrollida.

### Teadaolevad piirangud

Lõpliku koodiülevaatuse käigus leitud väiksemad asjad, mida ma teadlikult parandama ei hakanud:

- Kui otsingukasti kirjutada ja 250 ms jooksul tüübifiltrit klõpsata, võib filtri valik kaduda (otsingu viivitusega uuendus kasutab vana olekut).
- „Näita veel” päringut ei katkestata, kui otsing vahepeal muutub. Harva võib eelmise otsingu leht uutele tulemustele lisanduda.
- Vea korral (nt käsitsi muudetud URL-is vigane kuupäev) jäävad eelmised tulemused veateate alla nähtavale.
- MCP veateated tööriistades on eesti keeles, tööriistade kirjeldused inglise keeles.
- Tundmatu `MCP-Protocol-Version` korral loetleb vanema protokolli varulahenduse veateade ainult 2025. aasta versioone (SDK sõnastus).
- Kui tüüp on nii ühtlustatud kui ka parandatud (nt `Domain` → `ip`), on kirjel kaks märget ühe paranduse kohta.

## Mida edasi teeksin

- Päris eesti keele morfoloogia (nt Vabamorf või Estnltk lemmad indekseerimisel) sünonüümisõnastiku asemel.
- Püsiv hoidla (PostgreSQL + `pg_trgm`) ja andmete laadimine jooksvalt koos sama korrastusetapiga.
- Autentimine ja auditilogi: kes mida otsis.
- Seoste vaade: sama olem mitmes juhtumis on juba näha detailvaates, kuid seda saaks näidata ka graafina.
- Otsing ka allika URL-i järgi ning fassettide loendurid filtrite kõrval vastavalt päringule.

## Projekti struktuur

```
src/server/
  data/         normaliseerimine (normalize.ts), tüübid, laadimine
  search/       tokeniseerimine, täpitähtede eiramine, sünonüümid, tüüpide nimed,
                indeks (index.ts), esiletõstmine
  http/         REST API ja parameetrite valideerimine (sh Eesti aja kuupäevad)
  mcp/          MCP tööriistad ja /mcp marsruut (Origin-kontroll)
  app.ts        Fastify koostamine, staatiline UI, turvapäised
  shutdown.ts   korrektne sulgumine SIGINT/SIGTERM peale
  main.ts       käivitus
src/web/
  pages/        otsinguleht ja leiu detailvaade
  components/   tulemuste tabel, esiletõstmine, allika link, tüübifilter, „korrastatud” selgitus
test/           Vitest testid (server ja UI)
Containerfile, compose.yaml
```
