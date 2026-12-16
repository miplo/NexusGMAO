import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Upload, AlertTriangle } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { listEquipements, createEquipement } from "@core/ipc/client";

interface EquipementRow {
  id: string;
  asset_uuid: string;
  code_qr: string | null;
  nom: string;
  localisation: string;
  corps_etat: string;
  criticite: string;
  presence_amiante: boolean;
}

export function EquipementsView() {
  const { t } = useTranslation();
  const [equipements, setEquipements] = useState<EquipementRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    asset_uuid: "", code_qr: "", nom: "", localisation: "", corps_etat: "Electricite",
    criticite: "Secondaire", presence_amiante: false, compteur_type: "Aucun", compteur_valeur: "",
  });

  const loadEquipements = async () => {
    setLoading(true);
    try { setEquipements((await listEquipements()) || []); } catch (e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { void loadEquipements(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createEquipement({
        asset_uuid: formData.asset_uuid,
        code_qr: formData.code_qr || undefined,
        nom: formData.nom,
        localisation: formData.localisation,
        corps_etat: formData.corps_etat,
        criticite: formData.criticite,
        presence_amiante: formData.presence_amiante,
        compteur_type: formData.compteur_type,
        compteur_valeur: formData.compteur_valeur ? parseFloat(formData.compteur_valeur) : undefined,
      });
      setShowForm(false);
      await loadEquipements();
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t("equipements.title")}</h2>
          <p className="text-text-muted">{t("equipements.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowForm(true)}><Plus size={18} /> {t("equipements.newButton")}</Button>
          <Button variant="outline" onClick={() => void loadEquipements()}><Upload size={18} /> {t("equipements.importButton")}</Button>
        </div>
      </div>
      <div className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-bg-subtle dark:bg-dark-subtle">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.nom")}</th>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.localisation")}</th>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.corpsEtat")}</th>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.criticite")}</th>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.amiante")}</th>
                <th className="px-4 py-3 text-left font-medium text-text-muted">{t("equipements.columns.qr")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default dark:divide-dark-border">
              {equipements.map((eq) => (
                <tr key={eq.id} className="hover:bg-bg-subtle/50 dark:hover:bg-dark-subtle/50">
                  <td className="px-4 py-3 text-text-primary">{eq.nom}</td>
                  <td className="px-4 py-3 text-text-muted">{eq.localisation}</td>
                  <td className="px-4 py-3 text-text-muted">{eq.corps_etat}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${eq.criticite === "Vitale" ? "bg-danger/10 text-danger" : eq.criticite === "Importante" ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}>{eq.criticite}</span></td>
                  <td className="px-4 py-3">{eq.presence_amiante ? <span className="flex items-center gap-1 text-xs"><AlertTriangle className="h-3 w-3 text-warning" /><span className="text-warning font-medium">DTA</span></span> : <span className="text-xs text-text-muted">-</span>}</td>
                  <td className="px-4 py-3 text-text-muted">{eq.code_qr || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showForm && (
        <div className="rounded-xl border border-border-default bg-bg-elevated p-6 dark:bg-dark-elevated dark:border-dark-border">
          <h3 className="text-lg font-semibold mb-4">{t("equipements.form.title")}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.assetUuid")}</label><Input value={formData.asset_uuid} onChange={(e) => setFormData({...formData, asset_uuid: e.target.value})} required /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.codeQr")}</label><Input value={formData.code_qr} onChange={(e) => setFormData({...formData, code_qr: e.target.value})} /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.nom")}</label><Input value={formData.nom} onChange={(e) => setFormData({...formData, nom: e.target.value})} required /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.localisation")}</label><Input value={formData.localisation} onChange={(e) => setFormData({...formData, localisation: e.target.value})} required /></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.corpsEtat")}</label><select value={formData.corps_etat} onChange={(e) => setFormData({...formData, corps_etat: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="Electricite">Electricite</option><option value="PlomberieSanitaire">Plomberie Sanitaire</option><option value="CvcChauffage">CVC / Chauffage</option><option value="SerrurerieMenuiserie">Serrurerie / Menuiserie</option><option value="MaconneriePeinture">Maconnerie / Peinture</option><option value="EspacesVerts">Espaces Verts</option><option value="Voirie">Voirie</option></select></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.criticite")}</label><select value={formData.criticite} onChange={(e) => setFormData({...formData, criticite: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="Vitale">Vitale</option><option value="Importante">Importante</option><option value="Secondaire">Secondaire</option></select></div>
            <div className="space-y-2"><label className="flex items-center gap-2 text-xs font-medium text-text-secondary cursor-pointer"><input type="checkbox" checked={formData.presence_amiante} onChange={(e) => setFormData({...formData, presence_amiante: e.target.checked})} />{t("equipements.form.presenceAmiante")}</label></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.compteurType")}</label><select value={formData.compteur_type} onChange={(e) => setFormData({...formData, compteur_type: e.target.value})} className="w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border"><option value="Aucun">Aucun</option><option value="Horaire">Horaire</option><option value="Kilometrique">Kilometrique</option><option value="Cycles">Cycles</option></select></div>
            <div className="space-y-2"><label className="text-xs font-medium text-text-secondary">{t("equipements.form.compteurValeur")}</label><Input type="number" value={formData.compteur_valeur} onChange={(e) => setFormData({...formData, compteur_valeur: e.target.value})} /></div>
            <div className="md:col-span-2 flex gap-3"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{t("common.cancel")}</Button><Button type="submit" disabled={loading}>{loading ? t("common.loading") : t("common.save")}</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
