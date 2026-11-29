#[cfg(windows)]
use keyring::Entry;

#[cfg(windows)]
fn credential_entry(key: &str) -> Result<Entry, String> {
    if key.trim().is_empty() || key.len() > 512 {
        return Err("Credential key must contain 1–512 characters.".into());
    }
    Entry::new("com.imrabo.desktop", key)
        .map_err(|error| format!("Windows credential vault error: {error}"))
}

#[tauri::command]
pub fn get_secret(key: String) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let entry = credential_entry(&key)?;
        return match entry.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(format!("Unable to read Windows credential: {error}")),
        };
    }
    #[cfg(not(windows))]
    {
        let _ = key;
        Err("Secure credential storage is supported only in the Windows desktop build.".into())
    }
}

#[tauri::command]
pub fn set_secret(key: String, value: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        if value.len() > 16_384 {
            return Err("Credential value exceeds the 16 KiB limit.".into());
        }
        return credential_entry(&key)?
            .set_password(&value)
            .map_err(|error| format!("Unable to write Windows credential: {error}"));
    }
    #[cfg(not(windows))]
    {
        let _ = (key, value);
        Err("Secure credential storage is supported only in the Windows desktop build.".into())
    }
}

#[tauri::command]
pub fn delete_secret(key: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        let entry = credential_entry(&key)?;
        return match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(format!("Unable to delete Windows credential: {error}")),
        };
    }
    #[cfg(not(windows))]
    {
        let _ = key;
        Err("Secure credential storage is supported only in the Windows desktop build.".into())
    }
}
