import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Users, ShieldCheck, Sliders, Plus, X, Check } from "lucide-react";
import { Button } from "@shared/components/Button";
import { Input } from "@shared/components/Input";
import { DataTable, type DataTableColumn, type DataTableFilterConfig } from "@shared/components/DataTable";
import { ConfirmDeleteModal } from "@shared/components/ConfirmDeleteModal";
import { listUsers, createUser, updateUser, deleteUser } from "@core/ipc/client";
import {
  type ReferentielCategorie,
  type ReferentielItem,
  type RoleCode,
  type RolePermissions,
  loadReferentiels,
  saveReferentiels,
  loadRbacMatrix,
  saveRbacMatrix,
} from "@core/referentiels";

type AdminTab = "users" | "permissions" | "settings";

interface UserRow {
  id: string;
  email: string;
  display_name?: string;
  displayName?: string;
  role: string;
  corps_etat?: string | null;
  actif?: boolean;
}

export function AdminView() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AdminTab>("users");

  // --- SOUS-PAGE 1 : UTILISATEURS ---
  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserRow | null>(null);
  const [userForm, setUserForm] = useState({
    email: "",
    displayName: "",
    password: "",
    role: "TECHNICIEN",
    corpsEtat: "Electricite",
    actif: true,
  });

  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const list = await listUsers();
      setUsers(
        (list || []).map((u: any) => ({
          ...u,
          display_name: u.display_name ?? u.displayName ?? "",
          actif: u.actif !== undefined ? u.actif : true,
        }))
      );
    } catch (e) {
      console.error(e);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, []);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      email: "",
      displayName: "",
      password: "",
      role: "TECHNICIEN",
      corpsEtat: "Electricite",
      actif: true,
    });
    setShowUserModal(true);
  };

  const openEditUser = (u: UserRow) => {
    setEditingUser(u);
    setUserForm({
      email: u.email,
      displayName: u.display_name || u.displayName || "",
      password: "",
      role: u.role || "TECHNICIEN",
      corpsEtat: u.corps_etat || "Electricite",
      actif: u.actif !== false,
    });
    setShowUserModal(true);
  };

  const isUserFormValid =
    userForm.email.trim() !== "" &&
    userForm.displayName.trim() !== "" &&
    (Boolean(editingUser) || userForm.password.trim().length >= 6);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUserFormValid) return;
    setUsersLoading(true);
    try {
      if (editingUser) {
        await updateUser({
          id: editingUser.id,
          email: userForm.email.trim(),
          displayName: userForm.displayName.trim(),
          display_name: userForm.displayName.trim(),
          role: userForm.role,
          corpsEtat: userForm.corpsEtat,
          corps_etat: userForm.corpsEtat,
          actif: userForm.actif,
          ...(userForm.password.trim() ? { password: userForm.password.trim() } : {}),
        });
      } else {
        await createUser({
          email: userForm.email.trim(),
          displayName: userForm.displayName.trim(),
          display_name: userForm.displayName.trim(),
          password: userForm.password.trim(),
          role: userForm.role,
          corpsEtat: userForm.corpsEtat,
          corps_etat: userForm.corpsEtat,
        });
      }
      setShowUserModal(false);
      setEditingUser(null);
      await fetchUsers();
    } catch (err) {
      console.error(err);
    } finally {
      setUsersLoading(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setUsersLoading(true);
    try {
      await deleteUser(deleteUserTarget.id);
      setDeleteUserTarget(null);
      await fetchUsers();
    } catch (err) {
      console.error(err);
    } finally {
      setUsersLoading(false);
    }
  };

  const userColumns: DataTableColumn<UserRow>[] = useMemo(
    () => [
      {
        key: "display_name",
        title: t("admin.users.columns.name", "Nom affiché"),
        render: (u) => <span className="font-medium text-text-primary">{u.display_name || u.displayName || "-"}</span>,
      },
      {
        key: "email",
        title: t("admin.users.columns.email", "Adresse e-mail"),
        render: (u) => <span className="text-text-muted">{u.email}</span>,
      },
      {
        key: "role",
        title: t("admin.users.columns.role", "Rôle RBAC"),
        render: (u) => (
          <span className="px-2 py-1 rounded-md text-xs font-medium bg-brand-500/10 text-brand-600 dark:text-brand-400">
            {u.role}
          </span>
        ),
      },
      {
        key: "corps_etat",
        title: t("admin.users.columns.corpsEtat", "Corps d'état"),
        render: (u) => <span className="text-text-muted">{u.corps_etat || "-"}</span>,
      },
      {
        key: "actif",
        title: t("admin.users.columns.status", "Statut"),
        render: (u) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              u.actif !== false ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
            }`}
          >
            {u.actif !== false ? t("common.active", "Actif") : t("common.inactive", "Inactif")}
          </span>
        ),
      },
    ],
    [t]
  );

  const userFilters: DataTableFilterConfig[] = useMemo(
    () => [
      {
        key: "role",
        label: t("admin.users.columns.role", "Rôle"),
        options: [
          { value: "ADMIN", label: "ADMIN" },
          { value: "RESPONSABLE_MAINTENANCE", label: "RESPONSABLE_MAINTENANCE" },
          { value: "TECHNICIEN", label: "TECHNICIEN" },
          { value: "DEMANDEUR", label: "DEMANDEUR" },
        ],
      },
    ],
    [t]
  );

  // --- SOUS-PAGE 2 : GESTION DES DROITS ---
  const [rbacMatrix, setRbacMatrix] = useState<Record<RoleCode, RolePermissions>>(() => loadRbacMatrix());
  const [rbacSaved, setRbacSaved] = useState(false);

  const togglePermission = (
    role: RoleCode,
    moduleKey: keyof RolePermissions,
    action: "read" | "write" | "delete"
  ) => {
    if (role === "ADMIN" && moduleKey === "administration") return;
    setRbacMatrix((prev) => {
      const next = {
        ...prev,
        [role]: {
          ...prev[role],
          [moduleKey]: {
            ...prev[role][moduleKey],
            [action]: !prev[role][moduleKey][action],
          },
        },
      };
      saveRbacMatrix(next);
      return next;
    });
    setRbacSaved(true);
    setTimeout(() => setRbacSaved(false), 2000);
  };

  // --- SOUS-PAGE 3 : PARAMÉTRAGE DES LISTES ---
  const [referentiels, setReferentiels] = useState<ReferentielItem[]>(() => loadReferentiels());
  const [selectedCategorie, setSelectedCategorie] = useState<ReferentielCategorie>("localisation");
  const [showRefModal, setShowRefModal] = useState(false);
  const [editingRef, setEditingRef] = useState<ReferentielItem | null>(null);
  const [deleteRefTarget, setDeleteRefTarget] = useState<ReferentielItem | null>(null);
  const [refForm, setRefForm] = useState({ code: "", libelle: "", ordre: "1" });

  const categories: { id: ReferentielCategorie; label: string }[] = [
    { id: "localisation", label: t("admin.settings.categories.localisation", "Bâtiment / Localisation") },
    { id: "corps_etat", label: t("admin.settings.categories.corpsEtat", "Corps d'état") },
    { id: "criticite", label: t("admin.settings.categories.criticite", "Criticité") },
    { id: "type_compteur", label: t("admin.settings.categories.typeCompteur", "Type de compteur") },
    { id: "urgence_priorite", label: t("admin.settings.categories.urgencePriorite", "Urgence / Priorité") },
  ];

  const filteredRefs = useMemo(
    () =>
      referentiels
        .filter((r) => r.categorie === selectedCategorie)
        .sort((a, b) => a.ordre - b.ordre || a.libelle.localeCompare(b.libelle)),
    [referentiels, selectedCategorie]
  );

  const openCreateRef = () => {
    setEditingRef(null);
    setRefForm({
      code: "",
      libelle: "",
      ordre: String(filteredRefs.length + 1),
    });
    setShowRefModal(true);
  };

  const openEditRef = (item: ReferentielItem) => {
    setEditingRef(item);
    setRefForm({
      code: item.code,
      libelle: item.libelle,
      ordre: String(item.ordre),
    });
    setShowRefModal(true);
  };

  const isRefFormValid = refForm.libelle.trim() !== "" && refForm.code.trim() !== "";

  const handleSaveRef = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRefFormValid) return;
    let next: ReferentielItem[];
    if (editingRef) {
      next = referentiels.map((r) =>
        r.id === editingRef.id
          ? {
              ...r,
              code: refForm.code.trim(),
              libelle: refForm.libelle.trim(),
              ordre: Number(refForm.ordre) || 1,
            }
          : r
      );
    } else {
      next = [
        ...referentiels,
        {
          id: crypto.randomUUID(),
          categorie: selectedCategorie,
          code: refForm.code.trim(),
          libelle: refForm.libelle.trim(),
          ordre: Number(refForm.ordre) || filteredRefs.length + 1,
        },
      ];
    }
    setReferentiels(next);
    saveReferentiels(next);
    setShowRefModal(false);
    setEditingRef(null);
  };

  const handleConfirmDeleteRef = () => {
    if (!deleteRefTarget) return;
    const next = referentiels.filter((r) => r.id !== deleteRefTarget.id);
    setReferentiels(next);
    saveReferentiels(next);
    setDeleteRefTarget(null);
  };

  const refColumns: DataTableColumn<ReferentielItem>[] = useMemo(
    () => [
      {
        key: "ordre",
        title: t("admin.settings.columns.ordre", "Ordre"),
        render: (r) => <span className="font-mono text-xs text-text-muted">{r.ordre}</span>,
      },
      {
        key: "code",
        title: t("admin.settings.columns.code", "Code technique"),
        render: (r) => <span className="font-mono text-xs font-medium text-text-primary">{r.code}</span>,
      },
      {
        key: "libelle",
        title: t("admin.settings.columns.libelle", "Libellé affiché"),
        render: (r) => <span className="font-medium text-text-primary">{r.libelle}</span>,
      },
    ],
    [t]
  );

  const selectClass =
    "w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{t("admin.title", "Administration & Paramétrage")}</h2>
        <p className="text-text-muted">
          {t("admin.subtitle", "Gestion des comptes utilisateurs, de la matrice des droits RBAC et des listes déroulantes.")}
        </p>
      </div>

      {/* Navigation par sous-onglets */}
      <div className="flex flex-wrap gap-2 border-b border-border-default pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "users"
              ? "bg-brand-600 text-white"
              : "bg-bg-elevated dark:bg-dark-elevated text-text-secondary hover:text-text-primary border border-border-default"
          }`}
        >
          <Users className="h-4 w-4" />
          {t("admin.tabs.users", "Gestion des utilisateurs")}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("permissions")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "permissions"
              ? "bg-brand-600 text-white"
              : "bg-bg-elevated dark:bg-dark-elevated text-text-secondary hover:text-text-primary border border-border-default"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          {t("admin.tabs.permissions", "Gestion des droits")}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "settings"
              ? "bg-brand-600 text-white"
              : "bg-bg-elevated dark:bg-dark-elevated text-text-secondary hover:text-text-primary border border-border-default"
          }`}
        >
          <Sliders className="h-4 w-4" />
          {t("admin.tabs.settings", "Paramétrage")}
        </button>
      </div>

      {/* CONTENU SOUS-PAGE 1 : GESTION DES UTILISATEURS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold">{t("admin.users.title", "Comptes utilisateurs")}</h3>
            <Button onClick={openCreateUser}>
              <Plus className="h-4 w-4" /> {t("admin.users.newButton", "Nouvel utilisateur")}
            </Button>
          </div>

          <DataTable
            data={users}
            columns={userColumns}
            filterConfigs={userFilters}
            searchFields={["display_name", "email", "role", "corps_etat"]}
            onEdit={openEditUser}
            onDelete={(u) => setDeleteUserTarget(u)}
          />
        </div>
      )}

      {/* CONTENU SOUS-PAGE 2 : GESTION DES DROITS */}
      {activeTab === "permissions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold">{t("admin.permissions.title", "Matrice des droits par profil (RBAC)")}</h3>
              <p className="text-xs text-text-muted">
                {t("admin.permissions.subtitle", "Définissez les autorisations de lecture, écriture et suppression par rôle.")}
              </p>
            </div>
            {rbacSaved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success bg-success/10 px-3 py-1.5 rounded-full">
                <Check className="h-3.5 w-3.5" /> {t("admin.permissions.saved", "Droits enregistrés")}
              </span>
            )}
          </div>

          <div className="rounded-xl border border-border-default bg-bg-elevated dark:bg-dark-elevated overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-bg-subtle dark:bg-dark-subtle border-b border-border-default">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-text-muted">Rôle</th>
                  <th className="px-4 py-3 text-center font-medium text-text-muted">Équipements (L / E / S)</th>
                  <th className="px-4 py-3 text-center font-medium text-text-muted">Demandes DI (L / E / S)</th>
                  <th className="px-4 py-3 text-center font-medium text-text-muted">Ordres OT (L / E / S)</th>
                  <th className="px-4 py-3 text-center font-medium text-text-muted">Administration (L / E / S)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {(Object.keys(rbacMatrix) as RoleCode[]).map((roleKey) => (
                  <tr key={roleKey}>
                    <td className="px-4 py-3 font-semibold text-text-primary">{roleKey}</td>
                    {(["equipements", "demandes", "ordres", "administration"] as (keyof RolePermissions)[]).map(
                      (modKey) => (
                        <td key={modKey} className="px-4 py-3 text-center">
                          <div className="inline-flex items-center gap-3">
                            {(["read", "write", "delete"] as const).map((act) => (
                              <label key={act} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={rbacMatrix[roleKey][modKey][act]}
                                  disabled={roleKey === "ADMIN" && modKey === "administration"}
                                  onChange={() => togglePermission(roleKey, modKey, act)}
                                  className="rounded border-slate-400 text-brand-600"
                                />
                                <span>{act === "read" ? "L" : act === "write" ? "E" : "S"}</span>
                              </label>
                            ))}
                          </div>
                        </td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONTENU SOUS-PAGE 3 : PARAMÉTRAGE DES LISTES */}
      {activeTab === "settings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategorie(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selectedCategorie === cat.id
                      ? "bg-brand-500/15 text-brand-600 dark:text-brand-400 border border-brand-500/40"
                      : "bg-bg-elevated dark:bg-dark-elevated text-text-muted hover:text-text-primary border border-border-default"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <Button onClick={openCreateRef}>
              <Plus className="h-4 w-4" /> {t("admin.settings.newButton", "Ajouter une valeur")}
            </Button>
          </div>

          <DataTable
            data={filteredRefs}
            columns={refColumns}
            searchFields={["code", "libelle"]}
            onEdit={openEditRef}
            onDelete={(item) => setDeleteRefTarget(item)}
          />
        </div>
      )}

      {/* MODALE UTILISATEUR */}
      {showUserModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4"
          onClick={() => !usersLoading && setShowUserModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-semibold text-text-primary">
                {editingUser
                  ? t("admin.users.editTitle", "Modifier l'utilisateur")
                  : t("admin.users.createTitle", "Nouvel utilisateur")}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <Input
                label={t("admin.users.columns.name", "Nom affiché")}
                value={userForm.displayName}
                onChange={(e) => setUserForm({ ...userForm, displayName: e.target.value })}
                required
              />
              <Input
                label={t("admin.users.columns.email", "Adresse e-mail")}
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                required
              />
              <Input
                label={
                  editingUser
                    ? t("admin.users.passwordOptional", "Nouveau mot de passe (laisser vide pour conserver)")
                    : t("admin.users.password", "Mot de passe (min. 6 caractères)")
                }
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                required={!editingUser}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-text-secondary">
                  {t("admin.users.columns.role", "Rôle RBAC")}
                  <span className="text-red-500 ml-1 font-bold">*</span>
                </label>
                <select
                  required
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className={selectClass}
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="RESPONSABLE_MAINTENANCE">RESPONSABLE_MAINTENANCE</option>
                  <option value="TECHNICIEN">TECHNICIEN</option>
                  <option value="DEMANDEUR">DEMANDEUR</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowUserModal(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={usersLoading || !isUserFormValid}>
                  {usersLoading ? t("common.loading") : t("common.save")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE VALEUR DE LISTE (PARAMÉTRAGE) */}
      {showRefModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4"
          onClick={() => setShowRefModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-semibold text-text-primary">
                {editingRef
                  ? t("admin.settings.editTitle", "Modifier la valeur")
                  : t("admin.settings.createTitle", "Nouvelle valeur de liste")}
              </h3>
              <button
                type="button"
                onClick={() => setShowRefModal(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRef} className="space-y-4">
              <Input
                label={t("admin.settings.columns.libelle", "Libellé affiché")}
                value={refForm.libelle}
                onChange={(e) => {
                  const val = e.target.value;
                  setRefForm((prev) => ({
                    ...prev,
                    libelle: val,
                    code: editingRef ? prev.code : val.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, ""),
                  }));
                }}
                required
              />
              <Input
                label={t("admin.settings.columns.code", "Code technique")}
                value={refForm.code}
                onChange={(e) => setRefForm({ ...refForm, code: e.target.value })}
                required
              />
              <Input
                label={t("admin.settings.columns.ordre", "Ordre d'affichage")}
                type="number"
                value={refForm.ordre}
                onChange={(e) => setRefForm({ ...refForm, ordre: e.target.value })}
              />
              <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowRefModal(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={!isRefFormValid}>
                  {t("common.save")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteUserTarget)}
        onClose={() => setDeleteUserTarget(null)}
        onConfirm={handleConfirmDeleteUser}
        itemLabel={deleteUserTarget?.email || ""}
        loading={usersLoading}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteRefTarget)}
        onClose={() => setDeleteRefTarget(null)}
        onConfirm={handleConfirmDeleteRef}
        itemLabel={deleteRefTarget?.libelle || ""}
      />
    </div>
  );
}