import { useState } from "react";
import { ShieldCheck, Mail, Lock, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@core/session/useSessionStore";
import { LocaleToggle } from "@shared/components/LocaleToggle";
import { ThemeToggle } from "@shared/components/ThemeToggle";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";

export function FirstAdminWizard() {
  const { t } = useTranslation();
  const setupFirstAdmin = useSessionStore((s) => s.setupFirstAdmin);
  const error = useSessionStore((s) => s.error);
  const clearError = useSessionStore((s) => s.clearError);
  const loading = useSessionStore((s) => s.loading);
  const setForceInitialSetup = useSessionStore((s) => s.setForceInitialSetup);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    await setupFirstAdmin({
      email,
      displayName: displayName,
      password,
      confirmPassword: confirm,
      locale: "fr",
    });
  };

  const handleBackToLauncher = () => {
    setForceInitialSetup(false);
    // Navigate to launcher screen (this would be handled by routing)
    window.location.hash = "#/";
  };

  return (
    <div className="flex h-screen flex-col bg-bg-primary text-text-primary">
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center mb-4">
              <ShieldCheck className="h-6 w-6 text-brand-600 dark:text-brand-500" />
            </div>
            <h2 className="text-xl font-bold">{t("auth.wizard.title")}</h2>
            <p className="text-text-muted">{t("auth.wizard.subtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <User className="h-5 w-5 text-text-muted" />
              <Input
                label={t("auth.wizard.displayName")}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t("auth.wizard.displayNamePlaceholder")}
                required
              />
            </div>
            <div className="space-y-2">
              <Mail className="h-5 w-5 text-text-muted" />
              <Input
                label={t("auth.wizard.email")}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.wizard.emailPlaceholder")}
                required
              />
            </div>
            <div className="space-y-2">
              <Lock className="h-5 w-5 text-text-muted" />
              <Input
                label={t("auth.wizard.password")}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.wizard.passwordPlaceholder")}
                required
              />
            </div>
            <div className="space-y-2">
              <Lock className="h-5 w-5 text-text-muted" />
              <Input
                label={t("auth.wizard.confirmPassword")}
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("auth.wizard.submitting") : t("auth.wizard.submit")}
            </Button>
          </form>

          {error && (
            <div className="rounded-lg bg-danger/10 border border-danger/50 p-4 text-danger text-sm">
              {error}
              <button onClick={clearError} className="ml-2 text-xs underline">
                {t("common.close")}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 text-xs text-text-muted">
            <button 
              className="text-brand-600 hover:underline dark:text-brand-500" 
              type="button"
              onClick={handleBackToLauncher}
            >
              {t("auth.backToLauncher")}
            </button>
            <div className="flex items-center gap-4">
              <LocaleToggle />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
