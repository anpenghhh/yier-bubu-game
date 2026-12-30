#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 更新后重启 App（前端 @tauri-apps/plugin-process 的 relaunch）
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // 自动更新只支持桌面端：检查 GitHub Releases 的 latest.json，
            // 下载的更新包用 tauri.conf.json 里的公钥验签后才安装。
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running 一二布布闯关游戏");
}
