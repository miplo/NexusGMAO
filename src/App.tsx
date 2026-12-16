import { useEffect } from "react";
import { useSessionStore } from "@core/session/useSessionStore";
import { useThemeStore } from "@core/theme/useThemeStore";
import { LauncherScreen } from "@modules/auth/LauncherScreen";
import { FirstAdminWizard } from "@modules/auth/FirstAdminWizard";
import { LoginScreen } from "@modules/auth/LoginScreen";
import { WorkspaceShell } from "@modules/workspace/WorkspaceShell";

function AppRouter() {
  const status = useSessionStore((s) => s.status);
  const refresh = useSessionStore((s) => s.refresh);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!status || !status.connected) {
    return <LauncherScreen />;
  }

  if (status.needs_initial_setup) {
    return <FirstAdminWizard />;
  }

  if (!status.current_user) {
    return <LoginScreen />;
  }

  return <WorkspaceShell />;
}

export function App() {
  const initTheme = useThemeStore((s) => s.initTheme);

  useEffect(() => {
    return initTheme();
  }, [initTheme]);

  return <AppRouter />;
}

export default App;
