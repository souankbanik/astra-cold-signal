# Cold Signal score

These pieces are original to ASTRA. All notes, performances, noise layers, instruments, and reverberation are generated offline by the Python source in this folder. No external recordings, sample packs, or soundfonts are used.

| Asset | Duration | Use |
| --- | ---: | --- |
| `ice.ogg` | 80 s | Menu, exploration, quieter moments |
| `contact.ogg` | 80 s | Escalating action |
| `victory.ogg` | 7.5 s | Successful extraction |
| `defeat.ogg` | 7.5 s | Lost contact |

The 32-bar loop is in D minor at 96 BPM. The opening half-step figure returns over a moving bass, then widens into a higher response in the last eight bars. The quiet mix exposes the felt piano, glass overtones and slowly moving strings. The action arrangement brings in alternating 3+3+2 strokes, tuned low drums, metallic pulses and swells. The two mixes reuse the exact same recorded harmony and theme, preserving their phase in a linear crossfade. The reverberation and delay tails wrap across the loop boundary.

Use the same start time and playback offset for the music loops. Crossfade their gains linearly over one or two beats. The end cues should play once with the main score fading underneath.

## Rebuild

From the project root with Python 3.12, NumPy, SciPy, and SoundFile with Ogg Vorbis support installed, run

```sh
python tools/score/render.py
python tools/score/check.py
```

For listening tests, run the local game server and use `node tools/score/browser.mjs` to check Web Audio decoding, loop seams, and resampling at 44.1 and 48 kHz without playing through a device. The score generator is only needed for re-authoring the files.
