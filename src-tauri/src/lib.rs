mod cli_bridge;
mod filesystem;
mod secrets;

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
            #[cfg(not(mobile))]
            if let Err(error) = cli_bridge::start(app.handle()) {
                log::error!("Unable to start local CLI bridge: {error}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            filesystem::initialize_workspace,
            filesystem::authorize_workspace_root,
            filesystem::list_authorized_workspace_roots,
            filesystem::revoke_workspace_root,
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
