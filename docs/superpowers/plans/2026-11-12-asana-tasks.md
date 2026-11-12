# Asana feladatok – megvalósítási terv

A Vue PWA opcionálisan, a felhasználó saját PAT-jával olvassa a `1214108719577446` projekt feladatait. Az Asana közvetlenül elérhető a böngészőből; ez megőrzi a statikus telepítést. Szerveroldali proxy vagy OAuth külön telepítést igényelne. A tokent és a feladatokat csak memóriában kezeljük.

- [x] `src/asana.ts`: a PAT tulajdonosának azonosítása, az összes oldal lekérése és szűrés nyitott, hozzá rendelt feladatokra. A `tests/asana.test.ts` lefedi a szűrést, lapozást és az elutasított tokent.
- [x] `src/AsanaTasks.vue`: opcionális csatlakozás, frissítés, leválasztás és feladatválasztás. A választás kitölti a meglévő űrlap mezőit; a kézi bevitel továbbra is elérhető.
- [x] A README dokumentálja a használatot. Ellenőrzés: `npm run build && node --import tsx --test tests/*.test.ts`.
