"use strict";
// Trilingue FR / NL / EN. Les textes statiques sont traduits par
// correspondance exacte, les textes dynamiques via t(clé).
let lang = localStorage.getItem("briquebox-lang") || "fr";

const STRINGS = {
  nl: {
    "👤 Profil": "👤 Profiel", "Constructions": "Bouwsets", "Mes boîtes": "Mijn dozen",
    "Mes pièces": "Mijn onderdelen", "Ignorer les couleurs": "Kleuren negeren",
    "100 % constructibles seulement": "Alleen 100 % bouwbaar", "Année :": "Jaar:",
    "depuis 2019": "vanaf 2019", "depuis 2023": "vanaf 2023", "depuis 2020": "vanaf 2020",
    "depuis 2015": "vanaf 2015", "depuis 2010": "vanaf 2010", "depuis 2000": "vanaf 2000",
    "toutes les années": "alle jaren",
    "Classées par ce que tu peux déjà construire avec tes pièces, même pour les boîtes que tu n'as jamais achetées.":
      "Gerangschikt op wat je al kunt bouwen met je onderdelen, zelfs dozen die je nooit kocht.",
    "Sauvegarde": "Back-up",
    "Ta collection vit dans le navigateur de cet appareil. Exporte-la pour la garder en sécurité ou la transférer sur un autre appareil, puis importe le fichier là-bas.":
      "Je collectie leeft in de browser van dit toestel. Exporteer ze om ze veilig te bewaren of over te zetten.",
    "Exporter ma collection": "Mijn collectie exporteren",
    "Importer une sauvegarde": "Back-up importeren",
    "Seulement celles que j'ai": "Alleen de mijne",
    "Ajuste avec + / − quand une pièce est perdue ou reçue en vrac. L'inventaire part de tes boîtes, les ajustements s'ajoutent par-dessus.":
      "Pas aan met + / − als een onderdeel verloren is of los ontvangen. De inventaris vertrekt van je dozen.",
    "Bienvenue sur BriqueBox 🧱": "Welkom bij BriqueBox 🧱",
    "Connecte-toi pour retrouver ta collection, tes boîtes et tes constructions sur tous tes appareils.":
      "Log in om je collectie, dozen en bouwsets op al je toestellen terug te vinden.",
    "Mot de passe": "Wachtwoord", "Se connecter": "Inloggen",
    "Mot de passe oublié ?": "Wachtwoord vergeten?", "pas encore de compte ?": "nog geen account?",
    "Créer un compte": "Account aanmaken", "Prénom": "Voornaam", "Nom": "Naam",
    "Âge": "Leeftijd", "Téléphone": "Telefoon", "Je veux voir…": "Ik wil zien…",
    "Que du DUPLO": "Alleen DUPLO", "Que du LEGO classique": "Alleen klassieke LEGO",
    "Les deux": "Beide", "Créer mon compte": "Mijn account aanmaken",
    "déjà un compte ?": "al een account?", "Nouveau mot de passe": "Nieuw wachtwoord",
    "Enregistrer le nouveau mot de passe": "Nieuw wachtwoord opslaan",
    "Mon profil": "Mijn profiel", "Enregistrer": "Opslaan", "Se déconnecter": "Uitloggen",
    "← Retour": "← Terug",
    "Données catalogue :": "Catalogusgegevens:", "Notices PDF : site officiel LEGO. Projet personnel, sans affiliation avec le groupe LEGO.":
      "PDF-handleidingen: officiële LEGO-site. Persoonlijk project, geen band met de LEGO Group.",
  },
  en: {
    "👤 Profil": "👤 Profile", "Constructions": "Builds", "Mes boîtes": "My boxes",
    "Mes pièces": "My pieces", "Ignorer les couleurs": "Ignore colours",
    "100 % constructibles seulement": "100% buildable only", "Année :": "Year:",
    "depuis 2019": "since 2019", "depuis 2023": "since 2023", "depuis 2020": "since 2020",
    "depuis 2015": "since 2015", "depuis 2010": "since 2010", "depuis 2000": "since 2000",
    "toutes les années": "all years",
    "Classées par ce que tu peux déjà construire avec tes pièces, même pour les boîtes que tu n'as jamais achetées.":
      "Ranked by what you can already build with your pieces, even boxes you never bought.",
    "Sauvegarde": "Backup",
    "Ta collection vit dans le navigateur de cet appareil. Exporte-la pour la garder en sécurité ou la transférer sur un autre appareil, puis importe le fichier là-bas.":
      "Your collection lives in this device's browser. Export it to keep it safe or move it to another device.",
    "Exporter ma collection": "Export my collection",
    "Importer une sauvegarde": "Import a backup",
    "Seulement celles que j'ai": "Only mine",
    "Ajuste avec + / − quand une pièce est perdue ou reçue en vrac. L'inventaire part de tes boîtes, les ajustements s'ajoutent par-dessus.":
      "Adjust with + / − when a piece is lost or received loose. Inventory starts from your boxes.",
    "Bienvenue sur BriqueBox 🧱": "Welcome to BriqueBox 🧱",
    "Connecte-toi pour retrouver ta collection, tes boîtes et tes constructions sur tous tes appareils.":
      "Sign in to find your collection, boxes and builds on all your devices.",
    "Mot de passe": "Password", "Se connecter": "Sign in",
    "Mot de passe oublié ?": "Forgot password?", "pas encore de compte ?": "no account yet?",
    "Créer un compte": "Create account", "Prénom": "First name", "Nom": "Last name",
    "Âge": "Age", "Téléphone": "Phone", "Je veux voir…": "I want to see…",
    "Que du DUPLO": "DUPLO only", "Que du LEGO classique": "Classic LEGO only",
    "Les deux": "Both", "Créer mon compte": "Create my account",
    "déjà un compte ?": "already have an account?", "Nouveau mot de passe": "New password",
    "Enregistrer le nouveau mot de passe": "Save new password",
    "Mon profil": "My profile", "Enregistrer": "Save", "Se déconnecter": "Sign out",
    "← Retour": "← Back",
    "Données catalogue :": "Catalogue data:", "Notices PDF : site officiel LEGO. Projet personnel, sans affiliation avec le groupe LEGO.":
      "PDF instructions: official LEGO site. Personal project, not affiliated with the LEGO Group.",
  },
};

const DYNAMIC = {
  fr: { pieces: "pièces", inCollection: "Dans ma collection", buildable: "✓ Constructible à 100 %",
    missingBadge: (pct, n) => `${pct} % · il manque ${n} pièce(s)`, seePdf: "Voir & PDF",
    remove: "Retirer", add: "+ Ajouter", viaBoxes: (n) => `${n} via tes boîtes`,
    loose: "en vrac", lost: "perdue(s)", reset: "réinitialiser", ref: "réf.",
    missingTitle: (n) => `Il te manque ${n} pièce(s)`,
    allPieces: "Tu as toutes les pièces. À toi de construire !",
    buildablePct: (pct) => `constructible à ${pct} % avec ton inventaire actuel`,
    manual: "Notice de montage (PDF officiel LEGO)", loading: "Chargement…",
    manualHint: "Notice servie directement ici.", manualVersion: "Version sur LEGO.com",
    ifNeeded: "si besoin.", booklet: (i, n) => `Livret ${i}/${n}`,
    youHave: (n) => `tu en as ${n}`, orderPiece: "Commander cette pièce",
    checkColor: (c) => `Vérifie la couleur (${c}) sur la page du vendeur, la référence seule ne la garantit pas.`,
    containing: (n) => `Boîtes qui contiennent cette pièce (${n})`,
    noneCatalog: "Aucune dans le catalogue affiché.",
    clickPiece: "Clique sur une pièce pour sa page. Vérifie la couleur sur la page du vendeur, la référence seule ne la garantit pas.",
    synced: "collection synchronisée ✓", hello: (n) => `👋 Salut ${n} !`,
    profileSaved: "Profil enregistré ✅", noBox: "Aucune boîte pour l'instant. Cherche un numéro ci-dessus.",
    noPiece: "Aucune pièce trouvée.",
    nothingFound: "Rien trouvé. Ajoute des boîtes ou des pièces, puis reviens ici.",
    searchBuild: "Chercher une construction (nom ou numéro)…",
    searchBox: "Ajouter une boîte : numéro ou nom (ex. 10914)…",
    searchPiece: "Chercher une pièce (nom ou référence)…", loadingCatalog: "Chargement du catalogue…", manualNotFound: "Notice introuvable chez LEGO pour ce set.",
  },
  nl: { pieces: "onderdelen", inCollection: "In mijn collectie", buildable: "✓ 100 % bouwbaar",
    missingBadge: (pct, n) => `${pct} % · ${n} onderdeel(en) ontbreken`, seePdf: "Bekijken & PDF",
    remove: "Verwijderen", add: "+ Toevoegen", viaBoxes: (n) => `${n} via je dozen`,
    loose: "los ontvangen", lost: "verloren", reset: "resetten", ref: "ref.",
    missingTitle: (n) => `Je mist ${n} onderdeel(en)`,
    allPieces: "Je hebt alle onderdelen. Bouwen maar!",
    buildablePct: (pct) => `${pct} % bouwbaar met je huidige inventaris`,
    manual: "Bouwhandleiding (officiële LEGO-PDF)", loading: "Laden…",
    manualHint: "Handleiding hier direct getoond.", manualVersion: "Versie op LEGO.com",
    ifNeeded: "indien nodig.", booklet: (i, n) => `Boekje ${i}/${n}`,
    youHave: (n) => `je hebt er ${n}`, orderPiece: "Dit onderdeel bestellen",
    checkColor: (c) => `Controleer de kleur (${c}) op de pagina van de verkoper, de referentie alleen garandeert ze niet.`,
    containing: (n) => `Dozen met dit onderdeel (${n})`,
    noneCatalog: "Geen in de getoonde catalogus.",
    clickPiece: "Klik op een onderdeel voor zijn pagina. Controleer de kleur bij de verkoper.",
    synced: "collectie gesynchroniseerd ✓", hello: (n) => `👋 Hallo ${n}!`,
    profileSaved: "Profiel opgeslagen ✅", noBox: "Nog geen dozen. Zoek hierboven een nummer.",
    noPiece: "Geen onderdeel gevonden.",
    nothingFound: "Niets gevonden. Voeg dozen of onderdelen toe en kom terug.",
    searchBuild: "Zoek een bouwset (naam of nummer)…",
    searchBox: "Doos toevoegen: nummer of naam (bv. 10914)…",
    searchPiece: "Zoek een onderdeel (naam of referentie)…", loadingCatalog: "Catalogus laden…", manualNotFound: "Handleiding niet gevonden bij LEGO voor deze set.",
  },
  en: { pieces: "pieces", inCollection: "In my collection", buildable: "✓ 100% buildable",
    missingBadge: (pct, n) => `${pct}% · ${n} piece(s) missing`, seePdf: "View & PDF",
    remove: "Remove", add: "+ Add", viaBoxes: (n) => `${n} from your boxes`,
    loose: "loose", lost: "lost", reset: "reset", ref: "ref.",
    missingTitle: (n) => `You're missing ${n} piece(s)`,
    allPieces: "You have every piece. Happy building!",
    buildablePct: (pct) => `${pct}% buildable with your current inventory`,
    manual: "Building instructions (official LEGO PDF)", loading: "Loading…",
    manualHint: "Instructions served right here.", manualVersion: "Version on LEGO.com",
    ifNeeded: "if needed.", booklet: (i, n) => `Booklet ${i}/${n}`,
    youHave: (n) => `you have ${n}`, orderPiece: "Order this piece",
    checkColor: (c) => `Check the colour (${c}) on the seller's page, the reference alone doesn't guarantee it.`,
    containing: (n) => `Boxes containing this piece (${n})`,
    noneCatalog: "None in the displayed catalogue.",
    clickPiece: "Click a piece for its page. Check the colour on the seller's page.",
    synced: "collection synced ✓", hello: (n) => `👋 Hi ${n}!`,
    profileSaved: "Profile saved ✅", noBox: "No boxes yet. Search a number above.",
    noPiece: "No piece found.",
    nothingFound: "Nothing found. Add boxes or pieces, then come back.",
    searchBuild: "Search a build (name or number)…",
    searchBox: "Add a box: number or name (e.g. 10914)…",
    searchPiece: "Search a piece (name or reference)…", loadingCatalog: "Loading catalogue…", manualNotFound: "Instructions not found at LEGO for this set.",
  },
};

function t(key, ...args) {
  const v = (DYNAMIC[lang] || DYNAMIC.fr)[key] ?? DYNAMIC.fr[key] ?? key;
  return typeof v === "function" ? v(...args) : v;
}

function applyLang(newLang) {
  lang = ["fr", "nl", "en"].includes(newLang) ? newLang : "fr";
  localStorage.setItem("briquebox-lang", lang);
  document.documentElement.lang = lang;
  const map = STRINGS[lang] || {};
  const reverse = {};
  for (const l of ["nl", "en"]) for (const [fr, tr] of Object.entries(STRINGS[l])) reverse[tr] = fr;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const trimmed = node.textContent.trim();
    if (!trimmed) continue;
    const fr = STRINGS.fr?.[trimmed] || reverse[trimmed] || trimmed;
    const target = lang === "fr" ? fr : (map[fr] || fr);
    if (target !== trimmed) node.textContent = node.textContent.replace(trimmed, target);
  }
  const ph = { "#build-search": "searchBuild", "#set-search": "searchBox", "#part-search": "searchPiece" };
  for (const [sel, key] of Object.entries(ph)) {
    const el = document.querySelector(sel);
    if (el) el.placeholder = t(key);
  }
  for (const id of ["#su-lang", "#pf-lang"]) {
    const el = document.querySelector(id);
    if (el) el.value = lang;
  }
}
