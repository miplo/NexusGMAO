use serde::{Deserialize, Serialize};

/// Mode de fonctionnement de NexusGMAO.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StorageMode {
    /// Coffre local chiffre AES-256-GCM (SQLite embarque).
    LocalEncrypted,
    /// PostgreSQL + TLS Schannel + LISTEN/NOTIFY.
    OnlinePostgres,
    /// Microsoft 365 / Entra ID via Microsoft Graph API.
    MicrosoftLists,
}