#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // ใช้ fetch ผ่านฝั่ง Rust: คุยกับเซิร์ฟเวอร์ในออฟฟิศได้โดยไม่ติด CORS
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running ICONNEX AI");
}
