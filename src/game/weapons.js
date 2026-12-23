// Shared tuning for the authority, prediction, viewmodel, HUD and mixer.
// Durations in seconds, angles in radians. Range falloff is linear between near and far.
export const SIDEARM=3
export const reloadBeats={out:.18,seat:.62,rack:.84}
export const weapons=[
  {name:'ARC-7',role:'Assault rifle',description:'Holographic sight · balanced at mid range',
    mag:30,interval:.097,reload:1.65,draw:.24,damage:33,head:98,near:24,far:50,floor:.8,
    speed:1,zoom:.385,aimTime:13/60,readyTime:.1,spread:1,kick:.0155,drift:[-.002,.001,.003,.002,-.001],pitch:1},
  {name:'VEX-9',role:'Submachine gun',description:'Fast handling · strongest inside 12 m',
    mag:36,interval:1/15,reload:1.38,draw:.19,damage:25,head:44,near:12,far:28,floor:.55,
    speed:1.09,zoom:.26,aimTime:10/60,readyTime:4/60,spread:1.13,kick:.0109,drift:[-.0012,-.0008,.0007,.0015,.0021,.0004,-.0009,-.0013],pitch:1.28},
  {name:'KESTREL-M4',role:'Sniper rifle',description:'One shot to the head or torso',
    mag:10,interval:.75,reload:1.95,draw:.29,damage:125,head:148,leg:70,near:48,far:75,floor:.8,
    speed:.93,zoom:.625,aimTime:15/60,readyTime:6/60,spread:1.5,kick:.051,drift:[.0026,-.002,.0016],pitch:.77},
  {name:'Sidearm',role:'Pistol',description:'Fast-draw backup',
    mag:12,interval:.165,reload:.92,draw:.145,damage:29,head:57,near:14,far:32,floor:.65,
    speed:1.06,zoom:.22,aimTime:.15,readyTime:.06,spread:1.14,kick:.027,drift:[.004,-.003,-.002],pitch:1.14},
]
export const validPrimary=id=>Number.isInteger(id)&&id>=0&&id<SIDEARM?id:0
export const gun=p=>weapons[p.weapon]||weapons[0]
export function damageAt(w,critical,distance,leg=false){
  const t=Math.min(1,Math.max(0,(distance-w.near)/(w.far-w.near)))
  const base=critical?w.head:leg&&w.leg?w.leg:w.damage
  return Math.round(base*(1-t*(1-w.floor)))
}
export function kit(id){
  const primary=validPrimary(id)
  return {primary,weapon:primary,ammo:weapons[primary].mag,reserve:weapons[SIDEARM].mag,
    draw:0,strike:0,meleeWait:0,thermal:0,boost:0,scanStorm:0}
}
