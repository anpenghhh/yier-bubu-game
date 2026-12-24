// Windows 上隐藏控制台窗口（macOS 无影响）
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    yier_bubu_game_lib::run()
}
