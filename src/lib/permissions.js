// What each permission really allows, in plain words.
//
// weight: how much power it gives, from 0 to 1.
// trait:  the part of the portrait it changes.
// scoped: only works on the sites the extension may access.

export const TRAITS = {
  eyes: { name: "Yeux", levels: ["Ne lit pas tes pages", "Lit certains sites", "Lit toutes tes pages"] },
  ears: { name: "Oreilles", levels: ["N’écoute pas ta navigation", "Suit une partie de ta navigation", "Suit ta navigation de près"] },
  nose: { name: "Nez", levels: ["Ne fouille pas tes affaires", "Regarde quelques affaires", "Fouille dans tes affaires"] },
  mouth: { name: "Bouche", levels: ["Ne change rien aux pages", "Peut modifier un peu les pages", "Peut réécrire les pages"] },
  hands: { name: "Mains", levels: ["Ne touche pas au navigateur", "Touche à certains réglages", "Tient les commandes"] },
  hat: { name: "Chapeau", levels: ["Origine connue", "Origine à vérifier", "Origine cachée"] },
};

const p = (weight, trait, title, why, scoped = false) => ({ weight, trait, title, why, scoped });

export const PERMISSIONS = {
  // Hands: control over the browser or the computer
  debugger: p(0.6, "hands", "Prendre le contrôle des onglets", "C’est l’outil des développeurs : il voit et modifie tout ce qui passe dans un onglet, mots de passe compris."),
  proxy: p(0.5, "hands", "Détourner ta connexion", "Tout ton trafic web peut passer par un serveur choisi par l’extension. C’est normal pour un VPN, suspect ailleurs."),
  vpnProvider: p(0.5, "hands", "Gérer une connexion VPN", "Tout ton trafic peut passer par un serveur choisi par l’extension."),
  nativeMessaging: p(0.35, "hands", "Parler à un programme de ton PC", "L’extension peut sortir du navigateur en passant par un logiciel installé à côté."),
  management: p(0.35, "hands", "Gérer tes autres extensions", "Elle voit la liste de tes extensions et peut en désactiver, par exemple un antivirus ou un bloqueur."),
  contentSettings: p(0.25, "hands", "Changer les autorisations des sites", "Elle peut activer la caméra, le micro ou les cookies pour un site."),
  privacy: p(0.2, "hands", "Changer tes réglages de confidentialité", "Elle peut désactiver des protections du navigateur."),
  browsingData: p(0.15, "hands", "Effacer tes données de navigation", "Elle peut vider l’historique, les cookies et les fichiers en cache."),
  browserSettings: p(0.15, "hands", "Changer les réglages du navigateur", "Elle peut modifier des réglages généraux de Firefox."),
  "downloads.open": p(0.15, "hands", "Ouvrir des fichiers téléchargés", "Elle peut demander l’ouverture d’un fichier après un clic de ta part."),
  webAuthenticationProxy: p(0.4, "hands", "Répondre à la place de tes clés d’accès", "Elle intercepte les connexions par clé de sécurité ou empreinte. C’est prévu pour le bureau à distance."),
  "system.storage": p(0.05, "hands", "Voir tes clés USB et tes disques", "Elle connaît le nom des supports branchés et peut les éjecter."),
  pkcs11: p(0.25, "hands", "Utiliser des modules de sécurité", "Elle peut accéder aux certificats et aux cartes à puce."),
  dns: p(0.05, "hands", "Interroger le DNS", "Elle peut chercher l’adresse d’un site."),

  // Ears: following what the user does
  history: p(0.3, "ears", "Lire tout ton historique", "Chaque page visitée raconte ta vie : santé, argent, recherches d’emploi."),
  webRequest: p(0.25, "ears", "Écouter tes échanges avec les sites", "Elle voit chaque requête envoyée par ton navigateur vers les sites autorisés.", true),
  tabs: p(0.15, "ears", "Voir tes onglets", "Elle connaît l’adresse et le titre de chaque onglet ouvert."),
  webNavigation: p(0.15, "ears", "Suivre tes changements de page", "Elle est prévenue de chaque page que tu ouvres."),
  sessions: p(0.15, "ears", "Voir tes onglets récents", "Elle voit les onglets fermés et ceux de tes autres appareils."),
  declarativeNetRequestFeedback: p(0.15, "ears", "Voir les requêtes bloquées", "La liste des requêtes bloquées révèle les pages que tu visites."),
  ttsEngine: p(0.1, "ears", "Recevoir les textes lus à voix haute", "Elle reçoit tout ce que le navigateur lit à voix haute."),
  tabGroups: p(0.03, "ears", "Voir tes groupes d’onglets", "Elle connaît le nom et la couleur de tes groupes."),
  favicon: p(0.03, "ears", "Voir les icônes des sites", "Elle peut lire l’icône d’un site que tu as visité."),
  topSites: p(0.05, "ears", "Voir tes sites préférés", "Elle connaît les sites que tu visites le plus."),
  processes: p(0.05, "ears", "Voir les processus du navigateur", "Elle voit la charge de chaque onglet."),

  // Nose: going through personal things
  cookies: p(0.35, "nose", "Lire tes cookies", "Un cookie de connexion suffit pour entrer dans ton compte sans mot de passe.", true),
  desktopCapture: p(0.3, "nose", "Filmer ton écran", "Le navigateur te demande ton accord à chaque fois."),
  tabCapture: p(0.3, "nose", "Enregistrer un onglet", "Elle peut capturer l’image et le son d’un onglet."),
  clipboardRead: p(0.3, "nose", "Lire ton presse-papiers", "Tout ce que tu copies peut être lu, y compris un mot de passe."),
  pageCapture: p(0.2, "nose", "Copier des pages entières", "Elle peut enregistrer une page complète, telle que tu la vois.", true),
  downloads: p(0.15, "nose", "Voir et lancer des téléchargements", "Elle connaît la liste de tes téléchargements et peut en démarrer."),
  geolocation: p(0.15, "nose", "Connaître ta position", "Elle peut demander où tu te trouves."),
  bookmarks: p(0.1, "nose", "Lire et modifier tes favoris", "Elle peut lire, ajouter ou supprimer des favoris."),
  "identity.email": p(0.1, "nose", "Connaître ton adresse e-mail", "Elle peut lire l’adresse du compte connecté au navigateur."),
  readingList: p(0.05, "nose", "Lire ta liste de lecture", "Elle peut lire et modifier les pages mises de côté."),

  // Mouth: changing what the user sees
  userScripts: p(0.35, "mouth", "Exécuter des scripts ajoutés après coup", "Le code lancé dans les pages peut changer sans mise à jour visible.", true),
  scripting: p(0.25, "mouth", "Injecter du code dans les pages", "Elle peut ajouter, changer ou effacer ce que tu vois, et lire ce que tu tapes.", true),
  webRequestBlocking: p(0.2, "mouth", "Bloquer ou modifier tes échanges", "Elle peut changer une requête avant son départ.", true),
  webRequestAuthProvider: p(0.15, "mouth", "Répondre aux demandes de connexion", "Elle peut fournir un identifiant à ta place.", true),
  declarativeNetRequest: p(0.08, "mouth", "Bloquer des requêtes", "C’est la méthode la plus sûre pour un bloqueur : l’extension ne voit pas tes échanges."),
  declarativeNetRequestWithHostAccess: p(0.08, "mouth", "Bloquer ou rediriger des requêtes", "Elle applique des règles sur les sites autorisés, sans voir tes échanges.", true),
  notifications: p(0.02, "mouth", "Afficher des notifications", "Elle peut t’envoyer des messages, parfois de la publicité."),
  clipboardWrite: p(0.05, "mouth", "Écrire dans ton presse-papiers", "Elle peut remplacer ce que tu as copié, par exemple un numéro de compte."),
};

/** Permissions without a real risk on their own. */
export const HARMLESS = new Set([
  "activeTab", "alarms", "audio", "background", "captivePortal", "contextMenus", "contextualIdentities", "declarativeContent",
  "find", "fontSettings", "gcm", "identity", "idle", "menus", "menus.overrideContext",
  "offscreen", "power", "printing", "printingMetrics", "search", "sidePanel", "storage", "system.cpu", "system.display", "system.memory",
  "tabHide", "theme", "tts", "unlimitedStorage", "wallpaper",
]);
