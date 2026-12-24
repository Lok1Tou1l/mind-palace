use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

const BACKUP_CONFIG_FILE: &str = "backup_folder.txt";
const BACKUP_EXTENSION: &str = ".wmp.json";
const MAX_BACKUP_BYTES: usize = 25 * 1024 * 1024;
const MAX_FILENAME_LEN: usize = 120;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalBackupFile {
    pub id: String,
    pub name: String,
    pub book_id: String,
    pub book_title: String,
    pub modified_time: String,
    pub size: u64,
}

#[derive(Debug, Deserialize)]
struct MinimalBookMeta {
    id: Option<String>,
    title: Option<String>,
}

#[derive(Debug, Deserialize)]
struct MinimalPayload {
    bundle: Option<MinimalBundleMeta>,
    book: Option<MinimalBookMeta>,
}

#[derive(Debug, Deserialize)]
struct MinimalBundleMeta {
    book: Option<MinimalBookMeta>,
}

fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "Could not resolve application data directory.".to_string())?;
    fs::create_dir_all(&data_dir)
        .map_err(|_| "Could not create application data directory.".to_string())?;
    Ok(data_dir.join(BACKUP_CONFIG_FILE))
}

fn load_saved_folder_canon(app: &AppHandle) -> Result<Option<PathBuf>, String> {
    let cfg = config_file_path(app)?;
    if !cfg.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&cfg)
        .map_err(|_| "Could not read backup folder preference.".to_string())?;
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    let candidate = PathBuf::from(trimmed);
    if !candidate.exists() || !candidate.is_dir() {
        return Ok(None);
    }
    let canon = candidate
        .canonicalize()
        .map_err(|_| "Configured backup folder is inaccessible.".to_string())?;
    Ok(Some(canon))
}

fn require_saved_folder(app: &AppHandle) -> Result<PathBuf, String> {
    load_saved_folder_canon(app)?
        .ok_or_else(|| "No backup folder selected yet. Choose a backup folder first.".to_string())
}

fn sanitize_backup_filename(raw_name: &str) -> Result<String, String> {
    let trimmed = raw_name.trim();
    if trimmed.is_empty() {
        return Err("Backup filename cannot be empty.".to_string());
    }
    if trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains("..") || trimmed.contains('\0') {
        return Err("Invalid backup filename.".to_string());
    }
    let cleaned: String = trimmed
        .chars()
        .filter(|c| !matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') && !c.is_control())
        .collect();
    let cleaned = cleaned.trim().to_string();
    if cleaned.is_empty() || cleaned.starts_with('.') {
        return Err("Invalid backup filename.".to_string());
    }
    let with_ext = if cleaned.to_lowercase().ends_with(BACKUP_EXTENSION) {
        cleaned
    } else {
        format!("{cleaned}{BACKUP_EXTENSION}")
    };
    if with_ext.len() > MAX_FILENAME_LEN {
        return Err("Backup filename is too long.".to_string());
    }
    Ok(with_ext)
}

fn sanitize_book_id(raw_id: Option<&str>) -> Option<String> {
    let id = raw_id?.trim();
    if id.is_empty() || id.len() > 64 {
        return None;
    }
    if id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
        Some(id.to_string())
    } else {
        None
    }
}

fn resolve_confined_file(base_canon: &Path, safe_name: &str) -> Result<PathBuf, String> {
    let candidate = base_canon.join(safe_name);
    if !candidate.exists() {
        return Err("Backup file not found.".to_string());
    }
    let meta = fs::symlink_metadata(&candidate)
        .map_err(|_| "Could not inspect backup file.".to_string())?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err("Backup path must be a regular file.".to_string());
    }
    let resolved = candidate
        .canonicalize()
        .map_err(|_| "Could not resolve backup file path.".to_string())?;
    if !resolved.starts_with(base_canon) || resolved.parent() != Some(base_canon) {
        return Err("Access outside the selected backup folder is blocked.".to_string());
    }
    Ok(resolved)
}

fn system_time_to_rfc3339_approx(t: SystemTime) -> String {
    let secs = t.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    // Format as ISO-8601 UTC timestamp using simple Howard Hinnant civil-from-days conversion.
    let days = (secs / 86_400) as i64;
    let sod = secs % 86_400;
    let hour = sod / 3_600;
    let minute = (sod % 3_600) / 60;
    let second = sod % 60;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };

    format!("{year:04}-{m:02}-{d:02}T{hour:02}:{minute:02}:{second:02}Z")
}

fn fallback_title_from_name(file_name: &str) -> String {
    let without_ext = file_name
        .strip_suffix(BACKUP_EXTENSION)
        .unwrap_or(file_name);
    if let Some(idx) = without_ext.rfind(" (") {
        let base = without_ext[..idx].trim();
        if !base.is_empty() {
            return base.to_string();
        }
    }
    without_ext.to_string()
}

fn read_minimal_meta(path: &Path, file_name: &str) -> (String, String) {
    let fallback_title = fallback_title_from_name(file_name);
    let bytes = match fs::metadata(path) {
        Ok(m) if m.len() <= MAX_BACKUP_BYTES as u64 => fs::read_to_string(path).ok(),
        _ => None,
    };
    if let Some(text) = bytes {
        if let Ok(parsed) = serde_json::from_str::<MinimalPayload>(&text) {
            let book = parsed.bundle.and_then(|b| b.book).or(parsed.book);
            if let Some(b) = book {
                let id = b.id.unwrap_or_default();
                let title = b.title.filter(|t| !t.trim().is_empty()).unwrap_or(fallback_title);
                return (id, title);
            }
        }
    }
    (String::new(), fallback_title)
}

#[tauri::command]
pub async fn pick_backup_folder(app: AppHandle) -> Result<Option<String>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Choose backup folder (e.g., Google Drive folder)")
            .blocking_pick_folder()
            .map(|fp| fp.into_path())
            .transpose()
            .map_err(|_| "Could not read selected folder path.".to_string())
            .map(|opt| (app, opt))
    })
    .await
    .map_err(|_| "Folder picker interrupted.".to_string())??;

    let (app, maybe_path) = picked;
    let Some(path) = maybe_path else {
        return Ok(None);
    };
    let canon = path
        .canonicalize()
        .map_err(|_| "Selected folder could not be accessed.".to_string())?;
    if !canon.is_dir() {
        return Err("Selected path is not a folder.".to_string());
    }
    let display = canon.to_string_lossy().into_owned();
    let cfg = config_file_path(&app)?;
    fs::write(&cfg, &display)
        .map_err(|_| "Could not save backup folder preference.".to_string())?;
    Ok(Some(display))
}

#[tauri::command]
pub fn get_backup_folder(app: AppHandle) -> Result<Option<String>, String> {
    Ok(load_saved_folder_canon(&app)?.map(|p| p.to_string_lossy().into_owned()))
}

#[tauri::command]
pub fn clear_backup_folder(app: AppHandle) -> Result<(), String> {
    let cfg = config_file_path(&app)?;
    if cfg.exists() {
        let _ = fs::remove_file(&cfg);
    }
    Ok(())
}

#[tauri::command]
pub fn open_backup_folder(app: AppHandle) -> Result<(), String> {
    let canon = require_saved_folder(&app)?;
    tauri_plugin_opener::open_path(canon.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|_| "Could not open the backup folder in your file manager.".to_string())
}

#[tauri::command]
pub fn save_local_folder_backup(
    app: AppHandle,
    file_name: String,
    json_content: String,
    book_id: Option<String>,
) -> Result<LocalBackupFile, String> {
    if json_content.len() > MAX_BACKUP_BYTES {
        return Err("Backup file exceeds the 25 MB safety limit.".to_string());
    }
    let canon_dir = require_saved_folder(&app)?;
    let safe_name = sanitize_backup_filename(&file_name)?;
    let dest_path = canon_dir.join(&safe_name);
    if dest_path.parent() != Some(canon_dir.as_path()) {
        return Err("Backup destination escaped the selected folder.".to_string());
    }

    // Write atomically to a hidden temp file in the same directory, then rename.
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp_name = format!(".wmp-tmp-{}-{nanos}.tmp", std::process::id());
    let tmp_path = canon_dir.join(&tmp_name);

    {
        let mut file = fs::File::create(&tmp_path)
            .map_err(|_| "Could not write backup file to the selected folder.".to_string())?;
        if file.write_all(json_content.as_bytes()).is_err() || file.sync_all().is_err() {
            let _ = fs::remove_file(&tmp_path);
            return Err("Could not finish writing backup file.".to_string());
        }
    }

    if fs::rename(&tmp_path, &dest_path).is_err() {
        let _ = fs::remove_file(&tmp_path);
        return Err("Could not finalize backup file in the selected folder.".to_string());
    }

    // Clean up older renamed backup files matching this exact bookId inside the same folder.
    if let Some(safe_id) = sanitize_book_id(book_id.as_deref()) {
        let suffix = format!("({safe_id}){BACKUP_EXTENSION}");
        if let Ok(entries) = fs::read_dir(&canon_dir) {
            for entry in entries.flatten() {
                let entry_name = entry.file_name().to_string_lossy().into_owned();
                if entry_name != safe_name
                    && !entry_name.starts_with('.')
                    && entry_name.ends_with(&suffix)
                {
                    if let Ok(meta) = fs::symlink_metadata(entry.path()) {
                        if !meta.file_type().is_symlink() && meta.is_file() {
                            let _ = fs::remove_file(entry.path());
                        }
                    }
                }
            }
        }
    }

    let meta = fs::metadata(&dest_path)
        .map_err(|_| "Backup saved, but metadata could not be read.".to_string())?;
    let modified_time = meta
        .modified()
        .map(system_time_to_rfc3339_approx)
        .unwrap_or_else(|_| system_time_to_rfc3339_approx(SystemTime::now()));
    let (parsed_id, parsed_title) = read_minimal_meta(&dest_path, &safe_name);

    Ok(LocalBackupFile {
        id: safe_name.clone(),
        name: safe_name,
        book_id: if parsed_id.is_empty() {
            book_id.unwrap_or_default()
        } else {
            parsed_id
        },
        book_title: parsed_title,
        modified_time,
        size: meta.len(),
    })
}

#[tauri::command]
pub fn list_local_folder_backups(app: AppHandle) -> Result<Vec<LocalBackupFile>, String> {
    let canon_dir = require_saved_folder(&app)?;
    let entries = fs::read_dir(&canon_dir)
        .map_err(|_| "Could not read files from the backup folder.".to_string())?;

    let mut files: Vec<(SystemTime, LocalBackupFile)> = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') || !name.to_lowercase().ends_with(BACKUP_EXTENSION) {
            continue;
        }
        let path = entry.path();
        let Ok(meta) = fs::symlink_metadata(&path) else {
            continue;
        };
        if meta.file_type().is_symlink() || !meta.is_file() {
            continue;
        }
        let modified = meta.modified().unwrap_or(UNIX_EPOCH);
        let (book_id, book_title) = read_minimal_meta(&path, &name);
        files.push((
            modified,
            LocalBackupFile {
                id: name.clone(),
                name,
                book_id,
                book_title,
                modified_time: system_time_to_rfc3339_approx(modified),
                size: meta.len(),
            },
        ));
    }

    files.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(files.into_iter().map(|(_, f)| f).collect())
}

#[tauri::command]
pub fn read_local_folder_backup(app: AppHandle, file_name: String) -> Result<String, String> {
    let canon_dir = require_saved_folder(&app)?;
    let safe_name = sanitize_backup_filename(&file_name)?;
    let resolved = resolve_confined_file(&canon_dir, &safe_name)?;
    let meta = fs::metadata(&resolved)
        .map_err(|_| "Could not read backup file metadata.".to_string())?;
    if meta.len() > MAX_BACKUP_BYTES as u64 {
        return Err("Backup file exceeds the 25 MB safety limit.".to_string());
    }
    fs::read_to_string(&resolved).map_err(|_| "Could not read backup file.".to_string())
}

#[tauri::command]
pub fn delete_local_folder_backup(app: AppHandle, file_name: String) -> Result<(), String> {
    let canon_dir = require_saved_folder(&app)?;
    let safe_name = sanitize_backup_filename(&file_name)?;
    let resolved = resolve_confined_file(&canon_dir, &safe_name)?;
    fs::remove_file(&resolved).map_err(|_| "Could not delete backup file.".to_string())
}
