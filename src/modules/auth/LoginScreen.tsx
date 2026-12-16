import { useState } from "react";
import { LogIn, Mail, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@core/session/useSessionStore";
import { LocaleToggle } from "@shared/components/LocaleToggle";
import { ThemeToggle } from "@shared/components/ThemeToggle";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";

export function LoginScreen() {
  const { t } = useTranslation();
  const { login, error, clearError, loading } = useSessionStore((s) => ({
    login: s.login,
    error: s.error,
    clearError: s.clearError,
    loading: s.loading,
  }));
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

          {error && (
            <div className="rounded-lg bg-danger/10 border border-danger/50 p-4 text-danger text-sm">
              {error}
              <button onClick={clearError} className="ml-2 text-xs underline">
                {t("common.close")}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 text-xs text-text-muted">
            <button onClick={() => {}} className="text-brand-600 hover:underline dark:text-brand-500">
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
