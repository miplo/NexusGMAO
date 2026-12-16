use crate::domain::error::{AppError, AppResult};
use crate::domain::rbac::Role;
use crate::domain::user::{UpdateUserInput, UserProfile};
use crate::repositories::store::GmaoDataStore;
use uuid::Uuid;

pub fn create_user(
    store: &dyn GmaoDataStore,
    input: crate::domain::user::CreateUserInput,
) -> AppResult<UserProfile> {
    store.create_user(input)
}

pub fn update_user(
    store: &dyn GmaoDataStore,
    user_id: Uuid,
    input: UpdateUserInput,
) -> AppResult<UserProfile> {
    store.update_user(user_id, input)
}

pub fn delete_user(store: &dyn GmaoDataStore, user_id: Uuid) -> AppResult<()> {
    let count = store.count_active_admins()?;
    if count <= 1 {
        let user = store.find_user_by_id(user_id)?
            .ok_or_else(|| AppError::NotFound(format!("Utilisateur {user_id} introuvable")))?;
        if user.role == Role::Admin {
            return Err(AppError::Forbidden(
                "Impossible de supprimer le dernier administrateur actif.".into(),
            ));
        }
    }
    store.delete_user(user_id)
}
