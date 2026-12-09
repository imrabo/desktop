use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const WORKSPACE_DIR: &str = "workspace";

#[derive(Debug, Serialize)]
pub struct FileEntry {
    pub path: String,
    pub name: String,
    pub is_directory: bool,
}

#[derive(Debug, Serialize)]
pub struct WorkspaceInfo {
    pub root: String,
    pub memory: String,
}

fn workspace_path(app: &AppHandle) -> Result<PathBuf, String> {
    let root = configured_workspace_path(app)?;
    fs::create_dir_all(&root).map_err(|error| error.to_string())?;
    Ok(root)
}

fn storage_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?
        .join("storage.json"))
}

fn configured_workspace_path(app: &AppHandle) -> Result<PathBuf, String> {
    let config = storage_config_path(app)?;
    if config.exists() {
        let raw = fs::read_to_string(config).map_err(|e| e.to_string())?;
        if let Ok(value) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(path) = value.get("workspace").and_then(|v| v.as_str()) {
                let candidate = PathBuf::from(path);
                if candidate.is_absolute() {
                    fs::create_dir_all(&candidate).map_err(|e| e.to_string())?;
                    return Ok(candidate);
                }
            }
        }
    }
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join(WORKSPACE_DIR))
}

fn validate_relative_path(raw: &str) -> Result<PathBuf, String> {
    if raw.is_empty() {
        return Ok(PathBuf::new());
    }
    // Reject Windows drive and UNC paths on every platform, not only Windows.
    let normalized = raw.replace('\\', "/");
    if normalized.starts_with("//")
        || (normalized.as_bytes().get(1) == Some(&b':')
            && normalized.as_bytes().get(2) == Some(&b'/'))
    {
        return Err("Absolute paths are not allowed.".into());
    }
    let path = Path::new(&normalized);
    if path.is_absolute() {
        return Err("Absolute paths are not allowed.".into());
    }
    for component in path.components() {
        match component {
            std::path::Component::ParentDir
            | std::path::Component::RootDir
            | std::path::Component::Prefix(_) => {
                return Err("Invalid workspace path.".into());
            }
            _ => {}
        }
    }
    Ok(path.to_path_buf())
}

fn resolve(app: &AppHandle, relative: &str) -> Result<PathBuf, String> {
    let root = workspace_path(app)?
        .canonicalize()
        .map_err(|error| format!("Unable to resolve workspace root: {error}"))?;
    let relative = validate_relative_path(relative)?;
    let mut candidate = root.clone();

    // Resolve every existing path component and reject symlinks that escape
    // the managed workspace. This protects read/write/list/delete commands
    // used by AI tools from following a workspace symlink to arbitrary files.
    for component in relative.components() {
        match component {
            std::path::Component::Normal(part) => candidate.push(part),
            std::path::Component::CurDir => continue,
            _ => return Err("Invalid workspace path.".into()),
        }

        match fs::symlink_metadata(&candidate) {
            Ok(_) => {
                candidate = candidate
                    .canonicalize()
                    .map_err(|error| format!("Unable to resolve workspace path: {error}"))?;
                if !candidate.starts_with(&root) {
                    return Err(
                        "Workspace paths cannot resolve outside the managed workspace.".into(),
                    );
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                // The remaining path may be created by the write operation.
                // All existing ancestors have already been canonicalized.
            }
            Err(error) => return Err(format!("Unable to inspect workspace path: {error}")),
        }
    }

    if !candidate.starts_with(&root) {
        return Err("Workspace paths cannot resolve outside the managed workspace.".into());
    }

    Ok(candidate)
}

#[tauri::command]
pub fn initialize_workspace(app: AppHandle) -> Result<WorkspaceInfo, String> {
    let root = workspace_path(&app)?;
    let memory = root.join("memory");
    fs::create_dir_all(&memory).map_err(|error| error.to_string())?;
    let primary = memory.join("MEMORY.md");
    if !primary.exists() {
        fs::write(
            primary,
            "# ImRabo Memory\n\n## Important Information\n\n## Preferences\n\n## Projects\n",
        )
        .map_err(|error| error.to_string())?;
    }
    Ok(WorkspaceInfo {
        root: root.to_string_lossy().into_owned(),
        memory: memory.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub fn read_workspace_file(app: AppHandle, relative_path: String) -> Result<String, String> {
    let path = resolve(&app, &relative_path)?;
    if !path.is_file() {
        return Err(format!("File not found: {relative_path}"));
    }
    fs::read_to_string(path).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn write_workspace_file(
    app: AppHandle,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let path = resolve(&app, &relative_path)?;
    let parent = path.parent().ok_or("Invalid parent path")?;
    fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    let temp = path.with_extension("tmp");
    fs::write(&temp, content).map_err(|error| error.to_string())?;
    fs::rename(temp, path).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_workspace_file(app: AppHandle, relative_path: String) -> Result<(), String> {
    let path = resolve(&app, &relative_path)?;
    if path.is_dir() {
        return Err("Only files can be deleted.".into());
    }
    if path.exists() {
        fs::remove_file(path).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn list_workspace_directory(
    app: AppHandle,
    relative_path: String,
) -> Result<Vec<FileEntry>, String> {
    let directory = resolve(&app, &relative_path)?;
    if !directory.is_dir() {
        return Err("Path is not a directory.".into());
    }
    let mut entries = Vec::new();
    for item in fs::read_dir(&directory).map_err(|error| error.to_string())? {
        let item = item.map_err(|error| error.to_string())?;
        let metadata = item.metadata().map_err(|error| error.to_string())?;
        let name = item.file_name().to_string_lossy().into_owned();
        let path = if relative_path.is_empty() {
            PathBuf::from(&name)
        } else {
            PathBuf::from(&relative_path).join(&name)
        };
        entries.push(FileEntry {
            path: path.to_string_lossy().replace('\\', "/"),
            name,
            is_directory: metadata.is_dir(),
        });
    }
    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(entries)
}

#[derive(Debug, Serialize)]
pub struct WorkspaceFileMetadata {
    pub path: String,
    pub is_file: bool,
    pub is_directory: bool,
    pub size_bytes: u64,
    pub modified_unix_seconds: Option<u64>,
}

#[tauri::command]
pub fn create_workspace_directory(app: AppHandle, relative_path: String) -> Result<(), String> {
    if relative_path.trim().is_empty() {
        return Err("Directory path is required.".into());
    }
    let path = resolve(&app, &relative_path)?;
    fs::create_dir_all(path).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_workspace_directory(app: AppHandle, relative_path: String) -> Result<(), String> {
    if relative_path.trim().is_empty() {
        return Err("The workspace root cannot be deleted.".into());
    }
    let path = resolve(&app, &relative_path)?;
    if !path.is_dir() {
        return Err("Directory not found.".into());
    }
    // Non-recursive by design: the operation fails when the directory is not empty.
    fs::remove_dir(path).map_err(|error| format!("Directory could not be deleted: {error}"))
}

#[tauri::command]
pub fn copy_workspace_file(
    app: AppHandle,
    source_path: String,
    destination_path: String,
) -> Result<u64, String> {
    let source = resolve(&app, &source_path)?;
    let destination = resolve(&app, &destination_path)?;
    if !source.is_file() {
        return Err("Source file not found.".into());
    }
    if destination.exists() {
        return Err("Destination already exists; refusing to overwrite.".into());
    }
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::copy(source, destination).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn move_workspace_file(
    app: AppHandle,
    source_path: String,
    destination_path: String,
) -> Result<(), String> {
    let source = resolve(&app, &source_path)?;
    let destination = resolve(&app, &destination_path)?;
    if !source.is_file() {
        return Err("Source file not found.".into());
    }
    if destination.exists() {
        return Err("Destination already exists; refusing to overwrite.".into());
    }
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::rename(source, destination).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn get_workspace_file_metadata(
    app: AppHandle,
    relative_path: String,
) -> Result<WorkspaceFileMetadata, String> {
    let path = resolve(&app, &relative_path)?;
    let metadata = fs::metadata(&path).map_err(|error| error.to_string())?;
    let modified_unix_seconds = metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs());
    Ok(WorkspaceFileMetadata {
        path: relative_path,
        is_file: metadata.is_file(),
        is_directory: metadata.is_dir(),
        size_bytes: metadata.len(),
        modified_unix_seconds,
    })
}

#[derive(Debug, Serialize)]
pub struct LocalStorageInfo {
    pub workspace: String,
    pub app_data: String,
    pub database: String,
}

#[tauri::command]
pub fn get_local_storage_info(app: AppHandle) -> Result<LocalStorageInfo, String> {
    let workspace = workspace_path(&app)?;
    let app_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(LocalStorageInfo {
        workspace: workspace.to_string_lossy().into_owned(),
        app_data: app_data.to_string_lossy().into_owned(),
        database: "Application-managed JSON data files; no standalone SQLite database configured."
            .into(),
    })
}

#[tauri::command]
pub fn choose_workspace_directory(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let selected = app
        .dialog()
        .file()
        .set_title("Choose ImRabo workspace folder")
        .blocking_pick_folder();
    Ok(selected.map(|path| path.to_string()))
}

fn copy_directory_contents(source: &Path, destination: &Path) -> Result<(), String> {
    fs::create_dir_all(destination).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(source).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let from = entry.path();
        let to = destination.join(entry.file_name());
        let metadata = entry.metadata().map_err(|e| e.to_string())?;
        if metadata.is_dir() {
            copy_directory_contents(&from, &to)?;
        } else if metadata.is_file() {
            if to.exists() {
                let source_len = metadata.len();
                let target_len = fs::metadata(&to).map_err(|e| e.to_string())?.len();
                if source_len != target_len {
                    return Err(format!(
                        "Destination already contains a different file: {}",
                        to.display()
                    ));
                }
                continue;
            }
            fs::copy(from, to).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn set_workspace_directory(
    app: AppHandle,
    destination: String,
) -> Result<LocalStorageInfo, String> {
    let target = PathBuf::from(destination.trim());
    if !target.is_absolute() {
        return Err("Workspace path must be absolute.".into());
    }
    fs::create_dir_all(&target).map_err(|e| e.to_string())?;
    let target = target.canonicalize().map_err(|e| e.to_string())?;
    let current = workspace_path(&app)?
        .canonicalize()
        .map_err(|e| e.to_string())?;
    if target == current {
        return get_local_storage_info(app);
    }
    if target.starts_with(&current) || current.starts_with(&target) {
        return Err("The new workspace cannot be inside or contain the current workspace.".into());
    }
    copy_directory_contents(&current, &target)?;
    let config_path = storage_config_path(&app)?;
    let parent = config_path.parent().ok_or("Invalid config path")?;
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let temp = config_path.with_extension("tmp");
    let value = serde_json::json!({"workspace": target.to_string_lossy()});
    fs::write(
        &temp,
        serde_json::to_vec_pretty(&value).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    fs::rename(temp, config_path).map_err(|e| e.to_string())?;
    get_local_storage_info(app)
}

#[tauri::command]
pub fn list_local_workspace_files(app: AppHandle) -> Result<Vec<FileEntry>, String> {
    let root = workspace_path(&app)?;
    let mut entries = Vec::new();
    fn walk(root: &Path, current: &Path, entries: &mut Vec<FileEntry>) -> Result<(), String> {
        for item in fs::read_dir(current).map_err(|e| e.to_string())? {
            let item = item.map_err(|e| e.to_string())?;
            let path = item.path();
            let metadata = item.metadata().map_err(|e| e.to_string())?;
            let relative = path
                .strip_prefix(root)
                .map_err(|e| e.to_string())?
                .to_string_lossy()
                .replace('\\', "/");
            entries.push(FileEntry {
                path: relative,
                name: item.file_name().to_string_lossy().into_owned(),
                is_directory: metadata.is_dir(),
            });
            if metadata.is_dir() {
                walk(root, &path, entries)?;
            }
        }
        Ok(())
    }
    walk(&root, &root, &mut entries)?;
    Ok(entries)
}

fn app_data_file(app: &AppHandle, relative: &str) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    let rel = validate_relative_path(relative)?;
    Ok(base.join(rel))
}

#[tauri::command]
pub fn read_app_data(app: AppHandle, relative_path: String) -> Result<Option<String>, String> {
    let path = app_data_file(&app, &relative_path)?;
    if !path.exists() {
        return Ok(None);
    }
    fs::read_to_string(path)
        .map(Some)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn write_app_data(
    app: AppHandle,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let path = app_data_file(&app, &relative_path)?;
    let parent = path.parent().ok_or("Invalid parent directory")?;
    fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    let temp = path.with_extension("tmp");
    fs::write(&temp, content).map_err(|error| error.to_string())?;
    fs::rename(temp, path).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_app_data(app: AppHandle, relative_path: String) -> Result<(), String> {
    let path = app_data_file(&app, &relative_path)?;
    if path.exists() && path.is_file() {
        fs::remove_file(path).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::validate_relative_path;

    #[test]
    fn accepts_workspace_relative_paths() {
        let path = validate_relative_path("projects/imrabo/README.md").unwrap();
        assert_eq!(path.to_string_lossy(), "projects/imrabo/README.md");
    }

    #[test]
    fn rejects_parent_directory_traversal() {
        assert!(validate_relative_path("../outside.txt").is_err());
        assert!(validate_relative_path("projects/../../outside.txt").is_err());
    }

    #[test]
    fn rejects_posix_absolute_paths() {
        assert!(validate_relative_path("/etc/passwd").is_err());
    }

    #[test]
    fn rejects_windows_drive_and_unc_paths_on_all_platforms() {
        assert!(validate_relative_path("P:/project/MagicalStones/test.py").is_err());
        assert!(validate_relative_path("P:\\\\project\\\\MagicalStones\\\\test.py").is_err());
        assert!(validate_relative_path("\\\\\\\\server\\\\share\\\\file.txt").is_err());
    }

    #[test]
    fn allows_empty_workspace_root() {
        assert!(validate_relative_path("").unwrap().as_os_str().is_empty());
    }
}
