use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const WORKSPACE_DIR: &str = "workspace";
const AUTHORIZED_ROOTS_FILE: &str = "authorized-workspace-roots.json";

#[derive(Debug, Serialize, Deserialize)]
struct AuthorizedRoots {
    paths: Vec<String>,
}

fn authorized_roots_path(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&data_dir).map_err(|error| error.to_string())?;
    Ok(data_dir.join(AUTHORIZED_ROOTS_FILE))
}

fn load_authorized_roots(app: &AppHandle) -> Result<Vec<PathBuf>, String> {
    let file = authorized_roots_path(app)?;
    if !file.exists() {
        return Ok(Vec::new());
    }

    let raw = fs::read_to_string(file).map_err(|error| error.to_string())?;
    let stored: AuthorizedRoots = serde_json::from_str(&raw)
        .map_err(|error| format!("Unable to read authorized folders: {error}"))?;

    Ok(stored
        .paths
        .into_iter()
        .filter_map(|path| PathBuf::from(path).canonicalize().ok())
        .filter(|path| path.is_dir())
        .collect())
}

fn save_authorized_roots(app: &AppHandle, roots: &[PathBuf]) -> Result<(), String> {
    let file = authorized_roots_path(app)?;
    let stored = AuthorizedRoots {
        paths: roots
            .iter()
            .map(|path| path.to_string_lossy().into_owned())
            .collect(),
    };
    let temp = file.with_extension("tmp");
    fs::write(
        &temp,
        serde_json::to_vec_pretty(&stored).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;
    fs::rename(temp, file).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn authorize_workspace_root(app: AppHandle, path: String) -> Result<Vec<String>, String> {
    if path.trim().is_empty() {
        return Err("Select a project folder path first.".into());
    }

    let selected = PathBuf::from(path)
        .canonicalize()
        .map_err(|error| format!("Unable to access selected folder: {error}"))?;
    if !selected.is_dir() {
        return Err("The selected path is not a directory.".into());
    }

    let mut roots = load_authorized_roots(&app)?;
    if !roots.iter().any(|root| root == &selected) {
        roots.push(selected);
    }
    save_authorized_roots(&app, &roots)?;

    Ok(roots
        .iter()
        .map(|root| root.to_string_lossy().into_owned())
        .collect())
}

#[tauri::command]
pub fn list_authorized_workspace_roots(app: AppHandle) -> Result<Vec<String>, String> {
    Ok(load_authorized_roots(&app)?
        .iter()
        .map(|root| root.to_string_lossy().into_owned())
        .collect())
}

#[tauri::command]
pub fn revoke_workspace_root(app: AppHandle, path: String) -> Result<Vec<String>, String> {
    let target = PathBuf::from(&path)
        .canonicalize()
        .unwrap_or_else(|_| PathBuf::from(&path));
    let mut roots = load_authorized_roots(&app)?;
    roots.retain(|root| root != &target);
    save_authorized_roots(&app, &roots)?;

    Ok(roots
        .iter()
        .map(|root| root.to_string_lossy().into_owned())
        .collect())
}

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
    let root = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join(WORKSPACE_DIR);
    fs::create_dir_all(&root).map_err(|error| error.to_string())?;
    Ok(root)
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

fn resolve_from_root(root: &Path, relative: &Path) -> Result<PathBuf, String> {
    let mut candidate = root.to_path_buf();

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
                if !candidate.starts_with(root) {
                    return Err(
                        "Workspace paths cannot resolve outside the authorized folder.".into(),
                    );
                }
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(format!("Unable to inspect workspace path: {error}"));
            }
        }
    }

    if !candidate.starts_with(root) {
        return Err("Workspace paths cannot resolve outside the authorized folder.".into());
    }
    Ok(candidate)
}

fn resolve(app: &AppHandle, raw: &str) -> Result<PathBuf, String> {
    let normalized = raw.replace('\\', "/");
    let supplied = Path::new(&normalized);

    if supplied.is_absolute() {
        // Canonicalize existing targets and the parent of a new file. This
        // normalizes Windows drive paths, case, and extended-length prefixes
        // before comparing them with the canonical authorized roots.
        let mut unresolved = Vec::new();
        let mut ancestor = supplied.to_path_buf();
        let mut absolute = loop {
            match ancestor.canonicalize() {
                Ok(path) => break path,
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                    let name = ancestor
                        .file_name()
                        .ok_or("Invalid absolute file path.")?;
                    unresolved.push(name.to_os_string());
                    ancestor = ancestor
                        .parent()
                        .ok_or("Unable to resolve an existing parent folder.")?
                        .to_path_buf();
                }
                Err(error) => {
                    return Err(format!("Unable to resolve absolute path: {error}"));
                }
            }
        };
        for component in unresolved.iter().rev() {
            absolute.push(component);
        }

        let roots = load_authorized_roots(app)?;
        for root in roots {
            if let Ok(relative) = absolute.strip_prefix(&root) {
                return resolve_from_root(&root, relative);
            }
        }

        return Err(
            "This absolute path is outside ImRabo's managed workspace and has not been authorized. Add its project folder in Tools > Workspace file explorer first."
                .into(),
        );
    }

    let root = workspace_path(app)?
        .canonicalize()
        .map_err(|error| format!("Unable to resolve workspace root: {error}"))?;
    let relative = validate_relative_path(raw)?;
    resolve_from_root(&root, &relative)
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
