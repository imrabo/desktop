mod filesystem;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
            filesystem::read_workspace_file,
            filesystem::write_workspace_file,
            filesystem::delete_workspace_file,
            filesystem::list_workspace_directory,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}