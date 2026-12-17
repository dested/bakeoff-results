export type GameEvent =
  | { type: 'flipper'; side: 'left' | 'right'; active: boolean; x: number; y: number }
  | { type: 'plunger_pull'; power: number }
  | { type: 'plunger_launch'; speed: number; x: number; y: number }
  | { type: 'bumper_hit'; id: string; x: number; y: number; points: number; color: string; comboCount: number }
  | { type: 'slingshot_hit'; id: string; x: number; y: number; points: number; color: string }
  | { type: 'target_hit'; id: string; bankId: string; x: number; y: number; points: number; color: string; dropped: boolean }
  | { type: 'bank_complete'; bankId: string; reward: string; points: number; x: number; y: number }
  | { type: 'rollover_hit'; id: string; groupId: string; x: number; y: number; points: number; color: string; label?: string }
  | { type: 'lane_group_complete'; groupId: string; multiplier: number }
  | { type: 'spinner_tick'; id: string; x: number; y: number; speed: number; points: number }
  | { type: 'saucer_capture'; id: string; x: number; y: number; label: string; color: string }
  | { type: 'saucer_eject'; id: string; x: number; y: number; color: string }
  | { type: 'ramp_enter'; id: string; name: string; x: number; y: number; color: string }
  | { type: 'ramp_complete'; id: string; name: string; points: number; combo: number; isJackpot: boolean; x: number; y: number; color: string }
  | { type: 'wall_hit'; x: number; y: number; speed: number; material: 'metal' | 'rubber' }
  | { type: 'ball_ball_hit'; x: number; y: number; speed: number }
  | { type: 'skill_shot'; points: number; x: number; y: number }
  | { type: 'ball_locked'; lockCount: number; required: number }
  | { type: 'multiball_start'; ballCount: number }
  | { type: 'jackpot'; points: number; superJackpot: boolean; x: number; y: number }
  | { type: 'frenzy_start'; duration: number }
  | { type: 'ball_save'; x: number; y: number }
  | { type: 'kickback'; x: number; y: number }
  | { type: 'nudge'; dir: 'left' | 'right' | 'up'; warnings: number; tilted: boolean }
  | { type: 'ball_drain'; ballNumber: number; ballsRemaining: number; bonus: number }
  | { type: 'game_start'; seed: number }
  | { type: 'game_over'; finalScore: number };

export interface DmdMessage {
  title: string;
  subtitle?: string;
  value?: string;
  priority: number;
  duration: number;
  remaining: number;
  style: 'normal' | 'flash' | 'multiball' | 'jackpot' | 'tilt' | 'combo';
}
