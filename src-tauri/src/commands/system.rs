use crate::domain::error::AppResult;
use crate::services::system_service::{self, AppInfo, HealthStatus};

#[tauri::command]
pub fn get_app_info() -> AppResult<AppInfo> {
    Ok(system_service::build_app_info())
}

#[tauri::command]
pub fn health_check() -> AppResult<HealthStatus> {
    Ok(system_service::build_health_status())
}