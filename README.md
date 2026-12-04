# Cyber Escape Challenge — Musée 2046 (Nuit de l'Info 2026)

Le site du sujet national « Le musée des réussites de l'Humanité » (2006–2046) et son mini-jeu d'évasion cybersécurité.

**En ligne :** https://musee-2046-cyber-escape.onrender.com/ (le jeu : https://musee-2046-cyber-escape.onrender.com/cyber-escape/)

**Vidéo de démonstration :** [`demo/cyber-escape-demo.mp4`](demo/cyber-escape-demo.mp4)  ·  **Documentation complète et solutions :** [`DOCUMENTATION.md`](DOCUMENTATION.md) / [`Documentation-Cyber-Escape.pdf`](Documentation-Cyber-Escape.pdf)

- **Le musée** (`/`) : 28 pièces de 2006 à 2046 (réelles jusqu'à 2024, souvenirs du futur après, signalés comme fiction), 5 salles, 3 visites guidées, frise filtrable, collection insolite, page accessibilité (taille du texte, contraste élevé, lecture à voix haute, version facile à lire). Fichiers : `public/index.html`, `public/musee.js`, `public/musee.css`, `public/a11y-init.js`, données dans `public/data/collection.json`.
- **Le jeu** (`/cyber-escape/`) :
Le groupe OBLIVION a piraté le musée en 2046 : le joueur restaure 3 vitrines (3 énigmes) puis la clé maîtresse.

## Conformité au défi
| Exigence du défi | Où |
|---|---|
| Section « Cyber Escape Challenge » dans l'appli principale | `/cyber-escape/`, lien dans la nav du musée |
| Mission avec 2 ou 3 énigmes | 3 salles + coffre final |
| Le joueur propose une réponse et sait s'il a réussi | formulaires → `POST /api/escape/check` |
| Lien avec le contexte de l'appli | chaque énigme = une réussite de l'Humanité exposée (Web 1989, Enigma, Apollo 11) |
| Bonus graphismes 2D | SVG animés, image générée, animations CSS, victoire « lumières du musée » |

Catégories : **Web Security**, **Cryptography**, **Digital Forensics**.

## Lancer en local
```bash
node server.js          # Node 18+, aucune dépendance
# → http://localhost:3000/              le musée
# → http://localhost:3000/cyber-escape/ le jeu
```

## Intégrer dans votre appli
1. Copier `public/cyber-escape/` dans le dossier statique de votre site.
2. Brancher l'API (fichier `escape-api.js`, aucune dépendance) :
   - **Express** : `const { handleEscape } = require('./escape-api'); app.use((req, res, next) => handleEscape(req, res) || next());`
     (placer cette ligne **avant** `express.json()` ou après, les deux marchent)
   - **Node http** : voir `server.js`.
3. Remplacer la barre `<header class="site-nav">` de `index.html` par celle de votre site.
4. ⚠ L'hébergement doit exécuter du code serveur (Render, Railway, VPS…), pas GitHub Pages.

## Tests
```bash
npm test      # 14 tests : collection du musée, gameplay, sécurité (node:test, aucune dépendance)
```

## Variables d'environnement
- `ESCAPE_SECRET` : clé HMAC des sessions (sinon aléatoire à chaque démarrage → parties perdues au redémarrage). Générée automatiquement par `render.yaml`.
- `ESCAPE_DATA_DIR` : dossier du classement (défaut `./data`).

## Sécurité (le vrai site reste sûr)
- Progression dans un cookie **signé HMAC, HttpOnly, SameSite=Strict** : impossible de sauter une salle, de cacher un indice ou de truquer le score.
- Indices servis et comptés par le serveur. Score et classement calculés côté serveur.
- CSRF : POST en JSON et même origine uniquement.
- Les réponses ne sont **jamais** envoyées au navigateur : le serveur compare des **SHA-256 salés**, en temps constant.
- Anti-bruteforce : 15 tentatives / minute / IP.
- CSP stricte, `nosniff`, `X-Frame-Options`, protection path traversal, aucun `innerHTML` (tout en `textContent`).
- La faille de la salle 1 (cookie de rôle) est **volontaire et isolée** : elle n'ouvre qu'une vitrine du jeu.

## Régénérer les assets
`node tools/make-assets.js` → recrée l'image Apollo (métadonnées PNG) et affiche le chiffré de la salle 2.

---

## 🔑 Solution (spoilers — pour l'équipe et le jury)
1. **Salle du Web (1989)** — Le code source contient `<!-- OBLIVION-DEBUG … cookie (museum_role) … curator -->`.
   F12 → Application → Cookies → passer `museum_role` de `visitor` à `curator` (ou `document.cookie="museum_role=curator; path=/"`), rouvrir la vitrine → **HYPERTEXT**.
2. **Salle Enigma (1939–45)** — Le message est en Base64 : `atob(...)` → texte chiffré en Vigenère. Clé **TURING** dans la machine du musée →
   « LE MUSEE SE SOUVIENT DE LA CABANE DU CODE LE FRAGMENT EST BLETCHLEY » → **BLETCHLEY**.
3. **Salle Apollo 11 (1969)** — Télécharger l'image, lire les métadonnées (`exiftool` / `strings`) : champ *Comment* → **TRANQUILITY** (TRANQUILLITY accepté).
4. **Coffre** — fragments dans l'ordre chronologique : **BLETCHLEY-TRANQUILITY-HYPERTEXT** (tirets/espaces/casse ignorés).
