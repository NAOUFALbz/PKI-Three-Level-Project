const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  Header, Footer, AlignmentType, LevelFormat, ExternalHyperlink,
  TableOfContents, HeadingLevel, BorderStyle, WidthType, ShadingType,
  VerticalAlign, PageNumber, PageBreak, TabStopType, TabStopPosition,
} = require("docx");

const SHOTS = path.join(__dirname, "screenshots");
const img = (name) => fs.readFileSync(path.join(SHOTS, name));

// ---------- helpers -------------------------------------------------------

const CONTENT_WIDTH_DXA = 9026; // A4, 1" margins
const FULL_IMG_W = 600; // px

function imgDims(name, targetW) {
  // dimensions are hardcoded from the actual generated PNGs (see build log)
  const sizes = {
    "architecture.png": [1879, 1277],
    "dashboard.png": [1280, 900],
    "create_root_ca.png": [1280, 900],
    "create_intermediate_ca.png": [1280, 900],
    "issue_leaf.png": [1280, 1034],
    "cert_detail.png": [1280, 1106],
    "crl_view.png": [1280, 973],
    "root_ca_detail.png": [1280, 900],
    "cli/step1_init.png": [817, 508],
    "cli/step2_root_ca.png": [811, 580],
    "cli/step3_intermediate_ca.png": [817, 355],
    "cli/step4_leaf_cert.png": [820, 526],
    "cli/step5_verify.png": [811, 579],
    "cli/step6_revoke_crl.png": [823, 289],
    "cli/step7_validate_csr_crl.png": [793, 577],
    "reset_confirm.png": [1280, 900],
  };
  const [w, h] = sizes[name];
  return { width: targetW, height: Math.round((h / w) * targetW) };
}

function h1(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });
}
function h2(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
}
function h3(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
}
function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 160 },
    children: [new TextRun({ text, ...opts })],
  });
}
function bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 60 },
    children: [new TextRun(text)],
  });
}
function bulletBold(boldText, rest) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 60 },
    children: [new TextRun({ text: boldText, bold: true }), new TextRun(rest)],
  });
}
function numbered(text) {
  return new Paragraph({
    numbering: { reference: "numbers", level: 0 },
    spacing: { after: 60 },
    children: [new TextRun(text)],
  });
}

function codeBlock(lines) {
  // each line as its own shaded monospace paragraph, grouped visually
  return lines.map((line, i) =>
    new Paragraph({
      shading: { fill: "1E2430", type: ShadingType.CLEAR },
      spacing: { before: i === 0 ? 120 : 0, after: i === lines.length - 1 ? 200 : 0, line: 264 },
      children: [new TextRun({ text: line || " ", font: "Consolas", size: 18, color: "D7E6D9" })],
    })
  );
}

function caption(text) {
  return new Paragraph({
    spacing: { before: 80, after: 240 },
    children: [new TextRun({ text, italics: true, size: 19, color: "595959" })],
  });
}

function centerImage(name, targetW = FULL_IMG_W) {
  const dims = imgDims(name, targetW);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 40 },
    children: [
      new ImageRun({
        type: "png",
        data: img(name),
        transformation: { width: dims.width, height: dims.height },
        altText: { title: name, description: name, name },
      }),
    ],
  });
}

function infoTable(rows) {
  const colW = [3200, CONTENT_WIDTH_DXA - 3200];
  const border = { style: BorderStyle.SINGLE, size: 2, color: "D0D5DD" };
  const borders = { top: border, bottom: border, left: border, right: border };
  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: colW,
    rows: rows.map(([k, v], idx) =>
      new TableRow({
        children: [
          new TableCell({
            borders,
            width: { size: colW[0], type: WidthType.DXA },
            shading: { fill: idx === 0 ? "2B3445" : "EEF1F6", type: ShadingType.CLEAR },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: k, bold: true, color: idx === 0 ? "FFFFFF" : "1F2937" })] })],
          }),
          new TableCell({
            borders,
            width: { size: colW[1], type: WidthType.DXA },
            shading: { fill: idx === 0 ? "2B3445" : "FFFFFF", type: ShadingType.CLEAR },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: v, color: idx === 0 ? "FFFFFF" : "1F2937" })] })],
          }),
        ],
      })
    ),
  });
}

function compareTable(header, rowsData) {
  const n = header.length;
  const colW = Math.floor(CONTENT_WIDTH_DXA / n);
  const widths = Array(n).fill(colW);
  widths[n - 1] = CONTENT_WIDTH_DXA - colW * (n - 1);
  const border = { style: BorderStyle.SINGLE, size: 2, color: "D0D5DD" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const headerRow = new TableRow({
    children: header.map((text, i) =>
      new TableCell({
        borders,
        width: { size: widths[i], type: WidthType.DXA },
        shading: { fill: "2B3445", type: ShadingType.CLEAR },
        margins: { top: 70, bottom: 70, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 19 })] })],
      })
    ),
  });
  const bodyRows = rowsData.map((row) =>
    new TableRow({
      children: row.map((text, i) =>
        new TableCell({
          borders,
          width: { size: widths[i], type: WidthType.DXA },
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          children: [new Paragraph({ children: [new TextRun({ text, size: 19 })] })],
        })
      ),
    })
  );
  return new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: widths,
    rows: [headerRow, ...bodyRows],
  });
}

function rule() {
  return new Paragraph({
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "B8893E", space: 1 } },
    spacing: { after: 200 },
  });
}

// ---------- document content ----------------------------------------------

const children = [];

// ===== COVER PAGE =====
children.push(
  new Paragraph({ spacing: { before: 200, after: 0 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Université Abdelmalek Essaâdi", size: 26 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Faculté des Sciences et Techniques — Tanger", size: 24, color: "595959" })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [new TextRun({ text: "Master : MMSD", size: 24, color: "595959" })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 800, after: 200 },
    children: [new TextRun({ text: "Projet de demi-module — Cryptographie et Blockchain", size: 22, color: "B8893E", bold: true })] }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 800 },
    children: [new TextRun({
      text: "Mise en place d'une Infrastructure à Clés Publiques (PKI) à Trois Niveaux",
      bold: true, size: 40,
    })],
  }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1000, after: 80 },
    children: [new TextRun({ text: "Réalisé par : ", bold: true, size: 24 }),
                new TextRun({ text: "[Nom de l'étudiant]", size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: "Professeur : ", bold: true, size: 24 }),
                new TextRun({ text: "Mme Nihad LECHHAB OUADRASSI", size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: "Sous la supervision de : ", bold: true, size: 24 }),
                new TextRun({ text: "M. Abdellah AZMANI", size: 24 })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1400 },
    children: [new TextRun({ text: "Année universitaire 2025 / 2026", size: 22, color: "595959" })] }),
  new Paragraph({ children: [new PageBreak()] }),
);

// ===== TABLE OF CONTENTS =====
children.push(
  h1("Table des matières"),
  new TableOfContents("Table des matières", { hyperlink: true, headingStyleRange: "1-3" }),
  new Paragraph({ children: [new PageBreak()] }),
);

// ===== 1. INTRODUCTION =====
children.push(
  h1("1. Introduction"),
  p("Une Infrastructure à Clés Publiques (PKI) est un système qui permet de sécuriser les communications numériques en garantissant l'authenticité, la confidentialité et l'intégrité des échanges grâce à l'usage de certificats numériques conformes au standard X.509."),
  p("Ce projet met en œuvre une PKI à trois niveaux, organisée en hiérarchie de confiance :"),
  bulletBold("Root CA : ", "autorité racine, auto-signée, qui constitue le point d'ancrage de toute la chaîne de confiance. Elle ne signe qu'une seule chose : le certificat de l'Intermediate CA, puis reste hors-ligne."),
  bulletBold("Intermediate CA : ", "autorité intermédiaire, signée par la Root CA, qui signe au quotidien les certificats finaux. Elle protège ainsi la clé de la Root CA d'une exposition inutile."),
  bulletBold("Leaf Certificates : ", "certificats finaux (serveurs ou clients), signés par l'Intermediate CA, utilisés pour authentifier une machine ou un utilisateur."),
  p("L'ensemble du projet repose sur OpenSSL en ligne de commande, complété par une interface web développée avec Flask pour simplifier la gestion quotidienne de la PKI (création des autorités, émission de certificats, révocation, consultation de la CRL)."),
);

// ===== 2. ARCHITECTURE =====
children.push(
  h1("2. Architecture de la PKI"),
  p("La hiérarchie à trois niveaux suit le schéma ci-dessous. Chaque flèche représente une opération de signature : l'autorité de niveau supérieur signe le certificat de l'entité de niveau inférieur."),
  centerImage("architecture.png", 560),
  caption("Figure 1 — Hiérarchie de confiance Root CA → Intermediate CA → Leaf Certificates."),

  h2("2.1 Rôle de chaque niveau"),
  bulletBold("Root CA (niveau 1) : ", "autorité racine auto-signée. Sa clé privée est la plus critique de toute la PKI : elle n'est utilisée qu'une seule fois en fonctionnement normal (pour signer l'Intermediate CA), puis devrait être stockée hors-ligne."),
  bulletBold("Intermediate CA (niveau 2) : ", "autorité opérationnelle. C'est elle qui signe tous les certificats finaux et qui publie la liste de révocation (CRL). Son certificat porte l'extension basicConstraints CA:TRUE avec pathlen:0, ce qui lui interdit de déléguer à son tour la fonction de CA."),
  bulletBold("Leaf Certificates (niveau 3) : ", "certificats finaux, avec basicConstraints CA:FALSE — ils ne peuvent signer aucun autre certificat. Deux profils sont supportés : serveur (avec extension Subject Alternative Name, pour TLS) et client (authentification mutuelle)."),

  h2("2.2 Organisation des répertoires"),
  p("Chaque autorité dispose de sa propre arborescence, inspirée de la structure standard utilisée par la commande openssl ca :"),
  ...codeBlock([
    "pki-data/",
    "  root-ca/",
    "    certs/        -> certificat auto-signe de la Root CA",
    "    private/      -> cle privee root.key.pem (chmod 400)",
    "    newcerts/     -> copie de chaque certificat signe (un fichier par numero de serie)",
    "    crl/          -> liste de revocation de la Root CA",
    "    index.txt     -> base de donnees des certificats emis (statut V/R, serie, sujet)",
    "    serial        -> prochain numero de serie a utiliser",
    "  intermediate-ca/",
    "    (meme structure que root-ca/)",
    "  leaf-certs/",
    "    certs/ private/ csr/  -> certificats, cles et CSR des entites finales",
  ]),
  p("Cette organisation correspond exactement à ce qu'attendent les fichiers de configuration openssl.cnf (champs dir, certs, private_key, database, serial)."),
);

// ===== 3. JUSTIFICATION DES CHOIX =====
children.push(
  h1("3. Justification des choix techniques"),

  h2("3.1 Algorithmes et tailles de clés"),
  p("Le tableau suivant résume les paramètres cryptographiques retenus pour chaque niveau, et leur justification."),
  compareTable(
    ["Niveau", "Clé", "Hash", "Validité", "Justification"],
    [
      ["Root CA", "RSA 4096", "SHA-256", "10 ans", "Clé la plus critique : taille maximale recommandee, longue duree car rarement renouvelee."],
      ["Intermediate CA", "RSA 4096", "SHA-256", "5 ans", "Signe quotidiennement des certificats : meme robustesse que la racine, renouvellement plus frequent."],
      ["Leaf (serveur/client)", "RSA 2048", "SHA-256", "1 an", "Suffisant pour un certificat de courte duree de vie ; limite le cout de calcul lors du TLS handshake."],
    ]
  ),
  p(""),
  p("SHA-256 est utilisé pour toutes les signatures : SHA-1 est aujourd'hui considéré comme cryptographiquement faible et n'est plus accepté par les navigateurs modernes."),

  h2("3.2 Chiffrement des clés privées des CA"),
  p("Les clés privées de la Root CA et de l'Intermediate CA sont chiffrées avec AES-256 (option -aes256 d'OpenSSL) et protégées par une passphrase. Sans cette protection, le vol du fichier .key.pem suffirait à compromettre toute la chaîne de confiance. Les clés des certificats finaux (leaf) ne sont volontairement pas chiffrées par défaut, afin qu'un serveur puisse démarrer un service TLS sans intervention humaine — un compromis classique en production, à condition de restreindre l'accès au fichier par permissions système."),

  h2("3.3 Permissions et stockage des clés"),
  bullet("Les répertoires private/ sont positionnés en mode 700 (lecture/écriture/exécution pour le seul propriétaire)."),
  bullet("Les fichiers de clé privée (.key.pem) sont positionnés en mode 400 (lecture seule par le propriétaire) immédiatement après leur création."),
  bullet("Les certificats publics (.cert.pem) sont en mode 444 (lecture seule pour tous), puisqu'ils sont destinés à être partagés."),

  h2("3.4 Politique de signature (policy_strict / policy_loose)"),
  p("Le fichier root-ca.cnf utilise une politique stricte (policy_strict) qui impose que le pays et l'organisation du certificat signé correspondent exactement à ceux de la Root CA — cela évite qu'une autorité usurpe une autre organisation. L'Intermediate CA, qui signe des certificats pour des entités variées (serveurs, clients), utilise une politique plus souple (policy_loose) où seul le Common Name est obligatoire."),

  h2("3.5 Extensions X.509 et basicConstraints"),
  p("La contrainte basicConstraints distingue les trois niveaux : CA:TRUE sans restriction pour la Root CA, CA:TRUE avec pathlen:0 pour l'Intermediate CA (qui ne peut donc pas déléguer à une autre CA), et CA:FALSE pour les certificats finaux. L'extension keyUsage est marquée critical afin que tout logiciel de vérification refuse d'utiliser le certificat hors de son usage prévu (un certificat serveur ne peut pas signer d'autres certificats, par exemple)."),
);

// ===== 4. COMMANDES UTILISEES =====
children.push(
  h1("4. Mise en œuvre — commandes utilisées"),
  p("Cette section documente, étape par étape, les commandes OpenSSL réellement exécutées par les scripts du projet (dossier scripts/). Chaque script peut être exécuté indépendamment depuis le répertoire pki-data/."),

  h2("4.1 Initialisation de l'arborescence — 01_init_pki.sh"),
  ...codeBlock([
    "mkdir -p root-ca/{certs,crl,newcerts,private,csr}",
    "chmod 700 root-ca/private",
    "touch root-ca/index.txt",
    "echo 1000 > root-ca/serial",
    "echo 1000 > root-ca/crlnumber",
    "# (structure identique pour intermediate-ca/ et leaf-certs/)",
  ]),
  centerImage("cli/step1_init.png", 480),
  caption("Figure 2 — Exécution réelle : l'arborescence complète est créée en une seule commande."),

  h2("4.2 Création de la Root CA — 02_create_root_ca.sh"),
  ...codeBlock([
    "openssl genrsa -aes256 -out root-ca/private/root.key.pem 4096",
    "chmod 400 root-ca/private/root.key.pem",
    "",
    "openssl req -config ../config/root-ca.cnf \\",
    "  -key root-ca/private/root.key.pem \\",
    "  -new -x509 -days 3650 -sha256 -extensions v3_ca \\",
    "  -out root-ca/certs/root.cert.pem \\",
    "  -subj \"/C=MA/O=MyOrg PKI Project/OU=Root Certificate Authority/CN=MyOrg Root CA\"",
  ]),
  centerImage("cli/step2_root_ca.png", 480),
  caption("Figure 3 — Exécution réelle : la Root CA auto-signée est créée (RSA 4096, validité 10 ans)."),

  h2("4.3 Création de l'Intermediate CA — 03_create_intermediate_ca.sh"),
  ...codeBlock([
    "openssl genrsa -aes256 -out intermediate-ca/private/intermediate.key.pem 4096",
    "",
    "openssl req -config ../config/intermediate-ca.cnf -new -sha256 \\",
    "  -key intermediate-ca/private/intermediate.key.pem \\",
    "  -out intermediate-ca/csr/intermediate.csr.pem \\",
    "  -subj \"/C=MA/O=MyOrg PKI Project/OU=Intermediate Certificate Authority/CN=MyOrg Intermediate CA\"",
    "",
    "openssl ca -config ../config/root-ca.cnf -extensions v3_intermediate_ca \\",
    "  -days 1825 -notext -md sha256 -batch \\",
    "  -in intermediate-ca/csr/intermediate.csr.pem \\",
    "  -out intermediate-ca/certs/intermediate.cert.pem",
    "",
    "cat intermediate-ca/certs/intermediate.cert.pem root-ca/certs/root.cert.pem \\",
    "  > intermediate-ca/certs/ca-chain.cert.pem",
  ]),
  centerImage("cli/step3_intermediate_ca.png", 480),
  caption("Figure 4 — Exécution réelle : extension CA:TRUE pathlen:0, puis chaîne construite et vérifiée (OK)."),

  h2("4.4 Émission d'un certificat final — 04_issue_leaf_cert.sh"),
  p("Usage : ./04_issue_leaf_cert.sh <server|client> <common_name> [SAN]"),
  ...codeBlock([
    "openssl genrsa -out leaf-certs/private/<nom>.key.pem 2048",
    "",
    "openssl req -config ../config/intermediate-ca.cnf -new -sha256 \\",
    "  -key leaf-certs/private/<nom>.key.pem \\",
    "  -out leaf-certs/csr/<nom>.csr.pem \\",
    "  -subj \"/C=MA/O=MyOrg PKI Project/OU=Servers/CN=<nom>\"",
    "",
    "# extensions (basicConstraints, keyUsage, SAN) ecrites dans un fichier",
    "# temporaire, puis passees via -extfile pour eviter toute ambiguite :",
    "openssl ca -config ../config/intermediate-ca.cnf \\",
    "  -extfile <extensions>.cnf -days 365 -notext -md sha256 -batch \\",
    "  -in leaf-certs/csr/<nom>.csr.pem \\",
    "  -out leaf-certs/certs/<nom>.cert.pem",
  ]),
  centerImage("cli/step4_leaf_cert.png", 480),
  caption("Figure 5 — Exécution réelle : certificat serveur émis (CA:FALSE, SAN, validité 365 jours, chaîne OK)."),

  h2("4.5 Vérification de la chaîne de confiance — 06_verify_and_show.sh"),
  ...codeBlock([
    "openssl verify -CAfile intermediate-ca/certs/ca-chain.cert.pem \\",
    "  leaf-certs/certs/<nom>.cert.pem",
    "",
    "openssl x509 -in leaf-certs/certs/<nom>.cert.pem -text -noout",
  ]),
  centerImage("cli/step5_verify.png", 480),
  caption("Figure 6 — Exécution réelle : openssl verify renvoie OK, puis le certificat est décodé en clair."),

  h2("4.6 Révocation et gestion de la CRL — 05_revoke_and_crl.sh"),
  ...codeBlock([
    "openssl ca -config ../config/intermediate-ca.cnf -revoke <certificat>",
    "",
    "openssl ca -config ../config/intermediate-ca.cnf -gencrl \\",
    "  -out intermediate-ca/crl/intermediate.crl.pem",
    "",
    "# Verification avec controle de revocation :",
    "openssl verify -crl_check \\",
    "  -CAfile intermediate-ca/certs/ca-chain-with-crl.cert.pem \\",
    "  leaf-certs/certs/<nom>.cert.pem",
    "# -> error 23 at 0 depth lookup: certificate revoked",
  ]),
  centerImage("cli/step6_revoke_crl.png", 480),
  caption("Figure 7 — Exécution réelle : après révocation, la vérification échoue avec l'erreur attendue (certificate revoked)."),

  h2("4.7 Validation explicite des CSR et de la CRL — 07_validate_csr_and_crl.sh"),
  p("Les sections précédentes utilisent les CSR et la CRL (signature, révocation), ce qui prouve indirectement leur validité. Pour répondre explicitement à l'exigence du sujet (« Implémenter la gestion des demandes de signature (CSR) et la révocation des certificats (CRL) »), un script dédié valide directement ces deux artefacts, indépendamment de toute autre opération :"),
  ...codeBlock([
    "# 1. Integrite de la CSR : verifie que l'auto-signature de la requete",
    "#    correspond a la cle publique qu'elle contient (la CSR n'a pas ete",
    "#    alteree entre sa creation et sa signature par la CA)",
    "openssl req -in <csr> -noout -verify",
    "# -> Certificate request self-signature verify OK",
    "",
    "# 2. Contenu decode de la CSR (Subject, cle publique demandee)",
    "openssl req -in <csr> -noout -text",
    "",
    "# 3. Validite de la CRL : format, emetteur, dates de validite,",
    "#    nombre de certificats revoques repertories",
    "openssl crl -in <crl> -noout -text",
  ]),
  p("Ce script (scripts/07_validate_csr_and_crl.sh) a été exécuté à la fois sur la CSR de l'Intermediate CA et sur celle d'un certificat final, avant et après révocation. Dans les deux cas, l'auto-signature de la CSR est confirmée valide (« self-signature verify OK »), et la CRL générée est correctement formée : émetteur cohérent (Intermediate CA), dates de validité logiques (Last Update / Next Update), et nombre de certificats révoqués répertoriés exact."),
  centerImage("cli/step7_validate_csr_crl.png", 420),
  caption("Figure 8 — Exécution réelle : auto-signature de la CSR confirmée OK, puis CRL décodée (1 certificat révoqué listé)."),
);

// ===== 5. INTERFACE WEB =====
children.push(
  h1("5. Interface web (Flask)"),
  p("Une interface web a été développée avec Flask pour simplifier la gestion quotidienne de la PKI. Elle ne réimplémente pas la cryptographie : chaque action déclenche exactement les mêmes commandes OpenSSL que celles documentées en section 4, via des appels subprocess (module pki_manager.py). Les commandes réellement exécutées sont affichées à l'écran après chaque action, dans un souci de transparence pédagogique."),

  h2("5.1 Installation et déploiement"),
  p("L'interface ne nécessite aucune dépendance lourde : Python 3 et le paquet Flask suffisent. Sur une machine Linux (Ubuntu recommandé, conformément aux outils du projet) :"),
  ...codeBlock([
    "cd webapp",
    "pip install flask --break-system-packages   # si l'installation systeme est protegee",
    "python3 app.py",
  ]),
  p("Le serveur de développement démarre alors sur le port 5000 et affiche les adresses sur lesquelles il écoute :"),
  ...codeBlock([
    " * Running on http://127.0.0.1:5000",
    " * Running on http://<adresse-ip-de-la-machine>:5000",
  ]),
  p("Il suffit ensuite d'ouvrir un navigateur à l'adresse indiquée. Aucune base de données externe n'est nécessaire : toutes les données (clés, certificats, CRL) sont stockées sous forme de fichiers dans un répertoire pki-data/, créé automatiquement au premier lancement à côté du dossier webapp/, selon l'arborescence décrite en section 2.2."),
  p("Si l'application doit être consultée depuis une autre machine que celle qui exécute le serveur (par exemple un poste Windows pendant que Flask tourne dans une machine virtuelle Linux), Flask écoute par défaut sur toutes les interfaces réseau (0.0.0.0) : il suffit de remplacer 127.0.0.1 par l'adresse IP réseau de la machine hôte, affichée dans la même sortie de démarrage."),
  p("Le serveur intégré de Flask (debug=True) est un serveur de développement, suffisant dans le cadre de ce projet pédagogique, mais à ne pas exposer tel quel sur Internet en production."),

  h2("5.2 Principe de fonctionnement"),
  p("L'interface suit volontairement la même progression que la hiérarchie de confiance elle-même : on ne peut pas émettre de certificat avant d'avoir créé l'Intermediate CA, qui elle-même nécessite que la Root CA existe déjà. Cette contrainte est visible directement dans la barre latérale (« Chaîne de confiance »), qui affiche un badge actif (doré) ou inactif (gris) pour chacun des trois niveaux, et qui sert aussi de menu de navigation."),
  p("Le parcours typique d'utilisation est le suivant :"),
  numbered("Créer la Root CA (formulaire dédié, une seule passphrase)."),
  numbered("Créer l'Intermediate CA (formulaire dédié, deux passphrases : celle de la Root CA pour signer, et une nouvelle pour l'Intermediate CA elle-même)."),
  numbered("Émettre un ou plusieurs certificats finaux (serveur ou client), en fournissant la passphrase de l'Intermediate CA."),
  numbered("Consulter le détail d'un certificat : la page exécute en direct openssl verify pour valider la chaîne jusqu'à la Root CA, et openssl x509 -text pour en afficher le contenu décodé."),
  numbered("Révoquer un certificat si nécessaire : la CRL de l'Intermediate CA est alors régénérée automatiquement, et toute vérification ultérieure avec contrôle de révocation rejette le certificat révoqué."),
  p("À chaque étape, le formulaire ne demande que les informations strictement nécessaires à la commande OpenSSL sous-jacente (cf. section 4) ; les valeurs courantes (organisation, pays, durée de validité) sont pré-remplies avec des valeurs par défaut cohérentes, modifiables si besoin. Après chaque action, un encart affiche la ou les commandes OpenSSL exécutées dans une fenêtre de type terminal, ainsi que leur résultat — l'utilisateur voit donc exactement ce qui se passe « sous le capot », ce qui distingue cette interface d'un simple formulaire CRUD opaque."),

  h2("5.3 Tableau de bord"),
  p("La page d'accueil affiche l'état des deux autorités (créées ou non) ainsi que la liste des certificats finaux émis, avec leur statut (valide ou révoqué) et leur date d'expiration."),
  centerImage("dashboard.png", 560),
  caption("Figure 9 — Tableau de bord : statut des CA et liste des certificats émis."),

  h2("5.4 Création des autorités"),
  p("Deux formulaires dédiés permettent de créer la Root CA puis l'Intermediate CA, en demandant la (ou les) passphrase(s) nécessaire(s). La création de l'Intermediate CA est bloquée tant que la Root CA n'existe pas, ce qui reflète la dépendance hiérarchique de la PKI."),
  centerImage("create_root_ca.png", 560),
  caption("Figure 10 — Formulaire de création de la Root CA."),
  centerImage("create_intermediate_ca.png", 560),
  caption("Figure 11 — Formulaire de création de l'Intermediate CA, avec les deux passphrases requises (Root + Intermediate)."),

  h2("5.5 Émission d'un certificat"),
  p("Le formulaire d'émission permet de choisir le type de certificat (serveur ou client), de renseigner le Common Name, et — pour un certificat serveur — le Subject Alternative Name. La passphrase de l'Intermediate CA est demandée pour autoriser la signature."),
  centerImage("issue_leaf.png", 560),
  caption("Figure 12 — Émission d'un certificat final (serveur ou client)."),

  h2("5.6 Détail et vérification d'un certificat"),
  p("La page de détail d'un certificat exécute en direct la vérification de chaîne (openssl verify) et affiche le résultat ainsi que le contenu décodé du certificat (openssl x509 -text). Un fil d'Ariane visuel rappelle la chaîne de confiance complète, de la Root CA jusqu'au certificat consulté."),
  centerImage("cert_detail.png", 560),
  caption("Figure 13 — Détail d'un certificat : chaîne de confiance, commande de vérification, résultat, et contenu X.509 décodé."),

  h2("5.7 Gestion de la liste de révocation (CRL)"),
  p("Cette page affiche le contenu actuel de la CRL de l'Intermediate CA et permet de la régénérer après une révocation."),
  centerImage("crl_view.png", 560),
  caption("Figure 14 — Liste de révocation (CRL) après révocation d'un certificat."),

  h2("5.8 Réinitialisation de la PKI"),
  p("Une dernière fonctionnalité, accessible depuis un lien dédié dans la barre latérale, permet de réinitialiser entièrement la PKI : suppression de la Root CA, de l'Intermediate CA, de tous les certificats finaux et de la CRL. Cette opération est volontairement irréversible et protégée par une confirmation explicite (l'utilisateur doit taper le mot RESET), pour éviter toute suppression accidentelle — typiquement utile pour repartir sur un scénario de démonstration propre sans avoir à manipuler le système de fichiers en ligne de commande."),
  centerImage("reset_confirm.png", 560),
  caption("Figure 15 — Page de confirmation avant réinitialisation complète de la PKI."),
);

// ===== 6. EXEMPLE DE CERTIFICAT =====
children.push(
  h1("6. Exemple de certificat généré"),
  p("Extrait du certificat final www.monsite.local, signé par l'Intermediate CA, tel qu'affiché par openssl x509 -text -noout :"),
  ...codeBlock([
    "Certificate:",
    "    Data:",
    "        Version: 3 (0x2)",
    "        Serial Number: 4096 (0x1000)",
    "        Signature Algorithm: sha256WithRSAEncryption",
    "        Issuer: C = MA, O = MyOrg PKI Project,",
    "                OU = Intermediate Certificate Authority, CN = MyOrg Intermediate CA",
    "        Validity",
    "            Not Before: Jun 25 10:20:52 2026 GMT",
    "            Not After : Jun 25 10:20:52 2027 GMT",
    "        Subject: C = MA, O = MyOrg PKI Project, OU = Servers, CN = www.monsite.local",
    "        X509v3 extensions:",
    "            X509v3 Basic Constraints: CA:FALSE",
    "            X509v3 Key Usage: critical",
    "                Digital Signature, Key Encipherment",
    "            X509v3 Extended Key Usage: TLS Web Server Authentication",
    "            X509v3 Subject Alternative Name:",
    "                DNS:www.monsite.local, DNS:monsite.local",
  ]),
  p("On observe que l'émetteur (Issuer) correspond exactement au sujet (Subject) du certificat de l'Intermediate CA, ce qui matérialise le lien de signature de la chaîne de confiance."),
);

// ===== 7. SECURITE =====
children.push(
  h1("7. Sécurité des clés privées et bonnes pratiques"),
  bulletBold("Mots de passe forts et uniques : ", "chaque CA (Root, Intermediate) utilise une passphrase distincte, jamais réutilisée."),
  bulletBold("Permissions restrictives : ", "chmod 700 sur les répertoires private/, chmod 400 sur les fichiers de clé privée."),
  bulletBold("Isolation de la Root CA : ", "dans un contexte de production, la clé de la Root CA devrait être stockée hors-ligne (machine déconnectée, support chiffré) et non sur le serveur exécutant l'Intermediate CA."),
  bulletBold("Passphrase non visible dans la liste des processus : ", "le module pki_manager.py transmet les passphrases via une variable d'environnement dédiée au sous-processus (-passin/-passout env:VAR) plutôt qu'en argument brut sur la ligne de commande, ce qui évite leur exposition dans la sortie de la commande ps."),
  bulletBold("Aucune clé privée dans le dépôt Git : ", "le fichier .gitignore du projet exclut explicitement pki-data/**/private/ et tout fichier *.key.pem."),
  bulletBold("Révocation systématique : ", "tout certificat suspecté compromis doit être révoqué immédiatement et la CRL republiée."),
);

// ===== 8. LIMITES =====
children.push(
  h1("8. Limites et améliorations possibles"),
  p("Le sujet du projet invite explicitement chaque étudiant à proposer des améliorations. Pistes identifiées pour ce projet :"),
  bullet("Publier la CRL via un point de distribution HTTP (CRL Distribution Point) plutôt que par consultation manuelle."),
  bullet("Ajouter le support OCSP (Online Certificate Status Protocol) pour une vérification de révocation en temps réel."),
  bullet("Ajouter une authentification (login) à l'interface web avant tout déploiement en dehors d'un contexte pédagogique."),
  bullet("Automatiser des tests de validité (durée, taille de clé minimale, présence des extensions critiques) via un script de contrôle qualité."),
  bullet("Supporter ECDSA en complément de RSA, pour des clés plus légères à validité équivalente."),
);

// ===== 9. CONCLUSION =====
children.push(
  h1("9. Conclusion"),
  p("Ce projet a permis de mettre en œuvre une infrastructure à clés publiques complète et fonctionnelle, à trois niveaux, en s'appuyant sur les fondamentaux du TP réalisé en classe (PKI à deux niveaux) puis en les étendant : ajout d'un niveau d'autorité intermédiaire, gestion fine des extensions X.509 selon le type de certificat, et surtout une interface web qui rend la gestion de la PKI accessible sans connaissance approfondie de la ligne de commande, tout en restant totalement transparente sur les opérations OpenSSL exécutées en arrière-plan."),
  p("L'ensemble des scripts, fichiers de configuration et du code de l'interface web sont disponibles dans le code source du projet (voir Annexe)."),
);

// ===== 10. ANNEXE =====
children.push(
  h1("10. Annexe"),
  h2("10.1 Structure complète du projet"),
  ...codeBlock([
    "pki-three-level/",
    "  config/",
    "    root-ca.cnf            -> configuration OpenSSL de la Root CA",
    "    intermediate-ca.cnf    -> configuration OpenSSL de l'Intermediate CA",
    "  scripts/",
    "    01_init_pki.sh",
    "    02_create_root_ca.sh",
    "    03_create_intermediate_ca.sh",
    "    04_issue_leaf_cert.sh",
    "    05_revoke_and_crl.sh",
    "    06_verify_and_show.sh",
    "  webapp/",
    "    app.py                 -> routes Flask",
    "    pki_manager.py         -> appels OpenSSL (subprocess)",
    "    templates/             -> pages HTML (Jinja2)",
    "    static/style.css       -> habillage visuel de la console",
    "  docs/                    -> ce rapport et les captures d'ecran",
    "  README.md                -> guide de demarrage rapide",
  ]),
  h2("10.2 Code source"),
  new Paragraph({
    spacing: { after: 160 },
    children: [
      new TextRun("Le code source complet du projet est disponible sur GitHub à l'adresse : "),
      new ExternalHyperlink({
        children: [new TextRun({ text: "[lien GitHub à compléter]", style: "Hyperlink" })],
        link: "https://github.com/",
      }),
    ],
  }),
);

// ---------- assemble document ----------------------------------------------

const doc = new Document({
  creator: "Projet PKI MMSD",
  title: "Mise en place d'une Infrastructure à Clés Publiques (PKI) à Trois Niveaux",
  styles: {
    default: { document: { run: { font: "Calibri", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 30, bold: true, font: "Calibri", color: "1F2937" },
        paragraph: { spacing: { before: 360, after: 200 }, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "B8893E", space: 4 } } } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 25, bold: true, font: "Calibri", color: "2B3445" },
        paragraph: { spacing: { before: 260, after: 140 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 22, bold: true, italics: true, font: "Calibri", color: "2B3445" },
        paragraph: { spacing: { before: 180, after: 100 }, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: "bullets",
        levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: "numbers",
        levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 }, // A4
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
      },
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({ text: "PKI à trois niveaux — Projet MMSD", size: 16, color: "9CA3AF" }),
            new TextRun({ text: "\tCryptographie et Blockchain", size: 16, color: "9CA3AF" }),
          ],
        })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Page ", size: 16, color: "9CA3AF" }),
                      new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "9CA3AF" })],
        })],
      }),
    },
    children,
  }],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(path.join(__dirname, "..", "Rapport_PKI_3_niveaux.docx"), buffer);
  console.log("docx written");
});
