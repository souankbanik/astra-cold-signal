import fs from 'node:fs/promises'
let notices=`ASTRA / Cold Signal — Team Deathmatch
Third-party materials and software

Kestrel Ridge and its in-match actors, aircraft, interface, original level and effects are authored for this game.
The cargo hold plate (adapted from a supplied reference), title art and two alpine backdrops were generated with the built-in OpenAI image tool.
ElevenLabs Sound Effects v2 supplied the Kestrel sniper report, Whiteout wind, snow steps, rifle reloads and the menu and Loadouts latch, glove, sling and weapon actions (kit*.ogg).
The outdoor sniper echo, other weapon reports and elimination cue use recordings from the ElevenLabs sound effects library.
https://elevenlabs.io/sound-effects/firing
https://elevenlabs.io/sound-effects/rifle
https://elevenlabs.io/sound-effects/headshot
The score and remaining effects are synthesized locally. Radio performances are generated
with Kokoro-82M (bf_emma) and processed with the project's own field-radio effects.
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
Direct rooms use PeerJS for connection signaling. https://peerjs.com/

Staging operator based on Military tactical suit (LowPolyGameReady) by DanlyVostok
https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed
https://creativecommons.org/licenses/by/4.0/ (CC BY 4.0)
Web-optimized GLB via https://github.com/cktang88/3d-fps
ASTRA adds winter finish, headgear, gear, posing, animation and weapon mounts.
Rifle movement adapted from Sam Lazarus / Rokoko free gun animations
https://www.rokoko.com/resources/rokoko-mocap-11-free-gun-animations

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
