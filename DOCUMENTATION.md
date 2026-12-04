# Cyber Escape Challenge — « Musée 2046 : l'attaque d'OBLIVION »

**Nuit de l'Info 2026 · Équipe EPI_404**
Sujet national : *Le musée des réussites de l'Humanité* · Défi partenaire : *Cyber Escape Challenge* (AMAN Technologies / SupNum)

- 🔗 **Lien public du musée :** https://musee-2046-cyber-escape.onrender.com/
- 🔗 **Lien public du jeu :** https://musee-2046-cyber-escape.onrender.com/cyber-escape/
- 🔗 **Code source :** https://github.com/nassim-ghozlani/musee-2046-cyber-escape
- 🎬 **Vidéo de démonstration :** https://github.com/nassim-ghozlani/musee-2046-cyber-escape/blob/main/demo/cyber-escape-demo.mp4
- ⏱️ *Hébergement gratuit : si le site n'a pas été visité depuis un moment, le premier chargement peut prendre jusqu'à une minute, le temps que le serveur se réveille.*

---

## 1. Présentation du projet

En 2046, le jour de l'inauguration du Musée des réussites de l'Humanité, le groupe de pirates **OBLIVION** s'introduit dans ses systèmes. Il verrouille les trois vitrines les plus précieuses et programme l'**effacement des archives à minuit**. Si personne n'intervient, ces réussites disparaîtront de la mémoire collective.

Le joueur incarne le ou la **cyber-conservateur·rice** de garde. Il doit traverser trois salles du musée, exploiter les failles laissées par OBLIVION, récupérer **3 fragments** et reconstituer la **clé maîtresse** pour restaurer la mémoire de l'Humanité.

### L'application principale : le musée 2006–2046
Le site du sujet national est servi par le même serveur, à la racine `/`. Nous revenons de 2046 et nos souvenirs du futur s'effacent : le musée expose **28 pièces** de 2006 à 2046.
- **19 réussites réelles** (2006–2024 : Wikipédia, CRISPR, boson de Higgs, première image d'un trou noir, vaccins ARN, AlphaFold, Ingenuity…) et **9 souvenirs du futur** (2028–2045), toujours signalés comme fiction.
- **5 salles thématiques** (Santé et vivant, Espace et matière, Planète et énergie, Numérique et savoir, Vivre ensemble), **3 visites guidées** (express, facile à lire, souvenirs du futur), une **exposition permanente** (la frise 2006–2046, filtrable) et une **exposition temporaire** (Souvenirs du futur), une **collection insolite**.
- **Accessible au plus grand nombre** : version facile à lire de chaque pièce, lecture à voix haute (synthèse vocale du navigateur, en français), taille du texte, contraste élevé, texte plus lisible, animations réduites, navigation complète au clavier, lien d'évitement. Un bouton **« Lecture facile »**, en haut de chaque page, active en un clic le contraste élevé, le texte plus grand et le texte plus lisible. Les réglages s'appliquent aussi au Cyber Escape Challenge.

### Lien avec l'application principale
Le jeu n'est pas une application à part : c'est une **section du site du musée** (`/cyber-escape/`, dans le menu de toutes les pages, et annoncée sur l'accueil par l'alerte « les archives du musée ont été piratées »). Il se joue dans la **galerie des archives**, qui garde les fondations du musée : trois réussites d'avant 2006 sans lesquelles aucune pièce de 2006 à 2046 n'existerait (le Web porte Wikipédia, l'informatique de Turing porte l'IA, Apollo 11 porte Webb et Mars). OBLIVION les attaque pour faire s'effondrer toute la frise : c'est le thème des souvenirs qui s'effacent, rendu jouable. Chaque énigme est **une vitrine du musée** consacrée à une grande réussite humaine, et la technique de sécurité utilisée est liée à cette réussite :

| Salle | Réussite exposée | Catégorie cyber | Pourquoi ce lien |
|---|---|---|---|
| 1 | Le World Wide Web (CERN, 1989) | **Web Security** | on attaque… le Web lui-même |
| 2 | Enigma & Bletchley Park (1939–1945) | **Cryptography** | on déchiffre un message comme les codebreakers |
| 3 | Apollo 11 (1969) | **Digital Forensics** | on enquête sur une photo d'archive |
| Coffre | Archives 2046 | Synthèse | les fragments se remettent dans l'ordre de l'Histoire |

### Conformité au cahier des charges
| Élément attendu | Réalisation |
|---|---|
| Section « Cyber Escape Challenge » dans l'appli principale | ✅ page `/cyber-escape/`, liée depuis la navigation du musée |
| Petite mission de 2 ou 3 énigmes | ✅ 3 énigmes + un coffre final qui assemble les réponses |
| Le joueur propose ses réponses et sait s'il a réussi | ✅ formulaire par salle, vérification serveur, retour ✔ / ✖ immédiat |
| Lien avec le contexte de l'application | ✅ chaque énigme est une vitrine du musée |
| Bonus : éléments graphiques 2D/3D | ✅ plan du musée interactif en SVG (salles qui se remplissent, repère du joueur animé), illustrations SVG animées (rotors d'Enigma, écran du serveur), rapport d'incident imprimé, image d'archive générée, billet de fin de mission |

---

## 2. Fonctionnement

### Déroulé d'une partie
1. **Écran d'alerte** : journal d'intrusion animé, présentation de la mission.
2. **Plan du musée** : 4 salles. Elles se débloquent dans l'ordre. Un inventaire affiche les fragments récupérés.
3. **Salles 1 à 3** : une illustration, un texte d'ambiance, une énigme, 2 indices facultatifs (−50 pts chacun) et un champ de réponse. Après chaque réussite, un encadré **« Ce que vous venez d'apprendre »** explique la vraie faille ou technique.
4. **Coffre des archives** : le joueur entre la clé maîtresse.
5. **Victoire** : les lumières du musée se rallument, un certificat affiche le score, le rang, le temps, les indices et les erreurs.

### Fonctions de jeu
- **Identité visuelle « jeu vidéo rétro », partagée avec le musée** : le musée est présenté comme un jeu d'arcade. Les salles sont des niveaux (« NIVEAU 01 » à « 05 »), les pièces des objets à collectionner, le Cyber Escape Challenge le « niveau boss ». Écran sombre, lignes de balayage CRT, bordures en pixels, titres à chasse fixe (en minuscules dans le musée pour rester lisibles, en capitales arcade dans le jeu), une couleur vive par salle (corail, violet, vert, or, rose), trophée en pixel art (dessin original). Dans le jeu, les salles du plan se remplissent de leur couleur une fois restaurées, et l'écran de fin annonce « NIVEAU TERMINÉ ». Animations : entrée des pages, blocs qui montent au défilement, trophée qui flotte, curseur qui clignote, titre qui « glitche », jauges qui se remplissent, bandeau défilant, points de la frise qui apparaissent puis grésillent pour les souvenirs du futur (les souvenirs qui s'effacent), contour des salles ouvertes qui avance, badges qui sautent. Tout s'arrête avec « Réduire les animations » ou le réglage du système ; le mode contraste élevé retire le thème (noir sur blanc).
- **Plan du rez-de-chaussée** interactif (SVG) : les salles fermées sont hachurées, la salle à ouvrir est entourée au stylo rouge, les salles restaurées sont encrées en blanc et un repère « Vous » se déplace d'une salle à l'autre.
- **Compte à rebours de 30 min** jusqu'à minuit. Il sert l'ambiance et ne bloque jamais le joueur.
- **Score** : 1000 points au départ, −50 par indice, −20 par mauvaise réponse, +10 par minute restante à la fin. Quatre rangs, d'« Agent de sécurité stagiaire » à « Gardien de légende ».
- **Terminal du poste de sécurité** (bouton Terminal ou touche `T`) : `help`, `ls`, `cat`, `base64 -d`, `exiftool`, `strings`, `whoami`. Les joueurs sans outils installés peuvent ainsi résoudre les énigmes. Les commandes sont **simulées côté serveur à partir d'une liste blanche** : aucun shell n'est jamais exécuté.
- Effets sonores générés (Web Audio, aucun fichier), avec un bouton pour couper le son.
- **Registre des gardiens** : à la fin, le joueur signe avec un pseudo et rejoint le classement (top 10, affiché à l'accueil et à la fin).
- **Distinctions** : Sans indice, Sans erreur, Moins de 10 minutes, A utilisé le terminal.
- OBLIVION se moque du joueur à chaque erreur (messages tirés au hasard).
- Progression conservée côté serveur : on peut recharger la page ou fermer l'onglet sans perdre sa partie.
- Accessibilité : salles du plan utilisables au clavier, zones `aria-live` pour les retours, gestion du focus, respect de `prefers-reduced-motion`.
- Responsive : ordinateur, tablette et téléphone, sans défilement horizontal.

### Architecture
```
Navigateur (HTML/CSS/JS, sans framework)          Serveur Node.js (aucune dépendance)
 ├─ index.html   écrans + SVG                      ├─ server.js      fichiers statiques + en-têtes de sécurité
 ├─ style.css    mise en page (+ theme.css)        └─ escape-api.js
 └─ game.js      logique, score, terminal              ├─ GET  /api/escape/vitrine   (salle 1)
        │                                              ├─ POST /api/escape/check     (vérification des réponses)
        └──────────── fetch JSON ─────────────────────►└─ POST /api/escape/terminal  (terminal simulé)
```

### Anti-triche : le serveur est l'arbitre
La progression du joueur (salles résolues, indices pris, erreurs, chronomètre) est stockée dans un **cookie de session signé HMAC-SHA256**, `HttpOnly` et `SameSite=Strict`. Le navigateur ne peut ni le lire ni le modifier : toute altération invalide la signature et la session est rejetée.
- Impossible de **sauter une salle** : le serveur refuse une réponse pour une salle encore verrouillée.
- Impossible de **cacher un indice** : le texte des indices est servi par le serveur, qui le compte au moment où il l'envoie.
- Le **score et le chronomètre** sont calculés par le serveur. Le classement n'accepte que des missions réellement terminées, une seule fois chacune.

### Sécurité de l'application réelle
L'énigme de la salle 1 contient une faille **volontaire et isolée** : elle n'ouvre qu'une vitrine du jeu. Le reste de l'application est protégé :
- **Les réponses ne sont jamais envoyées au navigateur.** Le serveur compare un **SHA-256 salé** de la réponse saisie, en **temps constant** (`timingSafeEqual`). Lire le JavaScript ne permet donc pas de tricher.
- **Anti-bruteforce** : 15 tentatives par minute et par IP (60 pour le terminal).
- **Content-Security-Policy stricte** (`script-src 'self'`, aucun script inline), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- **Aucune injection HTML** : tout texte venant du serveur ou du joueur est affiché avec `textContent`.
- **Protection contre la traversée de répertoires** sur le serveur de fichiers, et taille maximale des requêtes JSON.
- **Terminal** : analyse des commandes par liste blanche, sans `exec` ni `child_process`.
- **CSRF** : les requêtes POST doivent être en JSON et venir de la même origine.
- **Classement** : pseudos validés (2 à 20 caractères, liste blanche) et affichés en `textContent` (pas de XSS stockée).
- Une URL malformée ne peut pas faire planter le serveur.

### Tests automatisés
`npm test` lance 14 tests (`node:test`, sans dépendance). 3 tests vérifient la collection du musée (champs complets, années 2006–2046, mention fiction exactement sur les pièces après 2026, visites qui pointent vers de vraies pièces). Les 11 autres testent le jeu :
parcours complet et calcul du score, salle sautée refusée, clé dans le mauvais ordre refusée, cookie de session falsifié rejeté, faille de la salle 1, **aucune réponse présente dans les fichiers envoyés au navigateur** (jeu et musée), injection de commandes dans le terminal, validation du classement (XSS, doublons), CSRF, en-têtes de sécurité, traversée de répertoires, URL malformée, attributs du cookie.

### Lancer le projet
```bash
node server.js        # Node 18+, aucune installation nécessaire
# → http://localhost:3000/              le musée
# → http://localhost:3000/cyber-escape/ le jeu
```
Déploiement : `render.yaml` (Render) ou `Dockerfile` fournis. Définir la variable `ESCAPE_SECRET` (générée automatiquement par `render.yaml`) pour que les sessions survivent aux redémarrages. L'hébergeur doit exécuter du code serveur (un hébergement purement statique ne suffit pas).

---

## 3. Solutions détaillées des énigmes

> ⚠️ Spoilers.

### Salle 1 — Le Web (1989) · Web Security
**Faille :** contrôle d'accès décidé côté client (CWE-602). Le serveur fait confiance à un cookie que le visiteur peut modifier.

1. Cliquer sur **« Tenter d'ouvrir la vitrine »** → refus : *Accès réservé aux conservateurs du musée.* Le serveur dépose au passage le cookie `museum_role=visitor`.
2. Afficher le **code source** de la page (`Ctrl+U`). On y trouve un commentaire oublié :
   ```html
   <!-- OBLIVION-DEBUG : la vitrine lit le rôle du visiteur dans un cookie (museum_role). Rôle requis : curator. … -->
   ```
3. Ouvrir les outils de développement (`F12`) → **Application** (Chrome) ou **Stockage** (Firefox) → **Cookies** → remplacer la valeur `visitor` de `museum_role` par `curator`.
   *Autre méthode, dans la console :* `document.cookie = "museum_role=curator; path=/"`
   *(L'écran de l'ordinateur dessiné dans la salle affiche alors `role: curator`.)*
4. Cliquer à nouveau sur **« Tenter d'ouvrir la vitrine »** → *Bienvenue, conservateur·rice… Mot gravé : HYPERTEXT*
5. ✅ **Fragment 1 : `HYPERTEXT`**

**À retenir :** les droits d'accès doivent être vérifiés côté serveur, à partir d'une session signée ou d'un jeton vérifié, jamais d'une valeur choisie par le client.

### Salle 2 — Enigma (1939–1945) · Cryptography
**Principe :** deux couches. Un encodage Base64 (sans clé), puis un chiffre de Vigenère (avec clé).

1. Message affiché :
   `RVkgRENGS1ggTVYgQUJBT0NWVkcgSlggRlIgS05IVEhWIExIIElIWFYgVFIgTEtVWFVSVE0gWUpCIE9SWE5UUFlLUg==`
2. Le `==` final et l'alphabet utilisé trahissent le **Base64**. On le décode :
   - console : `atob("RVkg…")`
   - ou terminal du musée : `base64 -d transmission.b64`
   - résultat : `EY DCFKX MV ABAOCVVG JX FR KNHTHV LH IHXV TR LKUXURTM YJB ORXNTPYKR`
   *(Si l'on colle directement le Base64 dans la machine du musée, elle refuse : « uniquement des lettres A–Z ».)*
3. Ce texte est chiffré en **Vigenère**. La clé est le nom de celui qui a vaincu Enigma : **TURING** (indice 2).
4. Dans la **machine de déchiffrement du musée**, coller le texte et entrer la clé `TURING` :
   `LE MUSEE SE SOUVIENT DE LA CABANE DU CODE LE FRAGMENT EST BLETCHLEY`
5. ✅ **Fragment 2 : `BLETCHLEY`** (Bletchley Park, où Enigma a été cassée)

**À retenir :** encoder n'est pas chiffrer. Un chiffre dont la clé se devine à partir du contexte ne protège rien. Aujourd'hui on utilise AES ou ChaCha20 avec des clés aléatoires.

### Salle 3 — Apollo 11 (1969) · Digital Forensics
**Principe :** les métadonnées d'un fichier peuvent contenir des informations que son contenu visible a effacées.

1. La plaque de la vitrine est caviardée : *« Houston, ███████████ Base here. The Eagle has landed. »*
2. Télécharger l'image `apollo11-archive.png` (lien sous l'image).
3. Lire ses métadonnées :
   ```bash
   exiftool apollo11-archive.png      # ou : strings apollo11-archive.png
   ```
   *(Ces mêmes commandes fonctionnent dans le terminal du musée.)*
   ```
   Title       : Apollo 11 - Lunar Module Eagle - 20/07/1969
   Author      : OBLIVION
   Description : Archive corrompue. Le nom du lieu a ete efface de la vitrine.
   Comment     : Note interne OBLIVION : supprimer aussi ce champ. Lieu d alunissage = TRANQUILITY BASE. Fragment 3 = TRANQUILITY
   ```
4. OBLIVION a oublié de nettoyer le champ *Comment*.
5. ✅ **Fragment 3 : `TRANQUILITY`** (l'orthographe `TRANQUILLITY` est aussi acceptée)

**À retenir :** photos, PDF et documents embarquent auteur, logiciel, dates et parfois position GPS. Il faut nettoyer un fichier avant de le publier (`exiftool -all= fichier`).

### Coffre des archives — Clé maîtresse
- Énigme : *« L'Histoire ne se restaure que dans l'ordre où elle s'est écrite. »*
- On classe les fragments par date de la réussite associée :
  Bletchley (1939–45) → Tranquility (1969) → Hypertext (1989)
- ✅ **Clé : `BLETCHLEY-TRANQUILITY-HYPERTEXT`**. La casse, les espaces et les tirets sont ignorés. Un mauvais ordre est refusé.

---

## 4. Technologies
HTML5, CSS3 (grille, animations), JavaScript (sans framework), SVG, Web Audio API, Node.js (module `http` natif, `crypto`, `zlib` pour générer l'image PNG et ses métadonnées). Aucune dépendance externe.
