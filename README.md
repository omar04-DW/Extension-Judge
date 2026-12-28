# Extension Judge

**Une extension de navigateur qui transforme tes autres extensions en robots 3D animés. Chaque partie du robot montre un pouvoir réel, et un casier garde la trace de tous les changements.**

Gratuite, sans compte, sans serveur. Rien ne sort de ton navigateur.

**[Guide d'utilisation à feuilleter](https://omar04-dw.github.io/Extension-Judge/)** · *English summary: [below](#in-english)*

<p align="center">
  <img src="docs/images/pouvoirs.webp" width="440" alt="Un robot calme gagne un pouvoir après l'autre : yeux, oreilles, nez, bouche, mains, chapeau">
</p>

![Galerie : quatre extensions attendent une décision, la première est dans la lumière](docs/images/galerie.png)

## Le problème

Une extension peut lire tes messages, voir ta banque ou copier tes connexions. On clique sur « Ajouter », puis on oublie. Et une extension honnête peut changer : elle est vendue, elle se met à jour, et elle a soudain plus de pouvoir qu'avant.

## L'idée

Imagine un tribunal du futur. Chaque extension y devient un robot, posé sur un socle lumineux, et son visage se lit comme une liste de pouvoirs.

| Partie | Ce qu'il montre |
| --- | --- |
| **Yeux** | Lit-elle tes pages ? Paupières fermées : non. Grands objectifs rouges : toutes. |
| **Oreilles** | Suit-elle ta navigation, tes onglets, ton historique ? Les antennes deviennent des radars. |
| **Nez** | Fouille-t-elle dans tes cookies, ton presse-papiers, tes favoris ? Une sonde s'allonge. |
| **Bouche** | Peut-elle réécrire ce que tu vois ? Un haut-parleur se met à parler. |
| **Mains** | Tient-elle les commandes du navigateur ou du PC ? Des mains mécaniques apparaissent. |
| **Chapeau** | Cache-t-elle son origine ? Le chapeau descend sur les yeux. |

La lumière a un sens : **glace** pour calme, **ambre** pour moyen, **rouge** pour puissant. L'anneau du socle se remplit avec le score. **Le juge, c'est toi** : l'extension montre les preuves, tu décides.

## Ce que fait l'extension

| Fonction | En simple |
| --- | --- |
| **Expliquer chaque pouvoir** | Pas de jargon : « Un cookie de connexion suffit pour entrer dans ton compte sans mot de passe ». |
| **Trouver les accès cachés** | Chrome n'affiche pas certains accès dans sa liste de permissions. Extension Judge les retrouve. |
| **Garder un casier** | Mises à jour, nouvelles permissions, changement de nom : tout est noté avec la date. |
| **Rouvrir une affaire** | Si une extension déjà jugée prend plus de pouvoir, tu es prévenu et tu vois son robot avant et après. |
| **Examiner un fichier** | Dépose un `.crx`, `.xpi` ou `.zip` **avant** de l'installer. Son code est lu, jamais exécuté. |
| **Agir** | Garder, désactiver ou désinstaller, avec une note pour te souvenir pourquoi. |

![Dossier d'une extension : son robot avant et après une mise à jour, décision et preuves](docs/images/dossier.png)

<p>
  <img src="docs/images/popup.png" width="300" alt="Fenêtre de l'extension : la liste des extensions à juger">
</p>

![Examen d'un fichier avant installation, avec le fichier et la ligne de chaque indice](docs/images/examiner.png)

<details>
<summary>Autre capture : lire un visage</summary>

![Les six parties du robot, de la plus calme à la plus puissante](docs/images/portraits.png)

</details>

Les extensions des captures sont inventées.

## Guide d'utilisation

Un livre de 12 pages, avec le même style que l'extension. Il explique son objectif, comment l'installer, comment lire un robot et comment prendre une bonne décision. Il donne aussi des habitudes simples pour en profiter au maximum.

<p align="center">
  <a href="https://omar04-dw.github.io/Extension-Judge/"><img src="docs/images/livre.webp" width="760" alt="Le guide s'ouvre comme un livre et ses pages se tournent"></a>
</p>

- **[Feuilleter le livre](https://omar04-dw.github.io/Extension-Judge/)** : tourne les pages avec la souris, le doigt ou les flèches du clavier.
- **[Ouvrir le PDF](docs/guide-utilisation.pdf)** : pour le lire hors ligne ou l'imprimer.

## Installation

L'extension n'est pas encore sur les boutiques. Elle s'installe à la main, en une minute.

**Chrome, Edge, Brave**

1. Télécharge le projet : bouton **Code**, puis **Download ZIP**, et décompresse-le.
2. Ouvre `chrome://extensions` (ou `edge://extensions`).
3. Active le **mode développeur**.
4. Clique sur **Charger l'extension non empaquetée** et choisis le dossier `src`.

**Firefox** (version 140 ou plus récente)

1. Lance `python tools/build.py`.
2. Ouvre `about:debugging#/runtime/this-firefox`.
3. Clique sur **Charger un module complémentaire temporaire** et choisis `dist/firefox/manifest.json`.

Firefox retire une extension temporaire quand tu le fermes.

## Utilisation

1. Clique sur l'icône : les extensions les plus puissantes apparaissent.
2. Ouvre un dossier et lis les preuves. Survole une preuve : la caméra s'approche de la partie concernée. Fais glisser le robot pour le tourner.
3. Décide : **Garder**, **Désactiver** ou **Désinstaller**.
4. Quand un chiffre apparaît sur l'icône, une affaire t'attend.

Les animations se coupent dans les réglages. Elles sont déjà coupées si ton système demande moins de mouvements, et elles s'arrêtent seules sur un ordinateur trop lent.

## Vie privée et sécurité

- **Aucune donnée n'est envoyée.** L'extension s'interdit elle-même toute connexion (`connect-src 'none'`).
- **Elle n'a accès à aucun site.** Elle ne peut lire aucune page.
- **Elle demande un pouvoir important**, `management`, car il faut voir les extensions pour les juger. Tout son code est dans ce dépôt, sans bibliothèque externe.

Détails dans [PRIVACY.md](PRIVACY.md).

## Limites à connaître

- **Le score mesure ce qu'une extension peut faire, pas ce qu'elle fait.** Un bon gestionnaire de mots de passe a un score élevé, et c'est normal. Un score faible ne garantit rien.
- **Les poids sont des choix, pas une science.** Ils sont tous lisibles dans [`permissions.js`](src/lib/permissions.js).
- **Le code d'une extension déjà installée n'est pas lisible.** Le navigateur l'interdit. Pour lire le code, il faut le fichier.
- **L'examen d'un fichier cherche des indices simples.** Un auteur malin peut les éviter.
- **Firefox interdit à une extension d'en désactiver une autre.** Extension Judge y explique et y surveille, mais c'est à toi d'agir.
- **La signature des fichiers `.xpi` est signalée, pas vérifiée.** Celle des `.crx` est vérifiée.
- L'interface est en français.

## Comment ça marche

```text
Navigateur (liste des extensions)
   ▼
lib/browser.js       lit les faits, retrouve les accès cachés
   ▼
lib/record.js        compare avec la dernière fois, écrit le casier
   ▼
lib/judge.js         transforme les faits en preuves, score et traits
   ├── studio/          construit, éclaire et anime les robots
   ├── background.js    chiffre sur l'icône, notification
   └── court/           galerie, dossier, réglages

Fichier déposé
   ▼
lib/archive.js       ouvre l'archive, vérifie la signature
lib/examine.js       lit le manifeste et cherche des indices dans le code
```

Quelques choix techniques, expliqués simplement :

- **Comment trouver un accès caché ?** Chrome ne donne pas la liste des pages où une extension ajoute son code. Mais son avertissement d'installation, lui, en parle. Extension Judge demande à Chrome quelle phrase il utilise pour « tous les sites », puis cherche cette phrase dans les avertissements de chaque extension. Rien ne dépend donc de la langue : c'est vérifié en français, anglais, allemand, japonais et arabe.
- **Les pouvoirs s'additionnent sans dépasser 100.** Et certains ne valent rien seuls : lire les cookies sans avoir accès à un site ne sert à rien.
- **Un vrai moteur 3D, écrit pour ce projet.** Aucune bibliothèque et aucune image : les robots sont construits par le code, puis dessinés par la carte graphique avec des ombres et des reflets.
- **Le robot ne change pas par hasard.** L'identifiant de l'extension choisit la tête et la peinture. Un nouveau pouvoir change seulement sa partie, donc on voit tout de suite la différence.
- **Et sans carte graphique ?** Les robots se figent, ou laissent la place à six barres de couleur. Tout le reste fonctionne.
- **Un fichier est un piège possible.** Il est lu sans être exécuté, et l'ouverture s'arrête s'il devient énorme.

## Développement et tests

Il faut Python 3.11 ou plus récent. Node.js n'est pas nécessaire.

```sh
python -m venv .venv
.venv/Scripts/activate            # Linux et macOS : source .venv/bin/activate
pip install -r tests/requirements.txt
playwright install chromium

python tools/build.py             # paquets Chrome et Firefox dans dist/
python tests/unit.py              # score, casier, archives, signature, robots
python tests/e2e.py               # l'extension face à de vraies extensions dans Chromium
python tests/firefox.py           # le paquet Firefox dans un vrai Firefox
python tests/book.py              # le livre à feuilleter

python tools/guide.py             # le PDF, le livre et son animation, à partir de docs/guide/
```

---

## In English

Extension Judge audits the other extensions in your browser. Each one becomes an animated 3D robot whose parts encode its actual powers, with plain-language evidence and a "criminal record" that tracks every change. When an extension you already ruled on gains power, the case reopens with a before/after comparison. The UI is in French, and so is the illustrated user guide, as a [flip book](https://omar04-dw.github.io/Extension-Judge/) or a [PDF](docs/guide-utilisation.pdf).

### Technical highlights

- **Manifest V3, vanilla ES modules, zero runtime dependency, no bundler.** The `src` folder loads as is in Chrome. The Firefox build only changes the manifest.
- **Hidden host access detection.** `management.getAll()` omits content-script matches in Chrome, so an extension that reads every page can report no host at all. The auditor recovers this by diffing `getPermissionWarningsById` against the warnings its declared permissions explain. The wording is learned at runtime through `getPermissionWarningsByManifest`, so it does not depend on the locale (checked in French, English, German, Japanese and Arabic).
- **Explainable scoring.** Weighted evidence combined with a noisy-OR, host-scoped permissions discounted by actual reach, plus toxic combinations such as all sites with `cookies`.
- **Classification checked against the browser.** A test fails if a permission listed as harmless triggers a Chrome install warning.
- **Append-only record with semantic diffs.** Harmless changes are logged silently, privilege escalation reopens the case.
- **Static analysis before install.** Hand-written ZIP and CRX3 readers, RSA-SHA256 signature verification through WebCrypto, clues reported with file and line. Tested against files packed by Chrome itself.
- **Hand-written WebGL 2 engine, under the same strict CSP.** Procedural meshes (superellipsoids, lathes, tori), GPU rigid skinning so each robot is one draw call, shadow mapping with PCF, analytic area-light reflections, planar mirror floor. No library, no model, no texture file.
- **One WebGL context for every robot.** Browsers cap the number of contexts, so a single off-screen renderer draws each view and copies it to its own 2D canvas. Off-screen views are skipped, small ones run at half rate, and quality drops by steps until the picture stands still if the machine cannot keep up.
- **Deterministic robots.** Each part has its own seeded generator, so a new power never alters the rest of the face.
- **Accessible.** Every robot has a text description, `prefers-reduced-motion` is honoured, and the pages are tested with 3D switched off.
- **Concurrency-safe storage.** Every read-modify-write runs under a Web Lock shared by the popup, the page and the service worker.
- **Flip book without a library.** The guide turns its pages in a few hundred lines of WebGL 2: a mesh bent around the spine in the vertex shader, dragged by mouse, touch or keyboard, with a plain page change when motion is reduced.
- **Reproducible builds.** Same source and same Python version give the same zip, byte for byte.

### Threat model, in short

| Threat | Mitigation |
| --- | --- |
| An extension name or manifest injects markup | Text nodes only, strict CSP, the build fails on raw HTML sinks |
| A crafted archive crashes or floods the analyser | Bounds checks, entry and inflated-size limits, corrupted-archive tests |
| A tampered `.crx` | Signature checked over the header and the whole archive |
| Data exfiltration through a bug | `connect-src 'none'`, no host permission |
| An extension silently gains power after an update | Event-driven checks plus an hourly round, badge and notification |

Out of scope: malware on the computer, a malicious extension that disables this one through `management`, and proving intent. Capability is not behaviour.

## Licence

[MIT](LICENSE)
