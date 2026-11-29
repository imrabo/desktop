use std::collections::HashMap;
use std::fs;
use tauri::{AppHandle, Manager};

fn secrets_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("secrets.json"))
}
fn load(app: &AppHandle) -> Result<HashMap<String,String>, String> {
    let path = secrets_path(app)?;
    if !path.exists() { return Ok(HashMap::new()); }
    let value = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&value).map_err(|e| e.to_string())
}
fn save(app: &AppHandle, values: &HashMap<String,String>) -> Result<(),String> {
    let path = secrets_path(app)?;
    let temp = path.with_extension("tmp");
    fs::write(&temp, serde_json::to_vec(values).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(temp,path).map_err(|e| e.to_string())
}
#[tauri::command]
pub fn get_secret(app: AppHandle, key: String) -> Result<Option<String>,String> {
    Ok(load(&app)?.remove(&key))
}
#[tauri::command]
pub fn set_secret(app: AppHandle, key: String, value: String) -> Result<(),String> {
    if key.trim().is_empty() { return Err("Secret key is required".into()); }
    let mut values = load(&app)?;
    values.insert(key,value);
    save(&app,&values)
}
#[tauri::command]
pub fn delete_secret(app: AppHandle, key: String) -> Result<(),String> {
    let mut values=load(&app)?;
    values.remove(&key);
    save(&app,&values)
}
