use crate::domain::error::AppResult;
use crate::services::auth_service;
use crate::services::launcher_service::SessionStatus;
use crate::AppState;
use serde::Deserialize;
use tauri::State;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupFirstAdminRequest {
    pub email: String,
    pub display_name: String,
    pub password: String,
    pub confirm_password: String,
    pub locale: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[tauri::command]
pub fn setup_first_admin(
    state: State<'_, AppState>,
    request: SetupFirstAdminRequest,
) -> AppResult<SessionStatus> {
    let store = state.require_store()?;
    let user = auth_service::setup_first_admin(store.as_ref(), auth_service::SetupFirstAdminRequest {
        email: request.email,
        display_name: request.display_name,
        password: request.password,
        confirm_password: request.confirm_password,
        locale: request.locale,
    })?;
    state.set_current_user(Some(user))?;
    state.build_session_status()
}

#[tauri::command]
pub fn login(state: State<'_, AppState>, request: LoginRequest) -> AppResult<SessionStatus> {
    let store = state.require_store()?;
    let user = auth_service::login(store.as_ref(), auth_service::LoginRequest {
        email: request.email,
        password: request.password,
    })?;
    state.set_current_user(Some(user))?;
    state.build_session_status()
}

#[tauri::command]
pub fn logout(state: State<'_, AppState>) -> AppResult<SessionStatus> {
    if let (Ok(store), Ok(user)) = (state.require_store(), state.require_user()) {
        let _ = store.record_audit_log(
            Some(user.id),
            "auth.logout",
            "user",
            &user.id.to_string(),
            None,
            None,
        );
    }
    state.set_current_user(None)?;
    state.build_session_status()
}
