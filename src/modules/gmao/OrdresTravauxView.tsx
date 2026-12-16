import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, X, Wrench, AlertTriangle } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { DataTable, type DataTableColumn, type DataTableFilterConfig } from "@shared/components/DataTable";
import { ConfirmDeleteModal } from "@shared/components/ConfirmDeleteModal";
import {
  listOrdresTravaux,
  createOrdreTravaux,
  updateOrdreTravaux,
  listDemandesIntervention,
  listEquipements,
} from "@core/ipc/client";
import { useReferentiels } from "@core/referentiels";

interface OTRow {
  id: string;
  numero: string;
  di_id: string;
  equipement_id?: string;
  type_ot: string;
  priorite: string;
  technicien_id: string | null;
  prestataire_externe?: string | null;
  date_planifiee?: string | null;
  duree_estimee_h?: number | null;
  taux_horaire?: number | null;
  dta_valide?: boolean;
  statut: string;
  heures_passees: number;
}

export function OrdresTravauxView() {
  const { t } = useTranslation();
  const { items: priorites } = useReferentiels("urgence_priorite");

  const [ordres, setOrdres] = useState<OTRow[]>([]);
  const [demandes, setDemandes] = useState<{ id: string; numero: string; anomalie: string }[]>([]);
  const [equipements, setEquipements] = useState<{ id: string; nom: string; presence_amiante?: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<OTRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OTRow | null>(null);

  const [formData, setFormData] = useState({
    di_id: "",
    equipement_id: "",
    type_ot: "Curatif",
    priorite: "P3",
    prestataire_externe: "",
    date_planifiee: "",
    duree_estimee_h: "",
    taux_horaire: "",
    dta_valide: false,
    statut: "Planifie",
  });

  const loadOrdres = async () => {
    setLoading(true);
    try {
      const [ots, dis, eqs] = await Promise.all([
        listOrdresTravaux(),
        listDemandesIntervention(),
        listEquipements(),
      ]);
      setOrdres(ots || []);
      setDemandes(dis || []);
      setEquipements(eqs || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrdres();
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) setShowForm(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showForm, loading]);

  const selectedEquipement = useMemo(
    () => equipements.find((e) => e.id === formData.equipement_id),
    [equipements, formData.equipement_id]
  );
  const requiresDta = Boolean(selectedEquipement?.presence_amiante);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      di_id: demandes[0]?.id || "",
      equipement_id: equipements[0]?.id || "",
      type_ot: "Curatif",
      priorite: priorites.find((p) => p.code === "P3")?.code || priorites[0]?.code || "P3",
      prestataire_externe: "",
      date_planifiee: "",
      duree_estimee_h: "",
      taux_horaire: "",
      dta_valide: false,
      statut: "Planifie",
    });
    setShowForm(true);
  };

  const openEditModal = (ot: OTRow) => {
    setEditingItem(ot);
    setFormData({
      di_id: ot.di_id || "",
      equipement_id: ot.equipement_id || "",
      type_ot: ot.type_ot || "Curatif",
      priorite: ot.priorite || "P3",
      prestataire_externe: ot.prestataire_externe || "",
      date_planifiee: ot.date_planifiee || "",
      duree_estimee_h: ot.duree_estimee_h !== null && ot.duree_estimee_h !== undefined ? String(ot.duree_estimee_h) : "",
      taux_horaire: ot.taux_horaire !== null && ot.taux_horaire !== undefined ? String(ot.taux_horaire) : "",
      dta_valide: Boolean(ot.dta_valide),
      statut: ot.statut || "Planifie",
    });
    setShowForm(true);
  };

  const isFormValid =
    formData.equipement_id.trim() !== "" &&
    formData.type_ot.trim() !== "" &&
    formData.priorite.trim() !== "" &&
    (!requiresDta || formData.dta_valide);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setLoading(true);
    try {
      const payload = {
        diId: formData.di_id.trim() || undefined,
        di_id: formData.di_id.trim() || undefined,
        equipementId: formData.equipement_id.trim(),
        equipement_id: formData.equipement_id.trim(),
        typeOt: formData.type_ot,
        type_ot: formData.type_ot,
        priorite: formData.priorite,
        prestataireExterne: formData.prestataire_externe.trim() || undefined,
        prestataire_externe: formData.prestataire_externe.trim() || undefined,
        datePlanifiee: formData.date_planifiee || undefined,
        date_planifiee: formData.date_planifiee || undefined,
        dureeEstimeeH: formData.duree_estimee_h ? parseFloat(formData.duree_estimee_h) : undefined,
        duree_estimee_h: formData.duree_estimee_h ? parseFloat(formData.duree_estimee_h) : undefined,
        tauxHoraire: formData.taux_horaire ? parseFloat(formData.taux_horaire) : undefined,
        taux_horaire: formData.taux_horaire ? parseFloat(formData.taux_horaire) : undefined,
        dtaValide: formData.dta_valide,
        dta_valide: formData.dta_valide,
        statut: formData.statut,
      };
      if (editingItem) {
        await updateOrdreTravaux(editingItem.id, payload);
      } else {
        await createOrdreTravaux(payload);
      }
      setShowForm(false);
      setEditingItem(null);
      await loadOrdres();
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
      await updateOrdreTravaux(deleteTarget.id, { statut: "Annule" });
      setDeleteTarget(null);
      await loadOrdres();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const columns: DataTableColumn<OTRow>[] = useMemo(
    () => [
      {
        key: "numero",
        title: t("ordres.columns.numero"),
        render: (ot) => <span className="font-mono text-xs font-semibold text-text-primary">{ot.numero}</span>,
      },
      {
        key: "type_ot",
        title: t("ordres.columns.type"),
        render: (ot) => <span className="text-text-muted">{ot.type_ot}</span>,
      },
      {
        key: "priorite",
        title: t("ordres.columns.priorite"),
        render: (ot) => (
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              ot.priorite === "P1"
                ? "bg-danger/10 text-danger"
                : ot.priorite === "P2"
                ? "bg-warning/10 text-warning"
                : "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
            }`}
          >
            {ot.priorite}
          </span>
        ),
      },
      {
        key: "statut",
        title: t("ordres.columns.statut"),
        render: (ot) => (
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              ot.statut === "PLANIFIE" || ot.statut === "Planifie"
                ? "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                : ot.statut === "EN_COURS" || ot.statut === "EnCours"
                ? "bg-warning/10 text-warning"
                : ot.statut === "TERMINE" || ot.statut === "Termine"
                ? "bg-success/10 text-success"
                : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
            }`}
          >
            {ot.statut}
          </span>
        ),
      },
      {
        key: "heures_passees",
        title: t("ordres.columns.heures"),
        render: (ot) => <span className="text-text-muted">{ot.heures_passees ?? 0} h</span>,
      },
    ],
    [t]
  );

  const filterConfigs: DataTableFilterConfig[] = useMemo(
    () => [
      {
        key: "type_ot",
        label: t("ordres.columns.type"),
        options: [
          { value: "Curatif", label: t("ordres.types.curatif", "Curatif") },
          { value: "Preventif", label: t("ordres.types.preventif", "Préventif") },
          { value: "Reglementaire", label: t("ordres.types.reglementaire", "Réglementaire") },
          { value: "TravauxNeufs", label: t("ordres.types.travauxNeufs", "Travaux neufs") },
        ],
      },
      {
        key: "priorite",
        label: t("ordres.columns.priorite"),
        options: priorites.map((p) => ({ value: p.code, label: p.libelle })),
      },
      {
        key: "statut",
        label: t("ordres.columns.statut"),
        options: Array.from(new Set(ordres.map((o) => o.statut))).map((s) => ({ value: s, label: s })),
      },
    ],
    [t, priorites, ordres]
  );

  const selectClass =
    "w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t("ordres.title")}</h2>
          <p className="text-text-muted">{t("ordres.subtitle")}</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={18} /> {t("ordres.newButton")}
        </Button>
      </div>

      <DataTable
        data={ordres}
        columns={columns}
        filterConfigs={filterConfigs}
        searchFields={["numero", "type_ot", "priorite", "statut", "prestataire_externe"]}
        onEdit={openEditModal}
        onDelete={(ot) => setDeleteTarget(ot)}
        emptyState={
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-bg-elevated dark:bg-dark-elevated p-12 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center">
              <Wrench className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-text-primary">
                {t("ordres.empty", "Aucun ordre de travaux planifié")}
              </p>
              <p className="text-xs text-text-muted">{t("ordres.subtitle")}</p>
            </div>
            <div>
              <Button onClick={openCreateModal}>
                <Plus size={16} /> {t("ordres.newButton")}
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
                  {editingItem ? t("ordres.form.editTitle") : t("ordres.form.title")}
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
                  {t("ordres.form.di", "Demande d'intervention liée")}
                </label>
                {demandes.length > 0 ? (
                  <select
                    value={formData.di_id}
                    onChange={(e) => setFormData({ ...formData, di_id: e.target.value })}
                    className={selectClass}
                  >
                    <option value="">{t("ordres.form.noDi", "Aucune (création directe)")}</option>
                    {demandes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.numero} — {d.anomalie}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={formData.di_id}
                    onChange={(e) => setFormData({ ...formData, di_id: e.target.value })}
                    placeholder={t("ordres.form.diPlaceholder", "Identifiant de la DI (optionnel)")}
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("ordres.form.equipement", "Équipement concerné")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                {equipements.length > 0 ? (
                  <select
                    required
                    value={formData.equipement_id}
                    onChange={(e) => setFormData({ ...formData, equipement_id: e.target.value, dta_valide: false })}
                    className={selectClass}
                  >
                    <option value="">{t("ordres.form.selectEquipement", "Sélectionner un équipement...")}</option>
                    {equipements.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nom} {eq.presence_amiante ? "⚠️ [DTA Amiante]" : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={formData.equipement_id}
                    onChange={(e) => setFormData({ ...formData, equipement_id: e.target.value })}
                    placeholder={t("ordres.form.equipementPlaceholder", "Identifiant de l'équipement")}
                    required
                  />
                )}
              </div>

              {requiresDta && (
                <div className="md:col-span-2 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold text-sm">
                    <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                    <span>{t("ordres.dta.warningTitle", "Verrouillage sécurité : Présence d'Amiante (DTA)")}</span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    {t(
                      "ordres.dta.warningBody",
                      "Cet équipement fait l'objet d'un repérage amiante. La consultation préalable du Dossier Technique Amiante (DTA) est obligatoire avant toute intervention."
                    )}
                  </p>
                  <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-text-primary cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={formData.dta_valide}
                      onChange={(e) => setFormData({ ...formData, dta_valide: e.target.checked })}
                      className="h-4 w-4 rounded border-amber-500 text-amber-600 focus:ring-amber-500"
                    />
                    <span>
                      {t("ordres.dta.checkbox", "Je certifie avoir consulté le Dossier Technique Amiante (DTA)")}
                      <span className="text-red-500 ml-1 font-bold">*</span>
                    </span>
                  </label>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("ordres.form.typeOt", "Type d'ordre de travaux")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={formData.type_ot}
                  onChange={(e) => setFormData({ ...formData, type_ot: e.target.value })}
                  className={selectClass}
                >
                  <option value="Curatif">{t("ordres.types.curatif", "Curatif")}</option>
                  <option value="Preventif">{t("ordres.types.preventif", "Préventif")}</option>
                  <option value="Reglementaire">{t("ordres.types.reglementaire", "Réglementaire / Levée de réserve")}</option>
                  <option value="TravauxNeufs">{t("ordres.types.travauxNeufs", "Travaux neufs")}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("ordres.form.priorite", "Priorité")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={formData.priorite}
                  onChange={(e) => setFormData({ ...formData, priorite: e.target.value })}
                  className={selectClass}
                >
                  {priorites.map((p) => (
                    <option key={p.id} value={p.code}>
                      {p.libelle}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label={t("ordres.form.prestataireExterne", "Prestataire externe")}
                value={formData.prestataire_externe}
                onChange={(e) => setFormData({ ...formData, prestataire_externe: e.target.value })}
                placeholder={t("ordres.form.prestatairePlaceholder", "Entreprise sous-traitante (optionnel)")}
              />

              <Input
                label={t("ordres.form.datePlanifiee", "Date planifiée")}
                type="date"
                value={formData.date_planifiee}
                onChange={(e) => setFormData({ ...formData, date_planifiee: e.target.value })}
              />

              <Input
                label={t("ordres.form.dureeEstimee", "Durée estimée (heures)")}
                type="number"
                step="0.5"
                value={formData.duree_estimee_h}
                onChange={(e) => setFormData({ ...formData, duree_estimee_h: e.target.value })}
              />

              <Input
                label={t("ordres.form.tauxHoraire", "Taux horaire (€/h)")}
                type="number"
                step="0.01"
                value={formData.taux_horaire}
                onChange={(e) => setFormData({ ...formData, taux_horaire: e.target.value })}
              />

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

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        itemLabel={deleteTarget?.numero || ""}
        loading={loading}
      />
    </div>
  );
}