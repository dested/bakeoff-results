export const FIXED_DT = 1 / 60;

// Court geometry (meters, centered at 0,0,0)
export const COURT_HALF_X = 12.0; // Total length 24m
export const COURT_HALF_Z = 6.8;  // Total width 13.6m
export const PLAYER_BOUND_X = 11.45;
export const PLAYER_BOUND_Z = 6.25;

// Hoops: Team 0 attacks +X (Right rim), Team 1 attacks -X (Left rim)
export const RIM_X = 10.55;
export const RIM_Y = 3.05;
export const RIM_RADIUS = 0.26;
export const BACKBOARD_X = 10.95;
export const BACKBOARD_HALF_W = 0.95;
export const BACKBOARD_MIN_Y = 2.88;
export const BACKBOARD_MAX_Y = 4.02;

export const BALL_RADIUS = 0.13;
export const THREE_PT_RADIUS = 6.15;
export const THREE_PT_CORNER_Z = 5.45;
export const PAINT_X_START = 6.2; // Paint runs from 6.2 to 12.0
export const PAINT_HALF_Z = 2.25;

// Physics
export const GRAVITY = 15.6; // Snappy arcade gravity
export const BALL_GRAVITY = 13.2;

// Match rules
export const QUARTER_SECONDS = 120; // 4 x 2-minute quarters
export const OT_SECONDS = 60;       // 1-minute overtime periods
export const SHOT_CLOCK_SECONDS = 24;
export const FIRE_STREAK_HEAT = 2;  // 2 straight -> HEATING UP
export const FIRE_STREAK_ON = 3;    // 3 straight -> ON FIRE
export const FIRE_MAX_DURATION = 24; // Safety timeout if no one scores

// Timing windows
export const SHOT_CHARGE_DURATION = 0.62;
export const PUMP_FAKE_MAX_HOLD = 0.125;
export const INBOUND_DURATION = 1.05;
export const QUARTER_BREAK_AUTO_SECONDS = 3.5;
export const REPLAY_BUFFER_FRAMES = 200; // ~3.33 seconds at 60Hz
export const REPLAY_PLAYBACK_DURATION = 2.35;
export const REPLAY_COOLDOWN_SECONDS = 16.0;
