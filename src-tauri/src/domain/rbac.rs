use serde::{Deserialize, Serialize};

/// Role RBAC metier NexusGMAO.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum Role {
    /// Administrateur : acces complet a toutes les fonctions GMAO.
    Admin,
    /// Responsable Maintenance : qualification/rejet des DI, creation d'OT, affectation techniciens.
    ResponsableMaintenance,
    /// Technicien : execution des OT, saisie heures, diagnostic, cloture.
    Technicien,
    /// Demandeur : creation de DI, suivi de ses propres demandes.
    Demandeur,
}

impl Role {
    pub fn label_fr(&self) -> &'static str {
        match self {
            Role::Admin => "Administrateur",
            Role::ResponsableMaintenance => "Responsable Maintenance",
            Role::Technicien => "Technicien",
            Role::Demandeur => "Demandeur",
        }
    }

    pub fn label_en(&self) -> &'static str {
        match self {
            Role::Admin => "Administrator",
            Role::ResponsableMaintenance => "Maintenance Manager",
            Role::Technicien => "Technician",
            Role::Demandeur => "Requester",
        }
    }
}

/// Verifie si un role peut accomplir une action donnee.
pub fn can(role: Role, action: Permission) -> bool {
    match action {
        Permission::ManageUsers => role == Role::Admin,
        Permission::ManageEquipements => {
            matches!(role, Role::Admin | Role::ResponsableMaintenance)
        }
        Permission::CreateDI => {
            matches!(
                role,
                Role::Admin | Role::ResponsableMaintenance | Role::Technicien | Role::Demandeur
            )
        }
        Permission::QualifyDI => {
            matches!(role, Role::Admin | Role::ResponsableMaintenance)
        }
        Permission::CreateOT => {
            matches!(role, Role::Admin | Role::ResponsableMaintenance)
        }
        Permission::AssignTechnicien => {
            matches!(role, Role::Admin | Role::ResponsableMaintenance)
        }
        Permission::ExecuteOT => {
            matches!(
                role,
                Role::Admin | Role::ResponsableMaintenance | Role::Technicien
            )
        }
        Permission::CloseOT => {
            matches!(role, Role::Admin | Role::ResponsableMaintenance | Role::Technicien)
        }
        Permission::ReadAll => matches!(
            role,
            Role::Admin | Role::ResponsableMaintenance | Role::Technicien
        ),
        Permission::ReadOwn => true,
    }
}

/// Actions metier soumises a controle RBAC.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Permission {
    ManageUsers,
    ManageEquipements,
    CreateDI,
    QualifyDI,
    CreateOT,
    AssignTechnicien,
    ExecuteOT,
    CloseOT,
    ReadAll,
    ReadOwn,
}