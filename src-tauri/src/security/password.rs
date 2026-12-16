use crate::domain::error::{AppError, AppResult};
use argon2::password_hash::rand_core::OsRng;
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;

pub const MIN_PASSWORD_LENGTH: usize = 8;

pub fn hash_password(plain: &str) -> AppResult<String> {
    if plain.chars().count() < MIN_PASSWORD_LENGTH {
        return Err(AppError::Validation(format!(
            "Le mot de passe doit contenir au moins {MIN_PASSWORD_LENGTH} caracteres."
        )));
    }

    let salt = SaltString::generate(&mut OsRng);
    let hash = argon2_instance()
        .hash_password(plain.as_bytes(), &salt)
        .map_err(|e| AppError::Internal(format!("Echec du hachage Argon2id : {e}")))?;

    Ok(hash.to_string())
}

pub fn verify_password(plain: &str, phc_hash: &str) -> AppResult<bool> {
    let parsed = PasswordHash::new(phc_hash)
        .map_err(|e| AppError::Internal(format!("Empreinte Argon2id invalide : {e}")))?;
    Ok(argon2_instance()
        .verify_password(plain.as_bytes(), &parsed)
        .is_ok())
}

fn argon2_instance() -> Argon2<'static> {
    #[cfg(test)]
    {
        use argon2::Params;
        let params = Params::new(8, 1, 1, Some(32)).expect("argon2 test params");
        Argon2::new(argon2::Algorithm::Argon2id, argon2::Version::V0x13, params)
    }
    #[cfg(not(test))]
    {
        Argon2::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_and_verifies_password_with_random_salts() {
        let h1 = hash_password("NexusGMAO!2026").expect("hash 1");
        let h2 = hash_password("NexusGMAO!2026").expect("hash 2");
        assert_ne!(h1, h2);
        assert!(h1.starts_with("$argon2id$"));
        assert!(verify_password("NexusGMAO!2026", &h1).expect("verify ok"));
        assert!(!verify_password("MauvaisMotDePasse", &h1).expect("verify wrong"));
    }

    #[test]
    fn rejects_short_password() {
        let err = hash_password("1234567").unwrap_err();
        assert!(matches!(err, AppError::Validation(_)));
    }
}