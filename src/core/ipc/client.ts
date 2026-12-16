import { invoke } from "@tauri-apps/api/core";

export interface SessionStatus {
  connected: boolean;
  mode: string | null;
  storage_label: string | null;
  needs_initial_setup: boolean;
  current_user: any;
  default_vault_path: string;
  local_vault_exists: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SetupFirstAdminRequest {
  email: string;
  display_name: string;
  password: string;
  confirm_password: string;
  locale?: string;
}

export async function getSessionStatus(): Promise<SessionStatus> {
  return invoke("get_session_status");
}

export async function connectLocalMode(customPath?: string): Promise<SessionStatus> {
  return invoke("connect_local_mode", { request: customPath ? { vault_path: customPath } : null });
}

export async function connectPostgresMode(params: {
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  sslMode?: string;
}): Promise<SessionStatus> {
  return invoke("connect_postgres_mode", { request: params });
}

export async function connectMicrosoftListsMode(params: {
  tenantId?: string;
  clientId?: string;
  listName?: string;
}): Promise<SessionStatus> {
  return invoke("connect_microsoft_lists_mode", { request: params });
}

export async function disconnectWorkspace(): Promise<SessionStatus> {
  return invoke("disconnect_workspace");
}

export async function setupFirstAdmin(req: SetupFirstAdminRequest): Promise<SessionStatus> {
  return invoke("setup_first_admin", { request: req });
}

export async function login(req: LoginRequest): Promise<SessionStatus> {
  return invoke("login", { request: req });
}

export async function logout(): Promise<SessionStatus> {
  return invoke("logout");
}

export async function listUsers(): Promise<any[]> {
  return invoke("list_users");
}

export async function createUser(params: any): Promise<any> {
  return invoke("create_user", { request: params });
}

export async function updateUser(params: any): Promise<any> {
  return invoke("update_user", { request: params });
}

export async function deleteUser(userId: string): Promise<void> {
  return invoke("delete_user", { user_id: userId });
}

export async function listEquipements(): Promise<any[]> {
  return invoke("list_equipements");
}

export async function createEquipement(params: any): Promise<any> {
  return invoke("create_equipement", { request: params });
}

export async function updateEquipement(id: string, params: any): Promise<any> {
  return invoke("update_equipement", { id, request: params });
}

export async function deleteEquipement(id: string): Promise<void> {
  return invoke("delete_equipement", { id });
}

export async function importEquipementsNexusPatrimoine(items: any[]): Promise<any> {
  return invoke("import_equipements_nexus_patrimoine", { items });
}

export async function listDemandesIntervention(): Promise<any[]> {
  return invoke("list_demandes_intervention");
}

export async function createDemandeIntervention(params: any): Promise<any> {
  return invoke("create_demande_intervention", { request: params });
}

export async function qualifyDemandeIntervention(params: any): Promise<any> {
  return invoke("qualify_demande_intervention", { request: params });
}

export async function rejectDemandeIntervention(params: any): Promise<any> {
  return invoke("reject_demande_intervention", { request: params });
}

export async function listOrdresTravaux(): Promise<any[]> {
  return invoke("list_ordres_travaux");
}

export async function createOrdreTravaux(params: any): Promise<any> {
  return invoke("create_ordre_travaux", { request: params });
}

export async function updateOrdreTravaux(id: string, params: any): Promise<any> {
  return invoke("update_ordre_travaux", { id, request: params });
}

export async function assignTechnicien(params: any): Promise<any> {
  return invoke("assign_technicien", { request: params });
}

export async function executeOrdreTravaux(params: any): Promise<any> {
  return invoke("execute_ordre_travaux", { request: params });
}

export async function closeOrdreTravaux(params: any): Promise<any> {
  return invoke("close_ordre_travaux", { request: params });
}

export const ipcClient = {
  getSessionStatus,
  connectLocalMode,
  connectPostgresMode,
  connectMicrosoftListsMode,
  disconnectWorkspace,
  setupFirstAdmin,
  login,
  logout,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  listEquipements,
  createEquipement,
  updateEquipement,
  deleteEquipement,
  importEquipementsNexusPatrimoine,
  listDemandesIntervention,
  createDemandeIntervention,
  qualifyDemandeIntervention,
  rejectDemandeIntervention,
  listOrdresTravaux,
  createOrdreTravaux,
  updateOrdreTravaux,
  assignTechnicien,
  executeOrdreTravaux,
  closeOrdreTravaux,
};

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && typeof (window as any).__TAURI__ !== "undefined";
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return String(err);
}
