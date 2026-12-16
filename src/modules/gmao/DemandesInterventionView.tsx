import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, X, ClipboardList, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { DataTable, type DataTableColumn, type DataTableFilterConfig } from "@shared/components/DataTable";
import { ConfirmDeleteModal } from "@shared/components/ConfirmDeleteModal";
import {
  listDemandesIntervention,
  createDemandeIntervention,
  qualifyDemandeIntervention,
  rejectDemandeIntervention,
  listEquipements,
} from "@core/ipc/client";
import { useReferentiels } from "@core/referentiels";

interface DIRow {
  id: string;
  numero: string;
  equipement_id: string;
  localisation: string;
  anomalie: string;
  urgence: string;
  statut: string;
}

export function DemandesInterventionView() {
  const { t } = useTranslation();
  const { items: localisations } = useReferentiels("localisation");
  const { items: urgences } = useReferentiels("urgence_priorite");

  const [demandes, setDemandes] = useState<DIRow[]>([]);
  const [equipements, setEquipements] = useState<{ id: string; nom: string; localisation: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<DIRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<DIRow | null>(null);
  const [rejectMotif, setRejectMotif] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DIRow | null>(null);

  const [formData, setFormData] = useState({
    equipement_id: "",
    localisation: "",
    anomalie: "",
    urgence: "P3",
  });

  const loadDemandes = async () => {
    setLoading(true);
    try {
      const [dis, eqs] = await Promise.all([listDemandesIntervention(), listEquipements()]);
      setDemandes(dis || []);
      setEquipements(eqs || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDemandes();
  }, []);

  useEffect(() => {
    if (!showForm && !rejectTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        setShowForm(false);
        setRejectTarget(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showForm, rejectTarget, loading]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      equipement_id: equipements[0]?.id || "",
      localisation: equipements[0]?.localisation || localisations[0]?.libelle || "",
      anomalie: "",
      urgence: urgences.find((u) => u.code === "P3")?.code || urgences[0]?.code || "P3",
    });
    setShowForm(true);
  };

  const openEditModal = (di: DIRow) => {
    setEditingItem(di);
    setFormData({
      equipement_id: di.equipement_id || "",
      localisation: di.localisation || "",
      anomalie: di.anomalie || "",
      urgence: di.urgence || "P3",
    });
    setShowForm(true);
  };

  const isFormValid =
    formData.equipement_id.trim() !== "" &&
    formData.localisation.trim() !== "" &&
    formData.anomalie.trim() !== "" &&
    formData.urgence.trim() !== "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setLoading(true);
    try {
      await createDemandeIntervention({
        equipementId: formData.equipement_id.trim(),
        equipement_id: formData.equipement_id.trim(),
        localisation: formData.localisation.trim(),
        anomalie: formData.anomalie.trim(),
        urgence: formData.urgence,
      });
      setShowForm(false);
      setEditingItem(null);
      await loadDemandes();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleQualify = async (diId: string) => {
    setLoading(true);
    try {
      await qualifyDemandeIntervention({ diId, di_id: diId, statut: "Qualifiee" });
      await loadDemandes();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectMotif.trim()) return;
    setLoading(true);
    try {
      await rejectDemandeIntervention({
        diId: rejectTarget.id,
        di_id: rejectTarget.id,
        motif: rejectMotif.trim(),
      });
      setRejectTarget(null);
      setRejectMotif("");
      await loadDemandes();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await rejectDemandeIntervention({
        diId: deleteTarget.id,
        di_id: deleteTarget.id,
        motif: "Suppression utilisateur",
      });
      setDeleteTarget(null);
      await loadDemandes();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const columns: DataTableColumn<DIRow>[] = useMemo(
    () => [
      {
        key: "numero",
        title: t("demandes.columns.numero"),
        render: (di) => <span className="font-mono text-xs font-semibold text-text-primary">{di.numero}</span>,
      },
      {
        key: "localisation",
        title: t("demandes.columns.localisation"),
        render: (di) => <span className="text-text-muted">{di.localisation}</span>,
      },
      {
        key: "anomalie",
        title: t("demandes.columns.anomalie"),
        render: (di) => <span className="text-text-primary">{di.anomalie}</span>,
      },
      {
        key: "urgence",
        title: t("demandes.columns.urgence"),
        render: (di) => (
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              di.urgence === "P1"
                ? "bg-danger/10 text-danger"
                : di.urgence === "P2"
                ? "bg-warning/10 text-warning"
                : "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
            }`}
          >
            {di.urgence}
          </span>
        ),
      },
      {
        key: "statut",
        title: t("demandes.columns.statut"),
        render: (di) => (
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              di.statut === "NOUVELLE" || di.statut === "Nouvelle"
                ? "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                : di.statut === "QUALIFIEE" || di.statut === "Qualifiee"
                ? "bg-success/10 text-success"
                : di.statut === "REJETEE" || di.statut === "Rejetee"
                ? "bg-danger/10 text-danger"
                : "bg-warning/10 text-warning"
            }`}
          >
            {di.statut}
          </span>
        ),
      },
      {
        key: "workflow",
        title: t("demandes.columns.workflow", "Qualification"),
        sortable: false,
        render: (di) =>
          di.statut === "NOUVELLE" || di.statut === "Nouvelle" ? (
            <div className="flex items-center gap-1.5">
              <Button size="sm" onClick={() => void handleQualify(di.id)}>
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                {t("demandes.actions.qualify", "Qualifier")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setRejectTarget(di);
                  setRejectMotif("");
                }}
              >
                <XCircle className="h-3.5 w-3.5 mr-1" />
                {t("demandes.actions.reject", "Rejeter")}
              </Button>
            </div>
          ) : (
            <span className="text-xs text-text-muted">-</span>
          ),
      },
    ],
    [t]
  );

  const filterConfigs: DataTableFilterConfig[] = useMemo(
    () => [
      {
        key: "urgence",
        label: t("demandes.columns.urgence"),
        options: urgences.map((u) => ({ value: u.code, label: u.libelle })),
      },
      {
        key: "statut",
        label: t("demandes.columns.statut"),
        options: Array.from(new Set(demandes.map((d) => d.statut))).map((s) => ({ value: s, label: s })),
      },
    ],
    [t, urgences, demandes]
  );

  const selectClass =
    "w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t("demandes.title")}</h2>
          <p className="text-text-muted">{t("demandes.subtitle")}</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={18} /> {t("demandes.newButton")}
        </Button>
      </div>

      <DataTable
        data={demandes}
        columns={columns}
        filterConfigs={filterConfigs}
        searchFields={["numero", "localisation", "anomalie", "urgence", "statut"]}
        onEdit={openEditModal}
        onDelete={(di) => setDeleteTarget(di)}
        emptyState={
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-bg-elevated dark:bg-dark-elevated p-12 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-text-primary">
                {t("demandes.empty", "Aucune demande d'intervention enregistrée")}
              </p>
              <p className="text-xs text-text-muted">{t("demandes.subtitle")}</p>
            </div>
            <div>
              <Button onClick={openCreateModal}>
                <Plus size={16} /> {t("demandes.newButton")}
              </Button>
            </div>
          </div>
        }
      />

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4"
          onClick={() => !loading && setShowForm(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-semibold text-text-primary">
                  {editingItem
                    ? t("demandes.form.editTitle", "Modifier la demande d'intervention")
                    : t("demandes.form.title")}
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

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("demandes.form.equipement")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                {equipements.length > 0 ? (
                  <select
                    required
                    value={formData.equipement_id}
                    onChange={(e) => {
                      const eq = equipements.find((item) => item.id === e.target.value);
                      setFormData({
                        ...formData,
                        equipement_id: e.target.value,
                        localisation: eq?.localisation || formData.localisation,
                      });
                    }}
                    className={selectClass}
                  >
                    <option value="">{t("demandes.form.selectEquipement", "Sélectionner un équipement...")}</option>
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
                    placeholder={t("demandes.form.equipementPlaceholder", "Identifiant de l'équipement")}
                    required
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("demandes.form.localisation")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <input
                  list="di-localisations-list"
                  required
                  value={formData.localisation}
                  onChange={(e) => setFormData({ ...formData, localisation: e.target.value })}
                  placeholder={t("demandes.form.localisationPlaceholder", "Bâtiment, étage ou local")}
                  className={selectClass}
                />
                <datalist id="di-localisations-list">
                  {localisations.map((loc) => (
                    <option key={loc.id} value={loc.libelle} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-2">
                <Input
                  label={t("demandes.form.anomalie")}
                  value={formData.anomalie}
                  onChange={(e) => setFormData({ ...formData, anomalie: e.target.value })}
                  placeholder={t("demandes.form.anomaliePlaceholder", "Décrivez précisément le dysfonctionnement constaté")}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("demandes.form.urgence")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={formData.urgence}
                  onChange={(e) => setFormData({ ...formData, urgence: e.target.value })}
                  className={selectClass}
                >
                  {urgences.map((u) => (
                    <option key={u.id} value={u.code}>
                      {u.libelle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={loading || !isFormValid}>
                  {loading ? t("common.loading") : t("common.save")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4"
          onClick={() => !loading && setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-text-primary">{t("demandes.form.rejectTitle")}</h3>
            <form onSubmit={handleConfirmReject} className="space-y-4">
              <Input
                label={t("demandes.form.rejectMotif", "Motif du rejet")}
                value={rejectMotif}
                onChange={(e) => setRejectMotif(e.target.value)}
                placeholder={t("demandes.form.rejectMotifPlaceholder", "Précisez la raison du refus")}
                required
              />
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={loading || !rejectMotif.trim()}>
                  {t("demandes.actions.reject", "Rejeter")}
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
        itemLabel={deleteTarget ? `${deleteTarget.numero} — ${deleteTarget.anomalie}` : ""}
        loading={loading}
      />
    </div>
  );
}