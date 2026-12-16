import { useState, useEffect } from "react";

export type ReferentielCategorie =
  | "localisation"
  | "corps_etat"
  | "criticite"
  | "type_compteur"
  | "urgence_priorite";

export interface ReferentielItem {
  id: string;
  categorie: ReferentielCategorie;
  code: string;
  libelle: string;
  ordre: number;
}

const STORAGE_KEY = "nexusgmao_referentiels_v1";
const PERMISSIONS_KEY = "nexusgmao_rbac_matrix_v1";

export const DEFAULT_REFERENTIELS: ReferentielItem[] = [
  // Bâtiment / Localisation
  { id: "loc-1", categorie: "localisation", code: "ATELIER_CENTRAL", libelle: "Atelier Technique Central", ordre: 1 },
  { id: "loc-2", categorie: "localisation", code: "CHAUFFERIE_A", libelle: "Chaufferie Bâtiment A", ordre: 2 },
  { id: "loc-3", categorie: "localisation", code: "HOTEL_COMMUNAUTAIRE", libelle: "Siège / Hôtel Administratif", ordre: 3 },
  { id: "loc-4", categorie: "localisation", code: "GYMNASE_PRINCIPAL", libelle: "Complexe Sportif / Gymnase", ordre: 4 },
  // Corps d'état
  { id: "ce-1", categorie: "corps_etat", code: "Electricite", libelle: "Électricité", ordre: 1 },
  { id: "ce-2", categorie: "corps_etat", code: "PlomberieSanitaire", libelle: "Plomberie / Sanitaire", ordre: 2 },
  { id: "ce-3", categorie: "corps_etat", code: "CvcChauffage", libelle: "CVC / Chauffage", ordre: 3 },
  { id: "ce-4", categorie: "corps_etat", code: "SerrurerieMenuiserie", libelle: "Serrurerie / Menuiserie", ordre: 4 },
  { id: "ce-5", categorie: "corps_etat", code: "MaconneriePeinture", libelle: "Maçonnerie / Peinture", ordre: 5 },
  { id: "ce-6", categorie: "corps_etat", code: "EspacesVerts", libelle: "Espaces Verts", ordre: 6 },
  { id: "ce-7", categorie: "corps_etat", code: "Voirie", libelle: "Voirie", ordre: 7 },
  // Criticité
  { id: "crit-1", categorie: "criticite", code: "Vitale", libelle: "Vitale", ordre: 1 },
  { id: "crit-2", categorie: "criticite", code: "Importante", libelle: "Importante", ordre: 2 },
  { id: "crit-3", categorie: "criticite", code: "Secondaire", libelle: "Secondaire", ordre: 3 },
  // Type de compteur
  { id: "cpt-1", categorie: "type_compteur", code: "Aucun", libelle: "Aucun", ordre: 1 },
  { id: "cpt-2", categorie: "type_compteur", code: "Horaire", libelle: "Horaire (heures)", ordre: 2 },
  { id: "cpt-3", categorie: "type_compteur", code: "Kilometrique", libelle: "Kilométrique (km)", ordre: 3 },
  { id: "cpt-4", categorie: "type_compteur", code: "Cycles", libelle: "Cycles", ordre: 4 },
  // Urgence / Priorité
  { id: "urg-1", categorie: "urgence_priorite", code: "P1", libelle: "P1 - Critique / Sécurité", ordre: 1 },
  { id: "urg-2", categorie: "urgence_priorite", code: "P2", libelle: "P2 - Urgente (< 48h)", ordre: 2 },
  { id: "urg-3", categorie: "urgence_priorite", code: "P3", libelle: "P3 - Normale", ordre: 3 },
  { id: "urg-4", categorie: "urgence_priorite", code: "P4", libelle: "P4 - Basse / Amélioration", ordre: 4 },
];

export function loadReferentiels(): ReferentielItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_REFERENTIELS));
      return DEFAULT_REFERENTIELS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_REFERENTIELS;
  } catch {
    return DEFAULT_REFERENTIELS;
  }
}

export function saveReferentiels(items: ReferentielItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("nexusgmao:referentiels-updated"));
}

export function useReferentiels(categorie?: ReferentielCategorie) {
  const [items, setItems] = useState<ReferentielItem[]>(() => loadReferentiels());

  useEffect(() => {
    const sync = () => setItems(loadReferentiels());
    window.addEventListener("nexusgmao:referentiels-updated", sync);
    return () => window.removeEventListener("nexusgmao:referentiels-updated", sync);
  }, []);

  const filtered = (categorie ? items.filter((i) => i.categorie === categorie) : items).sort(
    (a, b) => a.ordre - b.ordre || a.libelle.localeCompare(b.libelle)
  );

  return { items: filtered, allItems: items };
}

export interface RolePermissions {
  equipements: { read: boolean; write: boolean; delete: boolean };
  demandes: { read: boolean; write: boolean; delete: boolean };
  ordres: { read: boolean; write: boolean; delete: boolean };
  administration: { read: boolean; write: boolean; delete: boolean };
}

export type RoleCode = "ADMIN" | "RESPONSABLE_MAINTENANCE" | "TECHNICIEN" | "DEMANDEUR";

export const DEFAULT_RBAC_MATRIX: Record<RoleCode, RolePermissions> = {
  ADMIN: {
    equipements: { read: true, write: true, delete: true },
    demandes: { read: true, write: true, delete: true },
    ordres: { read: true, write: true, delete: true },
    administration: { read: true, write: true, delete: true },
  },
  RESPONSABLE_MAINTENANCE: {
    equipements: { read: true, write: true, delete: true },
    demandes: { read: true, write: true, delete: true },
    ordres: { read: true, write: true, delete: true },
    administration: { read: true, write: false, delete: false },
  },
  TECHNICIEN: {
    equipements: { read: true, write: false, delete: false },
    demandes: { read: true, write: true, delete: false },
    ordres: { read: true, write: true, delete: false },
    administration: { read: false, write: false, delete: false },
  },
  DEMANDEUR: {
    equipements: { read: true, write: false, delete: false },
    demandes: { read: true, write: true, delete: false },
    ordres: { read: false, write: false, delete: false },
    administration: { read: false, write: false, delete: false },
  },
};

export function loadRbacMatrix(): Record<RoleCode, RolePermissions> {
  try {
    const raw = localStorage.getItem(PERMISSIONS_KEY);
    if (!raw) return DEFAULT_RBAC_MATRIX;
    return { ...DEFAULT_RBAC_MATRIX, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_RBAC_MATRIX;
  }
}

export function saveRbacMatrix(matrix: Record<RoleCode, RolePermissions>): void {
  localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(matrix));
}