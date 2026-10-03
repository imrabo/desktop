use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager};

const WORKSPACE_DIR: &str = "workspace";
const MEMORY_DIR: &str = "memory";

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
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;

    Ok(app_data.join(WORKSPACE_DIR))
}

fn memory_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(workspace_path(app)?.join(MEMORY_DIR))
}

fn validate_relative_path(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path);

    if path.is_absolute() {
        return Err("Absolute paths are not allowed.".to_string());
    }

    for component in path.components() {
        match component {
            std::path::Component::ParentDir => {
                return Err("Parent directory traversal is not allowed.".to_string());
            }

            std::path::Component::RootDir
            | std::path::Component::Prefix(_) => {
                return Err("Invalid path.".to_string());
            }

            _ => {}
        }
    }

    Ok(path.to_path_buf())
}

#[tauri::command]
pub fn initialize_workspace(app: AppHandle) -> Result<WorkspaceInfo, String> {
    let workspace = workspace_path(&app)?;
    let memory = memory_path(&app)?;

    fs::create_dir_all(&memory)
        .map_err(|error| error.to_string())?;

    let memory_file = memory.join("MEMORY.md");

    if !memory_file.exists() {
        fs::write(
            &memory_file,
            "# ImRabo Memory\n\n\
             ## Important Information\n\n\
             ## Preferences\n\n\
             ## Projects\n\n",
        )
        .map_err(|error| error.to_string())?;
    }

    Ok(WorkspaceInfo {
        root: workspace.to_string_lossy().to_string(),
        memory: memory.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn read_workspace_file(
    app: AppHandle,
    relative_path: String,
) -> Result<String, String> {
    let relative = validate_relative_path(&relative_path)?;

    let workspace = workspace_path(&app)?;
    let file = workspace.join(relative);

    if !file.exists() {
        return Err(format!(
            "File does not exist: {}",
            relative_path
        ));
    }

    if !file.is_file() {
        return Err(format!(
            "Path is not a file: {}",
            relative_path
        ));
    }

    fs::read_to_string(file)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn write_workspace_file(
    app: AppHandle,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let relative = validate_relative_path(&relative_path)?;

    let workspace = workspace_path(&app)?;
    let file = workspace.join(relative);

    if let Some(parent) = file.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| error.to_string())?;
    }

    fs::write(file, content)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_workspace_file(
    app: AppHandle,
    relative_path: String,
) -> Result<(), String> {
    let relative = validate_relative_path(&relative_path)?;

    let workspace = workspace_path(&app)?;
    let file = workspace.join(relative);

    if !file.exists() {
        return Ok(());
    }

    if !file.is_file() {
        return Err("Only files can be deleted.".to_string());
    }

    fs::remove_file(file)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_workspace_directory(
    app: AppHandle,
    relative_path: String,
) -> Result<Vec<FileEntry>, String> {
    let relative = validate_relative_path(&relative_path)?;

    let workspace = workspace_path(&app)?;
    let directory = workspace.join(&relative);

    if !directory.exists() {
        fs::create_dir_all(&directory)
            .map_err(|error| error.to_string())?;
    }

    if !directory.is_dir() {
        return Err("Path is not a directory.".to_string());
    }

    let mut entries = Vec::new();

    let read_dir = fs::read_dir(&directory)
        .map_err(|error| error.to_string())?;

    for entry in read_dir {
        let entry = entry.map_err(|error| error.to_string())?;

        let metadata = entry
            .metadata()
            .map_err(|error| error.to_string())?;

        let name = entry.file_name().to_string_lossy().to_string();

        let relative_entry = if relative.as_os_str().is_empty() {
            PathBuf::from(&name)
        } else {
            relative.join(&name)
        };

        entries.push(FileEntry {
            path: relative_entry.to_string_lossy().replace('\\', "/"),
            name,
            is_directory: metadata.is_dir(),
        });
    }

    entries.sort_by(|a, b| {
        match b.is_directory.cmp(&a.is_directory) {
            std::cmp::Ordering::Equal => {
                a.name.to_lowercase().cmp(&b.name.to_lowercase())
            }
            ordering => ordering,
        }
    });

    Ok(entries)
}