//! bcrypt-based password helpers. Kept thin so it's easy to swap for argon2
//! later if password upgrade is needed.

use bcrypt::{hash, verify, DEFAULT_COST};

use crate::{AppError, AppResult};

pub fn hash_password(plain: &str) -> AppResult<String> {
    hash(plain, DEFAULT_COST).map_err(|e| AppError::Internal(e.into()))
}

pub fn verify_password(plain: &str, hashed: &str) -> AppResult<bool> {
    verify(plain, hashed).map_err(|e| AppError::Internal(e.into()))
}
