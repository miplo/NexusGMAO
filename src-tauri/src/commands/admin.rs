use crate::domain::error::AppResult;
use crate::domain::rbac::Role;
use crate::domain::user::{CreateUserInput, UpdateUserInput};
use crate::services::admin_service;
use crate::AppState;
use serde::Deserialize;
use tauri::State;
use uuid::Uuid;

#[tauri::command]
pub fn list_users(state: State<'_, AppState>) -> AppResult<Vec<crate::domain::user::UserProfile>> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Admin)?;
    store.list_users()
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserRequest {
    pub email: String,
    pub display_name: String,
    pub first_name: String,
    pub last_name: String,
    pub phone: String,
    pub password: String,
    pub role: String,
    pub avatar_color: String,
    pub locale: String,
}

#[tauri::command]
pub fn create_user(
    state: State<'_, AppState>,
    request: CreateUserRequest,
) -> AppResult<crate::domain::user::UserProfile> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Admin)?;

    let role = match request.role.as_str() {
        "ADMIN" => Role::Admin,
        "RESPONSABLE_MAINTENANCE" => Role::ResponsableMaintenance,
        "TECHNICIEN" => Role::Technicien,
        "DEMANDEUR" => Role::Demandeur,
        _ => return Err(crate::domain::error::AppError::Validation("Role invalide".into())),
    };

    let password_hash = crate::security::password::hash_password(&request.password)?;
    let input = CreateUserInput {
        email: request.email,
        display_name: request.display_name,
        first_name: request.first_name,
        last_name: request.last_name,
        phone: request.phone,
        password_hash,
        role,
        avatar_color: request.avatar_color,
        locale: request.locale,
    };

    admin_service::create_user(store.as_ref(), input)
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserRequest {
    pub user_id: String,
    pub display_name: String,
    pub first_name: String,
    pub last_name: String,
    pub phone: String,
    pub role: String,
    pub is_active: bool,
    pub avatar_color: String,
    pub locale: String,
}

#[tauri::command]
pub fn update_user(
    state: State<'_, AppState>,
    request: UpdateUserRequest,
) -> AppResult<crate::domain::user::UserProfile> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Admin)?;

    let user_id = Uuid::parse_str(&request.user_id)
        .map_err(|e| crate::domain::error::AppError::Validation(format!("UUID invalide : {e}")))?;
    let role = match request.role.as_str() {
        "ADMIN" => Role::Admin,
        "RESPONSABLE_MAINTENANCE" => Role::ResponsableMaintenance,
        "TECHNICIEN" => Role::Technicien,
        "DEMANDEUR" => Role::Demandeur,
        _ => return Err(crate::domain::error::AppError::Validation("Role invalide".into())),
    };

    let input = UpdateUserInput {
        display_name: request.display_name,
        first_name: request.first_name,
        last_name: request.last_name,
        phone: request.phone,
        role,
        is_active: request.is_active,
        avatar_color: request.avatar_color,
        locale: request.locale,
    };

    admin_service::update_user(store.as_ref(), user_id, input)
}

#[tauri::command]
pub fn delete_user(state: State<'_, AppState>, user_id: String) -> AppResult<()> {
    let store = state.require_store()?;
    let _ = state.require_role(Role::Admin)?;

    let id = Uuid::parse_str(&user_id)
        .map_err(|e| crate::domain::error::AppError::Validation(format!("UUID invalide : {e}")))?;

    admin_service::delete_user(store.as_ref(), id)
}