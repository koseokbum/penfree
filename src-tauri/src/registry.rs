//! 예약어 사전을 "문서\EasyTypewriter\abbr-registry" 폴더에 파일로 남긴다.
//!
//! - my-dict.json: 지금 쓰는 사전. 앱에서 고칠 때마다 덮어쓴다.
//! - backups\my-dict-YYYY-MM-DD.json: 그날 처음 고치기 직전의 사전. 새것부터 10개만 남긴다.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager, Runtime};

const FILE: &str = "my-dict.json";
const BACKUPS: &str = "backups";
const KEEP: usize = 10;

fn is_date(s: &str) -> bool {
  s.len() == 10 && s.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() })
}

/// 백업 파일 이름이면 true. 정리할 때 사용자가 넣어 둔 다른 파일을 지우지 않게 한다.
fn is_backup_name(name: &str) -> bool {
  name.strip_prefix("my-dict-").and_then(|r| r.strip_suffix(".json")).is_some_and(is_date)
}

fn load(dir: &Path) -> io::Result<Option<String>> {
  match fs::read_to_string(dir.join(FILE)) {
    Ok(s) => Ok(Some(s)),
    Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
    Err(e) => Err(e),
  }
}

fn save(dir: &Path, json: &str, date: &str) -> io::Result<()> {
  if !is_date(date) || !serde_json::from_str::<serde_json::Value>(json).is_ok_and(|v| v.is_object()) {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "사전 형식이 아니다"));
  }
  let file = dir.join(FILE);
  let backups = dir.join(BACKUPS);
  fs::create_dir_all(&backups)?;
  if file.exists() {
    if fs::read(&file)? == json.as_bytes() {
      return Ok(());
    }
    let backup = backups.join(format!("my-dict-{date}.json"));
    if !backup.exists() {
      fs::copy(&file, &backup)?;
      prune(&backups)?;
    }
  }
  // 쓰다가 꺼져도 사전이 반쯤 잘리지 않게, 옆에 다 쓴 뒤 이름을 바꾼다.
  let tmp = dir.join("my-dict.json.tmp");
  fs::write(&tmp, json)?;
  fs::rename(&tmp, &file)
}

fn prune(backups: &Path) -> io::Result<()> {
  let mut names: Vec<String> = fs::read_dir(backups)?
    .filter_map(|e| e.ok()?.file_name().into_string().ok())
    .filter(|n| is_backup_name(n))
    .collect();
  names.sort();
  let extra = names.len().saturating_sub(KEEP);
  for n in &names[..extra] {
    fs::remove_file(backups.join(n))?;
  }
  Ok(())
}

fn registry_dir<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
  // 시험할 때 실제 문서 폴더를 건드리지 않게 다른 폴더를 줄 수 있다.
  if let Some(dir) = std::env::var_os("EASYTYPEWRITER_REGISTRY_DIR") {
    return Ok(PathBuf::from(dir));
  }
  let docs = app.path().document_dir().map_err(|e| e.to_string())?;
  Ok(docs.join("EasyTypewriter").join("abbr-registry"))
}

#[tauri::command(async)]
pub fn registry_path(app: AppHandle) -> Result<String, String> {
  Ok(registry_dir(&app)?.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn registry_load(app: AppHandle) -> Result<Option<String>, String> {
  load(&registry_dir(&app)?).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn registry_save(app: AppHandle, json: String, date: String) -> Result<(), String> {
  save(&registry_dir(&app)?, &json, &date).map_err(|e| e.to_string())
}

/// 파일 탐색기로 폴더를 연다. 열 폴더는 앱이 정하며 화면에서 받지 않는다.
#[tauri::command(async)]
pub fn registry_open(app: AppHandle) -> Result<(), String> {
  let dir = registry_dir(&app)?;
  fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
  let opener = if cfg!(windows) { "explorer" } else if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
  Command::new(opener).arg(&dir).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
  use super::*;

  fn temp(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("abbr-registry-test-{}-{name}", std::process::id()));
    let _ = fs::remove_dir_all(&d);
    d
  }

  #[test]
  fn saves_and_backs_up_once_a_day() {
    let d = temp("daily");
    assert_eq!(load(&d).unwrap(), None);
    save(&d, r#"{"n":1}"#, "2026-01-01").unwrap();
    assert!(!d.join("backups/my-dict-2026-01-01.json").exists());
    save(&d, r#"{"n":2}"#, "2026-01-01").unwrap();
    save(&d, r#"{"n":3}"#, "2026-01-01").unwrap();
    assert_eq!(load(&d).unwrap().unwrap(), r#"{"n":3}"#);
    // 그날 처음 고치기 직전의 것이 남는다.
    assert_eq!(fs::read_to_string(d.join("backups/my-dict-2026-01-01.json")).unwrap(), r#"{"n":1}"#);
    // 바뀐 것이 없으면 백업도 만들지 않는다.
    save(&d, r#"{"n":3}"#, "2026-01-02").unwrap();
    assert!(!d.join("backups/my-dict-2026-01-02.json").exists());
    fs::remove_dir_all(&d).unwrap();
  }

  #[test]
  fn keeps_ten_backups_and_other_files() {
    let d = temp("prune");
    save(&d, r#"{"n":0}"#, "2026-01-01").unwrap();
    fs::write(d.join("backups/my-dict-old.json"), "{}").unwrap();
    for i in 1..=13 {
      save(&d, &format!(r#"{{"n":{i}}}"#), &format!("2026-01-{i:02}")).unwrap();
    }
    let mut names: Vec<String> = fs::read_dir(d.join("backups")).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    names.sort();
    assert_eq!(names.len(), 11);
    assert_eq!(names[0], "my-dict-2026-01-04.json");
    assert!(names.contains(&"my-dict-old.json".to_string()));
    fs::remove_dir_all(&d).unwrap();
  }

  #[test]
  fn rejects_bad_input() {
    let d = temp("bad");
    assert!(save(&d, "not json", "2026-01-01").is_err());
    assert!(save(&d, "{}", "../../../x").is_err());
    assert!(!d.exists());
  }
}
