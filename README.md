# Branch név generátor

Vue 3 + TypeScript alkalmazás a `type/task-id-title` formátumú Git branch nevekhez.

## Indítás

```bash
npm install
npm run dev
```

Példa: `MED-131` feladatazonosító és `Hibás leírások javítása` cím esetén az eredmény `feature/MED-131-hibas-leirasok-javitasa`.

Az **Asana-feladatok** részt lenyitva a saját [Asana PAT-oddal](https://developers.asana.com/docs/personal-access-token) csatlakozhatsz. A lista a token tulajdonosára osztott nyitott feladatokat mutatja a `1214108719577446` projektből, valamint a hozzá rendelt főfeladatok nyitott alfeladatait minden szinten, akkor is, ha a főfeladat lezárt vagy az alfeladatnak más a felelőse. A projekt másra osztott vagy felelős nélküli főfeladatai alatt is megkeresi a token tulajdonosára osztott nyitott alfeladatokat, lezárt köztes feladatokon keresztül és több szinten is. A kiválasztott feladat kitölti a címet és az azonosítót (az Asana egyedi feladatazonosítóját, vagy ha nincs ilyen, a feladat GID-jét); mindkettő átírható. Sikeres csatlakozáskor az app a böngésző `localStorage`-ába menti a tokent, és újratöltés után automatikusan újracsatlakozik. A **Leválasztás** törli a mentett tokent. Az Asana-listához internetkapcsolat kell; a kézi branchgenerálás offline is működik.

Az alfeladatok lekérése legfeljebb öt párhuzamos kéréssel történik. A betöltésjelző külön mutatja a projektfeladatok beolvasását és az alfeladatok átnézését, az utóbbinál a már feldolgozott és az eddig felfedezett szülőfeladatok számával. Újabb szintek felfedezésekor az összesítő szám növekedhet. A párhuzamosítás a várakozási időt csökkenti; az API-kérések számát és az Asana perces kéréskorlátját nem változtatja meg.

## Ellenőrzés

```bash
npm run typecheck # Szigorú típusellenőrzés: Vue, TypeScript, konfiguráció és tesztek
npm run build     # Típusellenőrzés és production build
npm test          # Típusellenőrzés, build és a TypeScript-tesztek futtatása
```

A forráskód és a tesztek TypeScriptet használnak. A Vue komponensek típusait a `vue-tsc` ellenőrzi; a Node tesztfuttató a `tsx` segítségével futtatja a `.test.ts` fájlokat. A konfiguráció a `tsconfig.json` és a `vite.config.ts` fájlokban található.

## Telepítés és offline használat

A telepíthető PWA-hoz futtasd a production buildet (`npm run build`), majd szolgáld ki HTTPS-en vagy helyben a `npm run preview` paranccsal. A böngésző telepítési lehetőségével asztali alkalmazásként menthető. Az első online megnyitás után a service worker gyorsítótárazza az alkalmazás HTML, JavaScript, CSS és ikonfájljait; ezután offline is megnyitható.

S3-ra a `dist/` mappa **tartalmát** töltsd fel. A közvetlen S3 website endpoint HTTP-t használ, ezért a modern Clipboard API és a PWA telepítéséhez HTTPS-es kiszolgálás (például CloudFront) kell. A másolás gomb HTTP-n a böngésző régebbi másolási parancsával is próbálkozik; ha azt is tiltja a böngésző, kijelöli az eredményt kézi másoláshoz.
