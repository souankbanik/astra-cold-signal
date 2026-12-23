export const TICK=1/60
export const RESPAWN=3
export const COUNTDOWN=3
export const TEAMS=['Kestrel','Korva']
export const SIZES=[1,2,4]
export const GOALS=[10,20,30,40,50]
export const DEFAULT_GOALS={1:10,2:20,4:40}
export const TIME_LIMIT=8*60
export const AI_NAMES=['Nova','Quartz','Lynx','Vesper','Atlas','Hex','Sable','Valkyrie']
export const rulesets=['Recruit','Operator','Veteran'].map(name=>({name,healDelay:3}))
export const comms={
 ready:'Team deathmatch. Move out.',
 lead:'We have the lead.',
 behind:'They’ve taken the lead. Stay together.',
 tie:'Scores are level.',
 half:'Halfway there. Keep pushing.',
 last:'One more point. Make it count.',
 enemyLast:'They need one more. Stay sharp.',
 minute:'One minute remaining.',
 victory:'Match won. Excellent work, team.',
 defeat:'Match lost. Regroup at base.',
 draw:'Time is up. It’s a draw.',
}
export function cleanName(name,fallback='Rook'){
  const value=typeof name==='string'?name.normalize('NFKC').replace(/[^\p{L}\p{N}\p{M} _.-]/gu,'').trim().replace(/ +/g,' '):''
  return Array.from(value).slice(0,14).join('')||fallback
}
export function settingsFor(size,options={}){
  return {size,goal:GOALS.includes(options.goal)?options.goal:DEFAULT_GOALS[size],
    difficulty:[0,1,2].includes(options.difficulty)?options.difficulty:1}
}
export function emptyStats(){
  return {score:0,signals:0,kills:0,deaths:0,assists:0,critical:0,shots:0,hits:0,combo:0,damage:0}
}
export function botSeat(id,size){
  // Mirror the same role mix on both sides. A duel always starts on ARC-7.
  return {id,name:AI_NAMES[id],bot:true,team:id<size?0:1,primary:[0,1,0,2][id%size]}
}
export function seatsFor(size,humans) {
  if(!SIZES.includes(size))throw new Error('Select 1v1, 2v2 or 4v4.')
  return Array.from({length:size*2},(_,id)=>{
    const human=humans.find(seat=>seat.id===id)
    if(human)return {id,team:id<size?0:1,primary:human.primary,name:cleanName(human.name,'Guest '+(id+1)),bot:false}
    return botSeat(id,size)
  })
}
