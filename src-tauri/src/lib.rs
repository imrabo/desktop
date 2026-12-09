mod filesystem;
mod secrets;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            filesystem::initialize_workspace,
            filesystem::get_local_storage_info,
            filesystem::choose_workspace_directory,
            filesystem::set_workspace_directory,
            filesystem::list_local_workspace_files,
            filesystem::read_workspace_file,
            filesystem::write_workspace_file,
            filesystem::delete_workspace_file,
            filesystem::list_workspace_directory,
            filesystem::get_workspace_file_metadata,
            filesystem::move_workspace_file,
            filesystem::copy_workspace_file,
            filesystem::delete_workspace_directory,
            filesystem::create_workspace_directory,
            filesystem::read_app_data,
            filesystem::write_app_data,
            filesystem::delete_app_data,
            secrets::get_secret,
            secrets::set_secret,
            secrets::delete_secret
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
