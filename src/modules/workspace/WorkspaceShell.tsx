import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@core/session/useSessionStore";
import { LayoutDashboard, List, Wrench, CalendarClock, ShieldAlert, Menu, Bell } from "lucide-react";
import { LocaleToggle } from "@shared/components/LocaleToggle";
import { ThemeToggle } from "@shared/components/ThemeToggle";
import { EquipementsView } from "@modules/gmao/EquipementsView";
import { DemandesInterventionView } from "@modules/gmao/DemandesInterventionView";
import { OrdresTravauxView } from "@modules/gmao/OrdresTravauxView";
import { PreventifView } from "@modules/gmao/PreventifView";
import { AdminView } from "@modules/admin/AdminView";

type ViewId = "equipements" | "demandes" | "ordres" | "preventif" | "admin";

export function WorkspaceShell() {
  const { t } = useTranslation();
  const status = useSessionStore((s) => s.status);
  const logout = useSessionStore((s) => s.logout);
  const clearError = useSessionStore((s) => s.clearError);
  const [view, setView] = useState<ViewId>("equipements");
  const sAny = status as unknown as Record<string, any>;
  const user = sAny?.currentUser ?? sAny?.current_user;
  const role = user?.role || "DEMANDEUR";
  const isAdmin = role === "ADMIN" || role === "RESPONSABLE_MAINTENANCE";

  const navItems: { id: ViewId; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "equipements", label: t("workspace.nav.equipements"), icon: LayoutDashboard },
    { id: "demandes", label: t("workspace.nav.demandes"), icon: List },
    { id: "ordres", label: t("workspace.nav.ordres"), icon: Wrench },
    { id: "preventif", label: t("workspace.nav.preventif", "Maintenance préventive"), icon: CalendarClock },
  ];
  if (isAdmin) navItems.push({ id: "admin", label: t("workspace.nav.admin"), icon: ShieldAlert });

  return (
    <div className="flex h-screen bg-bg-primary text-text-primary">
      <aside className="hidden lg:flex lg:w-64 flex-col border-r border-border-default dark:border-dark-border bg-bg-elevated dark:bg-dark-elevated">
        <div className="flex items-center gap-2 px-6 py-4">
          <ShieldAlert className="h-5 w-5 text-brand-600 dark:text-brand-500" />
          <span className="font-bold text-lg">NexusGMAO</span>
        </div>
        <nav className="flex-1 px-4 py-2 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`flex w-full items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                view === item.id
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                  : "hover:bg-bg-subtle dark:hover:bg-dark-subtle"
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-border-default dark:border-dark-border">
          <div className="text-xs text-text-muted mb-2">
            {t("workspace.welcome", { name: (user?.displayName ?? user?.display_name) || "Utilisateur" })}
          </div>
          <div className="text-xs px-2 py-1 rounded bg-bg-subtle dark:bg-dark-subtle inline-block">{role}</div>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between px-6 py-4 border-b border-border-default dark:border-dark-border bg-bg-elevated dark:bg-dark-elevated flex-shrink-0">
          <div className="flex items-center gap-4">
            <button className="lg:hidden p-2 text-text-secondary hover:text-text-primary">
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold">{navItems.find((n) => n.id === view)?.label}</h1>
          </div>
          <div className="flex items-center gap-3">
            <LocaleToggle />
            <ThemeToggle />
            <button className="relative p-2 text-text-secondary hover:text-text-primary">
              <Bell className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 px-3 py-1 rounded-full border border-border-default bg-bg-elevated dark:bg-dark-elevated dark:border-dark-border">
              <span className="text-xs font-medium">{user?.displayName ?? user?.display_name}</span>
              <button
                onClick={async () => {
                  clearError();
                  await logout();
                }}
                className="text-xs text-danger underline"
              >
                {t("workspace.logout")}
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          {view === "equipements" && <EquipementsView />}
          {view === "demandes" && <DemandesInterventionView />}
          {view === "ordres" && <OrdresTravauxView />}
          {view === "preventif" && <PreventifView />}
          {view === "admin" && <AdminView />}
        </main>
      </div>
    </div>
  );
}