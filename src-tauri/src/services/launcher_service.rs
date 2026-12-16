use crate::domain::error::{AppError, AppResult};
use crate::domain::mode::StorageMode;
use crate::domain::user::UserProfile;
use crate::repositories::store::{GmaoDataStore, LocalSqliteStore};
use crate::security::keyring_store;
use directories::ProjectDirs;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Arc;

const DEFAULT_VAULT_FILENAME: &str = "nexusgmao.nxdb";
const DEFAULT_VAULT_KEY_ID: &str = "default";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionStatus {
    pub connected: bool,
    pub mode: Option<StorageMode>,
    pub storage_label: Option<String>,
    pub needs_initial_setup: bool,
    pub current_user: Option<UserProfile>,
    pub default_vault_path: String,
    pub local_vault_exists: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectPostgresRequest {
    pub profile_id: Option<String>,
    pub host: Option<String>,
    pub port: Option<u16>,
    pub database: Option<String>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub ssl_mode: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectMicrosoftListsRequest {
    pub tenant_id: Option<String>,
    pub client_id: Option<String>,
    pub list_name: Option<String>,
}

pub fn default_local_vault_path() -> AppResult<PathBuf> {
    let dirs = ProjectDirs::from("com", "miplo", "NexusGMAO")
        .ok_or_else(|| AppError::Storage("Impossible de resoudre le repertoire de donnees Windows.".into()))?;
    Ok(dirs.data_local_dir().join(DEFAULT_VAULT_FILENAME))
}

pub fn open_local_store(custom_path: Option<String>) -> AppResult<Arc<dyn GmaoDataStore>> {
    let vault_path = match custom_path {
        Some(raw) if !raw.trim().is_empty() => PathBuf::from(raw.trim()),
        _ => default_local_vault_path()?,
    };
    let master_key = keyring_store::get_or_create_local_vault_key(DEFAULT_VAULT_KEY_ID)?;
    let store = LocalSqliteStore::open(vault_path, master_key)?;
    store.ping()?;
    Ok(Arc::new(store))
}

pub fn open_postgres_store(request: ConnectPostgresRequest) -> AppResult<Arc<dyn GmaoDataStore>> {
    let host = request.host.unwrap_or_else(|| "localhost".into());
    let port = request.port.unwrap_or(5432);
    let database = request.database.unwrap_or_else(|| "nexusgmao".into());
    let username = request.username.unwrap_or_else(|| "nexusgmao".into());
    let password = request.password.unwrap_or_default();
    let ssl_mode = request.ssl_mode.unwrap_or_else(|| "require".into());
    let conn_str = format!("host={host} port={port} dbname={database} user={username} password={password} sslmode={ssl_mode}");
    let store = crate::repositories::store::PostgresStore::connect(&conn_str, &format!("{host}:{port}/{database}"))?;
    Ok(Arc::new(store))
}

pub fn open_microsoft_lists_store(request: ConnectMicrosoftListsRequest) -> AppResult<Arc<dyn GmaoDataStore>> {
    let tenant = request.tenant_id.unwrap_or_default();
    let client = request.client_id.unwrap_or_default();
    let list = request.list_name.unwrap_or_else(|| "NexusGMAO".into());
    if tenant.trim().is_empty() || client.trim().is_empty() {
        return Err(AppError::Validation("tenant_id et client_id sont requis pour Microsoft 365.".into()));
    }
    let store = crate::repositories::store::MicrosoftListsStore::new(&tenant, &client, &list)?;
    Ok(Arc::new(store))
}
