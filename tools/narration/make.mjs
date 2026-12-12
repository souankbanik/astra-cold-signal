import {KokoroTTS} from 'kokoro-js'
import {comms} from '../../src/game/rules.js'
import {mkdirSync} from 'node:fs'
mkdirSync('tdm',{recursive:true})
const model=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'cpu',dtype:'q8'})
for(const voice of (process.argv[2]||'am_fenrir,bf_emma,af_heart,bm_george').split(',')){
 for(const [key,text] of Object.entries(comms)){
   const data=await model.generate(text,{voice,speed:1.1})
   await data.save('tdm/'+voice+'_'+key+'.wav')
   console.log(key,voice)
   if(!process.argv[2])break
 }
}
