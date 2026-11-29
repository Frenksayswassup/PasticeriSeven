# Pasticeri Seven – faqja e marketingut

Version i thjeshtë i faqes **pa server dhe pa databazë**: vetëm faqe HTML. Klientët porosisin me **WhatsApp**: çdo buton "Porosit" hap WhatsApp-in e dyqanit me mesazhin e shkruar gati.

| Faqja | Çfarë ka |
|---|---|
| `index.html` | Kryefaqja, të preferuarat, torta për fëmijë, galeria |
| `menu.html` | Gjithë ëmbëlsirat me çmime dhe butonin "Porosit" |
| `torta.html` | **Krijuesi 3D i tortës** (i njëjti si në faqen e plotë): madhësia, katet, forma, biskota, mbushja (me prerje të copës), veshja dhe ngjyrat, dekorimet, personazhi, mbishkrimi. Butoni "Porosit në WhatsApp" dërgon gjithë dizajnin me çmimin orientues |
| `galeria.html` | Fotot e punëve dhe postimet nga Instagrami |
| `kreditet.html` | Licencat e fotove nga Wikimedia (duhet të mbetet) |

## Ndryshimet më të shpeshta
- **Numri i telefonit, adresa, orari:** te `js/config.js`. Ndryshohet një herë dhe del në të gjitha faqet.
- **Çmimet ose produktet:** te `menu.html` (dhe `index.html` për "Të preferuarat"). Kërkoni emrin e produktit dhe ndryshoni çmimin.
- **Çmimet e tortave:** te `torta.html`, vlera `data-price="..."` dhe teksti pranë saj (`+ 300 L`).
- **Fotot:** vendosini te `img/gallery/` dhe shtoni një rresht `<figure>` te `galeria.html`.

## Si ta shihni
Hapni `index.html` me dy klikime në shfletues. Krijuesi 3D punon plotësisht kur faqja është në internet (GitHub Pages / Netlify). Kur hapet si skedar nga kompjuteri, shfletuesi mund ta bllokojë 3D-në dhe shfaq versionin 2D.

Pjesët që kërkonin server (fotoja ruhet në server, figurat me AI, shporta dhe paneli i adminit) nuk janë këtu. Fotoja e personazhit shihet mbi tortë, por klienti e dërgon në WhatsApp.

## Si ta nxirrni në internet falas
- **GitHub Pages:** krijoni një repo, ngarkoni këto skedarë, pastaj Settings → Pages → Branch `main` → Save. Faqja del te `https://<emri>.github.io/<repo>/`.
- **Netlify:** hapni app.netlify.com/drop dhe tërhiqni këtë dosje brenda.

Të dyja lejojnë edhe domainin tuaj (p.sh. `pasticeriseven.al`).
