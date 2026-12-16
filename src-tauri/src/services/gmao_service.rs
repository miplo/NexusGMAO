use crate::domain::error::AppResult;
use crate::domain::gmao::{
    AssignTechnicienInput, CloseOTInput, CreateDemandeInterventionInput, CreateEquipementInput,
    CreateOrdreTravauxInput, DemandeIntervention, ExecuteOTInput, OrdreTravaux, QualifyDIInput,
};
use crate::repositories::store::GmaoDataStore;

pub fn create_equipement(
    store: &dyn GmaoDataStore,
    input: CreateEquipementInput,
) -> AppResult<crate::domain::gmao::Equipement> {
    store.create_equipement(input)
}

pub fn create_demande_intervention(
    store: &dyn GmaoDataStore,
    input: CreateDemandeInterventionInput,
    demandeur_id: uuid::Uuid,
) -> AppResult<DemandeIntervention> {
    store.create_demande_intervention(input, demandeur_id)
}

pub fn qualify_demande_intervention(
    store: &dyn GmaoDataStore,
    input: QualifyDIInput,
    actor_id: uuid::Uuid,
) -> AppResult<DemandeIntervention> {
    store.qualify_demande_intervention(input, actor_id)
}

pub fn reject_demande_intervention(
    store: &dyn GmaoDataStore,
    di_id: uuid::Uuid,
    motif: String,
    actor_id: uuid::Uuid,
) -> AppResult<DemandeIntervention> {
    store.reject_demande_intervention(di_id, motif, actor_id)
}

pub fn create_ordre_travaux(
    store: &dyn GmaoDataStore,
    input: CreateOrdreTravauxInput,
) -> AppResult<OrdreTravaux> {
    store.create_ordre_travaux(input)
}

pub fn assign_technicien(
    store: &dyn GmaoDataStore,
    input: AssignTechnicienInput,
) -> AppResult<OrdreTravaux> {
    store.assign_technicien(input)
}

pub fn execute_ordre_travaux(
    store: &dyn GmaoDataStore,
    input: ExecuteOTInput,
) -> AppResult<OrdreTravaux> {
    store.execute_ordre_travaux(input)
}

pub fn close_ordre_travaux(
    store: &dyn GmaoDataStore,
    input: CloseOTInput,
) -> AppResult<OrdreTravaux> {
    store.close_ordre_travaux(input)
}
