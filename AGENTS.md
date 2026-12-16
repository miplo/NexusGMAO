# AGENTS.md — Règles de développement NexusGMAO

## 0. Langue de communication obligatoire
- **Langue de réponse :** Tu dois impérativement rédiger toutes tes réponses, explications, plans d'action, questions et bilans en **français**, même si les prompts ou commandes internes sont en anglais.

## 1. Contexte & Stack Technique
- **Projet :** NexusGMAO — Solution Open Source (GNU AGPL-3.0) et souveraine de Gestion de Maintenance Assistée par Ordinateur.
- **Stack :** Tauri v2, Rust (édition 2021+), React 19, TypeScript strict, Tailwind CSS v4, Zustand v5, `i18next` (FR par défaut / EN).
- **Backends unifiés (`GmaoDataStore`) :**
  1. Mode Local hors-ligne : SQLite embarqué (`rusqlite`) persisté atomiquement en coffre chiffré **AES-256-GCM** (`nexusgmao.nxdb`).
  2. Mode PostgreSQL : connexion directe TLS natif Windows (**Schannel**), schéma dédié `gmao`, temps réel `LISTEN / NOTIFY`.
  3. Mode Microsoft 365 / Entra ID : OAuth 2.0 + PKCE + Microsoft Graph API (**Microsoft Lists**) avec gestion de concurrence `ETag` (`If-Match`).
- **Documentation de référence :** Toujours consulter `CDC.md` et `README.md` avant toute évolution fonctionnelle.

## 2. Règles Impératives React 19, Zustand v5 & UI
- **Sélecteurs Zustand atomiques obligatoires :** Ne JAMAIS écrire de sélecteur retournant un nouvel objet littéral (`useSessionStore((s) => ({ a: s.a, b: s.b }))`) ni un nouveau tableau sans `useShallow` — cela déclenche une boucle infinie `getSnapshot` sous React 19. Toujours utiliser des appels atomiques individuels :
  ```ts
  const a = useSessionStore((s) => s.a);
  const b = useSessionStore((s) => s.b);