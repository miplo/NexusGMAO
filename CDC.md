# CAHIER DES CHARGES FONCTIONNEL & TECHNIQUE
## Projet : **NexusGMAO** — Solution Open Source & Souveraine de Gestion de Maintenance Assistee par Ordinateur

- **Licence :** GNU Affero General Public License v3.0 (AGPL-3.0)
- **Maitre d'ouvrage :** Collectivite / Entreprise — Regie Technique / Ateliers / Maintenance
- **Maitre d'œuvre :** Direction des Systemes d'Information (DSI) / Developpement interne
- **Stack cible :** Tauri v2, Rust (edition 2021+), React 19, TypeScript strict, Tailwind CSS v4, i18next (FR par defaut / EN)

---

## 1. CONTEXTE, POSITIONNEMENT & OBJECTIFS

### 1.1 Perimetre & Articulation avec NexusPatrimoine
**NexusGMAO** pilote l'exploitation quotidienne de la maintenance corrective et preventive sur le **temps court** : reception des demandes d'intervention, planification des equipes par corps d'etat, gammes preventives, gestion des stocks de pieces detachees et tracabilite terrain par QR code.
- **Autonome ou couple :** Utilisable seul (avec son propre referentiel d'equipements) ou synchronise via l'identifiant unique `asset_uuid` avec **NexusPatrimoine** (import des sites/batiments/equipements et remontee automatique des couts main-d'œuvre + pieces par equipement et par batiment).

### 1.2 Objectifs strategiques
1. **Fluidifier le cycle Demande d'Intervention (DI) → Ordre de Travaux (OT) :** Offrir un guichet unique tracable entre les services demandeurs, l'encadrement technique et les techniciens d'execution.
2. **Basculer du curatif subi au preventif pilote :** Automatiser le declenchement des gammes de maintenance preventive (calendaire et par compteur) pour reduire les pannes et allonger la duree de vie des equipements.
3. **Maitriser les stocks & couts d'atelier :** Suivre les entrees/sorties de pieces detachees par OT, eviter les ruptures critiques et valoriser le temps passe par corps d'etat.
4. **Securiser les interventions (Amiante / Permis de feu / Consignation) :** Bloquer ou alerter automatiquement avant toute intervention en zone sensible.
5. **Ergonomie terrain & Offline-first :** Permettre le scan QR code sur equipement/local et la saisie de comptes-rendus meme en sous-sol ou chaufferie sans reseau.

---

## 2. ARCHITECTURE TECHNIQUE & MODES D'AUTHENTIFICATION

### 2.1 Socle technologique & Triple backend (`GmaoDataStore`)
Meme socle souverain que la suite Nexus (Tauri v2, Rust, React 19, TypeScript, Tailwind CSS v4, i18next FR/EN, themes Clair/Sombre/Systeme, secrets dans `keyring`) :
1. **Mode Local (Offline) :** Base SQLite embarquee (`rusqlite`) persistee atomiquement en coffre chiffre **AES-256-GCM** (`nexusgmao.nxdb`), ideale pour un atelier mono-poste ou une intervention hors connexion avec file de synchronisation differee.
2. **Mode PostgreSQL (Online) :** Connexion directe TLS natif Windows (**Schannel**), schema dedie `gmao` (cohabitant avec le schema `gtp` de `NexusPatrimoine`), temps reel `LISTEN / NOTIFY`.
3. **Mode Microsoft 365 / Entra ID :** Authentification SSO OAuth 2.0 + PKCE et lecture/ecriture dans **Microsoft Lists** via Microsoft Graph API (`ETag` / `If-Match`).

### 2.2 Profils utilisateurs et droits (RBAC)
1. **Administrateur (DSI) :** Configuration technique, comptes, droits RBAC, passerelle `NexusPatrimoine` et journaux d'audit.
2. **Responsable Maintenance / Chef d'Atelier :** Qualification des DI, creation/planification/affectation des OT, gestion des gammes preventives, validation des achats pieces et suivi des indicateurs (MTBF/MTTR, charge).
3. **Technicien / Agent de Regie :** Consultation de son planning d'OT, scan QR code, saisie des comptes-rendus, temps passes, sorties de stock et cloture technique.
4. **Demandeur (Services occupants / Ecoles / Accueil) :** Creation simplifiee d'une Demande d'Intervention (DI) et suivi en temps reel de l'avancement de ses tickets.

---

## 3. PERIMETRE FONCTIONNEL DETAILLE (3 BLOCS DE DEVELOPPEMENT)

### BLOC 1 — Socle, Referentiel Operationnel & Chaine DI → OT
1. **Authentification, RBAC & Referentiel d'Equipements :**
   - Connexion 3 modes, gestion des techniciens par **corps d'etat** (*Electricite, Plomberie/Sanitaire, CVC/Chauffage, Serrurerie/Menuiserie, Maconnerie/Peinture, Espaces verts, Voirie*), et referentiel des equipements (`asset_uuid`, code QR, criticite *Vitale / Importante / Secondaire*, compteurs d'heures/cycles).
   - Import direct depuis `NexusPatrimoine` (PostgreSQL partage ou fichier d'echange JSON/CSV).
2. **Gestion des Demandes d'Intervention (DI) :**
   - Formulaire de signalement rapide (local/equipement via recherche ou scan QR code, nature de l'anomalie, degre d'urgence : *P1 Urgence securite/arret, P2 Urgent < 48h, P3 Normal, P4 Amelioration*, photos jointes).
   - File de qualification : *Nouvelle → Qualifiee (transformee en OT) / Regroupee / Rejetee avec motif* + notification automatique du demandeur.
3. **Gestion des Ordres de Travaux (OT / BT) :**
   - Fiche OT complete : type (*Curatif, Preventif, Reglementaire / Levee de reserve, Travaux neufs*), priorite, technicien(s) affecte(s) ou prestataire externe, date planifiee, duree estimee.
   - **Execution & Cloture :** Saisie des heures de main-d'œuvre interne (valorisees par taux horaire analytique), pieces consommees, diagnostic de panne (cause racine / symptome / remede), photos apres travaux et signature/validation de cloture.

---

### BLOC 2 — Maintenance Preventive, Stocks, Securite & Terrain QR Code

#### 2.1 Maintenance Preventive (Calendaire & Compteurs)
- **Gammes operatoires standardisees :** Creation de modeles de maintenance preventive reutilisables (ex. *Ronde chaufferie mensuelle, Entretien CTA trimestriel, Verification groupe electrogene*) avec liste ordonnee des operations de controle, outillage requis, temps standard et pieces habituelles.
- **Declenchement automatique des OT preventifs :**
  - **Planification calendaire :** Generation automatique des OT a echeance hebdomadaire, mensuelle, trimestrielle, semestrielle ou annuelle.
  - **Planification par seuil compteur :** Declenchement automatique des qu'un releve d'heures de fonctionnement ou de cycles franchit le pas defini (ex. toutes les 500 heures).
- **Planning graphique d'atelier :** Vue calendrier / plan de charge par semaine et par technicien / corps d'etat pour equilibrer le preventif et le curatif.

#### 2.2 Gestion des Stocks & Pieces Detachees (Magasin Regie)
- **Catalogue articles :** Reference interne, reference fabricant, designation, famille technique, emplacement (allee/casier), unite, stock physique actuel, **stock minimum**, **stock d'alerte**, **stock maximum** et valorisation au **PUMP** (Prix Unitaire Moyen Pondere).
- **Mouvements tracables :**
  - *Sortie sur OT :* Decremente le stock en temps reel et impute automatiquement le cout matiere a l'Ordre de Travaux (et donc a l'equipement et au batiment).
  - *Entree sur reception fournisseur :* Recalcule le PUMP et met a jour le stock.
  - *Inventaire tournant :* Saisie des ecarts d'inventaire avec motif.

#### 2.3 Securite des Interventions (DTA Amiante, Consignation & Permis de Feu)
- **Verrouillage Amiante (DTA) :** Si l'equipement ou le local cible est marque avec presence d'amiante (donnee heritee de `NexusPatrimoine` ou saisie localement), affichage d'un **bandeau rouge bloquant** sur l'OT exigeant la validation explicite de consultation du DTA et du mode operatoire Sous-section 4 avant demarrage.
- **Check-list securite & Permis de feu :** Generation d'un formulaire PDF de **Permis de feu** ou d'attestation de consignation electrique/fluide avant travaux par points chauds ou intervention d'entreprise exterieure.

#### 2.4 Identification QR Code & Synchronisation Offline-first
- **Generation d'etiquettes QR Code :** Impression directe depuis l'application d'etiquettes autocollantes par local et par equipement contenant son identifiant unique.
- **Mode Terrain / Hors-ligne :** Un technicien sur tablette Windows ou PC portable en chaufferie sans reseau peut consulter la fiche equipement, cocher sa gamme preventive et cloturer son OT localement ; les ecritures sont rejouees automatiquement des le retour du reseau.

#### 2.5 Indicateurs de performance GMAO & Exports
- **KPIs Maintenance :** Ratio **Preventif / Curatif** (cible > 70 %), taux de respect du planning preventif, delai moyen de prise en charge des urgences P1/P2, **MTBF** (temps moyen entre pannes) et **MTTR** (temps moyen de reparation) par famille d'equipements, repartition des couts (Main-d'œuvre interne vs Pieces vs Sous-traitance).
- **Exports natifs :** Bons de travaux PDF imprimables, bilans d'activite par corps d'etat et exports comptables `.xlsx` / CSV.

---

### BLOC 3 — Moteur d'Alertes Atelier, Escalade & Remontee vers NexusPatrimoine
- **Alertes preventives & retards OT :** Notification automatique a `J-15` et `J-3` avant une gamme preventive due, et alerte rouge en cas de depassement de delai sur une urgence P1/P2 ou un OT reglementaire.
- **Alertes de rupture de stock :** Notification immediate au magasinier et au chef d'atelier des qu'un article passe sous son **stock d'alerte** ou **stock minimum**, avec generation d'une liste de reapprovisionnement.
- **Synchronisation financiere & patrimoniale :** Export ou push automatique vers **NexusPatrimoine** des couts cumules par `asset_uuid` et de l'etat de cloture des levees de reserves.

---

## 4. FEUILLE DE ROUTE & CONTROLES QUALITE

| Version | Jalon | Livrables principaux |
| :--- | :--- | :--- |
| **v0.1.0** | **Bloc 1 — Socle, Referentiel & DI/OT** | Authentification 3 modes (Local AES-256 / PostgreSQL TLS / Entra ID), RBAC, referentiel equipements/corps d'etat et workflow complet `DI → OT`. |
| **v0.2.0** | **Bloc 2A — Preventif & Planning** | Gammes operatoires, declenchement calendaire/compteur, plan de charge hebdomadaire par technicien et securite DTA/Permis de feu. |
| **v0.3.0** | **Bloc 2B — Stocks, QR Codes & Exports** | Magasin pieces detachees (PUMP, seuils), generation d'etiquettes QR Code, mode offline terrain et exports PDF/`.xlsx`/CSV. |
| **v1.0.0** | **Bloc 3 — Alertes & Sync Patrimoine** | Alertes retards OT, alertes ruptures de stock, notifications OS/e-mail et synchronisation bidirectionnelle `asset_uuid` avec `NexusPatrimoine`. |

### Controles qualite obligatoires
1. `npm run typecheck` et `npm run lint` : zero erreur.
2. `cargo check --manifest-path src-tauri/Cargo.toml` et `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` : zero avertissement.
3. `cargo test --manifest-path src-tauri/Cargo.toml` : tests unitaires (chiffrement, RBAC, calcul PUMP, declenchement preventif, calcul MTBF/MTTR).
4. Zero secret, donnee interne ou identifiant d'organisation code en dur (depot Open Source AGPL-3.0 generique).