// Written by tools/guide.py, from docs/guide/guide.html.
export const PAGES = [
  {
    "text": "Extension Judge Guide d’utilisation Voir ce que tes extensions peuvent faire, puis décider lesquelles garder Version 1.0.0 Chrome, Edge, Brave et Firefox",
    "links": []
  },
  {
    "text": "À quoi sert Extension Judge Une extension peut lire tes messages, voir ta banque ou copier tes connexions. On clique sur « Ajouter », puis on oublie. Extension Judge te montre ces pouvoirs et te laisse décider. Son objectif Rendre visible Chaque extension devient un robot. Son visage montre ses vrais pouvoirs, sans mots techniques. Garder la mémoire Un casier note les mises à jour, les nouvelles permissions et tes décisions, avec la date. Te prévenir Une extension honnête peut changer. Si elle prend plus de pouvoir après ta décision, son affaire est rouverte. Contrôler avant d’installer Tu peux lui donner un fichier d’extension. Son code est lu, jamais exécuté. Ce qu’elle ne fait pas Ce n’est pas un antivirus. Elle montre ce qu’une extension peut faire, pas ce qu’elle fait vraiment. Elle ne supprime rien toute seule : le juge, c’est toi. Dans ce guide Installer l’extension 3 Tes cinq premières minutes 4 Lire un robot 5 Comprendre le score 6 Lire un dossier 7 Prendre une bonne décision 8 Quand une affaire est rouverte 9 Examiner un fichier avant de l’installer 10 En profiter au maximum 11 Questions fréquentes 12",
    "links": [
      {
        "to": 3,
        "label": "Installer l’extension",
        "box": [
          7.56,
          70.2,
          39.92,
          3.21
        ]
      },
      {
        "to": 4,
        "label": "Tes cinq premières minutes",
        "box": [
          7.56,
          73.41,
          39.92,
          3.3
        ]
      },
      {
        "to": 5,
        "label": "Lire un robot",
        "box": [
          7.56,
          76.7,
          39.92,
          3.3
        ]
      },
      {
        "to": 6,
        "label": "Comprendre le score",
        "box": [
          7.56,
          80,
          39.92,
          3.3
        ]
      },
      {
        "to": 7,
        "label": "Lire un dossier",
        "box": [
          7.56,
          83.3,
          39.92,
          3.3
        ]
      },
      {
        "to": 8,
        "label": "Prendre une bonne décision",
        "box": [
          52.52,
          70.2,
          39.92,
          3.21
        ]
      },
      {
        "to": 9,
        "label": "Quand une affaire est rouverte",
        "box": [
          52.52,
          73.41,
          39.92,
          3.3
        ]
      },
      {
        "to": 10,
        "label": "Examiner un fichier avant de l’installer",
        "box": [
          52.52,
          76.7,
          39.92,
          3.3
        ]
      },
      {
        "to": 11,
        "label": "En profiter au maximum",
        "box": [
          52.52,
          80,
          39.92,
          3.3
        ]
      },
      {
        "to": 12,
        "label": "Questions fréquentes",
        "box": [
          52.52,
          83.3,
          39.92,
          3.3
        ]
      }
    ]
  },
  {
    "text": "Installer l’extension Elle n’est pas encore dans les boutiques. L’installation se fait à la main et prend une minute. Chrome, Edge ou Brave Télécharger le projet Sur github.com/omar04-DW/Extension-Judge, clique sur Code, puis sur Download ZIP. Décompresse le fichier dans un dossier que tu vas garder. Ouvrir la page des extensions Tape chrome://extensions dans la barre d’adresse, ou edge://extensions sur Edge. Activer le mode développeur C’est un interrupteur de cette page. Sans lui, le bouton suivant n’apparaît pas. Charger l’extension Clique sur Charger l’extension non empaquetée, puis choisis le dossier src du projet. Épingler l’icône Clique sur l’icône en forme de puzzle, puis sur l’épingle à côté d’Extension Judge. Tu verras ainsi le chiffre des affaires en attente. Garde le dossier à la même place Le navigateur lit l’extension dans ce dossier. Si tu le déplaces ou si tu le supprimes, elle s’arrête. Pour la mettre à jour, remplace le contenu du même dossier, puis clique sur la flèche ronde de la page des extensions. Ton casier est conservé. Firefox, version 140 ou plus récente Préparer le paquet Dans le dossier du projet, lance python tools/build.py. Il faut Python 3.11 ou plus récent. Charger le module Ouvre about:debugging#/runtime/this-firefox, clique sur Charger un module complémentaire temporaire, puis choisis dist/firefox/manifest.json. Firefox retire une extension temporaire quand tu le fermes. Pour un usage de tous les jours, préfère Chrome, Edge ou Brave.",
    "links": [
      {
        "to": "https://github.com/omar04-DW/Extension-Judge",
        "label": "github.com/omar04-DW/Extension-Judge",
        "box": [
          15.63,
          22.45,
          32.49,
          1.69
        ]
      }
    ]
  },
  {
    "text": "Tes cinq premières minutes Clique sur l’icône d’Extension Judge. Cette petite fenêtre s’ouvre, avec l’extension la plus puissante en premier. 1 2 3 4 5 Ce qui t’attend Le nombre d’extensions qui attendent ta décision. Le même chiffre est affiché sur l’icône. Le robot Son visage résume les pouvoirs de l’extension. Tu peux le tourner avec la souris. Le score De 0 à 100. Plus il est haut, plus l’extension peut faire de choses. Les suivantes Clique sur un nom pour ouvrir son dossier. Aller plus loin La galerie montre toutes tes extensions. L’autre bouton contrôle un fichier avant de l’installer. Fais ton premier tri Ouvre la galerie Change de robot avec les flèches, ou en faisant glisser la scène. Ouvre le premier dossier Lis la phrase sous le nom, puis les preuves en rouge. Le plus important est là. Décide Garder, désactiver ou désinstaller. Écris une courte raison si tu veux t’en souvenir. Continue jusqu’à « Aucune affaire en attente » Ensuite, tu n’as plus rien à faire : Extension Judge surveille et te prévient.",
    "links": []
  },
  {
    "text": "Lire un robot Chaque partie montre un pouvoir. La lumière donne la force : glace pour calme, ambre pour moyen, rouge pour puissant. Yeux Lit-elle tes pages ? C’est le pouvoir le plus important : messages, banque, mots de passe. Ne lit pas tes pages Lit certains sites Lit toutes tes pages Oreilles Suit-elle ta navigation : onglets, historique, échanges avec les sites ? N’écoute pas ta navigation Suit une partie de ta navigation Suit ta navigation de près Nez Fouille-t-elle dans tes affaires : cookies, presse-papiers, favoris, position ? Ne fouille pas tes affaires Regarde quelques affaires Fouille dans tes affaires Bouche Peut-elle changer ce que tu vois : ajouter du code, bloquer ou réécrire ? Ne change rien aux pages Peut modifier un peu les pages Peut réécrire les pages Mains Tient-elle les commandes : connexion, réglages, autres extensions, programmes ? Ne touche pas au navigateur Touche à certains réglages Tient les commandes Chapeau Cache-t-elle son origine : autre programme, mises à jour hors boutique, code brouillé ? Origine connue Origine à vérifier Origine cachée La forme de la tête et sa peinture servent seulement à reconnaître chaque extension. Elles n’indiquent aucun danger.",
    "links": []
  },
  {
    "text": "Comprendre le score Le score additionne les pouvoirs, sans jamais dépasser 100. L’anneau lumineux du socle se remplit avec lui. 8 Pouvoir faible De 0 à 14 Bloqueur Tranquille 26 Pouvoir modéré De 15 à 39 Carnet d’onglets 55 Pouvoir élevé De 40 à 69 Mode Nuit Partout 94 Pouvoir très élevé De 70 à 100 Coupon Malin À partir de 40, une extension active attend ta décision. En dessous, elle est rangée dans « Sans histoire ». Les preuves expliquent le score Les petites barres donnent le poids de chaque preuve : trois rouges pour une preuve lourde, deux ambre pour une moyenne, une glace pour une légère. Voici les preuves de Coupon Malin, une extension inventée. Lire et modifier toutes tes pages Banque, e-mails, réseaux sociaux : elle peut voir ce que tu vois et ce que tu tapes. Lire tes cookies Un cookie de connexion suffit pour entrer dans ton compte sans mot de passe. Installée par un autre programme Tu ne l’as pas ajoutée depuis la boutique. Un logiciel l’a posée dans ton navigateur. Pourrait entrer dans tes comptes Toutes les pages et tous les cookies : ensemble, ces deux pouvoirs suffisent pour copier une session ouverte. Écouter tes échanges avec les sites Elle voit chaque requête envoyée par ton navigateur vers les sites autorisés. Injecter du code dans les pages Elle peut ajouter, changer ou effacer ce que tu vois, et lire ce que tu tapes. Voir tes onglets Elle connaît l’adresse et le titre de chaque onglet ouvert. Un score élevé n’est pas une accusation Un gestionnaire de mots de passe doit lire les pages pour remplir tes identifiants : son score est élevé, et c’est normal. À l’inverse, un score faible ne garantit rien. Le score te dit où regarder en premier.",
    "links": []
  },
  {
    "text": "Lire un dossier Tout ce qu’Extension Judge sait d’une extension. Ici, elle a changé après une mise à jour. 1 2 3 4 5 6 Avant et maintenant Le petit robot est celui du jour de ta décision. Le grand est celui d’aujourd’hui. Les six parties Le même visage, en mots. Survole une ligne : la caméra s’approche de la partie. La phrase à retenir Le pouvoir le plus important. Si tu ne lis qu’une chose, lis celle-ci. Le score Il est rouge à partir de 70, ambre à partir de 40, glace en dessous. Ta décision Une note facultative et trois boutons. Tu peux changer d’avis quand tu veux. Les preuves Chaque pouvoir est expliqué en français, avec son nom technique en dessous. Plus bas dans la page Casier L’histoire de l’extension : installation, mises à jour, permissions gagnées ou perdues, décisions. Identité Son origine, son identifiant et les sites qu’elle déclare. Regarde l’origine si le robot porte un chapeau. Accès caché Chrome n’affiche pas toujours l’accès aux pages dans la liste des permissions. Si Extension Judge le retrouve, la preuve le dit.",
    "links": []
  },
  {
    "text": "Prendre une bonne décision Pose-toi ces trois questions, dans cet ordre. La première suffit souvent. Est-ce que je m’en sers encore ? Si la réponse est non, désinstalle. Une extension oubliée garde tous ses pouvoirs. Ce pouvoir est-il logique pour son travail ? Un VPN doit toucher à ta connexion. Une calculatrice n’a pas besoin de lire tes pages. Est-ce que je sais d’où elle vient ? Si le chapeau est baissé et que tu ne sais pas pourquoi, désactive-la le temps de chercher. Logique ou étonnant ? Type d’extension Plutôt logique À vérifier Gestionnaire de mots de passe Lire toutes les pages, parler à un programme du PC Lire l’historique, détourner la connexion Bloqueur de publicité Bloquer des requêtes, modifier les pages Lire les cookies, parler à un programme du PC VPN Détourner la connexion, changer la confidentialité Lire les cookies ou le presse-papiers Mode sombre, traducteur Lire et modifier les pages Lire les cookies ou l’historique Minuteur, calculatrice Afficher des notifications Tout accès à tes pages Ce sont des repères, pas des règles. En cas de doute, cherche l’explication sur la page officielle de l’extension. Ce que fait chaque bouton Garder L’extension continue de fonctionner. Extension Judge retient ses pouvoirs du jour et te prévient s’ils augmentent. Désactiver Elle s’arrête tout de suite, mais reste installée. Le bouton Réactiver la remet en marche. Désinstaller Elle est retirée du navigateur, après une confirmation. Son casier reste dans la galerie, dans « Parties ».",
    "links": []
  },
  {
    "text": "Quand une affaire est rouverte C’est la fonction la plus utile. Une extension que tu connais peut être vendue, puis mise à jour avec plus de pouvoirs. Tu le vois tout de suite. Avant la mise à jour, 55 sur 100 Après la mise à jour, 88 sur 100 De nouvelles oreilles et un nez : cette extension de mode sombre peut maintenant suivre ta navigation et lire tes cookies. Rien de cela n’aide à assombrir une page. Ce qui rouvre une affaire De nouvelles permissions sensibles Un accès à plus de pages ou à d’autres sites Un nouveau nom Un nouveau serveur de mise à jour Une réinstallation par un autre programme Un retour après ta désinstallation Comment tu le sais Un chiffre rouge apparaît sur l’icône Une notification s’affiche. Un clic ouvre le dossier L’extension passe en première place dans la galerie Que faire Désactive l’extension si tu as un doute Elle ne peut plus rien faire pendant que tu réfléchis. Compare les deux robots Une nouvelle partie allumée montre le pouvoir gagné. Le casier donne la date et le nom des permissions. Cherche la raison Une nouvelle fonction peut l’expliquer. Regarde les notes de version et les avis récents. Décide à nouveau Si tu gardes l’extension, ses nouveaux pouvoirs deviennent la référence.",
    "links": []
  },
  {
    "text": "Examiner un fichier avant de l’installer Tu as reçu une extension par message, ou tu l’as téléchargée sur un site ? Interroge-la avant de la laisser entrer. Le fichier reste sur ton ordinateur. Ouvre « Examiner un fichier » Le bouton est dans la petite fenêtre et dans le menu de la galerie. Dépose le fichier Formats acceptés : .crx, .xpi et .zip. Ne l’ouvre pas et ne l’installe pas avant. Lis les preuves et la partie « Fichier » Chaque indice trouvé dans le code donne le fichier et la ligne. Les indices à prendre au sérieux Signature invalide Le fichier a été modifié ou abîmé après sa signature. Ne l’installe pas. Code brouillé volontairement L’auteur empêche la lecture de son code. Une extension honnête a rarement une raison de le faire. Code venu d’Internet Il peut changer à tout moment, sans contrôle d’une boutique. Écoute le clavier Utile pour des raccourcis, mais cela permet aussi de lire ce que tu tapes. Adresses citées Les sites écrits dans le code. Cherche ceux que tu ne reconnais pas. Un examen sans indice ne prouve pas que le fichier est sûr. Un auteur malin peut cacher ses traces.",
    "links": []
  },
  {
    "text": "En profiter au maximum Extension Judge travaille seule la plupart du temps. Ces habitudes suffisent pour garder un navigateur propre. Aujourd’hui Juge toutes les extensions en attente C’est le point de départ : sans décision de ta part, aucune affaire ne peut être rouverte. Pense aussi à garder celles de « Sans histoire » que tu utilises. Avant d’installer Préfère l’extension qui demande le moins Pour le même service, choisis celle qui annonce le moins de permissions. Si tu as reçu un fichier, examine-le d’abord. Juste après Ouvre son dossier et décide Une nouvelle venue puissante déclenche une notification. Note pourquoi tu l’as installée. À chaque alerte Regarde ce qui a changé Compare les deux robots avant de cliquer sur Garder. Une alerte ignorée ne sert à rien. Chaque mois Fais un tour dans la galerie Pour chaque robot rouge, demande-toi si tu t’en es servi. Désinstalle ceux qui ne servent plus. Des astuces utiles Survole une preuve dans un dossier : le robot montre la partie concernée. Au-delà de cinq extensions, un champ de recherche apparaît dans la galerie. Les accents ne comptent pas. Tes notes reviennent dans le casier. « Pour le travail » aide beaucoup six mois plus tard. Dans une entreprise ou une famille, exporte les casiers pour garder une trace de l’état d’un poste. Les réglages Me prévenir Laisse ce réglage activé, sauf si tu regardes souvent le chiffre sur l’icône. Animer les robots À couper sur un ordinateur lent, ou pour économiser la batterie. Exporter les casiers Enregistre un fichier JSON avec tes extensions, leurs changements et tes décisions. Effacer les casiers Supprime l’historique et tes décisions. Tes extensions ne sont pas touchées.",
    "links": []
  },
  {
    "text": "Questions fréquentes Mes données partent-elles quelque part ? Non. Il n’y a ni compte ni serveur, et l’extension s’interdit toute connexion. Le casier reste dans ton navigateur, sans chiffrement : une personne qui utilise ta session peut le lire. Pourquoi un chapeau sur une extension que j’ai ajoutée moi-même ? Elle a été chargée à la main, donc aucune boutique ne l’a contrôlée. C’est normal si c’est bien toi. Extension Judge se juge-t-elle ? Non, elle n’apparaît pas dans sa propre galerie. Elle a un pouvoir important, voir et désactiver tes extensions, mais aucun accès à tes pages. Son code est public. Je ne vois pas les boutons Désactiver et Désinstaller Firefox interdit à une extension d’en désactiver une autre : passe par son menu Extensions. Sur Chrome, l’extension est sans doute imposée par un administrateur. Les robots ne bougent pas Vérifie « Animer les robots » dans les réglages. Ils restent aussi immobiles si ton système demande moins d’animations, ou sans carte graphique. Tout le reste fonctionne. Un thème n’apparaît pas dans la galerie C’est voulu. Les thèmes et les applications web n’ont pas ces pouvoirs. Quand la surveillance a-t-elle lieu ? Quand une extension est installée, retirée, activée ou désactivée, et toutes les heures quand le navigateur est ouvert. À retenir Le score dit ce qu’une extension peut faire, pas ce qu’elle fait. Une extension inutile est toujours de trop. Un pouvoir doit être logique pour le travail demandé. Une affaire rouverte mérite toujours un regard. Un problème ou une idée ? Écris-le sur la page du projet. Les extensions montrées dans ce guide sont inventées.",
    "links": [
      {
        "to": "https://github.com/omar04-DW/Extension-Judge/issues",
        "label": "la page du projet",
        "box": [
          35.93,
          85.08,
          12.39,
          1.51
        ]
      }
    ]
  }
];
