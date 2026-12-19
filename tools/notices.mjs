import fs from 'node:fs/promises'
let notices=`ASTRA / Cold Signal — Team Deathmatch
Third-party materials and software

Kestrel Ridge and its actors, aircraft, interface, original level and effects are authored for this game.
The title art and two alpine backdrops were generated with the built-in OpenAI image tool.
ElevenLabs Sound Effects v2 supplied Whiteout wind, snow steps and rifle reload foley.
The score and remaining effects are synthesized locally. Radio performances are generated
with Kokoro-82M (bf_emma) and processed with the project's own field-radio effects.
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
Direct rooms use PeerJS for connection signaling. https://peerjs.com/

Ground textures adapted from Poly Haven under CC0 1.0
https://polyhaven.com/a/hangar_concrete_floor
https://polyhaven.com/a/snow_02
https://polyhaven.com/a/snow_05
https://polyhaven.com/a/asphalt_snow

`
notices+=await fs.readFile('public/outpost/CREDITS.md','utf8')
for(const pkg of ['three','peerjs','@msgpack/msgpack','eventemitter3','peerjs-js-binarypack','webrtc-adapter','sdp','ws','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/ibm-plex-mono']){
  const dir='node_modules/'+pkg+'/'
  const license=(await fs.readdir(dir)).find(n=>/^LICENSE(\.md)?$/i.test(n))
  notices+='\n\n'+pkg+'\n'+await fs.readFile(dir+license,'utf8')
}
notices+='\n\nfflate (supplied via Three.js)\n'+await fs.readFile('tools/fflate-LICENSE.txt','utf8')
await fs.writeFile('public/NOTICES.txt',notices)
