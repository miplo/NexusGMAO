use crate::domain::error::AppResult;
use crate::services::launcher_service::{
    self, ConnectMicrosoftListsRequest, ConnectPostgresRequest, SessionStatus,
};
use crate::AppState;
use serde::Deserialize;
use tauri::State;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectLocalRequest {
    pub vault_path: Option<String>,
}

#[tauri::command]
pub fn get_session_status(state: State<'_, AppState>) -> AppResult<SessionStatus> {
    state.build_session_status()
}

#[tauri::command]
pub fn connect_local_mode(
    state: State<'_, AppState>,
    request: Option<ConnectLocalRequest>,
) -> AppResult<SessionStatus> {
    let store = launcher_service::open_local_store(request.and_then(|r| r.vault_path))?;
    state.set_store(store)?;
    state.build_session_status()
}

#[tauri::command]
pub fn connect_postgres_mode(
    state: State<'_, AppState>,
    request: ConnectPostgresRequest,
) -> AppResult<SessionStatus> {
    let store = launcher_service::open_postgres_store(request)?;
    state.set_store(store)?;
    state.build_session_status()
}

#[tauri::command]
pub fn connect_microsoft_lists_mode(
    state: State<'_, AppState>,
    request: ConnectMicrosoftListsRequest,
) -> AppResult<SessionStatus> {
    let store = launcher_service::open_microsoft_lists_store(request)?;
    state.set_store(store)?;
    state.build_session_status()
}

#[tauri::command]
pub fn disconnect_workspace(state: State<'_, AppState>) -> AppResult<SessionStatus> {
    state.disconnect()?;
    state.build_session_status()
}
