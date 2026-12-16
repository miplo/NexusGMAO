import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { listDemandesIntervention, createDemandeIntervention, qualifyDemandeIntervention, rejectDemandeIntervention } from "@core/ipc/client";

interface DIRow { id: string; numero: string; equipement_id: string; localisation: string; anomalie: string; urgence: string; statut: string; }

export function DemandesInterventionView() {
  const { t } = useTranslation();
  const [demandes, setDemandes] = useState<DIRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ equipement_id: "", localisation: "", anomalie: "", urgence: "P3" });

  const loadDemandes = async () => { setLoading(true); try { setDemandes((await listDemandesIntervention()) || []); } catch (e) { console.error(e); } finally { setLoading(false); } };
  useEffect(() => { void loadDemandes(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try { await createDemandeIntervention(formData); setShowForm(false); await loadDemandes(); } catch (e) { console.error(e); } finally { setLoading(false); }
  };
  const handleQualify = async (diId: string) => { setLoading(true); try { await qualifyDemandeIntervention({ di_id: diId, statut: "Qualifiee" }); await loadDemandes(); } catch (e) { console.error(e); } finally { setLoading(false); } };
  const handleReject = async (diId: string) => { const motif = prompt("Motif du rejet :"); if (!motif) return; setLoading(true); try { await rejectDemandeIntervention({ di_id: diId, motif }); await loadDemandes(); } catch (e) { console.error(e); } finally { setLoading(false); } };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div><h2 className="text-xl font-bold">{t("demandes.title")}</h2><p className="text-text-muted">{t("demandes.subtitle")}</p></div>
        <Button onClick={() => setShowForm(true)}><Plus size={18} /> {t("demandes.newButton")}</Button>
      </div>
      <div className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-bg-subtle dark:bg-dark-subtle"><tr>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("demandes.columns.numero")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("demandes.columns.localisation")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("demandes.columns.anomalie")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("demandes.columns.urgence")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">{t("demandes.columns.statut")}</th>
              <th className="px-4 py-3 text-left font-medium text-text-muted">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-border-default dark:divide-dark-border">
              {demandes.map((di) => (
                <tr key={di.id} className="hover:bg-bg-subtle/50 dark:hover:bg-dark-subtle/50">
                  <td className="px-4 py-3 text-text-primary font-mono">{di.numero}</td>
                  <td className="px-4 py-3 text-text-muted">{di.localisation}</td>
                  <td className="px-4 py-3 text-text-primary">{di.anomalie}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${di.urgence === "P1" ? "bg-danger/10 text-danger" : di.urgence === "P2" ? "bg-warning/10 text-warning" : "bg-brand-100 text-brand-700"}`}>{di.urgence}</span></td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${di.statut === "NOUVELLE" || di.statut==="Nouvelle" ? "bg-brand-100 text-brand-700" : di.statut === "QUALIFIEE"||di.statut==="Qualifiee" ? "bg-success/10 text-success" : di.statut === "REJETEE"||di.statut==="Rejetee" ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning"}`}>{di.statut}</span></td>
                  <td className="px-4 py-3 flex gap-2">{(di.statut === "NOUVELLE" || di.statut==="Nouvelle") && (<><Button size="sm" onClick={() => handleQualify(di.id)}>Qualifier</Button><Button size="sm" variant="outline" onClick={() => handleReject(di.id)}>Rejeter</Button></>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showForm && (
        <div className="rounded-xl border border-border-default bg-bg-elevated p-6 dark:bg-dark-elevated dark:border-dark-border">
          <h3 className="text-lg font-semibold mb-4">{t("demandes.form.title")}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("demandes.form.equipement")}</label><Input value={formData.equipement_id} onChange={(e) => setFormData({...formData, equipement_id: e.target.value})} required placeholder="UUID equipement" /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("demandes.form.localisation")}</label><Input value={formData.localisation} onChange={(e) => setFormData({...formData, localisation: e.target.value})} required /></div>
            <div className="md:col-span-2 space-y-2"><label className="text-xs font-medium text-text-secondary">{t("demandes.form.anomalie")}</label><Input value={formData.anomalie} onChange={(e) => setFormData({...formData, anomalie: e.target.value})} required /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("demandes.form.urgence")}</label><select value={formData.urgence} onChange={(e) => setFormData({...formData, urgence: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="P1">P1 - Critique</option><option value="P2">P2 - Urgente</option><option value="P3">P3 - Normale</option><option value="P4">P4 - Basse</option></select></div>
            <div className="md:col-span-2 flex gap-3"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{t("common.cancel")}</Button><Button type="submit" disabled={loading}>{loading ? t("common.loading") : t("common.save")}</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
