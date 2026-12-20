import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const base='release/review/'+(process.argv[2]||'field')+'/'
const {events:t,seconds}=JSON.parse(readFileSync(base+'timeline.json'))
for(const [name,from,to] of [
  ['operator',0,t.ARC+1.55],['inspection',t.ARC-.5,t.exit+.14],['deploy',t.exit+.14,seconds],
  ['ARC-7',t.ARC-.25,t.VEX-1.68],['VEX-9',t.VEX-.25,Math.min(t.Kestrel-1.68,t.VEX+6.5)],
  ['Kestrel-M4',t.Kestrel-.25,t.exit]
]){
  execFileSync('ffmpeg',['-threads','2','-v','error','-y','-ss',String(from),'-i',base+'run.mp4','-t',String(to-from),'-c:v','libx264','-threads','3','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',base+name+'.mp4'])
}
