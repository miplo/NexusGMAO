use crate::domain::error::AppResult;
use crate::domain::rbac::Role;
use crate::services::gmao_service;
use crate::AppState;
use serde::Deserialize;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateEquipementRequest {
    pub asset_uuid: String,
    pub code_qr: Option<String>,
    pub nom: String,
    pub localisation: String,
    pub corps_etat: String,
    pub criticite: String,
    pub presence_amiante: bool,
    pub compteur_type: Option<String>,
    pub compteur_valeur: Option<f64>,
}

#[tauri::command]
pub fn list_equipements(state: State<'_, AppState>) -> AppResult<Vec<crate::repositories::store::EquipementSummary>> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Demandeur)?;
    store.list_equipements()
}

#[tauri::command]
pub fn create_equipement(
    state: State<'_, AppState>,
    request: CreateEquipementRequest,
) -> AppResult<crate::domain::gmao::Equipement> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;

    let asset_uuid = Uuid::parse_str(&request.asset_uuid)
        .map_err(|e| AppError::Validation(format!("UUID invalide : {e}")))?;
    let corps_etat = parse_corps_etat(&request.corps_etat)?;
    let criticite = parse_criticite(&request.criticite)?;
    let compteur_type = match request.compteur_type.as_deref() {
        Some(s) => parse_compteur_type_str(s)?,
        None => crate::domain::gmao::CompteurType::Aucun,
    };

    gmao_service::create_equipement(
        store.as_ref(),
        crate::domain::gmao::CreateEquipementInput {
            asset_uuid,
            code_qr: request.code_qr,
            nom: request.nom,
            localisation: request.localisation,
            corps_etat,
            criticite,
            presence_amiante: request.presence_amiante,
            compteur_type,
            compteur_valeur: request.compteur_valeur,
        },
    )
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateEquipementRequest {
    pub nom: String,
    pub localisation: String,
    pub corps_etat: String,
    pub criticite: String,
    pub presence_amiante: bool,
    pub compteur_type: Option<String>,
    pub compteur_valeur: Option<f64>,
}

#[tauri::command]
pub fn update_equipement(state: State<'_, AppState>, id: String, request: UpdateEquipementRequest) -> AppResult<crate::domain::gmao::Equipement> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;
    let uuid = Uuid::parse_str(&id).map_err(|e| AppError::Validation(format!("UUID invalide : {e}")))?;
    let corps_etat = parse_corps_etat(&request.corps_etat)?;
    let criticite = parse_criticite(&request.criticite)?;
    let compteur_type = match request.compteur_type.as_deref() { Some(s) => parse_compteur_type_str(s)?, None => crate::domain::gmao::CompteurType::Aucun };
    store.update_equipement(uuid, crate::domain::gmao::UpdateEquipementInput {
        nom: request.nom, localisation: request.localisation, corps_etat, criticite,
        presence_amiante: request.presence_amiante, compteur_type, compteur_valeur: request.compteur_valeur,
    })
}

#[tauri::command]
pub fn delete_equipement(state: State<'_, AppState>, id: String) -> AppResult<()> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;
    let uuid = Uuid::parse_str(&id).map_err(|e| AppError::Validation(format!("UUID invalide : {e}")))?;
    store.delete_equipement(uuid)
}

#[tauri::command]
pub fn list_demandes_intervention(state: State<'_, AppState>) -> AppResult<Vec<crate::domain::gmao::DemandeIntervention>> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Demandeur)?;
    store.list_demandes_intervention()
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateDemandeInterventionRequest {
    pub equipement_id: String,
    pub localisation: String,
    pub anomalie: String,
    pub urgence: String,
}

#[tauri::command]
pub fn create_demande_intervention(
    state: State<'_, AppState>,
    request: CreateDemandeInterventionRequest,
) -> AppResult<crate::domain::gmao::DemandeIntervention> {
    let store = state.require_store()?;
    let user = state.require_user()?;

    let equipement_id = Uuid::parse_str(&request.equipement_id)
        .map_err(|e| AppError::Validation(format!("UUID equipement invalide : {e}")))?;
    let urgence = parse_urgence(&request.urgence)?;

    gmao_service::create_demande_intervention(
        store.as_ref(),
        crate::domain::gmao::CreateDemandeInterventionInput {
            equipement_id,
            localisation: request.localisation,
            anomalie: request.anomalie,
            urgence,
        },
        user.id,
    )
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QualifyDIRequest {
    pub di_id: String,
    pub statut: String,
    pub motif_rejet: Option<String>,
}

#[tauri::command]
pub fn qualify_demande_intervention(
    state: State<'_, AppState>,
    request: QualifyDIRequest,
) -> AppResult<crate::domain::gmao::DemandeIntervention> {
    let store = state.require_store()?;
    let user = state.require_role(Role::ResponsableMaintenance)?;

    let di_id = Uuid::parse_str(&request.di_id)
        .map_err(|e| AppError::Validation(format!("UUID DI invalide : {e}")))?;
    let statut = parse_di_statut(&request.statut)?;

    gmao_service::qualify_demande_intervention(
        store.as_ref(),
        crate::domain::gmao::QualifyDIInput {
            di_id,
            statut,
            motif_rejet: request.motif_rejet,
        },
        user.id,
    )
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RejectDIRequest {
    pub di_id: String,
    pub motif: String,
}

#[tauri::command]
pub fn reject_demande_intervention(
    state: State<'_, AppState>,
    request: RejectDIRequest,
) -> AppResult<crate::domain::gmao::DemandeIntervention> {
    let store = state.require_store()?;
    let user = state.require_role(Role::ResponsableMaintenance)?;

    let di_id = Uuid::parse_str(&request.di_id)
        .map_err(|e| AppError::Validation(format!("UUID DI invalide : {e}")))?;

    gmao_service::reject_demande_intervention(store.as_ref(), di_id, request.motif, user.id)
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateOrdreTravauxRequest {
    pub di_id: String,
    pub equipement_id: String,
    pub type_ot: String,
    pub priorite: String,
    pub prestataire_externe: Option<String>,
    pub date_planifiee: Option<String>,
    pub duree_estimee_h: Option<f64>,
    pub taux_horaire: Option<f64>,
}

#[tauri::command]
pub fn list_ordres_travaux(state: State<'_, AppState>) -> AppResult<Vec<crate::domain::gmao::OrdreTravaux>> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Demandeur)?;
    store.list_ordres_travaux()
}

#[tauri::command]
pub fn create_ordre_travaux(
    state: State<'_, AppState>,
    request: CreateOrdreTravauxRequest,
) -> AppResult<crate::domain::gmao::OrdreTravaux> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;

    gmao_service::create_ordre_travaux(
        store.as_ref(),
        crate::domain::gmao::CreateOrdreTravauxInput {
            di_id: Uuid::parse_str(&request.di_id)
                .map_err(|e| AppError::Validation(format!("UUID DI invalide : {e}")))?,
            equipement_id: Uuid::parse_str(&request.equipement_id)
                .map_err(|e| AppError::Validation(format!("UUID equipement invalide : {e}")))?,
            type_ot: parse_type_ot(&request.type_ot)?,
            priorite: parse_urgence(&request.priorite)?,
            prestataire_externe: request.prestataire_externe,
            date_planifiee: request.date_planifiee.as_deref().map(|s| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")).transpose()
                .map_err(|e| AppError::Validation(format!("Date invalide : {e}")))?,
            duree_estimee_h: request.duree_estimee_h,
            taux_horaire: request.taux_horaire,
        },
    )
}

#[tauri::command]
pub fn update_ordre_travaux(state: State<'_, AppState>, id: String, request: CreateOrdreTravauxRequest) -> AppResult<crate::domain::gmao::OrdreTravaux> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;
    let ot_id = Uuid::parse_str(&id).map_err(|e| AppError::Validation(format!("UUID OT invalide : {e}")))?;
    store.update_ordre_travaux(ot_id, crate::domain::gmao::UpdateOrdreTravauxInput {
        type_ot: parse_type_ot(&request.type_ot)?,
        priorite: parse_urgence(&request.priorite)?,
        prestataire_externe: request.prestataire_externe,
        date_planifiee: request.date_planifiee.as_deref().map(|s| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")).transpose().map_err(|e| AppError::Validation(format!("Date invalide : {e}")))?,
        duree_estimee_h: request.duree_estimee_h,
        taux_horaire: request.taux_horaire,
    })
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssignTechnicienRequest {
    pub ot_id: String,
    pub technicien_id: String,
}

#[tauri::command]
pub fn assign_technicien(
    state: State<'_, AppState>,
    request: AssignTechnicienRequest,
) -> AppResult<crate::domain::gmao::OrdreTravaux> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;

    gmao_service::assign_technicien(
        store.as_ref(),
        crate::domain::gmao::AssignTechnicienInput {
            ot_id: Uuid::parse_str(&request.ot_id)
                .map_err(|e| AppError::Validation(format!("UUID OT invalide : {e}")))?,
            technicien_id: Uuid::parse_str(&request.technicien_id)
                .map_err(|e| AppError::Validation(format!("UUID technicien invalide : {e}")))?,
        },
    )
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecuteOTRequest {
    pub ot_id: String,
    pub heures_passees: f64,
    pub diagnostic_symptome: Option<String>,
    pub diagnostic_cause: Option<String>,
    pub diagnostic_remede: Option<String>,
    pub dta_valide: bool,
}

#[tauri::command]
pub fn execute_ordre_travaux(
    state: State<'_, AppState>,
    request: ExecuteOTRequest,
) -> AppResult<crate::domain::gmao::OrdreTravaux> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Technicien)?;

    gmao_service::execute_ordre_travaux(
        store.as_ref(),
        crate::domain::gmao::ExecuteOTInput {
            ot_id: Uuid::parse_str(&request.ot_id)
                .map_err(|e| AppError::Validation(format!("UUID OT invalide : {e}")))?,
            heures_passees: request.heures_passees,
            diagnostic_symptome: request.diagnostic_symptome,
            diagnostic_cause: request.diagnostic_cause,
            diagnostic_remede: request.diagnostic_remede,
            dta_valide: request.dta_valide,
        },
    )
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloseOTRequest {
    pub ot_id: String,
}

#[tauri::command]
pub fn close_ordre_travaux(
    state: State<'_, AppState>,
    request: CloseOTRequest,
) -> AppResult<crate::domain::gmao::OrdreTravaux> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Technicien)?;

    gmao_service::close_ordre_travaux(
        store.as_ref(),
        crate::domain::gmao::CloseOTInput {
            ot_id: Uuid::parse_str(&request.ot_id)
                .map_err(|e| AppError::Validation(format!("UUID OT invalide : {e}")))?,
        },
    )
}

#[tauri::command]
pub fn import_equipements_nexus_patrimoine(
    state: State<'_, AppState>,
    items: Vec<crate::domain::gmao::NexusPatrimoineEquipement>,
) -> AppResult<crate::domain::gmao::ImportResult> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::ResponsableMaintenance)?;
    store.import_equipements(items)
}

use crate::domain::error::AppError;

fn parse_corps_etat(raw: &str) -> AppResult<crate::domain::gmao::CorpsEtat> {
    match raw {
        "Electricite" => Ok(crate::domain::gmao::CorpsEtat::Electricite),
        "PlomberieSanitaire" => Ok(crate::domain::gmao::CorpsEtat::PlomberieSanitaire),
        "CvcChauffage" => Ok(crate::domain::gmao::CorpsEtat::CvcChauffage),
        "SerrurerieMenuiserie" => Ok(crate::domain::gmao::CorpsEtat::SerrurerieMenuiserie),
        "MaconneriePeinture" => Ok(crate::domain::gmao::CorpsEtat::MaconneriePeinture),
        "EspacesVerts" => Ok(crate::domain::gmao::CorpsEtat::EspacesVerts),
        "Voirie" => Ok(crate::domain::gmao::CorpsEtat::Voirie),
        other => Err(AppError::Validation(format!("Corps d'etat inconnu : {other}"))),
    }
}

fn parse_criticite(raw: &str) -> AppResult<crate::domain::gmao::Criticite> {
    match raw {
        "Vitale" => Ok(crate::domain::gmao::Criticite::Vitale),
        "Importante" => Ok(crate::domain::gmao::Criticite::Importante),
        "Secondaire" => Ok(crate::domain::gmao::Criticite::Secondaire),
        other => Err(AppError::Validation(format!("Criticite inconnue : {other}"))),
    }
}

fn parse_compteur_type_str(raw: &str) -> AppResult<crate::domain::gmao::CompteurType> {
    match raw {
        "Aucun" => Ok(crate::domain::gmao::CompteurType::Aucun),
        "Horaire" => Ok(crate::domain::gmao::CompteurType::Horaire),
        "Kilometrique" => Ok(crate::domain::gmao::CompteurType::Kilometrique),
        "Cycles" => Ok(crate::domain::gmao::CompteurType::Cycles),
        other => Err(AppError::Validation(format!("Type compteur inconnu : {other}"))),
    }
}

fn parse_urgence(raw: &str) -> AppResult<crate::domain::gmao::Urgence> {
    match raw {
        "P1" => Ok(crate::domain::gmao::Urgence::P1),
        "P2" => Ok(crate::domain::gmao::Urgence::P2),
        "P3" => Ok(crate::domain::gmao::Urgence::P3),
        "P4" => Ok(crate::domain::gmao::Urgence::P4),
        other => Err(AppError::Validation(format!("Urgence inconnue : {other}"))),
    }
}

fn parse_di_statut(raw: &str) -> AppResult<crate::domain::gmao::DIStatut> {
    match raw {
        "Qualifiee" => Ok(crate::domain::gmao::DIStatut::Qualifiee),
        "Regroupee" => Ok(crate::domain::gmao::DIStatut::Regroupee),
        other => Err(AppError::Validation(format!("Statut DI inconnu : {other}"))),
    }
}

fn parse_type_ot(raw: &str) -> AppResult<crate::domain::gmao::TypeOT> {
    match raw {
        "Curatif" => Ok(crate::domain::gmao::TypeOT::Curatif),
        "Preventif" => Ok(crate::domain::gmao::TypeOT::Preventif),
        "Reglementaire" => Ok(crate::domain::gmao::TypeOT::Reglementaire),
        "TravauxNeufs" => Ok(crate::domain::gmao::TypeOT::TravauxNeufs),
        other => Err(AppError::Validation(format!("Type OT inconnu : {other}"))),
    }
}
