import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { listOrdresTravaux, createOrdreTravaux } from "@core/ipc/client";

interface OTRow { id: string; numero: string; di_id: string; type_ot: string; priorite: string; technicien_id: string | null; statut: string; heures_passees: number; }

export function OrdresTravauxView() {
  const { t } = useTranslation();
  const [ordres, setOrdres] = useState<OTRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ di_id: "", equipement_id: "", type_ot: "Curatif", priorite: "P3", prestataire_externe: "", date_planifiee: "", duree_estimee_h: "", taux_horaire: "" });

  const loadOrdres = async () => { setLoading(true); try { setOrdres((await listOrdresTravaux()) || []); } catch (e) { console.error(e); } finally { setLoading(false); } };
  useEffect(() => { void loadOrdres(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      await createOrdreTravaux({
        di_id: formData.di_id, equipement_id: formData.equipement_id, type_ot: formData.type_ot, priorite: formData.priorite,
        prestataire_externe: formData.prestataire_externe || undefined, date_planifiee: formData.date_planifiee || undefined,
        duree_estimee_h: formData.duree_estimee_h ? parseFloat(formData.duree_estimee_h) : undefined,
        taux_horaire: formData.taux_horaire ? parseFloat(formData.taux_horaire) : undefined,
      });
      setShowForm(false); await loadOrdres();
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div><h2 className="text-xl font-bold">{t("ordres.title")}</h2><p className="text-text-muted">{t("ordres.subtitle")}</p></div>
        <Button onClick={() => setShowForm(true)}><Plus size={18} /> {t("ordres.newButton")}</Button>
      </div>
      <div className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-bg-subtle dark:bg-dark-subtle"><tr>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("ordres.columns.numero")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("ordres.columns.type")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("ordres.columns.priorite")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("ordres.columns.statut")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("ordres.columns.heures")}</th>
            </tr></thead>
            <tbody className="divide-y divide-border-default dark:divide-dark-border">
              {ordres.map((ot) => (
                <tr key={ot.id} className="hover:bg-bg-subtle/50 dark:hover:bg-dark-subtle/50">
                  <td className="px-4 py-3 text-text-primary font-mono">{ot.numero}</td>
                  <td className="px-4 py-3 text-text-muted">{ot.type_ot}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${ot.priorite === "P1" ? "bg-danger/10 text-danger" : ot.priorite === "P2" ? "bg-warning/10 text-warning" : "bg-brand-100 text-brand-700"}`}>{ot.priorite}</span></td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${ot.statut === "PLANIFIE"||ot.statut==="Planifie" ? "bg-brand-100 text-brand-700" : ot.statut === "EN_COURS"||ot.statut==="EnCours" ? "bg-warning/10 text-warning" : ot.statut === "TERMINE"||ot.statut==="Termine" ? "bg-success/10 text-success" : "bg-dark-border text-text-muted"}`}>{ot.statut}</span></td>
                  <td className="px-4 py-3 text-text-muted">{ot.heures_passees} h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showForm && (
        <div className="rounded-xl border border-border-default bg-bg-elevated p-6 dark:bg-dark-elevated dark:border-dark-border">
          <h3 className="text-lg font-semibold mb-4">{t("ordres.form.title")}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.di")}</label><Input value={formData.di_id} onChange={(e) => setFormData({...formData, di_id: e.target.value})} required placeholder="UUID DI" /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">Equipement (UUID)</label><Input value={formData.equipement_id} onChange={(e) => setFormData({...formData, equipement_id: e.target.value})} required /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.typeOt")}</label><select value={formData.type_ot} onChange={(e) => setFormData({...formData, type_ot: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="Curatif">Curatif</option><option value="Preventif">Preventif</option><option value="Reglementaire">Reglementaire</option><option value="TravauxNeufs">Travaux Neufs</option></select></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.priorite")}</label><select value={formData.priorite} onChange={(e) => setFormData({...formData, priorite: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="P1">P1 - Critique</option><option value="P2">P2 - Urgente</option><option value="P3">P3 - Normale</option><option value="P4">P4 - Basse</option></select></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.prestataireExterne")}</label><Input value={formData.prestataire_externe} onChange={(e) => setFormData({...formData, prestataire_externe: e.target.value})} /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.datePlanifiee")}</label><Input type="date" value={formData.date_planifiee} onChange={(e) => setFormData({...formData, date_planifiee: e.target.value})} /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.dureeEstimee")}</label><Input type="number" value={formData.duree_estimee_h} onChange={(e) => setFormData({...formData, duree_estimee_h: e.target.value})} /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("ordres.form.tauxHoraire")}</label><Input type="number" value={formData.taux_horaire} onChange={(e) => setFormData({...formData, taux_horaire: e.target.value})} /></div>
            <div className="md:col-span-2 flex gap-3"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{t("common.cancel")}</Button><Button type="submit" disabled={loading}>{loading ? t("common.loading") : t("common.save")}</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
