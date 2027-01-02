"""Generate original short, non-musical contact sounds for the expedition."""
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

SR = 32000
ROOT = Path(__file__).resolve().parents[1] / 'godot' / 'audio'
rng = np.random.default_rng(1532)


def bed(duration):
    return np.zeros(round(SR * duration))


def impact(mix, at, decay, band, gain, attack=.002, resonance=None):
    start = int(at * SR)
    clip = mix[start:start + int(decay * 6 * SR)]
    t = np.arange(len(clip)) / SR
    filt = butter(2, band, 'bandpass', fs=SR, output='sos')
    grit = sosfilt(filt, rng.normal(size=len(t)))
    colour = grit / np.sqrt(np.mean(grit ** 2))
    if resonance:
        colour += np.sin((2 * np.pi * resonance) * (t - .0015 * np.exp(-t * 90)))
    clip += gain * colour * np.exp(-t / decay) * (1 - np.exp(-t / attack))


def write(name, mix):
    mix[-600:] *= np.linspace(1, 0, 600)
    mix = np.tanh(mix / max(.001, np.std(mix) * 5))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le',
                    '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis',
                    '-q:a', '6', str(ROOT / (name + '.ogg'))],
                   input=(mix * .83).astype('<f4').tobytes(), check=True)


for i in range(3):
    sand = bed(.43)
    impact(sand, 0, .036, (64, 176), 1.05)
    impact(sand, .026, .086, (335, 940), .39, .024)
    impact(sand, .081, .065, (2120, 6730), .19, .017)
    for _ in range(83):
        impact(sand, rng.uniform(.01, .19), .003, (1800, 5300), .133)
    write('sand' + str(i), sand)
    hoof = bed(.4)
    impact(hoof, .0, .034, (78, 212), .96, resonance=106 + i * 7)
    impact(hoof, .007, .011, (372, 2300), .84, resonance=513 - i * 14)
    impact(hoof, .027, .031, (151, 394), .7, resonance=222 + i * 11)
    impact(hoof, .077, .057, (960, 4250), .095)
    write('hoof' + str(i), hoof)

scrape = bed(.39)
impact(scrape, 0., .13, (180, 640), .31, .028)
impact(scrape, 0., .12, (1260, 5890), .21, .031)
for _ in range(109):
    impact(scrape, rng.uniform(.012, .246), .003, (1400, 4900), .154)
write('scrape', scrape)
snap = bed(.67)
for at, gain in [(.0, .41), (.088, 1.), (.23, .62), (.34, .37)]:
    impact(snap, at, .05, (124, 322), gain, .012)
    impact(snap, at + .015, .034, (630, 2860), gain * .56, .005)
write('canvas', snap)
