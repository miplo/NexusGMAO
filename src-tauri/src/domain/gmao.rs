use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CorpsEtat {
    Electricite,
    PlomberieSanitaire,
    CvcChauffage,
    SerrurerieMenuiserie,
    MaconneriePeinture,
    EspacesVerts,
    Voirie,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum Criticite {
    Vitale,
    Importante,
    Secondaire,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CompteurType {
    Aucun,
    Horaire,
    Kilometrique,
    Cycles,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum Urgence {
    P1,
    P2,
    P3,
    P4,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DIStatut {
    Nouvelle,
    Qualifiee,
    Regroupee,
    Rejetee,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum TypeOT {
    Curatif,
    Preventif,
    Reglementaire,
    TravauxNeufs,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OTStatut {
    Planifie,
    EnCours,
    Termine,
    Cloture,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Equipement {
    pub id: Uuid,
    pub asset_uuid: Uuid,
    pub code_qr: Option<String>,
    pub nom: String,
    pub localisation: String,
    pub corps_etat: CorpsEtat,
    pub criticite: Criticite,
    pub presence_amiante: bool,
    pub compteur_type: CompteurType,
    pub compteur_valeur: Option<f64>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateEquipementInput {
    pub asset_uuid: Uuid,
    pub code_qr: Option<String>,
    pub nom: String,
    pub localisation: String,
    pub corps_etat: CorpsEtat,
    pub criticite: Criticite,
    pub presence_amiante: bool,
    pub compteur_type: CompteurType,
    pub compteur_valeur: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateEquipementInput {
    pub nom: String,
    pub localisation: String,
    pub corps_etat: CorpsEtat,
    pub criticite: Criticite,
    pub presence_amiante: bool,
    pub compteur_type: CompteurType,
    pub compteur_valeur: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DemandeIntervention {
    pub id: Uuid,
    pub numero: String,
    pub equipement_id: Uuid,
    pub localisation: String,
    pub anomalie: String,
    pub urgence: Urgence,
    pub statut: DIStatut,
    pub motif_rejet: Option<String>,
    pub demandeur_id: Uuid,
    pub ot_id: Option<Uuid>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateDemandeInterventionInput {
    pub equipement_id: Uuid,
    pub localisation: String,
    pub anomalie: String,
    pub urgence: Urgence,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QualifyDIInput {
    pub di_id: Uuid,
    pub statut: DIStatut,
    pub motif_rejet: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrdreTravaux {
    pub id: Uuid,
    pub numero: String,
    pub di_id: Uuid,
    pub equipement_id: Uuid,
    pub type_ot: TypeOT,
    pub priorite: Urgence,
    pub technicien_id: Option<Uuid>,
    pub prestataire_externe: Option<String>,
    pub date_planifiee: Option<NaiveDate>,
    pub duree_estimee_h: Option<f64>,
    pub heures_passees: f64,
    pub taux_horaire: Option<f64>,
    pub diagnostic_symptome: Option<String>,
    pub diagnostic_cause: Option<String>,
    pub diagnostic_remede: Option<String>,
    pub dta_valide: bool,
    pub statut: OTStatut,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateOrdreTravauxInput {
    pub di_id: Uuid,
    pub equipement_id: Uuid,
    pub type_ot: TypeOT,
    pub priorite: Urgence,
    pub prestataire_externe: Option<String>,
    pub date_planifiee: Option<NaiveDate>,
    pub duree_estimee_h: Option<f64>,
    pub taux_horaire: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateOrdreTravauxInput {
    pub type_ot: TypeOT,
    pub priorite: Urgence,
    pub prestataire_externe: Option<String>,
    pub date_planifiee: Option<NaiveDate>,
    pub duree_estimee_h: Option<f64>,
    pub taux_horaire: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssignTechnicienInput {
    pub ot_id: Uuid,
    pub technicien_id: Uuid,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecuteOTInput {
    pub ot_id: Uuid,
    pub heures_passees: f64,
    pub diagnostic_symptome: Option<String>,
    pub diagnostic_cause: Option<String>,
    pub diagnostic_remede: Option<String>,
    pub dta_valide: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloseOTInput {
    pub ot_id: Uuid,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NexusPatrimoineEquipement {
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

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub imported: usize,
    pub skipped: usize,
    pub errors: Vec<String>,
}