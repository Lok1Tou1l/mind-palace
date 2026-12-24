mod folder_backup;
mod oauth;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            oauth::google_drive_sign_in_desktop,
            folder_backup::pick_backup_folder,
            folder_backup::get_backup_folder,
            folder_backup::clear_backup_folder,
            folder_backup::open_backup_folder,
            folder_backup::save_local_folder_backup,
            folder_backup::list_local_folder_backups,
            folder_backup::read_local_folder_backup,
            folder_backup::delete_local_folder_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running Writer's Mind Palace");
}
