import { create } from "zustand";
import { ipcClient, type LoginRequest, type SessionStatus, type SetupFirstAdminRequest } from "@core/ipc/client";

function formatIpcError(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

interface SessionStore {
  status: SessionStatus | null;
  loading: boolean;
  error: string | null;
  forceInitialSetup: boolean;
  setForceInitialSetup: (value: boolean) => void;
  refresh: () => Promise<void>;
  connectLocal: (customPath?: string) => Promise<void>;
  connectPostgres: (host?: string, port?: number, database?: string, username?: string, password?: string, sslMode?: string) => Promise<void>;
  connectMicrosoftLists: (tenantId?: string, clientId?: string, listName?: string) => Promise<void>;
  disconnect: () => Promise<void>;
  setupFirstAdmin: (req: SetupFirstAdminRequest) => Promise<void>;
  login: (req: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useSessionStore = create<SessionStore>((set) => ({
  status: null,
  loading: true,
  error: null,
  forceInitialSetup: false,

  setForceInitialSetup: (value) => set({ forceInitialSetup: value, error: null }),
  clearError: () => set({ error: null }),

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.getSessionStatus();
      set({ status, loading: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  connectLocal: async (customPath) => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.connectLocalMode(customPath);
      set({ status, loading: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  connectPostgres: async (host, port, database, username, password, sslMode) => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.connectPostgresMode({ host, port, database, username, password, sslMode });
      set({ status, loading: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  connectMicrosoftLists: async (tenantId, clientId, listName) => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.connectMicrosoftListsMode({ tenantId, clientId, listName });
      set({ status, loading: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  disconnect: async () => {
    set({ loading: true, error: null, forceInitialSetup: false });
    try {
      const status = await ipcClient.disconnectWorkspace();
      set({ status, loading: false, forceInitialSetup: false });
    } catch (err) {
      set({ status: null, error: formatIpcError(err), loading: false, forceInitialSetup: false });
    }
  },

  setupFirstAdmin: async (req) => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.setupFirstAdmin(req);
      set({ status, loading: false, forceInitialSetup: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  login: async (req) => {
    set({ loading: true, error: null });
    try {
      const status = await ipcClient.login(req);
      set({ status, loading: false, forceInitialSetup: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },

  logout: async () => {
    set({ loading: true, error: null, forceInitialSetup: false });
    try {
      const status = await ipcClient.logout();
      set({ status, loading: false, forceInitialSetup: false });
    } catch (err) {
      set({ error: formatIpcError(err), loading: false });
    }
  },
}));