import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Upload, AlertTriangle, X, Wrench } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { DataTable, type DataTableColumn, type DataTableFilterConfig } from "@shared/components/DataTable";
import { ConfirmDeleteModal } from "@shared/components/ConfirmDeleteModal";
import { listEquipements, createEquipement, updateEquipement, deleteEquipement } from "@core/ipc/client";
import { useReferentiels } from "@core/referentiels";

interface EquipementRow {
  id: string;
  asset_uuid: string;
  code_qr: string | null;
  nom: string;
  localisation: string;
  corps_etat: string;
  criticite: string;
  presence_amiante: boolean;
  compteur_type?: string;
  compteur_valeur?: number | null;
}

export function EquipementsView() {
  const { t } = useTranslation();
  const { items: localisations } = useReferentiels("localisation");
  const { items: corpsEtatList } = useReferentiels("corps_etat");
  const { items: criticiteList } = useReferentiels("criticite");
  const { items: compteurTypes } = useReferentiels("type_compteur");

  const [equipements, setEquipements] = useState<EquipementRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipementRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EquipementRow | null>(null);

  const [formData, setFormData] = useState({
    asset_uuid: "",
    code_qr: "",
    nom: "",
    localisation: "",
    corps_etat: "Electricite",
    criticite: "Secondaire",
    presence_amiante: false,
    compteur_type: "Aucun",
    compteur_valeur: "",
  });

  const loadEquipements = async () => {
    setLoading(true);
    try {
      setEquipements((await listEquipements()) || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEquipements();
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) setShowForm(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showForm, loading]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      asset_uuid: crypto.randomUUID(),
      code_qr: "",
      nom: "",
      localisation: localisations[0]?.libelle || "",
      corps_etat: corpsEtatList[0]?.code || "Electricite",
      criticite: criticiteList[criticiteList.length - 1]?.code || "Secondaire",
      presence_amiante: false,
      compteur_type: compteurTypes[0]?.code || "Aucun",
      compteur_valeur: "",
    });
    setShowForm(true);
  };

  const openEditModal = (eq: EquipementRow) => {
    setEditingItem(eq);
    setFormData({
      asset_uuid: eq.asset_uuid || "",
      code_qr: eq.code_qr || "",
      nom: eq.nom || "",
      localisation: eq.localisation || "",
      corps_etat: eq.corps_etat || "Electricite",
      criticite: eq.criticite || "Secondaire",
      presence_amiante: Boolean(eq.presence_amiante),
      compteur_type: eq.compteur_type || "Aucun",
      compteur_valeur: eq.compteur_valeur !== null && eq.compteur_valeur !== undefined ? String(eq.compteur_valeur) : "",
    });
    setShowForm(true);
  };

  const isFormValid =
    formData.asset_uuid.trim() !== "" &&
    formData.nom.trim() !== "" &&
    formData.localisation.trim() !== "" &&
    formData.corps_etat.trim() !== "" &&
    formData.criticite.trim() !== "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setLoading(true);
    try {
      const payload = {
        assetUuid: formData.asset_uuid.trim(),
        codeQr: formData.code_qr.trim() || undefined,
        nom: formData.nom.trim(),
        localisation: formData.localisation.trim(),
        corpsEtat: formData.corps_etat,
        criticite: formData.criticite,
        presenceAmiante: formData.presence_amiante,
        compteurType: formData.compteur_type,
        compteurValeur: formData.compteur_valeur !== "" ? parseFloat(formData.compteur_valeur) : undefined,
      };
      if (editingItem) {
        await updateEquipement(editingItem.id, payload);
      } else {
        await createEquipement(payload);
      }
      setShowForm(false);
      setEditingItem(null);
      await loadEquipements();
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
      await deleteEquipement(deleteTarget.id);
      setDeleteTarget(null);
      await loadEquipements();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const columns: DataTableColumn<EquipementRow>[] = useMemo(
    () => [
      {
        key: "nom",
        title: t("equipements.columns.nom"),
        render: (eq) => <span className="font-medium text-text-primary">{eq.nom}</span>,
      },
      {
        key: "localisation",
        title: t("equipements.columns.localisation"),
        render: (eq) => <span className="text-text-muted">{eq.localisation}</span>,
      },
      {
        key: "corps_etat",
        title: t("equipements.columns.corpsEtat"),
        render: (eq) => {
          const found = corpsEtatList.find((c) => c.code === eq.corps_etat);
          return <span className="text-text-muted">{found ? found.libelle : eq.corps_etat}</span>;
        },
      },
      {
        key: "criticite",
        title: t("equipements.columns.criticite"),
        render: (eq) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              eq.criticite === "Vitale"
                ? "bg-danger/10 text-danger"
                : eq.criticite === "Importante"
                ? "bg-warning/10 text-warning"
                : "bg-success/10 text-success"
            }`}
          >
            {eq.criticite}
          </span>
        ),
      },
      {
        key: "presence_amiante",
        title: t("equipements.columns.amiante"),
        render: (eq) =>
          eq.presence_amiante ? (
            <span className="inline-flex items-center gap-1 text-xs text-warning font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              DTA
            </span>
          ) : (
            <span className="text-xs text-text-muted">-</span>
          ),
      },
      {
        key: "code_qr",
        title: t("equipements.columns.qr"),
        render: (eq) => <span className="font-mono text-xs text-text-muted">{eq.code_qr || "-"}</span>,
      },
    ],
    [t, corpsEtatList]
  );

  const filterConfigs: DataTableFilterConfig[] = useMemo(
    () => [
      {
        key: "localisation",
        label: t("equipements.columns.localisation"),
        options: Array.from(new Set([...localisations.map((l) => l.libelle), ...equipements.map((e) => e.localisation)]))
          .filter(Boolean)
          .map((v) => ({ value: v, label: v })),
      },
      {
        key: "corps_etat",
        label: t("equipements.columns.corpsEtat"),
        options: corpsEtatList.map((c) => ({ value: c.code, label: c.libelle })),
      },
      {
        key: "criticite",
        label: t("equipements.columns.criticite"),
        options: criticiteList.map((c) => ({ value: c.code, label: c.libelle })),
      },
      {
        key: "presence_amiante",
        label: t("equipements.columns.amiante"),
        options: [
          { value: "true", label: "DTA Amiante" },
          { value: "false", label: t("common.none", "Aucun") },
        ],
      },
    ],
    [t, localisations, equipements, corpsEtatList, criticiteList]
  );

  const selectClass =
    "w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t("equipements.title")}</h2>
          <p className="text-text-muted">{t("equipements.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={openCreateModal}>
            <Plus size={18} /> {t("equipements.newButton")}
          </Button>
          <Button variant="outline" onClick={() => void loadEquipements()}>
            <Upload size={18} /> {t("equipements.importButton")}
          </Button>
        </div>
      </div>

      <DataTable
        data={equipements}
        columns={columns}
        filterConfigs={filterConfigs}
        searchFields={["nom", "localisation", "corps_etat", "criticite", "code_qr", "asset_uuid"]}
        onEdit={openEditModal}
        onDelete={(eq) => setDeleteTarget(eq)}
        emptyState={
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-bg-elevated dark:bg-dark-elevated p-12 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-brand-500/10 text-brand-500 flex items-center justify-center">
              <Wrench className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-text-primary">{t("equipements.empty")}</p>
              <p className="text-xs text-text-muted">{t("equipements.subtitle")}</p>
            </div>
            <div>
              <Button onClick={openCreateModal}>
                <Plus size={16} /> {t("equipements.newButton")}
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
                    ? t("equipements.form.editTitle", "Modifier l'équipement")
                    : t("equipements.form.title")}
                </h3>
                <p className="text-xs text-text-muted">
                  {t("common.requiredHint", "Les champs marqués d'un * sont obligatoires.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-text-primary"
                aria-label={t("common.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label={t("equipements.form.assetUuid")}
                value={formData.asset_uuid}
                onChange={(e) => setFormData({ ...formData, asset_uuid: e.target.value })}
                required
              />
              <Input
                label={t("equipements.form.codeQr")}
                value={formData.code_qr}
                onChange={(e) => setFormData({ ...formData, code_qr: e.target.value })}
              />
              <Input
                label={t("equipements.form.nom")}
                value={formData.nom}
                onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("equipements.form.localisation")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <input
                  list="equipements-localisations-list"
                  required
                  value={formData.localisation}
                  onChange={(e) => setFormData({ ...formData, localisation: e.target.value })}
                  className={selectClass}
                />
                <datalist id="equipements-localisations-list">
                  {localisations.map((loc) => (
                    <option key={loc.id} value={loc.libelle} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("equipements.form.corpsEtat")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={formData.corps_etat}
                  onChange={(e) => setFormData({ ...formData, corps_etat: e.target.value })}
                  className={selectClass}
                >
                  {corpsEtatList.map((ce) => (
                    <option key={ce.id} value={ce.code}>
                      {ce.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("equipements.form.criticite")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={formData.criticite}
                  onChange={(e) => setFormData({ ...formData, criticite: e.target.value })}
                  className={selectClass}
                >
                  {criticiteList.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("equipements.form.compteurType")}
                </label>
                <select
                  value={formData.compteur_type}
                  onChange={(e) => setFormData({ ...formData, compteur_type: e.target.value })}
                  className={selectClass}
                >
                  {compteurTypes.map((ct) => (
                    <option key={ct.id} value={ct.code}>
                      {ct.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label={t("equipements.form.compteurValeur")}
                type="number"
                value={formData.compteur_valeur}
                onChange={(e) => setFormData({ ...formData, compteur_valeur: e.target.value })}
              />
              <div className="md:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-text-primary cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-400 text-brand-600 focus:ring-brand-500"
                    checked={formData.presence_amiante}
                    onChange={(e) => setFormData({ ...formData, presence_amiante: e.target.checked })}
                  />
                  {t("equipements.form.presenceAmiante")}
                </label>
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

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        itemLabel={deleteTarget?.nom || ""}
        loading={loading}
      />
    </div>
  );
}