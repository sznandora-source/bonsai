# Asana próbalekérdezés Brunóban

1. Brunóban válaszd az **Open Collection** lehetőséget, majd ezt a `.bruno` mappát. A fájlválasztóban a **⌘⇧.** megjeleníti a rejtett mappákat.
2. A **Local** környezetben add meg az `asana_project_gid` értékét (az Asana-projekt linkjében lévő projektazonosító), illetve a [Developer Console-ban létrehozott PAT-ot](https://developers.asana.com/docs/personal-access-token) az `asana_pat` mezőben. Hagyd meg a **Secret** jelölést: Bruno a tokent helyben tárolja, a fájlba csak a változó neve kerül. Mentsd és válaszd ki a **Local** környezetet.
3. Küldd el a **01 - Asana profile** kérést. A válaszban a saját nevedet kell látnod. Ha tokent váltasz vagy újranyitod a kollekciót, küldd el újra ezt a kérést.
4. Küldd el a **02 - My open project tasks** kérést. Bruno a válasz `data` listájában csak azokat a feladatokat mutatja, amelyek nyitottak és hozzád vannak rendelve. A feladat neve, határideje és Asana-linkje is szerepel a válaszban.

Ha a válaszban van `next_page.offset`, a következő oldalhoz a második kérés **Params** fülén kapcsold be az `offset` paramétert, illeszd be az értéket, és küldd el újra a kérést. Egy üres `data` oldal után is lehet további találat. Az első oldalhoz kapcsold ki az `offset` paramétert.

Az `asana_project_gid` mező csak a projekt számsorát fogadja el. Például a `https://app.asana.com/1/111111/project/222222` linkből a `222222` kerül a mezőbe.

Az első kérés a PAT tulajdonosát azonosítja. A második kérés a [projekt nyitott feladatait](https://developers.asana.com/reference/gettasksforproject) olvassa ki; a felelős szerinti szűrést Bruno végzi helyben. A kérések nem módosítanak Asana-adatot.

Hiányzó alfeladat ellenőrzéséhez futtasd a **01 - Asana profile**, majd a **03 - Inspect Asana task** kérést. A **Params** fülön a `task_gid` értéke az Asana-link `/task/` utáni számsora. A válasz megmutatja a feladat és a közvetlen szülő állapotát, valamint hogy a szülő a kiválasztott projektben van-e és rád van-e osztva. A sikeres összefoglaló nem tartalmaz tokent, neveket vagy más felhasználók azonosítóit.
