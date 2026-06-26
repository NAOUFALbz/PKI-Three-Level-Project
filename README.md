# PKI à trois niveaux — Root CA / Intermediate CA / Leaf Certificates

Projet de demi-module *Cryptographie et Blockchain* — Master MMSD.
Implémentation d'une Infrastructure à Clés Publiques (PKI) à trois niveaux avec OpenSSL,
accompagnée d'une interface web Flask pour la gestion simplifiée.

> 📌 **Code source applicatif principal (interface Flask) : `webapp/app.py`**
> (logique métier dans `webapp/pki_manager.py`, pages dans `webapp/templates/`).
> C'est le livrable demandé par le sujet ; voir Option 2 ci-dessous pour le lancer.

Le rapport technique complet (architecture, justification des choix, captures d'écran)
se trouve dans **`Rapport_PKI_3_niveaux.docx`**.

## Structure du projet

```
config/            Fichiers de configuration OpenSSL (root-ca.cnf, intermediate-ca.cnf)
scripts/           Scripts bash : une commande = une etape, du niveau 1 au niveau 3
webapp/            Interface web Flask (app.py, pki_manager.py, templates/, static/)
docs/              Rapport technique, captures d'ecran, schema d'architecture
```

## Option 1 — Utilisation en ligne de commande (scripts bash)

```bash
mkdir pki-data && cd pki-data

../scripts/01_init_pki.sh                                   # arborescence
../scripts/02_create_root_ca.sh                              # Root CA (demande une passphrase)
../scripts/03_create_intermediate_ca.sh                       # Intermediate CA (demande 2 passphrases)
../scripts/04_issue_leaf_cert.sh server www.monsite.local     # certificat serveur
../scripts/04_issue_leaf_cert.sh client client1.local         # certificat client
../scripts/06_verify_and_show.sh leaf-certs/certs/www.monsite.local.cert.pem
../scripts/05_revoke_and_crl.sh leaf-certs/certs/www.monsite.local.cert.pem
```

Chaque script affiche les commandes OpenSSL qu'il exécute — voir aussi la section 4
du rapport pour le détail commenté de chacune.

## Option 2 — Interface web Flask

```bash
cd webapp
pip install flask --break-system-packages   # si necessaire
python3 app.py
```

Puis ouvrir `http://localhost:5000`. La console permet de :

- créer la Root CA puis l'Intermediate CA (formulaires dédiés) ;
- émettre des certificats serveur (avec SAN) ou client ;
- consulter le détail d'un certificat et vérifier sa chaîne de confiance ;
- révoquer un certificat et régénérer la CRL.

L'interface n'utilise aucune cryptographie « maison » : chaque action appelle les mêmes
commandes OpenSSL que celles des scripts (voir `webapp/pki_manager.py`), et les affiche
à l'écran après exécution.

⚠️ Le serveur Flask intégré (`debug=True`) est un serveur de développement, à ne pas
exposer tel quel sur Internet.

## Sécurité — points d'attention

- Les clés privées des CA sont chiffrées (AES-256) et protégées par passphrase.
- Les répertoires `private/` sont en mode `700`, les fichiers `.key.pem` en mode `400`.
- **Ne jamais committer de clé privée ni de mot de passe** : voir `.gitignore`.
- En production, la clé de la Root CA devrait être conservée hors-ligne.

## Démonstration rapide (scénario complet)

1. Créer la Root CA puis l'Intermediate CA.
2. Émettre un certificat serveur `www.monsite.local` et un certificat client `client1.local`.
3. Vérifier la chaîne de confiance des deux certificats (doit afficher `OK`).
4. Révoquer `client1.local`, régénérer la CRL, puis re-vérifier (doit afficher `certificate revoked`).

Ce scénario est celui illustré par les captures d'écran du rapport technique.
