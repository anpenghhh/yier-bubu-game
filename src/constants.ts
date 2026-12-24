/** 世界逻辑尺寸：一屏一关，Canvas 按此尺寸绘制，CSS 负责等比缩放。 */
export const WORLD_W = 960;
export const WORLD_H = 640;

/** 物理常数（单位：像素、秒）。跳跃高度 = 640^2 / (2*1800) ≈ 114px。 */
export const GRAVITY = 1800;
export const MOVE_SPEED = 220;
export const JUMP_VELOCITY = 640;
export const MAX_FALL_SPEED = 900;

/** 固定时间步，保证物理在不同刷新率下表现一致，也方便无头测试。 */
export const FIXED_DT = 1 / 120;
