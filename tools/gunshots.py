"""Package the selected ElevenLabs recordings for the browser."""
import json
from pathlib import Path
from subprocess import run

base = Path(__file__).resolve().parent
sources = base/'field-recordings'
clips = json.loads((sources/'gunshots.json').read_text('utf-8'))
for record in clips:
    source = sources / record['source']
    output = base.parent / 'public' / 'sound' / (record['clip'] + '.ogg')
    # Keep the attack intact. Trim unused tails and leave headroom for
    # overlapping rounds. Spatial panning is handled by the Web Audio mixer.
    length = record['duration']
    fade = record.get('fade_out', min(.055, length * .15))
    # Leave the bottom octave to the rifle. The confirmation recording
    # contains rumble that otherwise drives the limiter after the shot.
    low_cut = f"highpass=f={record['highpass_hz']}," if 'highpass_hz' in record else ''
    filters = (f"atrim=duration={length},{low_cut}volume={record['trim_db']}dB,"
               f"afade=t=out:st={length - fade:.5f}:d={fade:.5f}")
    inputs = ['-i', str(source)]
    echo = record.get('echo')
    if echo:
        # Keep the custom take's attack. Bring in the outdoor recording
        # behind it and export one mono clip, with no runtime echo nodes.
        inputs += ['-i', str(sources / echo['source'])]
        filters = (f"[1:a]atrim=start={echo['start']},asetpts=PTS-STARTPTS,"
                   f"afade=t=in:d={echo['fade_in']},volume={echo['trim_db']}dB[tail];"
                   f"[0:a][tail]amix=inputs=2:normalize=0,{filters}")
    run(['ffmpeg','-v','error','-y',*inputs,'-ac','1','-ar','44100',
         '-filter_complex' if echo else '-af',filters,'-map_metadata','-1','-c:a','libvorbis','-q:a','5',
         str(output)],check=True)
