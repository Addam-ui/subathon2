# Subathon Dashboard (StreamElements + Netlify shared mode)

Tohle je statická stránka ve stylu fufinkaa/subathon-dashboard, rozšířená o **sdílený režim**.

- **HOST mód (ty v OBS / Browser Source):** připojí se na StreamElements (JWT) a posílá společný stav na backend.
- **VIEW mód (diváci / veřejný link):** žádný token nepotřebují, jen čtou společný stav.

## Nasazení na Netlify (doporučeno)

> Důležité: když chceš backend (API), nesmíš to nahrát jen přes „Drag & Drop“ – musí běžet build, aby fungovaly **Netlify Functions**.

### Varianta A: Import from Git (nejjednodušší)

1. Nahraj projekt do GitHubu (nebo GitLabu).
2. Na Netlify dej **Add new site → Import an existing project**.
3. Build settings:
   - Build command: `npm run build`
   - Publish directory: `.`
   - Functions directory: `netlify/functions`
4. V Netlify nastav **Environment variable**:
   - `ADMIN_KEY` = nějaké dlouhé tajné heslo (např. 32+ znaků).
5. Deploy.

### Varianta B: Netlify CLI (taky zdarma)

1. Nainstaluj Netlify CLI: `npm i -g netlify-cli`
2. V adresáři projektu:
   - `netlify login`
   - `netlify init`
   - `netlify deploy --prod`

## Jak to používat

## View-only (bez zbytečností)

- Na hlavní stránce už **nejsou tlačítka Start/Pauza/Reset** – timer běží automaticky.
- Ve VIEW režimu je schované i nastavení (divák jen kouká).
- HOST režim (v OBS) timer automaticky spustí při načtení a při eventech prodlužuje čas.


1. Otevři stránku a klikni **⚙️ Nastavení**.
2. Nastav **Twitch kanál**.
3. Zapni **Sdílený režim (backend)**.

### HOST (u tebe)
- Zapni **HOST mód**
- Vlož **StreamElements JWT**
- Vlož **Admin key** (musí sedět s Netlify `ADMIN_KEY`)
- Klikni **Uložit** nebo **Připojit znovu**

✅ Jakmile dorazí donate/sub/bity, host aktualizuje čas i feed a odešle to do sdíleného stavu.

### VIEW (diváci)
- Nech **HOST mód vypnutý**
- Stačí mít zapnutý **Sdílený režim**

Diváci uvidí stejné hodnoty (timer/donate/feed/goals) a nepotřebují žádný token.

## Rychlé linky (bez klikání v nastavení)

Pozn.: Defaultně je projekt nastavený jako **VIEW** (sdílený režim zapnutý). HOST použij přes parametr `?host=1`.

- **Pro diváky (VIEW):** `/?view=1&channel=fufinkaa`
- **Pro tebe (HOST):** `/?host=1&channel=fufinkaa` (JWT + Admin key máš uložené u sebe v prohlížeči)


## Endpoints
- GET `/.netlify/functions/state?channel=<twitch>`
- POST `/.netlify/functions/push?channel=<twitch>` (header `x-admin-key: ...`)
- POST `/.netlify/functions/reset?channel=<twitch>` (header `x-admin-key: ...`)

## Poznámky
- Timer je synchronizovaný přes `endAtMs` (absolutní čas), takže se divákům „nerozjíždí“.
- Stream a chat embed jsou z Twitche podle `Twitch kanál`.
