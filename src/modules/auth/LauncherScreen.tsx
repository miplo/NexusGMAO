import { useState } from "react";
import { HardDrive, Server, Cloud } from "lucide-react";
import { useSessionStore } from "@core/session/useSessionStore";
import { LocaleToggle } from "@shared/components/LocaleToggle";
import { ThemeToggle } from "@shared/components/ThemeToggle";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";

export function LauncherScreen() {
  const connectLocal = useSessionStore((s) => s.connectLocal);
  const connectPostgres = useSessionStore((s) => s.connectPostgres);
  const connectMicrosoftLists = useSessionStore((s) => s.connectMicrosoftLists);
  const error = useSessionStore((s) => s.error);
  const clearError = useSessionStore((s) => s.clearError);
  const loading = useSessionStore((s) => s.loading);
  const [mode, setMode] = useState<"local" | "postgres" | "microsoft">("local");
  const [pgHost, setPgHost] = useState("localhost");
  const [pgPort, setPgPort] = useState("5432");
  const [pgDatabase, setPgDatabase] = useState("nexusgmao");
  const [pgUsername, setPgUsername] = useState("nexusgmao");
  const [pgPassword, setPgPassword] = useState("");
  const [msTenantId, setMsTenantId] = useState("");
  const [msClientId, setMsClientId] = useState("");
  const [msListName, setMsListName] = useState("");

  const handleConnectLocal = async () => {
    clearError();
    await connectLocal();
  };
  const handleConnectPostgres = async () => {
    clearError();
    await connectPostgres(pgHost, parseInt(pgPort) || 5432, pgDatabase, pgUsername, pgPassword, "prefer");
  };
  const handleConnectMicrosoft = async () => {
    clearError();
    await connectMicrosoftLists(msTenantId, msClientId, msListName);
  };

  return (
    <div className="flex h-screen flex-col bg-bg-primary text-text-primary">
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="mb-8 text-center">
          <div className="mx-auto h-12 w-12 rounded bg-brand-600 text-white flex items-center justify-center mb-4 font-bold">N</div>
          <h1 className="text-2xl font-bold">NexusGMAO</h1>
          <p className="text-text-muted">Gestion de Maintenance Assistee</p>
        </div>
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-xl border border-border-default bg-bg-elevated p-6 dark:bg-dark-elevated">
            <h2 className="text-lg font-semibold mb-2">Choisissez votre mode de travail</h2>
            <p className="text-sm text-text-muted mb-6">NexusGMAO fonctionne en mode local chiffre, PostgreSQL ou Microsoft 365.</p>
            <div className="space-y-3">
              <button onClick={() => setMode("local")} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border ${mode==="local"?"bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400":"border-transparent hover:bg-bg-subtle text-text-secondary"}`}>
                <HardDrive className="h-5 w-5" /><span>Mode Local Chiffre (AES-256)</span>
              </button>
              <button onClick={() => setMode("postgres")} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border ${mode==="postgres"?"bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400":"border-transparent hover:bg-bg-subtle text-text-secondary"}`}>
                <Server className="h-5 w-5" /><span>Serveur PostgreSQL (TLS)</span>
              </button>
              <button onClick={() => setMode("microsoft")} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border ${mode==="microsoft"?"bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400":"border-transparent hover:bg-bg-subtle text-text-secondary"}`}>
                <Cloud className="h-5 w-5" /><span>Microsoft 365 / Entra ID</span>
              </button>
            </div>
            {mode === "local" && (
              <div className="mt-6 pt-6 border-t border-border-default">
                <p className="text-sm text-text-muted mb-4">Base SQLite locale chiffree AES-256-GCM sur disque.</p>
                <Button onClick={handleConnectLocal} className="w-full" disabled={loading}>{loading ? "Ouverture..." : "Ouvrir le coffre local"}</Button>
              </div>
            )}
            {mode === "postgres" && (
              <div className="mt-6 pt-6 border-t border-border-default space-y-4">
                <div className="space-y-3">
                  <Input label="Hote" value={pgHost} onChange={(e) => setPgHost(e.target.value)} />
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Port" value={pgPort} onChange={(e) => setPgPort(e.target.value)} />
                    <Input label="Base" value={pgDatabase} onChange={(e) => setPgDatabase(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Utilisateur" value={pgUsername} onChange={(e) => setPgUsername(e.target.value)} />
                    <Input type="password" label="Mot de passe" value={pgPassword} onChange={(e) => setPgPassword(e.target.value)} />
                  </div>
                </div>
                <Button onClick={handleConnectPostgres} className="w-full" disabled={loading}>{loading ? "Connexion..." : "Connexion PostgreSQL"}</Button>
              </div>
            )}
            {mode === "microsoft" && (
              <div className="mt-6 pt-6 border-t border-border-default space-y-4">
                <div className="space-y-3">
                  <Input label="Tenant ID" value={msTenantId} onChange={(e) => setMsTenantId(e.target.value)} />
                  <Input label="Client ID" value={msClientId} onChange={(e) => setMsClientId(e.target.value)} />
                  <Input label="Liste SharePoint" value={msListName} onChange={(e) => setMsListName(e.target.value)} />
                </div>
                <Button onClick={handleConnectMicrosoft} className="w-full" disabled={loading}>{loading ? "Connexion..." : "Connexion Microsoft 365"}</Button>
              </div>
            )}
          </div>
          {error && <div className="rounded-lg bg-danger/10 border border-danger/50 p-4 text-danger text-sm">{error}<button onClick={clearError} className="ml-2 text-xs underline">Fermer</button></div>}
          <div className="mt-6 flex items-center justify-between gap-4 text-xs text-text-muted"><LocaleToggle /><ThemeToggle /></div>
        </div>
      </div>
    </div>
  );
}
