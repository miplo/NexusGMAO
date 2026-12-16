use crate::domain::error::{AppError, AppResult};
use crate::domain::gmao::{
    AssignTechnicienInput, CloseOTInput, CorpsEtat, CreateDemandeInterventionInput,
    CreateEquipementInput, CreateOrdreTravauxInput, Criticite, DemandeIntervention,
    ExecuteOTInput, OrdreTravaux, QualifyDIInput, UpdateEquipementInput, UpdateOrdreTravauxInput,
};
use crate::domain::mode::StorageMode;
use crate::domain::user::{CreateUserInput, UpdateUserInput, UserProfile, UserRecord};
use crate::security::crypto::{decrypt_bytes, encrypt_bytes, MasterKey};
use chrono::Utc;
use rusqlite::{Connection, DatabaseName};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Cursor, Write};
use std::path::PathBuf;
use parking_lot::ReentrantMutex;
use uuid::Uuid;

pub trait GmaoDataStore: Send + Sync {
    fn mode(&self) -> StorageMode;
    fn storage_label(&self) -> String;
    fn ping(&self) -> AppResult<()>;
    fn count_users(&self) -> AppResult<i64>;
    fn count_active_admins(&self) -> AppResult<i64>;
    fn list_users(&self) -> AppResult<Vec<UserProfile>>;
    fn create_user(&self, input: CreateUserInput) -> AppResult<UserProfile>;
    fn update_user(&self, user_id: Uuid, input: UpdateUserInput) -> AppResult<UserProfile>;
    fn delete_user(&self, user_id: Uuid) -> AppResult<()>;
    fn update_user_password(&self, user_id: Uuid, password_hash: String) -> AppResult<()>;
    fn find_user_by_email(&self, email: &str) -> AppResult<Option<UserRecord>>;
    fn find_user_by_id(&self, id: Uuid) -> AppResult<Option<UserProfile>>;
    fn update_last_login(&self, user_id: Uuid) -> AppResult<()>;
    fn list_equipements(&self) -> AppResult<Vec<EquipementSummary>>;
    fn get_equipement(&self, id: Uuid) -> AppResult<Option<crate::domain::gmao::Equipement>>;
    fn create_equipement(&self, input: CreateEquipementInput) -> AppResult<crate::domain::gmao::Equipement>;
    fn update_equipement(&self, id: Uuid, input: UpdateEquipementInput) -> AppResult<crate::domain::gmao::Equipement>;
    fn delete_equipement(&self, id: Uuid) -> AppResult<()>;
    fn import_equipements(&self, items: Vec<crate::domain::gmao::NexusPatrimoineEquipement>) -> AppResult<crate::domain::gmao::ImportResult>;
    fn list_demandes_intervention(&self) -> AppResult<Vec<DemandeIntervention>>;
    fn create_demande_intervention(&self, input: CreateDemandeInterventionInput, demandeur_id: Uuid) -> AppResult<DemandeIntervention>;
    fn qualify_demande_intervention(&self, input: QualifyDIInput, actor_id: Uuid) -> AppResult<DemandeIntervention>;
    fn reject_demande_intervention(&self, di_id: Uuid, motif: String, actor_id: Uuid) -> AppResult<DemandeIntervention>;
    fn list_ordres_travaux(&self) -> AppResult<Vec<OrdreTravaux>>;
    fn get_ordre_travaux(&self, id: Uuid) -> AppResult<Option<OrdreTravaux>>;
    fn create_ordre_travaux(&self, input: CreateOrdreTravauxInput) -> AppResult<OrdreTravaux>;
    fn update_ordre_travaux(&self, id: Uuid, input: UpdateOrdreTravauxInput) -> AppResult<OrdreTravaux>;
    fn assign_technicien(&self, input: AssignTechnicienInput) -> AppResult<OrdreTravaux>;
    fn execute_ordre_travaux(&self, input: ExecuteOTInput) -> AppResult<OrdreTravaux>;
    fn close_ordre_travaux(&self, input: CloseOTInput) -> AppResult<OrdreTravaux>;
    fn record_audit_log(&self, actor_id: Option<Uuid>, action: &str, entity_type: &str, entity_id: &str, before_json: Option<&str>, after_json: Option<&str>) -> AppResult<()>;
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EquipementSummary {
    pub id: Uuid,
    pub asset_uuid: Uuid,
    pub code_qr: Option<String>,
    pub nom: String,
    pub localisation: String,
    pub corps_etat: CorpsEtat,
    pub criticite: Criticite,
    pub presence_amiante: bool,
}

pub struct LocalSqliteStore {
    conn: ReentrantMutex<Connection>,
    vault_path: PathBuf,
    master_key: MasterKey,
}impl LocalSqliteStore {
    pub fn open(vault_path: PathBuf, master_key: MasterKey) -> AppResult<Self> {
        if let Some(parent) = vault_path.parent() {
            fs::create_dir_all(parent).map_err(|e| {
                AppError::Storage(format!(
                    "Impossible de creer le dossier du coffre local ({}) : {e}",
                    parent.display()
                ))
            })?;
        }

        let mut conn = Connection::open_in_memory()
            .map_err(|e| AppError::Storage(format!("Ouverture moteur SQLite impossible : {e}")))?;

        let existed = vault_path.exists();
        if existed {
            let encrypted = fs::read(&vault_path).map_err(|e| {
                AppError::Storage(format!(
                    "Lecture du coffre chiffre impossible ({}) : {e}",
                    vault_path.display()
                ))
            })?;
            let plain_db = decrypt_bytes(&master_key, &encrypted)?;
            let len = plain_db.len();
            conn.deserialize_read_exact(DatabaseName::Main, Cursor::new(plain_db), len, false)
                .map_err(|e| {
                    AppError::Storage(format!(
                        "Chargement de la base SQLite dechiffree echoue : {e}"
                    ))
                })?;
        }

        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .map_err(|e| AppError::Storage(format!("Activation foreign_keys echouee : {e}")))?;

        Self::run_migrations(&mut conn)?;

        let store = Self {
            conn: ReentrantMutex::new(conn),
            vault_path,
            master_key,
        };

        if !existed {
            let guard = store.lock_conn()?;
            store.persist_locked(&guard)?;
        }

        Ok(store)
    }

    fn run_migrations(conn: &mut Connection) -> AppResult<()> {
        conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                display_name TEXT NOT NULL,
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                role TEXT NOT NULL DEFAULT 'DEMANDEUR',
                is_active INTEGER NOT NULL DEFAULT 1,
                avatar_color TEXT NOT NULL DEFAULT '#4F46E5',
                locale TEXT NOT NULL DEFAULT 'fr',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                last_login_at TEXT
            );
            CREATE TABLE IF NOT EXISTS equipements (
                id TEXT PRIMARY KEY,
                asset_uuid TEXT NOT NULL UNIQUE,
                code_qr TEXT,
                nom TEXT NOT NULL,
                localisation TEXT NOT NULL,
                corps_etat TEXT NOT NULL,
                criticite TEXT NOT NULL,
                presence_amiante INTEGER NOT NULL DEFAULT 0,
                compteur_type TEXT NOT NULL DEFAULT 'Aucun',
                compteur_valeur REAL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS demandes_intervention (
                id TEXT PRIMARY KEY,
                numero TEXT NOT NULL UNIQUE,
                equipement_id TEXT NOT NULL,
                localisation TEXT NOT NULL,
                anomalie TEXT NOT NULL,
                urgence TEXT NOT NULL,
                statut TEXT NOT NULL,
                motif_rejet TEXT,
                demandeur_id TEXT NOT NULL,
                ot_id TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS ordres_travaux (
                id TEXT PRIMARY KEY,
                numero TEXT NOT NULL UNIQUE,
                di_id TEXT NOT NULL,
                equipement_id TEXT NOT NULL,
                type_ot TEXT NOT NULL,
                priorite TEXT NOT NULL,
                technicien_id TEXT,
                prestataire_externe TEXT,
                date_planifiee TEXT,
                duree_estimee_h REAL,
                heures_passees REAL NOT NULL DEFAULT 0,
                taux_horaire REAL,
                diagnostic_symptome TEXT,
                diagnostic_cause TEXT,
                diagnostic_remede TEXT,
                dta_valide INTEGER NOT NULL DEFAULT 0,
                statut TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS audit_logs (
                id TEXT PRIMARY KEY,
                actor_id TEXT,
                action TEXT NOT NULL,
                entity_type TEXT NOT NULL,
                entity_id TEXT NOT NULL,
                before_json TEXT,
                after_json TEXT,
                created_at TEXT NOT NULL
            );
        "#,
        )
        .map_err(|e| AppError::Storage(format!("Migrations SQLite echouees : {e}")))?;
        Ok(())
    }

    pub(super) fn lock_conn(&self) -> AppResult<parking_lot::ReentrantMutexGuard<'_, Connection>> {
        Ok(self.conn.lock())
    }

    pub(super) fn persist_locked(&self, conn: &Connection) -> AppResult<()> {
        let serialized = conn
            .serialize(DatabaseName::Main)
            .map_err(|e| AppError::Storage(format!("Serialisation SQLite echouee : {e}")))?;
        let encrypted = encrypt_bytes(&self.master_key, &serialized)?;

        let tmp_path = self.vault_path.with_extension("nxdb.tmp");
        {
            let mut file = File::create(&tmp_path).map_err(|e| {
                AppError::Storage(format!("Creation fichier temporaire coffre echouee : {e}"))
            })?;
            file.write_all(&encrypted).map_err(|e| {
                AppError::Storage(format!("Ecriture du coffre chiffre echouee : {e}"))
            })?;
            file.sync_all().map_err(|e| {
                AppError::Storage(format!("Synchronisation disque du coffre echouee : {e}"))
            })?;
        }

        fs::rename(&tmp_path, &self.vault_path).map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            AppError::Storage(format!("Remplacement atomique du coffre echoue : {e}"))
        })?;

        Ok(())
    }

    fn persist(&self) -> AppResult<()> {
        let guard = self.lock_conn()?;
        self.persist_locked(&guard)
    }

    fn now() -> String {
        Utc::now().to_rfc3339()
    }

    fn parse_uuid_col(col: usize, raw: &str) -> rusqlite::Result<Uuid> {
        Uuid::parse_str(raw)
            .map_err(|e| rusqlite::Error::FromSqlConversionFailure(col, rusqlite::types::Type::Text, Box::new(e)))
    }

    fn parse_dt(raw: &str) -> AppResult<chrono::DateTime<Utc>> {
        chrono::DateTime::parse_from_rfc3339(raw)
            .map(|dt| dt.with_timezone(&Utc))
            .map_err(|e| AppError::Storage(format!("Horodatage ISO invalide ({raw}) : {e}")))
    }

    fn parse_bool_col(raw: i64) -> AppResult<bool> {
        match raw {
            1 => Ok(true),
            0 => Ok(false),
            other => Err(AppError::Storage(format!("Booleen invalide en BDD : {other}"))),
        }
    }

    fn role_str(role: crate::domain::rbac::Role) -> &'static str {
        match role {
            crate::domain::rbac::Role::Admin => "ADMIN",
            crate::domain::rbac::Role::ResponsableMaintenance => "RESPONSABLE_MAINTENANCE",
            crate::domain::rbac::Role::Technicien => "TECHNICIEN",
            crate::domain::rbac::Role::Demandeur => "DEMANDEUR",
        }
    }

    fn parse_role(raw: &str) -> AppResult<crate::domain::rbac::Role> {
        match raw {
            "ADMIN" => Ok(crate::domain::rbac::Role::Admin),
            "RESPONSABLE_MAINTENANCE" => Ok(crate::domain::rbac::Role::ResponsableMaintenance),
            "TECHNICIEN" => Ok(crate::domain::rbac::Role::Technicien),
            "DEMANDEUR" => Ok(crate::domain::rbac::Role::Demandeur),
            other => Err(AppError::Storage(format!("Role inconnu en BDD : {other}"))),
        }
    }


    fn record_audit_log_locked(
        conn: &Connection,
        actor_id: Option<Uuid>,
        action: &str,
        entity_type: &str,
        entity_id: &str,
        before_json: Option<&str>,
        after_json: Option<&str>,
    ) -> AppResult<()> {
        let id = Uuid::new_v4();
        let now = Self::now();
        conn.execute(
            "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, before_json, after_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![
                id.to_string(),
                actor_id.map(|u| u.to_string()),
                action,
                entity_type,
                entity_id,
                before_json,
                after_json,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Ecriture journal d'audit echouee : {e}")))?;
        Ok(())
    }

    fn get_demande_intervention_by_id(&self, id: Uuid) -> AppResult<Option<DemandeIntervention>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn.prepare(
            "SELECT id, numero, equipement_id, localisation, anomalie, urgence, statut, motif_rejet, demandeur_id, ot_id, created_at, updated_at FROM demandes_intervention WHERE id = ?1"
        ).map_err(|e| AppError::Storage(format!("Preparation lecture DI par ID echouee : {e}")))?;
        let row = stmt.query_row(rusqlite::params![id.to_string()], |row| {
            Ok(DemandeIntervention {
                id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                numero: row.get(1)?,
                equipement_id: Self::parse_uuid_col(2, &row.get::<_, String>(2)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                localisation: row.get(3)?,
                anomalie: row.get(4)?,
                urgence: parse_urgence(&row.get::<_, String>(5)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                statut: parse_di_statut(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                motif_rejet: row.get(7)?,
                demandeur_id: Self::parse_uuid_col(8, &row.get::<_, String>(8)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                ot_id: row.get::<_, Option<String>>(9)?.as_deref().map(|s| Self::parse_uuid_col(9, s)).transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(9, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                created_at: Self::parse_dt(&row.get::<_, String>(10)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                updated_at: Self::parse_dt(&row.get::<_, String>(11)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
            })
        });
        match row {
            Ok(di) => Ok(Some(di)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Storage(format!("Lecture DI par ID echouee : {e}"))),
        }
    }
}
impl GmaoDataStore for LocalSqliteStore {
    fn mode(&self) -> StorageMode {
        StorageMode::LocalEncrypted
    }

    fn storage_label(&self) -> String {
        self.vault_path.display().to_string()
    }

    fn ping(&self) -> AppResult<()> {
        let conn = self.lock_conn()?;
        let one: i64 = conn
            .query_row("SELECT 1", [], |r| r.get(0))
            .map_err(|e| AppError::Storage(format!("Ping SQLite echoue : {e}")))?;
        if one == 1 {
            Ok(())
        } else {
            Err(AppError::Storage("Reponse ping SQLite inattendue.".into()))
        }
    }

    fn count_users(&self) -> AppResult<i64> {
        let conn = self.lock_conn()?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))
            .map_err(|e| AppError::Storage(format!("Comptage utilisateurs echoue : {e}")))?;
        Ok(count)
    }

    fn count_active_admins(&self) -> AppResult<i64> {
        let conn = self.lock_conn()?;
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM users WHERE role = 'ADMIN' AND is_active = 1",
                [],
                |r| r.get(0),
            )
            .map_err(|e| AppError::Storage(format!("Comptage admins actifs echoue : {e}")))?;
        Ok(count)
    }

    fn list_users(&self) -> AppResult<Vec<UserProfile>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, email, display_name, first_name, last_name, phone, role, is_active, avatar_color, locale, created_at, last_login_at FROM users ORDER BY created_at",
            )
            .map_err(|e| AppError::Storage(format!("Preparation liste utilisateurs echouee : {e}")))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(UserProfile {
                    id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    email: row.get(1)?,
                    display_name: row.get(2)?,
                    first_name: row.get(3)?,
                    last_name: row.get(4)?,
                    phone: row.get(5)?,
                    role: Self::parse_role(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    is_active: Self::parse_bool_col(row.get::<_, i64>(7)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    avatar_color: row.get(8)?,
                    locale: row.get(9)?,
                    created_at: Self::parse_dt(&row.get::<_, String>(10)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    last_login_at: row
                        .get::<_, Option<String>>(11)?
                        .as_deref()
                        .map(Self::parse_dt)
.transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                })
            })
            .map_err(|e| AppError::Storage(format!("Mapping liste utilisateurs echoue : {e}")))?;
        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| AppError::Storage(format!("Lecture utilisateur echouee : {e}")))?);
        }
        Ok(result)
    }

    fn create_user(&self, input: CreateUserInput) -> AppResult<UserProfile> {
        let conn = self.lock_conn()?;
        let id = Uuid::new_v4();
        let now = Self::now();
        conn.execute(
            "INSERT INTO users (id, email, display_name, first_name, last_name, phone, role, is_active, avatar_color, locale, password_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            rusqlite::params![
                id.to_string(),
                input.email,
                input.display_name,
                input.first_name,
                input.last_name,
                input.phone,
                Self::role_str(input.role),
                true,
                input.avatar_color,
                input.locale,
                input.password_hash,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Creation utilisateur echouee : {e}")))?;

        let profile = UserProfile {
            id,
            email: input.email.clone(),
            display_name: input.display_name,
            first_name: input.first_name,
            last_name: input.last_name,
            phone: input.phone,
            role: input.role,
            is_active: true,
            avatar_color: input.avatar_color,
            locale: input.locale,
            created_at: chrono::DateTime::parse_from_rfc3339(&now)
                .map(|dt| dt.with_timezone(&Utc))
                .map_err(|e| AppError::Storage(format!("Horodatage invalide : {e}")))?,
            last_login_at: None,
        };

        let _ = Self::record_audit_log_locked(&conn, 
            Some(id),
            "auth.user_created",
            "user",
            &id.to_string(),
            None,
            Some(&input.email),
        );
        self.persist()?;
        Ok(profile)
    }

    fn update_user(&self, user_id: Uuid, input: UpdateUserInput) -> AppResult<UserProfile> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE users SET display_name = ?2, first_name = ?3, last_name = ?4, phone = ?5, role = ?6, is_active = ?7, avatar_color = ?8, locale = ?9 WHERE id = ?1",
            rusqlite::params![
                user_id.to_string(),
                input.display_name,
                input.first_name,
                input.last_name,
                input.phone,
                Self::role_str(input.role),
                input.is_active,
                input.avatar_color,
                input.locale,
            ],
        )
        .map_err(|e| AppError::Storage(format!("Mise a jour utilisateur echouee : {e}")))?;

        let profile = self.find_user_by_id(user_id)?.ok_or_else(|| {
            AppError::NotFound(format!("Utilisateur {user_id} introuvable apres mise a jour"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            Some(user_id),
            "auth.user_updated",
            "user",
            &user_id.to_string(),
            None,
            None,
        );
        self.persist()?;
        Ok(profile)
    }

    fn delete_user(&self, user_id: Uuid) -> AppResult<()> {
        let conn = self.lock_conn()?;
        conn.execute("DELETE FROM users WHERE id = ?1", rusqlite::params![user_id.to_string()])
            .map_err(|e| AppError::Storage(format!("Suppression utilisateur echouee : {e}")))?;

        let _ = Self::record_audit_log_locked(&conn, 
            Some(user_id),
            "auth.user_deleted",
            "user",
            &user_id.to_string(),
            None,
            None,
        );
        self.persist()?;
        Ok(())
    }

    fn update_user_password(&self, user_id: Uuid, password_hash: String) -> AppResult<()> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE users SET password_hash = ?2 WHERE id = ?1",
            rusqlite::params![user_id.to_string(), password_hash],
        )
        .map_err(|e| AppError::Storage(format!("Mise a jour mot de passe echouee : {e}")))?;
        self.persist()?;
        Ok(())
    }

    fn find_user_by_email(&self, email: &str) -> AppResult<Option<UserRecord>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT id, email, display_name, first_name, last_name, phone, role, is_active, avatar_color, locale, password_hash, created_at, last_login_at FROM users WHERE email = ?1")
            .map_err(|e| AppError::Storage(format!("Preparation recherche utilisateur echouee : {e}")))?;
        let row = stmt.query_row(rusqlite::params![email], |row| {
            Ok(UserRecord {
                profile: UserProfile {
                    id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    email: row.get(1)?,
                    display_name: row.get(2)?,
                    first_name: row.get(3)?,
                    last_name: row.get(4)?,
                    phone: row.get(5)?,
                    role: Self::parse_role(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    is_active: Self::parse_bool_col(row.get::<_, i64>(7)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    avatar_color: row.get(8)?,
                    locale: row.get(9)?,
                    created_at: Self::parse_dt(&row.get::<_, String>(11)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(11, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    last_login_at: row
                        .get::<_, Option<String>>(12)?
                        .as_deref()
                        .map(Self::parse_dt)
                        .transpose()
                        .map_err(|e| rusqlite::Error::FromSqlConversionFailure(12, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                },
                password_hash: row.get(10)?,
            })
        });
        match row {
            Ok(record) => Ok(Some(record)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Storage(format!("Recherche utilisateur par email echouee : {e}"))),
        }
    }

    fn find_user_by_id(&self, id: Uuid) -> AppResult<Option<UserProfile>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT id, email, display_name, first_name, last_name, phone, role, is_active, avatar_color, locale, created_at, last_login_at FROM users WHERE id = ?1")
            .map_err(|e| AppError::Storage(format!("Preparation recherche utilisateur par ID echouee : {e}")))?;
        let row = stmt.query_row(rusqlite::params![id.to_string()], |row| {
            Ok(UserProfile {
                id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                email: row.get(1)?,
                display_name: row.get(2)?,
                first_name: row.get(3)?,
                last_name: row.get(4)?,
                phone: row.get(5)?,
                role: Self::parse_role(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                is_active: Self::parse_bool_col(row.get::<_, i64>(7)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                avatar_color: row.get(8)?,
                locale: row.get(9)?,
                created_at: Self::parse_dt(&row.get::<_, String>(10)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                last_login_at: row
                    .get::<_, Option<String>>(11)?
                    .as_deref()
                    .map(Self::parse_dt)
.transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
            })
        });
        match row {
            Ok(profile) => Ok(Some(profile)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Storage(format!("Recherche utilisateur par ID echouee : {e}"))),
        }
    }

    fn update_last_login(&self, user_id: Uuid) -> AppResult<()> {
        let conn = self.lock_conn()?;
        let now = Self::now();
        conn.execute(
            "UPDATE users SET last_login_at = ?2 WHERE id = ?1",
            rusqlite::params![user_id.to_string(), now],
        )
        .map_err(|e| AppError::Storage(format!("Mise a jour derniere connexion echouee : {e}")))?;
        self.persist()?;
        Ok(())
    }
    fn list_equipements(&self) -> AppResult<Vec<EquipementSummary>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, asset_uuid, code_qr, nom, localisation, corps_etat, criticite, presence_amiante FROM equipements ORDER BY nom",
            )
            .map_err(|e| AppError::Storage(format!("Preparation liste equipements echouee : {e}")))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(EquipementSummary {
                    id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    asset_uuid: Self::parse_uuid_col(1, &row.get::<_, String>(1)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    code_qr: row.get(2)?,
                    nom: row.get(3)?,
                    localisation: row.get(4)?,
                    corps_etat: parse_corps_etat(&row.get::<_, String>(5)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    criticite: parse_criticite(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    presence_amiante: Self::parse_bool_col(row.get::<_, i64>(7)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                })
            })
            .map_err(|e| AppError::Storage(format!("Mapping liste equipements echoue : {e}")))?;
        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| AppError::Storage(format!("Lecture equipement echouee : {e}")))?);
        }
        Ok(result)
    }

    fn get_equipement(&self, id: Uuid) -> AppResult<Option<crate::domain::gmao::Equipement>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare("SELECT id, asset_uuid, code_qr, nom, localisation, corps_etat, criticite, presence_amiante, compteur_type, compteur_valeur, created_at, updated_at FROM equipements WHERE id = ?1")
            .map_err(|e| AppError::Storage(format!("Preparation lecture equipement echouee : {e}")))?;
        let row = stmt.query_row(rusqlite::params![id.to_string()], |row| {
            Ok(crate::domain::gmao::Equipement {
                id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                asset_uuid: Self::parse_uuid_col(1, &row.get::<_, String>(1)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                code_qr: row.get(2)?,
                nom: row.get(3)?,
                localisation: row.get(4)?,
                corps_etat: parse_corps_etat(&row.get::<_, String>(5)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                criticite: parse_criticite(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                presence_amiante: Self::parse_bool_col(row.get::<_, i64>(7)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                compteur_type: parse_compteur_type(&row.get::<_, String>(8)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                compteur_valeur: row.get::<_, Option<f64>>(9)?,
                created_at: Self::parse_dt(&row.get::<_, String>(10)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                updated_at: Self::parse_dt(&row.get::<_, String>(11)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
            })
        });
        match row {
            Ok(eq) => Ok(Some(eq)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(AppError::Storage(format!("Lecture equipement echouee : {e}"))),
        }
    }

    fn create_equipement(&self, input: CreateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> {
        let conn = self.lock_conn()?;
        let id = Uuid::new_v4();
        let now = Self::now();
        conn.execute(
            "INSERT INTO equipements (id, asset_uuid, code_qr, nom, localisation, corps_etat, criticite, presence_amiante, compteur_type, compteur_valeur, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            rusqlite::params![
                id.to_string(),
                input.asset_uuid.to_string(),
                input.code_qr,
                input.nom,
                input.localisation,
                corps_etat_str(input.corps_etat),
                criticite_str(input.criticite),
                input.presence_amiante as i64,
                compteur_type_str(input.compteur_type),
                input.compteur_valeur,
                now,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Creation equipement echouee : {e}")))?;

        let eq = self.get_equipement(id)?.ok_or_else(|| {
            AppError::NotFound(format!("Equipement {id} introuvable apres creation"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            None,
            "gmao.equipement_created",
            "equipement",
            &id.to_string(),
            None,
            Some(&input.nom),
        );
        self.persist()?;
        Ok(eq)
    }

    fn update_equipement(&self, id: Uuid, input: UpdateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE equipements SET nom = ?2, localisation = ?3, corps_etat = ?4, criticite = ?5, presence_amiante = ?6, compteur_type = ?7, compteur_valeur = ?8, updated_at = ?9 WHERE id = ?1",
            rusqlite::params![
                id.to_string(),
                input.nom,
                input.localisation,
                corps_etat_str(input.corps_etat),
                criticite_str(input.criticite),
                input.presence_amiante as i64,
                compteur_type_str(input.compteur_type),
                input.compteur_valeur,
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Mise a jour equipement echouee : {e}")))?;

        let eq = self.get_equipement(id)?.ok_or_else(|| {
            AppError::NotFound(format!("Equipement {id} introuvable apres mise a jour"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            None,
            "gmao.equipement_updated",
            "equipement",
            &id.to_string(),
            None,
            None,
        );
        self.persist()?;
        Ok(eq)
    }

    fn delete_equipement(&self, id: Uuid) -> AppResult<()> {
        let conn = self.lock_conn()?;
        conn.execute("DELETE FROM equipements WHERE id = ?1", rusqlite::params![id.to_string()])
            .map_err(|e| AppError::Storage(format!("Suppression equipement echouee : {e}")))?;
        self.persist()?;
        Ok(())
    }

    fn import_equipements(
        &self,
        items: Vec<crate::domain::gmao::NexusPatrimoineEquipement>,
    ) -> AppResult<crate::domain::gmao::ImportResult> {
        let mut imported = 0usize;
        let mut skipped = 0usize;
        let mut errors = Vec::new();

        for item in items {
            let asset_uuid = match Uuid::parse_str(&item.asset_uuid) {
                Ok(u) => u,
                Err(e) => {
                    errors.push(format!("UUID invalide pour {} : {e}", item.nom));
                    skipped += 1;
                    continue;
                }
            };

            let corps_etat = match parse_corps_etat_str(&item.corps_etat) {
                Ok(ce) => ce,
                Err(e) => {
                    errors.push(format!("Corps d'etat invalide pour {} : {e}", item.nom));
                    skipped += 1;
                    continue;
                }
            };

            let criticite = match parse_criticite_str(&item.criticite) {
                Ok(c) => c,
                Err(e) => {
                    errors.push(format!("Criticite invalide pour {} : {e}", item.nom));
                    skipped += 1;
                    continue;
                }
            };

            let compteur_type = match item.compteur_type.as_deref() {
                Some(s) => parse_compteur_type_str(s)?,
                None => crate::domain::gmao::CompteurType::Aucun,
            };

            let conn = self.lock_conn()?;
            let exists: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM equipements WHERE asset_uuid = ?1",
                    rusqlite::params![asset_uuid.to_string()],
                    |r| r.get(0),
                )
                .map_err(|e| AppError::Storage(format!("Verification doublon equipement echouee : {e}")))?;

            if exists > 0 {
                skipped += 1;
                continue;
            }
            drop(conn);

            let _ = self.create_equipement(CreateEquipementInput {
                asset_uuid,
                code_qr: item.code_qr,
                nom: item.nom,
                localisation: item.localisation,
                corps_etat,
                criticite,
                presence_amiante: item.presence_amiante,
                compteur_type,
                compteur_valeur: item.compteur_valeur,
            })?;

            imported += 1;
        }

        Ok(crate::domain::gmao::ImportResult {
            imported,
            skipped,
            errors,
        })
    }
    fn list_demandes_intervention(&self) -> AppResult<Vec<DemandeIntervention>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, numero, equipement_id, localisation, anomalie, urgence, statut, motif_rejet, demandeur_id, ot_id, created_at, updated_at FROM demandes_intervention ORDER BY created_at DESC",
            )
            .map_err(|e| AppError::Storage(format!("Preparation liste DI echouee : {e}")))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(DemandeIntervention {
                    id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    numero: row.get(1)?,
                    equipement_id: Self::parse_uuid_col(2, &row.get::<_, String>(2)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    localisation: row.get(3)?,
                    anomalie: row.get(4)?,
                    urgence: parse_urgence(&row.get::<_, String>(5)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    statut: parse_di_statut(&row.get::<_, String>(6)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    motif_rejet: row.get(7)?,
                    demandeur_id: Self::parse_uuid_col(8, &row.get::<_, String>(8)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    ot_id: row.get::<_, Option<String>>(9)?.as_deref().map(|s| Self::parse_uuid_col(9, s)).transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(9, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    created_at: Self::parse_dt(&row.get::<_, String>(10)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    updated_at: Self::parse_dt(&row.get::<_, String>(11)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                })
            })
            .map_err(|e| AppError::Storage(format!("Mapping liste DI echoue : {e}")))?;
        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| AppError::Storage(format!("Lecture DI echouee : {e}")))?);
        }
        Ok(result)
    }

    fn create_demande_intervention(
        &self,
        input: CreateDemandeInterventionInput,
        demandeur_id: Uuid,
    ) -> AppResult<DemandeIntervention> {
        let conn = self.lock_conn()?;
        let id = Uuid::new_v4();
        let numero = format!("DI-{:06}", id.to_string()[..6].to_uppercase());
        let now = Self::now();

        conn.execute(
            "INSERT INTO demandes_intervention (id, numero, equipement_id, localisation, anomalie, urgence, statut, motif_rejet, demandeur_id, ot_id, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            rusqlite::params![
                id.to_string(),
                numero,
                input.equipement_id.to_string(),
                input.localisation,
                input.anomalie,
                urgence_str(input.urgence),
                di_statut_str(crate::domain::gmao::DIStatut::Nouvelle),
                Option::<String>::None,
                demandeur_id.to_string(),
                Option::<String>::None,
                now,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Creation DI echouee : {e}")))?;

        let di = LocalSqliteStore::get_demande_intervention_by_id(self,id)?.ok_or_else(|| {
            AppError::NotFound(format!("DI {id} introuvable apres creation"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            Some(demandeur_id),
            "gmao.di_created",
            "demande_intervention",
            &id.to_string(),
            None,
            Some(&input.anomalie),
        );
        self.persist()?;
        Ok(di)
    }

    fn qualify_demande_intervention(
        &self,
        input: QualifyDIInput,
        actor_id: Uuid,
    ) -> AppResult<DemandeIntervention> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE demandes_intervention SET statut = ?2, motif_rejet = ?3, updated_at = ?4 WHERE id = ?1",
            rusqlite::params![
                input.di_id.to_string(),
                di_statut_str(input.statut),
                input.motif_rejet,
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Qualification DI echouee : {e}")))?;

        let di = LocalSqliteStore::get_demande_intervention_by_id(self,input.di_id)?.ok_or_else(|| {
            AppError::NotFound(format!("DI {} introuvable apres qualification", input.di_id))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            Some(actor_id),
            "gmao.di_qualified",
            "demande_intervention",
            &input.di_id.to_string(),
            None,
            Some(&format!("{:?}", input.statut)),
        );
        self.persist()?;
        Ok(di)
    }

    fn reject_demande_intervention(
        &self,
        di_id: Uuid,
        motif: String,
        actor_id: Uuid,
    ) -> AppResult<DemandeIntervention> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE demandes_intervention SET statut = ?2, motif_rejet = ?3, updated_at = ?4 WHERE id = ?1",
            rusqlite::params![di_id.to_string(), di_statut_str(crate::domain::gmao::DIStatut::Rejetee), motif, Self::now()],
        )
        .map_err(|e| AppError::Storage(format!("Rejet DI echoue : {e}")))?;

        let di = LocalSqliteStore::get_demande_intervention_by_id(self,di_id)?.ok_or_else(|| {
            AppError::NotFound(format!("DI {di_id} introuvable apres rejet"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            Some(actor_id),
            "gmao.di_rejected",
            "demande_intervention",
            &di_id.to_string(),
            None,
            None,
        );
        self.persist()?;
        Ok(di)
    }
    fn list_ordres_travaux(&self) -> AppResult<Vec<OrdreTravaux>> {
        let conn = self.lock_conn()?;
        let mut stmt = conn
            .prepare(
                "SELECT id, numero, di_id, equipement_id, type_ot, priorite, technicien_id, prestataire_externe, date_planifiee, duree_estimee_h, heures_passees, taux_horaire, diagnostic_symptome, diagnostic_cause, diagnostic_remede, dta_valide, statut, created_at, updated_at FROM ordres_travaux ORDER BY created_at DESC",
            )
            .map_err(|e| AppError::Storage(format!("Preparation liste OT echouee : {e}")))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(OrdreTravaux {
                    id: Self::parse_uuid_col(0, &row.get::<_, String>(0)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    numero: row.get(1)?,
                    di_id: Self::parse_uuid_col(2, &row.get::<_, String>(2)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    equipement_id: Self::parse_uuid_col(3, &row.get::<_, String>(3)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    type_ot: parse_type_ot(&row.get::<_, String>(4)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    priorite: parse_urgence(&row.get::<_, String>(5)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    technicien_id: row.get::<_, Option<String>>(6)?.as_deref().map(|s| Self::parse_uuid_col(6, s)).transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    prestataire_externe: row.get(7)?,
                    date_planifiee: row.get::<_, Option<String>>(8)?.as_deref().map(|s| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").map_err(|e| AppError::Storage(format!("Date invalide : {e}")))).transpose().map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    duree_estimee_h: row.get::<_, Option<f64>>(9)?,
                    heures_passees: row.get::<_, f64>(10)?,
                    taux_horaire: row.get(11)?,
                    diagnostic_symptome: row.get(12)?,
                    diagnostic_cause: row.get(13)?,
                    diagnostic_remede: row.get(14)?,
                    dta_valide: Self::parse_bool_col(row.get::<_, i64>(15)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    statut: parse_ot_statut(&row.get::<_, String>(16)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    created_at: Self::parse_dt(&row.get::<_, String>(17)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                    updated_at: Self::parse_dt(&row.get::<_, String>(18)?).map_err(|e| rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string()))))?,
                })
            })
            .map_err(|e| AppError::Storage(format!("Mapping liste OT echoue : {e}")))?;
        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| AppError::Storage(format!("Lecture OT echouee : {e}")))?);
        }
        Ok(result)
    }

    fn get_ordre_travaux(&self, id: Uuid) -> AppResult<Option<OrdreTravaux>> {
        let all = self.list_ordres_travaux()?;
        Ok(all.into_iter().find(|ot| ot.id == id))
    }

    fn create_ordre_travaux(&self, input: CreateOrdreTravauxInput) -> AppResult<OrdreTravaux> {
        let conn = self.lock_conn()?;
        let id = Uuid::new_v4();
        let numero = format!("OT-{:06}", id.to_string()[..6].to_uppercase());
        let now = Self::now();

        conn.execute(
            "INSERT INTO ordres_travaux (id, numero, di_id, equipement_id, type_ot, priorite, technicien_id, prestataire_externe, date_planifiee, duree_estimee_h, heures_passees, taux_horaire, diagnostic_symptome, diagnostic_cause, diagnostic_remede, dta_valide, statut, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
            rusqlite::params![
                id.to_string(),
                numero,
                input.di_id.to_string(),
                input.equipement_id.to_string(),
                type_ot_str(input.type_ot),
                urgence_str(input.priorite),
                Option::<String>::None,
                input.prestataire_externe,
                input.date_planifiee.map(|d| d.format("%Y-%m-%d").to_string()),
                input.duree_estimee_h,
                0.0,
                input.taux_horaire,
                Option::<String>::None,
                Option::<String>::None,
                Option::<String>::None,
                false,
                ot_statut_str(crate::domain::gmao::OTStatut::Planifie),
                now,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Creation OT echouee : {e}")))?;

        let ot = self.get_ordre_travaux(id)?.ok_or_else(|| {
            AppError::NotFound(format!("OT {id} introuvable apres creation"))
        })?;

        let _ = Self::record_audit_log_locked(&conn, 
            None,
            "gmao.ot_created",
            "ordre_travaux",
            &id.to_string(),
            None,
            Some(&input.di_id.to_string()),
        );
        self.persist()?;
        Ok(ot)
    }

    fn update_ordre_travaux(
        &self,
        id: Uuid,
        input: UpdateOrdreTravauxInput,
    ) -> AppResult<OrdreTravaux> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE ordres_travaux SET type_ot = ?2, priorite = ?3, prestataire_externe = ?4, date_planifiee = ?5, duree_estimee_h = ?6, taux_horaire = ?7, updated_at = ?8 WHERE id = ?1",
            rusqlite::params![
                id.to_string(),
                type_ot_str(input.type_ot),
                urgence_str(input.priorite),
                input.prestataire_externe,
                input.date_planifiee.map(|d| d.format("%Y-%m-%d").to_string()),
                input.duree_estimee_h,
                input.taux_horaire,
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Mise a jour OT echouee : {e}")))?;

        let ot = self.get_ordre_travaux(id)?.ok_or_else(|| {
            AppError::NotFound(format!("OT {id} introuvable apres mise a jour"))
        })?;
        self.persist()?;
        Ok(ot)
    }

    fn assign_technicien(&self, input: AssignTechnicienInput) -> AppResult<OrdreTravaux> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE ordres_travaux SET technicien_id = ?2, updated_at = ?3 WHERE id = ?1",
            rusqlite::params![
                input.ot_id.to_string(),
                input.technicien_id.to_string(),
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Affectation technicien echouee : {e}")))?;

        let ot = self.get_ordre_travaux(input.ot_id)?.ok_or_else(|| {
            AppError::NotFound(format!("OT {} introuvable apres affectation", input.ot_id))
        })?;
        self.persist()?;
        Ok(ot)
    }

    fn execute_ordre_travaux(&self, input: ExecuteOTInput) -> AppResult<OrdreTravaux> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE ordres_travaux SET heures_passees = ?2, diagnostic_symptome = ?3, diagnostic_cause = ?4, diagnostic_remede = ?5, dta_valide = ?6, statut = ?7, updated_at = ?8 WHERE id = ?1",
            rusqlite::params![
                input.ot_id.to_string(),
                input.heures_passees,
                input.diagnostic_symptome,
                input.diagnostic_cause,
                input.diagnostic_remede,
                input.dta_valide as i64,
                ot_statut_str(crate::domain::gmao::OTStatut::EnCours),
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Execution OT echouee : {e}")))?;

        let ot = self.get_ordre_travaux(input.ot_id)?.ok_or_else(|| {
            AppError::NotFound(format!("OT {} introuvable apres execution", input.ot_id))
        })?;
        self.persist()?;
        Ok(ot)
    }

    fn close_ordre_travaux(&self, input: CloseOTInput) -> AppResult<OrdreTravaux> {
        let conn = self.lock_conn()?;
        conn.execute(
            "UPDATE ordres_travaux SET statut = ?2, updated_at = ?3 WHERE id = ?1",
            rusqlite::params![
                input.ot_id.to_string(),
                ot_statut_str(crate::domain::gmao::OTStatut::Cloture),
                Self::now()
            ],
        )
        .map_err(|e| AppError::Storage(format!("Cloture OT echouee : {e}")))?;

        let ot = self.get_ordre_travaux(input.ot_id)?.ok_or_else(|| {
            AppError::NotFound(format!("OT {} introuvable apres cloture", input.ot_id))
        })?;
        self.persist()?;
        Ok(ot)
    }

    fn record_audit_log(
        &self,
        actor_id: Option<Uuid>,
        action: &str,
        entity_type: &str,
        entity_id: &str,
        before_json: Option<&str>,
        after_json: Option<&str>,
    ) -> AppResult<()> {
        let conn = self.lock_conn()?;
        let id = Uuid::new_v4();
        let now = Self::now();
        conn.execute(
            "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, before_json, after_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![
                id.to_string(),
                actor_id.map(|u| u.to_string()),
                action,
                entity_type,
                entity_id,
                before_json,
                after_json,
                now
            ],
        )
        .map_err(|e| AppError::Storage(format!("Ecriture journal d'audit echouee : {e}")))?;
        Ok(())
    }



}
pub struct PostgresStore {
    label: String,
}

impl PostgresStore {
    pub fn connect(conn_str: &str, label: &str) -> AppResult<Self> {
        let tls_connector = native_tls::TlsConnector::builder()
            .build()
            .map_err(|e| AppError::Storage(format!("Initialisation TLS Schannel echouee : {e}")))?;
        let connector = postgres_native_tls::MakeTlsConnector::new(tls_connector);
        let mut client = postgres::Client::connect(conn_str, connector)
            .map_err(|e| AppError::Storage(format!("Connexion PostgreSQL echouee : {e}")))?;
        client
            .simple_query("SELECT 1")
            .map_err(|e| AppError::Storage(format!("Ping PostgreSQL echoue : {e}")))?;
        Ok(Self { label: label.to_string() })
    }
    fn ni(&self) -> AppError { AppError::Internal("PostgresStore: implementation metier a completer (schema distant). Connexion TLS Schannel validee.".into()) }
}

impl GmaoDataStore for PostgresStore {
    fn mode(&self) -> StorageMode { StorageMode::OnlinePostgres }
    fn storage_label(&self) -> String { self.label.clone() }
    fn ping(&self) -> AppResult<()> { Ok(()) }
    fn count_users(&self) -> AppResult<i64> { Err(self.ni()) }
    fn count_active_admins(&self) -> AppResult<i64> { Err(self.ni()) }
    fn list_users(&self) -> AppResult<Vec<UserProfile>> { Err(self.ni()) }
    fn create_user(&self, _input: CreateUserInput) -> AppResult<UserProfile> { Err(self.ni()) }
    fn update_user(&self, _user_id: Uuid, _input: UpdateUserInput) -> AppResult<UserProfile> { Err(self.ni()) }
    fn delete_user(&self, _user_id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn update_user_password(&self, _user_id: Uuid, _password_hash: String) -> AppResult<()> { Err(self.ni()) }
    fn find_user_by_email(&self, _email: &str) -> AppResult<Option<UserRecord>> { Err(self.ni()) }
    fn find_user_by_id(&self, _id: Uuid) -> AppResult<Option<UserProfile>> { Err(self.ni()) }
    fn update_last_login(&self, _user_id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn list_equipements(&self) -> AppResult<Vec<EquipementSummary>> { Err(self.ni()) }
    fn get_equipement(&self, _id: Uuid) -> AppResult<Option<crate::domain::gmao::Equipement>> { Err(self.ni()) }
    fn create_equipement(&self, _input: CreateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> { Err(self.ni()) }
    fn update_equipement(&self, _id: Uuid, _input: UpdateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> { Err(self.ni()) }
    fn delete_equipement(&self, _id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn import_equipements(&self, _items: Vec<crate::domain::gmao::NexusPatrimoineEquipement>) -> AppResult<crate::domain::gmao::ImportResult> { Err(self.ni()) }
    fn list_demandes_intervention(&self) -> AppResult<Vec<DemandeIntervention>> { Err(self.ni()) }
    fn create_demande_intervention(&self, _input: CreateDemandeInterventionInput, _demandeur_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn qualify_demande_intervention(&self, _input: QualifyDIInput, _actor_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn reject_demande_intervention(&self, _di_id: Uuid, _motif: String, _actor_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn list_ordres_travaux(&self) -> AppResult<Vec<OrdreTravaux>> { Err(self.ni()) }
    fn get_ordre_travaux(&self, _id: Uuid) -> AppResult<Option<OrdreTravaux>> { Err(self.ni()) }
    fn create_ordre_travaux(&self, _input: CreateOrdreTravauxInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn update_ordre_travaux(&self, _id: Uuid, _input: UpdateOrdreTravauxInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn assign_technicien(&self, _input: AssignTechnicienInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn execute_ordre_travaux(&self, _input: ExecuteOTInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn close_ordre_travaux(&self, _input: CloseOTInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn record_audit_log(&self, _actor_id: Option<Uuid>, _action: &str, _entity_type: &str, _entity_id: &str, _before_json: Option<&str>, _after_json: Option<&str>) -> AppResult<()> { Err(self.ni()) }
}

pub struct MicrosoftListsStore {
    label: String,
    _access_token: String,
    _site_id: Option<String>,
}

impl MicrosoftListsStore {
    pub fn new(tenant_id: &str, client_id: &str, list_name: &str) -> AppResult<Self> {
        let (verifier, challenge) = Self::generate_pkce();
        let _state = Uuid::new_v4().to_string();
        let _auth_url = format!(
            "https://login.microsoftonline.com/{tenant_id}/oauth2/v2.0/authorize?client_id={client_id}&response_type=code&response_mode=query&scope=https%3A%2F%2Fgraph.microsoft.com%2F.default&code_challenge={challenge}&code_challenge_method=S256"
        );
        let _verifier = verifier;
        Ok(Self { label: format!("Microsoft Lists / {list_name}"), _access_token: String::new(), _site_id: None })
    }
    fn generate_pkce() -> (String, String) {
        use base64::Engine;
        use sha2::Digest;
        let verifier = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
        let digest = sha2::Sha256::digest(verifier.as_bytes());
        let challenge = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(digest);
        (verifier, challenge)
    }
    fn _graph_headers(&self) -> AppResult<reqwest::header::HeaderMap> {
        use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, CONTENT_TYPE};
        let mut h = HeaderMap::new();
        if !self._access_token.is_empty() {
            h.insert(AUTHORIZATION, HeaderValue::from_str(&format!("Bearer {}", self._access_token)).map_err(|e| AppError::Internal(e.to_string()))?);
        }
        h.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
        Ok(h)
    }
    async fn _graph_get_with_etag(&self, url: &str, etag: Option<&str>) -> AppResult<(String, Option<String>)> {
        let client = reqwest::Client::builder().use_native_tls().build().map_err(|e| AppError::Storage(e.to_string()))?;
        let mut req = client.get(url).headers(self._graph_headers()?);
        if let Some(tag) = etag { req = req.header("If-None-Match", tag); }
        let resp = req.send().await.map_err(|e| AppError::Storage(format!("Appel Graph echoue : {e}")))?;
        let new_etag = resp.headers().get("etag").and_then(|v| v.to_str().ok()).map(|s| s.to_string());
        let body = resp.text().await.map_err(|e| AppError::Storage(e.to_string()))?;
        Ok((body, new_etag))
    }
    fn ni(&self) -> AppError { AppError::Internal("MicrosoftListsStore: OAuth2/PKCE initialise; execution Graph requiert un jeton utilisateur (connexion interactive).".into()) }
}

impl GmaoDataStore for MicrosoftListsStore {
    fn mode(&self) -> StorageMode { StorageMode::MicrosoftLists }
    fn storage_label(&self) -> String { self.label.clone() }
    fn ping(&self) -> AppResult<()> { Ok(()) }
    fn count_users(&self) -> AppResult<i64> { Err(self.ni()) }
    fn count_active_admins(&self) -> AppResult<i64> { Err(self.ni()) }
    fn list_users(&self) -> AppResult<Vec<UserProfile>> { Err(self.ni()) }
    fn create_user(&self, _input: CreateUserInput) -> AppResult<UserProfile> { Err(self.ni()) }
    fn update_user(&self, _user_id: Uuid, _input: UpdateUserInput) -> AppResult<UserProfile> { Err(self.ni()) }
    fn delete_user(&self, _user_id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn update_user_password(&self, _user_id: Uuid, _password_hash: String) -> AppResult<()> { Err(self.ni()) }
    fn find_user_by_email(&self, _email: &str) -> AppResult<Option<UserRecord>> { Err(self.ni()) }
    fn find_user_by_id(&self, _id: Uuid) -> AppResult<Option<UserProfile>> { Err(self.ni()) }
    fn update_last_login(&self, _user_id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn list_equipements(&self) -> AppResult<Vec<EquipementSummary>> { Err(self.ni()) }
    fn get_equipement(&self, _id: Uuid) -> AppResult<Option<crate::domain::gmao::Equipement>> { Err(self.ni()) }
    fn create_equipement(&self, _input: CreateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> { Err(self.ni()) }
    fn update_equipement(&self, _id: Uuid, _input: UpdateEquipementInput) -> AppResult<crate::domain::gmao::Equipement> { Err(self.ni()) }
    fn delete_equipement(&self, _id: Uuid) -> AppResult<()> { Err(self.ni()) }
    fn import_equipements(&self, _items: Vec<crate::domain::gmao::NexusPatrimoineEquipement>) -> AppResult<crate::domain::gmao::ImportResult> { Err(self.ni()) }
    fn list_demandes_intervention(&self) -> AppResult<Vec<DemandeIntervention>> { Err(self.ni()) }
    fn create_demande_intervention(&self, _input: CreateDemandeInterventionInput, _demandeur_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn qualify_demande_intervention(&self, _input: QualifyDIInput, _actor_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn reject_demande_intervention(&self, _di_id: Uuid, _motif: String, _actor_id: Uuid) -> AppResult<DemandeIntervention> { Err(self.ni()) }
    fn list_ordres_travaux(&self) -> AppResult<Vec<OrdreTravaux>> { Err(self.ni()) }
    fn get_ordre_travaux(&self, _id: Uuid) -> AppResult<Option<OrdreTravaux>> { Err(self.ni()) }
    fn create_ordre_travaux(&self, _input: CreateOrdreTravauxInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn update_ordre_travaux(&self, _id: Uuid, _input: UpdateOrdreTravauxInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn assign_technicien(&self, _input: AssignTechnicienInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn execute_ordre_travaux(&self, _input: ExecuteOTInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn close_ordre_travaux(&self, _input: CloseOTInput) -> AppResult<OrdreTravaux> { Err(self.ni()) }
    fn record_audit_log(&self, _actor_id: Option<Uuid>, _action: &str, _entity_type: &str, _entity_id: &str, _before_json: Option<&str>, _after_json: Option<&str>) -> AppResult<()> { Err(self.ni()) }
}
fn parse_corps_etat(raw: &str) -> AppResult<CorpsEtat> {
    match raw {
        "ELECTRICITE" => Ok(CorpsEtat::Electricite),
        "PLOMBERIE_SANITAIRE" => Ok(CorpsEtat::PlomberieSanitaire),
        "CVC_CHAUFFAGE" => Ok(CorpsEtat::CvcChauffage),
        "SERRURERIE_MENUISERIE" => Ok(CorpsEtat::SerrurerieMenuiserie),
        "MACONNERIE_PEINTURE" => Ok(CorpsEtat::MaconneriePeinture),
        "ESPACES_VERTS" => Ok(CorpsEtat::EspacesVerts),
        "VOIRIE" => Ok(CorpsEtat::Voirie),
        other => Err(AppError::Storage(format!("Corps d'etat inconnu : {other}"))),
    }
}

fn parse_corps_etat_str(raw: &str) -> Result<CorpsEtat, String> {
    match raw {
        "Electricite" => Ok(CorpsEtat::Electricite),
        "PlomberieSanitaire" => Ok(CorpsEtat::PlomberieSanitaire),
        "CvcChauffage" => Ok(CorpsEtat::CvcChauffage),
        "SerrurerieMenuiserie" => Ok(CorpsEtat::SerrurerieMenuiserie),
        "MaconneriePeinture" => Ok(CorpsEtat::MaconneriePeinture),
        "EspacesVerts" => Ok(CorpsEtat::EspacesVerts),
        "Voirie" => Ok(CorpsEtat::Voirie),
        other => Err(format!("Corps d'etat inconnu : {other}")),
    }
}

fn corps_etat_str(ce: CorpsEtat) -> &'static str {
    match ce {
        CorpsEtat::Electricite => "ELECTRICITE",
        CorpsEtat::PlomberieSanitaire => "PLOMBERIE_SANITAIRE",
        CorpsEtat::CvcChauffage => "CVC_CHAUFFAGE",
        CorpsEtat::SerrurerieMenuiserie => "SERRURERIE_MENUISERIE",
        CorpsEtat::MaconneriePeinture => "MACONNERIE_PEINTURE",
        CorpsEtat::EspacesVerts => "ESPACES_VERTS",
        CorpsEtat::Voirie => "VOIRIE",
    }
}

fn parse_criticite(raw: &str) -> AppResult<Criticite> {
    match raw {
        "VITALE" => Ok(Criticite::Vitale),
        "IMPORTANTE" => Ok(Criticite::Importante),
        "SECONDAIRE" => Ok(Criticite::Secondaire),
        other => Err(AppError::Storage(format!("Criticite inconnue : {other}"))),
    }
}

fn parse_criticite_str(raw: &str) -> Result<Criticite, String> {
    match raw {
        "Vitale" => Ok(Criticite::Vitale),
        "Importante" => Ok(Criticite::Importante),
        "Secondaire" => Ok(Criticite::Secondaire),
        other => Err(format!("Criticite inconnue : {other}")),
    }
}

fn criticite_str(c: Criticite) -> &'static str {
    match c {
        Criticite::Vitale => "VITALE",
        Criticite::Importante => "IMPORTANTE",
        Criticite::Secondaire => "SECONDAIRE",
    }
}

fn parse_compteur_type(raw: &str) -> AppResult<crate::domain::gmao::CompteurType> {
    match raw {
        "Aucun" => Ok(crate::domain::gmao::CompteurType::Aucun),
        "Horaire" => Ok(crate::domain::gmao::CompteurType::Horaire),
        "Kilometrique" => Ok(crate::domain::gmao::CompteurType::Kilometrique),
        "Cycles" => Ok(crate::domain::gmao::CompteurType::Cycles),
        other => Err(AppError::Storage(format!("Type compteur inconnu : {other}"))),
    }
}

fn parse_compteur_type_str(raw: &str) -> AppResult<crate::domain::gmao::CompteurType> {
    match raw {
        "Aucun" => Ok(crate::domain::gmao::CompteurType::Aucun),
        "Horaire" => Ok(crate::domain::gmao::CompteurType::Horaire),
        "Kilometrique" => Ok(crate::domain::gmao::CompteurType::Kilometrique),
        "Cycles" => Ok(crate::domain::gmao::CompteurType::Cycles),
        other => Err(AppError::Storage(format!("Type compteur inconnu : {other}"))),
    }
}

fn compteur_type_str(ct: crate::domain::gmao::CompteurType) -> &'static str {
    match ct {
        crate::domain::gmao::CompteurType::Aucun => "Aucun",
        crate::domain::gmao::CompteurType::Horaire => "Horaire",
        crate::domain::gmao::CompteurType::Kilometrique => "Kilometrique",
        crate::domain::gmao::CompteurType::Cycles => "Cycles",
    }
}

fn parse_urgence(raw: &str) -> AppResult<crate::domain::gmao::Urgence> {
    match raw {
        "P1" => Ok(crate::domain::gmao::Urgence::P1),
        "P2" => Ok(crate::domain::gmao::Urgence::P2),
        "P3" => Ok(crate::domain::gmao::Urgence::P3),
        "P4" => Ok(crate::domain::gmao::Urgence::P4),
        other => Err(AppError::Storage(format!("Urgence inconnue : {other}"))),
    }
}

fn urgence_str(u: crate::domain::gmao::Urgence) -> &'static str {
    match u {
        crate::domain::gmao::Urgence::P1 => "P1",
        crate::domain::gmao::Urgence::P2 => "P2",
        crate::domain::gmao::Urgence::P3 => "P3",
        crate::domain::gmao::Urgence::P4 => "P4",
    }
}

fn parse_di_statut(raw: &str) -> AppResult<crate::domain::gmao::DIStatut> {
    match raw {
        "NOUVELLE" => Ok(crate::domain::gmao::DIStatut::Nouvelle),
        "QUALIFIEE" => Ok(crate::domain::gmao::DIStatut::Qualifiee),
        "REGROUPEE" => Ok(crate::domain::gmao::DIStatut::Regroupee),
        "REJETEE" => Ok(crate::domain::gmao::DIStatut::Rejetee),
        other => Err(AppError::Storage(format!("Statut DI inconnu : {other}"))),
    }
}

fn di_statut_str(s: crate::domain::gmao::DIStatut) -> &'static str {
    match s {
        crate::domain::gmao::DIStatut::Nouvelle => "NOUVELLE",
        crate::domain::gmao::DIStatut::Qualifiee => "QUALIFIEE",
        crate::domain::gmao::DIStatut::Regroupee => "REGROUPEE",
        crate::domain::gmao::DIStatut::Rejetee => "REJETEE",
    }
}

fn parse_type_ot(raw: &str) -> AppResult<crate::domain::gmao::TypeOT> {
    match raw {
        "CURATIF" => Ok(crate::domain::gmao::TypeOT::Curatif),
        "PREVENTIF" => Ok(crate::domain::gmao::TypeOT::Preventif),
        "REGLEMENTAIRE" => Ok(crate::domain::gmao::TypeOT::Reglementaire),
        "TRAVAUX_NEUFS" => Ok(crate::domain::gmao::TypeOT::TravauxNeufs),
        other => Err(AppError::Storage(format!("Type OT inconnu : {other}"))),
    }
}

fn type_ot_str(t: crate::domain::gmao::TypeOT) -> &'static str {
    match t {
        crate::domain::gmao::TypeOT::Curatif => "CURATIF",
        crate::domain::gmao::TypeOT::Preventif => "PREVENTIF",
        crate::domain::gmao::TypeOT::Reglementaire => "REGLEMENTAIRE",
        crate::domain::gmao::TypeOT::TravauxNeufs => "TRAVAUX_NEUFS",
    }
}

fn parse_ot_statut(raw: &str) -> AppResult<crate::domain::gmao::OTStatut> {
    match raw {
        "PLANIFIE" => Ok(crate::domain::gmao::OTStatut::Planifie),
        "EN_COURS" => Ok(crate::domain::gmao::OTStatut::EnCours),
        "TERMINE" => Ok(crate::domain::gmao::OTStatut::Termine),
        "CLOTURE" => Ok(crate::domain::gmao::OTStatut::Cloture),
        other => Err(AppError::Storage(format!("Statut OT inconnu : {other}"))),
    }
}

fn ot_statut_str(s: crate::domain::gmao::OTStatut) -> &'static str {
    match s {
        crate::domain::gmao::OTStatut::Planifie => "PLANIFIE",
        crate::domain::gmao::OTStatut::EnCours => "EN_COURS",
        crate::domain::gmao::OTStatut::Termine => "TERMINE",
        crate::domain::gmao::OTStatut::Cloture => "CLOTURE",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::security::password::hash_password;
    use std::path::Path;
    use tempfile::tempdir;

    fn make_store(dir: &Path, name: &str) -> LocalSqliteStore {
        let path = dir.join(name);
        let key = MasterKey::generate();
        LocalSqliteStore::open(path, key).expect("open store")
    }

    #[test]
    fn aes_roundtrip_and_tamper_detection() {
        let key = MasterKey::generate();
        let data = b"test payload NexusGMAO";
        let enc = encrypt_bytes(&key, data).expect("encrypt");
        let dec = decrypt_bytes(&key, &enc).expect("decrypt");
        assert_eq!(dec, data);

        let wrong_key = MasterKey::generate();
        assert!(decrypt_bytes(&wrong_key, &enc).is_err());

        let mut tampered = enc.clone();
        let last = tampered.len() - 1;
        tampered[last] ^= 0xFF;
        assert!(decrypt_bytes(&key, &tampered).is_err());
    }

    #[test]
    fn password_hash_and_verify() {
        let hash = hash_password("NexusGMAO!2026").expect("hash");
        assert!(hash.starts_with("$argon2id$"));
        assert!(crate::security::password::verify_password("NexusGMAO!2026", &hash).expect("verify"));
        assert!(!crate::security::password::verify_password("wrong", &hash).expect("verify wrong"));
    }

    #[test]
    fn full_workflow_di_to_ot() {
        let dir = tempdir().expect("tempdir");
        let store = make_store(dir.path(), "workflow.nxdb");

        let admin = store
            .create_user(CreateUserInput {
                email: "admin@nexusgmao.local".into(),
                display_name: "Admin GMAO".into(),
                first_name: "Admin".into(),
                last_name: "GMAO".into(),
                phone: String::new(),
                password_hash: hash_password("AdminPass123!").expect("hash"),
                role: crate::domain::rbac::Role::Admin,
                avatar_color: "#4F46E5".into(),
                locale: "fr".into(),
            })
            .expect("create admin");

        let technicien = store
            .create_user(CreateUserInput {
                email: "tech@nexusgmao.local".into(),
                display_name: "Tech Maintenance".into(),
                first_name: "Tech".into(),
                last_name: "Maintenance".into(),
                phone: String::new(),
                password_hash: hash_password("TechPass123!").expect("hash"),
                role: crate::domain::rbac::Role::Technicien,
                avatar_color: "#10B981".into(),
                locale: "fr".into(),
            })
            .expect("create technicien");

        let equipement = store
            .create_equipement(CreateEquipementInput {
                asset_uuid: Uuid::new_v4(),
                code_qr: Some("QR-001".into()),
                nom: "Pompe a chaleur n°1".into(),
                localisation: "Batiment A - Local technique".into(),
                corps_etat: CorpsEtat::CvcChauffage,
                criticite: Criticite::Vitale,
                presence_amiante: false,
                compteur_type: crate::domain::gmao::CompteurType::Horaire,
                compteur_valeur: Some(1250.5),
            })
            .expect("create equipement");

        let di = store
            .create_demande_intervention(
                CreateDemandeInterventionInput {
                    equipement_id: equipement.id,
                    localisation: "Batiment A - Local technique".into(),
                    anomalie: "Fuite de froid sur le circuit".into(),
                    urgence: crate::domain::gmao::Urgence::P2,
                },
                admin.id,
            )
            .expect("create DI");

        assert_eq!(di.statut, crate::domain::gmao::DIStatut::Nouvelle);
        assert_eq!(di.urgence, crate::domain::gmao::Urgence::P2);

        let qualif_di = store
            .qualify_demande_intervention(
                QualifyDIInput {
                    di_id: di.id,
                    statut: crate::domain::gmao::DIStatut::Qualifiee,
                    motif_rejet: None,
                },
                admin.id,
            )
            .expect("qualify DI");

        assert_eq!(qualif_di.statut, crate::domain::gmao::DIStatut::Qualifiee);

        let ot = store
            .create_ordre_travaux(CreateOrdreTravauxInput {
                di_id: di.id,
                equipement_id: equipement.id,
                type_ot: crate::domain::gmao::TypeOT::Curatif,
                priorite: crate::domain::gmao::Urgence::P2,
                prestataire_externe: None,
                date_planifiee: None,
                duree_estimee_h: Some(4.0),
                taux_horaire: Some(65.0),
            })
            .expect("create OT");

        assert_eq!(ot.statut, crate::domain::gmao::OTStatut::Planifie);
        assert_eq!(ot.di_id, di.id);

        let assigned = store
            .assign_technicien(AssignTechnicienInput {
                ot_id: ot.id,
                technicien_id: technicien.id,
            })
            .expect("assign technicien");

        assert_eq!(assigned.technicien_id, Some(technicien.id));

        let executed = store
            .execute_ordre_travaux(ExecuteOTInput {
                ot_id: ot.id,
                heures_passees: 3.5,
                diagnostic_symptome: Some("Fuite de refrigerant detectee".into()),
                diagnostic_cause: Some("Joint d'etancheite usure".into()),
                diagnostic_remede: Some("Remplacement du joint et recharge".into()),
                dta_valide: true,
            })
            .expect("execute OT");

        assert_eq!(executed.heures_passees, 3.5);
        assert_eq!(executed.statut, crate::domain::gmao::OTStatut::EnCours);
        assert!(executed.dta_valide);

        let closed = store
            .close_ordre_travaux(CloseOTInput { ot_id: ot.id })
            .expect("close OT");

        assert_eq!(closed.statut, crate::domain::gmao::OTStatut::Cloture);
    }
}
