import { useState } from "react";
import { LogIn, Mail, Lock, UserPlus, ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@core/session/useSessionStore";
import { LocaleToggle } from "@shared/components/LocaleToggle";
import { ThemeToggle } from "@shared/components/ThemeToggle";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";

export function LoginScreen() {
  const { t } = useTranslation();
  const login = useSessionStore((s) => s.login);
  const disconnect = useSessionStore((s) => s.disconnect);
  const setForceInitialSetup = useSessionStore((s) => s.setForceInitialSetup);
  const error = useSessionStore((s) => s.error);
  const clearError = useSessionStore((s) => s.clearError);
  const loading = useSessionStore((s) => s.loading);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    await login({ email, password });
  };

  return (
    <div className="flex h-screen flex-col bg-bg-primary text-text-primary">
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 rounded bg-brand-600 flex items-center justify-center text-white mb-4">
              <LogIn className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold">{t("auth.login.title")}</h2>
            <p className="text-text-muted">{t("auth.login.subtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Mail className="h-5 w-5 text-text-muted" />
              <Input
                label={t("auth.login.email")}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.login.emailPlaceholder")}
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Lock className="h-5 w-5 text-text-muted" />
              </div>
              <Input
                label={t("auth.login.password")}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.login.passwordPlaceholder")}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("auth.login.submitting") : t("auth.login.submit")}
            </Button>
          </form>

          <div>
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2"
              onClick={() => setForceInitialSetup(true)}
            >
              <UserPlus className="h-4 w-4" />
              {t("auth.login.createFirstAdmin", "Initialiser le premier compte administrateur")}
            </Button>
          </div>

          {error && (
            <div className="rounded-lg bg-danger/10 border border-danger/50 p-4 text-danger text-sm">
              {error}
              <button onClick={clearError} className="ml-2 text-xs underline">
                {t("common.close")}
              </button>
            </div>
          )}

          <div className="border-t border-slate-700/60 pt-4 space-y-3">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void disconnect()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-500 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t("auth.backToLauncher")}
              </button>
            </div>
            <div className="flex items-center justify-center gap-4">
              <LocaleToggle />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}