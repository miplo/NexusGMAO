use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub description: String,
    pub license: String,
    pub supported_modes: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthStatus {
    pub status: String,
    pub rust_version: String,
    pub features: Vec<String>,
}

pub fn build_app_info() -> AppInfo {
    AppInfo {
        name: "NexusGMAO".into(),
        version: env!("CARGO_PKG_VERSION").into(),
        description: "Gestion de Maintenance Assistee basee sur l'architecture Nexus".into(),
        license: "AGPL-3.0-only".into(),
        supported_modes: vec!["local_encrypted".into(), "postgres".into(), "microsoft_lists".into()],
    }
}

pub fn build_health_status() -> HealthStatus {
    HealthStatus {
        status: "ok".into(),
        rust_version: option_env!("RUSTC_VERSION").unwrap_or("unknown").into(),
        features: vec!["aes-256-gcm".into(), "argon2id".into(), "windows-keyring".into()],
    }
}
