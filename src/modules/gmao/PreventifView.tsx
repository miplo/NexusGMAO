import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, X, CalendarClock, Play, AlertCircle, CheckCircle2, Calendar } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { DataTable, type DataTableColumn, type DataTableFilterConfig } from "@shared/components/DataTable";
import { ConfirmDeleteModal } from "@shared/components/ConfirmDeleteModal";
import { listEquipements, createOrdreTravaux } from "@core/ipc/client";

export interface PlanPreventifItem {
  id: string;
  equipement_id: string;
  equipement_nom: string;
  titre: string;
  periodicite_type: "Calendaire" | "Compteur";
  periodicite_valeur: number;
  prochaine_echeance_date: string;
  prochain_seuil_compteur?: number | null;
  actif: boolean;
  derniere_generation_ot?: string | null;
}

const STORAGE_KEY = "nexusgmao_plans_preventifs_v1";

function loadPlans(): PlanPreventifItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePlans(items: PlanPreventifItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function addDaysIso(baseDateStr: string, days: number): string {
  const base = baseDateStr ? new Date(baseDateStr) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10);
  base.setDate(base.getDate() + Math.max(1, days));
  return base.toISOString().slice(0, 10);
}

export function PreventifView() {
  const { t } = useTranslation();
  const [plans, setPlans] = useState<PlanPreventifItem[]>(() => loadPlans());
  const [equipements, setEquipements] = useState<
    { id: string; nom: string; localisation: string; presence_amiante?: boolean; compteur_valeur?: number | null }[]
  >([]);
  const [subTab, setSubTab] = useState<"gammes" | "planning">("gammes");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "info"; text: string } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<PlanPreventifItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlanPreventifItem | null>(null);

  const [formData, setFormData] = useState({
    equipement_id: "",
    titre: "",
    periodicite_type: "Calendaire" as "Calendaire" | "Compteur",
    periodicite_valeur: "90",
    prochaine_echeance_date: new Date().toISOString().slice(0, 10),
    prochain_seuil_compteur: "",
    actif: true,
  });

  useEffect(() => {
    void (async () => {
      try {
        const list = await listEquipements();
        setEquipements(list || []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowForm(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showForm]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      equipement_id: equipements[0]?.id || "",
      titre: "",
      periodicite_type: "Calendaire",
      periodicite_valeur: "90",
      prochaine_echeance_date: new Date().toISOString().slice(0, 10),
      prochain_seuil_compteur: "",
      actif: true,
    });
    setShowForm(true);
  };

  const openEditModal = (plan: PlanPreventifItem) => {
    setEditingItem(plan);
    setFormData({
      equipement_id: plan.equipement_id,
      titre: plan.titre,
      periodicite_type: plan.periodicite_type,
      periodicite_valeur: String(plan.periodicite_valeur),
      prochaine_echeance_date: plan.prochaine_echeance_date,
      prochain_seuil_compteur:
        plan.prochain_seuil_compteur !== null && plan.prochain_seuil_compteur !== undefined
          ? String(plan.prochain_seuil_compteur)
          : "",
      actif: plan.actif,
    });
    setShowForm(true);
  };

  const isFormValid =
    formData.equipement_id.trim() !== "" &&
    formData.titre.trim() !== "" &&
    Number(formData.periodicite_valeur) > 0 &&
    (formData.periodicite_type === "Compteur"
      ? Number(formData.prochain_seuil_compteur) > 0
      : formData.prochaine_echeance_date.trim() !== "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    const eq = equipements.find((item) => item.id === formData.equipement_id);
    const eqNom = eq ? `${eq.nom} (${eq.localisation})` : formData.equipement_id;

    let next: PlanPreventifItem[];
    if (editingItem) {
      next = plans.map((p) =>
        p.id === editingItem.id
          ? {
              ...p,
              equipement_id: formData.equipement_id,
              equipement_nom: eqNom,
              titre: formData.titre.trim(),
              periodicite_type: formData.periodicite_type,
              periodicite_valeur: Number(formData.periodicite_valeur),
              prochaine_echeance_date: formData.prochaine_echeance_date,
              prochain_seuil_compteur:
                formData.periodicite_type === "Compteur" && formData.prochain_seuil_compteur
                  ? Number(formData.prochain_seuil_compteur)
                  : null,
              actif: formData.actif,
            }
          : p
      );
    } else {
      next = [
        ...plans,
        {
          id: crypto.randomUUID(),
          equipement_id: formData.equipement_id,
          equipement_nom: eqNom,
          titre: formData.titre.trim(),
          periodicite_type: formData.periodicite_type,
          periodicite_valeur: Number(formData.periodicite_valeur),
          prochaine_echeance_date: formData.prochaine_echeance_date,
          prochain_seuil_compteur:
            formData.periodicite_type === "Compteur" && formData.prochain_seuil_compteur
              ? Number(formData.prochain_seuil_compteur)
              : null,
          actif: formData.actif,
          derniere_generation_ot: null,
        },
      ];
    }

    setPlans(next);
    savePlans(next);
    setShowForm(false);
    setEditingItem(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const next = plans.filter((p) => p.id !== deleteTarget.id);
    setPlans(next);
    savePlans(next);
    setDeleteTarget(null);
  };

  const handleGenerateDueOts = async () => {
    setLoading(true);
    setFeedback(null);
    const today = new Date().toISOString().slice(0, 10);
    let generatedCount = 0;

    try {
      const updatedPlans = [...plans];
      for (let i = 0; i < updatedPlans.length; i++) {
        const plan = updatedPlans[i];
        if (!plan || !plan.actif) continue;

        const eq = equipements.find((e) => e.id === plan.equipement_id);
        const isDueByDate =
          plan.periodicite_type === "Calendaire" &&
          plan.prochaine_echeance_date !== "" &&
          plan.prochaine_echeance_date <= today;
        const isDueByCounter =
          plan.periodicite_type === "Compteur" &&
          plan.prochain_seuil_compteur !== null &&
          plan.prochain_seuil_compteur !== undefined &&
          (eq?.compteur_valeur ?? 0) >= plan.prochain_seuil_compteur;

        if (isDueByDate || isDueByCounter) {
          await createOrdreTravaux({
            equipementId: plan.equipement_id,
            equipement_id: plan.equipement_id,
            typeOt: "Preventif",
            type_ot: "Preventif",
            priorite: "P3",
            datePlanifiee: today,
            date_planifiee: today,
            dtaValide: false,
            dta_valide: false,
          });
          generatedCount++;
          updatedPlans[i] = {
            ...plan,
            derniere_generation_ot: today,
            prochaine_echeance_date:
              plan.periodicite_type === "Calendaire"
                ? addDaysIso(plan.prochaine_echeance_date, plan.periodicite_valeur)
                : plan.prochaine_echeance_date,
            prochain_seuil_compteur:
              plan.periodicite_type === "Compteur" && plan.prochain_seuil_compteur
                ? plan.prochain_seuil_compteur + plan.periodicite_valeur
                : plan.prochain_seuil_compteur,
          };
        }
      }

      if (generatedCount > 0) {
        setPlans(updatedPlans);
        savePlans(updatedPlans);
        setFeedback({
          type: "success",
          text: t("preventif.generatedSuccess", {
            count: generatedCount,
            defaultValue: `${generatedCount} ordre(s) de travaux préventif(s) généré(s) avec succès.`,
          }),
        });
      } else {
        setFeedback({
          type: "info",
          text: t("preventif.generatedNone", "Aucune gamme préventive n'est arrivée à échéance aujourd'hui."),
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  const columns: DataTableColumn<PlanPreventifItem>[] = useMemo(
    () => [
      {
        key: "titre",
        title: t("preventif.columns.titre", "Gamme / Opération préventive"),
        render: (p) => <span className="font-medium text-text-primary">{p.titre}</span>,
      },
      {
        key: "equipement_nom",
        title: t("preventif.columns.equipement", "Équipement"),
        render: (p) => <span className="text-text-muted">{p.equipement_nom}</span>,
      },
      {
        key: "periodicite_type",
        title: t("preventif.columns.periodicite", "Périodicité"),
        render: (p) => (
          <span className="text-xs px-2 py-1 rounded bg-bg-subtle dark:bg-dark-subtle text-text-primary">
            {p.periodicite_type === "Calendaire"
              ? `${t("preventif.types.calendaire", "Calendaire")} (${p.periodicite_valeur} j)`
              : `${t("preventif.types.compteur", "Compteur")} (+${p.periodicite_valeur})`}
          </span>
        ),
      },
      {
        key: "prochaine_echeance_date",
        title: t("preventif.columns.echeance", "Prochaine échéance"),
        render: (p) => {
          const isOverdue = p.actif && p.periodicite_type === "Calendaire" && p.prochaine_echeance_date <= todayIso;
          return (
            <span className={`font-mono text-xs font-medium ${isOverdue ? "text-danger" : "text-text-primary"}`}>
              {p.periodicite_type === "Calendaire"
                ? p.prochaine_echeance_date
                : `${t("preventif.threshold", "Seuil")} : ${p.prochain_seuil_compteur ?? "-"}`}
            </span>
          );
        },
      },
      {
        key: "actif",
        title: t("preventif.columns.statut", "Statut"),
        render: (p) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              p.actif ? "bg-success/10 text-success" : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
            }`}
          >
            {p.actif ? t("common.active", "Actif") : t("common.inactive", "Inactif")}
          </span>
        ),
      },
    ],
    [t, todayIso]
  );

  const filterConfigs: DataTableFilterConfig[] = useMemo(
    () => [
      {
        key: "periodicite_type",
        label: t("preventif.columns.periodicite", "Périodicité"),
        options: [
          { value: "Calendaire", label: t("preventif.types.calendaire", "Calendaire") },
          { value: "Compteur", label: t("preventif.types.compteur", "Compteur") },
        ],
      },
      {
        key: "actif",
        label: t("preventif.columns.statut", "Statut"),
        options: [
          { value: "true", label: t("common.active", "Actif") },
          { value: "false", label: t("common.inactive", "Inactif") },
        ],
      },
    ],
    [t]
  );

  const sortedPlanning = useMemo(
    () =>
      [...plans]
        .filter((p) => p.actif)
        .sort((a, b) => (a.prochaine_echeance_date || "").localeCompare(b.prochaine_echeance_date || "")),
    [plans]
  );

  const selectClass =
    "w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t("preventif.title", "Maintenance préventive & Planning")}</h2>
          <p className="text-text-muted">
            {t("preventif.subtitle", "Gammes périodiques calendaires ou sur compteur et génération automatique d'OT.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void handleGenerateDueOts()} disabled={loading}>
            <Play size={16} /> {t("preventif.generateButton", "Générer les OT dus")}
          </Button>
          <Button onClick={openCreateModal}>
            <Plus size={18} /> {t("preventif.newButton", "Nouveau plan préventif")}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-success/40 bg-success/10 text-success"
              : "border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-400"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sous-onglets Gammes vs Planning */}
      <div className="flex gap-2 border-b border-border-default pb-3">
        <button
          type="button"
          onClick={() => setSubTab("gammes")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            subTab === "gammes"
              ? "bg-brand-600 text-white"
              : "bg-bg-elevated dark:bg-dark-elevated text-text-secondary hover:text-text-primary border border-border-default"
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          {t("preventif.tabs.gammes", "Gammes préventives")}
        </button>
        <button
          type="button"
          onClick={() => setSubTab("planning")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            subTab === "planning"
              ? "bg-brand-600 text-white"
              : "bg-bg-elevated dark:bg-dark-elevated text-text-secondary hover:text-text-primary border border-border-default"
          }`}
        >
          <Calendar className="h-4 w-4" />
          {t("preventif.tabs.planning", "Planning des échéances")}
        </button>
      </div>

      {subTab === "gammes" ? (
        <DataTable
          data={plans}
          columns={columns}
          filterConfigs={filterConfigs}
          searchFields={["titre", "equipement_nom", "periodicite_type", "prochaine_echeance_date"]}
          onEdit={openEditModal}
          onDelete={(p) => setDeleteTarget(p)}
          emptyState={
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-bg-elevated dark:bg-dark-elevated p-12 text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center">
                <CalendarClock className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-text-primary">
                  {t("preventif.empty", "Aucun plan de maintenance préventive configuré")}
                </p>
                <p className="text-xs text-text-muted">
                  {t("preventif.subtitle", "Gammes périodiques calendaires ou sur compteur et génération automatique d'OT.")}
                </p>
              </div>
              <div>
                <Button onClick={openCreateModal}>
                  <Plus size={16} /> {t("preventif.newButton", "Nouveau plan préventif")}
                </Button>
              </div>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedPlanning.length === 0 ? (
            <div className="col-span-full rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated p-8 text-center text-sm text-text-muted">
              {t("preventif.empty", "Aucun plan de maintenance préventive configuré")}
            </div>
          ) : (
            sortedPlanning.map((item) => {
              const isOverdue = item.periodicite_type === "Calendaire" && item.prochaine_echeance_date <= todayIso;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        isOverdue ? "bg-danger/10 text-danger" : "bg-brand-500/10 text-brand-600 dark:text-brand-400"
                      }`}
                    >
                      {item.periodicite_type === "Calendaire"
                        ? item.prochaine_echeance_date
                        : `${t("preventif.threshold", "Seuil")} ${item.prochain_seuil_compteur}`}
                    </span>
                    <span className="text-xs text-text-muted">{item.periodicite_type}</span>
                  </div>
                  <h4 className="font-semibold text-sm text-text-primary">{item.titre}</h4>
                  <p className="text-xs text-text-muted">{item.equipement_nom}</p>
                </div>
              );
            })
          )}
        </div>
      )}

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-semibold text-text-primary">
                  {editingItem
                    ? t("preventif.form.editTitle", "Modifier le plan préventif")
                    : t("preventif.form.title", "Nouveau plan préventif")}
                </h3>
                <p className="text-xs text-text-muted">
                  {t("common.requiredHint", "Les champs marqués d'un * sont obligatoires.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("preventif.columns.equipement", "Équipement")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                {equipements.length > 0 ? (
                  <select
                    required
                    value={formData.equipement_id}
                    onChange={(e) => setFormData({ ...formData, equipement_id: e.target.value })}
                    className={selectClass}
                  >
                    <option value="">{t("ordres.form.selectEquipement", "Sélectionner un équipement...")}</option>
                    {equipements.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nom} ({eq.localisation})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={formData.equipement_id}
                    onChange={(e) => setFormData({ ...formData, equipement_id: e.target.value })}
                    required
                  />
                )}
              </div>

              <Input
                label={t("preventif.columns.titre", "Intitulé de la gamme préventive")}
                value={formData.titre}
                onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
                placeholder="Ex. Contrôle annuel chaudière & brûleur"
                required
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-secondary">
                    {t("preventif.form.type", "Type de déclenchement")}
                    <span className="text-red-500 ml-1 font-bold">*</span>
                  </label>
                  <select
                    required
                    value={formData.periodicite_type}
                    onChange={(e) =>
                      setFormData({ ...formData, periodicite_type: e.target.value as "Calendaire" | "Compteur" })
                    }
                    className={selectClass}
                  >
                    <option value="Calendaire">{t("preventif.types.calendaire", "Calendaire (jours)")}</option>
                    <option value="Compteur">{t("preventif.types.compteur", "Compteur (heures / km)")}</option>
                  </select>
                </div>

                <Input
                  label={
                    formData.periodicite_type === "Calendaire"
                      ? t("preventif.form.intervalDays", "Fréquence (en jours)")
                      : t("preventif.form.intervalCounter", "Pas du compteur")
                  }
                  type="number"
                  min="1"
                  value={formData.periodicite_valeur}
                  onChange={(e) => setFormData({ ...formData, periodicite_valeur: e.target.value })}
                  required
                />
              </div>

              {formData.periodicite_type === "Calendaire" ? (
                <Input
                  label={t("preventif.columns.echeance", "Prochaine date d'échéance")}
                  type="date"
                  value={formData.prochaine_echeance_date}
                  onChange={(e) => setFormData({ ...formData, prochaine_echeance_date: e.target.value })}
                  required
                />
              ) : (
                <Input
                  label={t("preventif.form.nextThreshold", "Prochain seuil compteur à atteindre")}
                  type="number"
                  min="1"
                  value={formData.prochain_seuil_compteur}
                  onChange={(e) => setFormData({ ...formData, prochain_seuil_compteur: e.target.value })}
                  required
                />
              )}

              <label className="inline-flex items-center gap-2 text-sm text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.actif}
                  onChange={(e) => setFormData({ ...formData, actif: e.target.checked })}
                  className="rounded border-slate-400 text-brand-600"
                />
                {t("preventif.form.activeLabel", "Plan actif (génération automatique activée)")}
              </label>

              <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={!isFormValid}>
                  {t("common.save")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        itemLabel={deleteTarget?.titre || ""}
      />
    </div>
  );
}