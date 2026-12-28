// The physics clock is shared with all Hall sports.
export const TICK_RATE=60, DT=1/TICK_RATE, FRAME_TIME=1000/TICK_RATE;
export const COURT_W=372, COURT_L=700, ALLEY=44, RUNOFF=130;
export const WORLD_W=COURT_W+2*(ALLEY+64), WORLD_H=COURT_L+RUNOFF*2;
export const COURT={
  left:(WORLD_W-COURT_W)/2,right:(WORLD_W+COURT_W)/2,
  top:RUNOFF,bottom:RUNOFF+COURT_L,cx:WORLD_W/2,cy:WORLD_H/2
};
export const SERVICE_D=190,NET_H=26,BALL_R=5,GRAVITY=900,AIR_DRAG=.27,SPIN_DRIFT=92;
export const SURFACES={
  hard:{name:'海湾硬地',pace:.84,bounce:.62,grip:1,note:'速度均衡，起跳适中，适合练习落点。'},
  clay:{name:'落日红土',pace:.71,bounce:.733,grip:.86,note:'球速减得多、反弹高，留给回防的时间更长。'},
  grass:{name:'林荫草地',pace:.93,bounce:.475,grip:.949,note:'落地后低平前冲，提前站位，抢上升期。'}
};
export const PLAYER_R=13,PLAYER_SPEED=244,PLAYER_ACC=1480,PLAYER_DAMP=.81;
export const HIT_HEIGHT=126,REACH=61,SWING_COOLDOWN=13,SWING_WINDOW=22;
export const AFTERTOUCH_TICKS=17,AT_SIDE=94,AT_LIFT=42,CHARGE_MAX=30;
export const SHOT_MIN=420,SHOT_MAX=694,SERVE_MIN=426,SERVE_MAX=648;
export const TOSS_HEIGHT=135,TOSS_APEX=33;
export const BTN={UP:1,DOWN:2,LEFT:4,RIGHT:8,FIRE:16,SWITCH:32,GUIDE:64};
export const POINT_TICKS=94,SERVE_READY_TICKS=35;
export const POINT_NAMES=['0','15','30','40'];
export const GAMES_TO_WIN=1;
export const PLAYER_PRESETS=[{name:'蓝方'},{name:'红方'}];
export const AI_LEVELS={
  easy:{key:'easy',react:23,error:.43,speed:.686,power:.55,reach:.68,direction:.77,read:51},
  normal:{key:'normal',react:13,error:.33,speed:.837,power:.78,reach:.85,direction:.867,read:39},
  hard:{key:'hard',react:6,error:.205,speed:1,power:.956,reach:1,direction:1.012,read:24}
};
