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

# Boot leather, heel, sole roll and a loose buckle. Let the two transients
# land at different times on each material. Scatter the gravel independently
# of the roll so a run doesn't have a repeating high-frequency rhythm.
for material, body, sole, drag, grains in [
        ('paving', (93, 232), (450, 2100), .10, 6),
        ('dust', (66, 158), (244, 853), .37, 66),
        ('shingle', (79, 197), (360, 1320), .24, 38),
        ('rush', (65, 132), (210, 732), .29, 17),
        ('wash', (72, 168), (185, 436), .18, 25)]:
    for take in range(5):
        boot = bed(.41)
        dt = rng.uniform(.024, .058)
        impact(boot, 0, rng.uniform(.024, .042), body, 1.17, .004)
        impact(boot, .004, .016, sole, .68 if material == 'paving' else .34)
        impact(boot, dt, .042, (88, 287), .61, .006)
        impact(boot, dt + .007, .051, sole, drag, .016)
        impact(boot, dt + .018, .069, (1480, 5900), drag * .51, .027)
        for _ in range(grains):
            a = rng.uniform(.009, .16)
            impact(boot, a, .004, (1270, 5900),
                   rng.uniform(.09, .49 if material == 'shingle' else .21))
        if material == 'wash':
            for _ in range(24):
                a = rng.uniform(.01, .184)
                freq = rng.uniform(450, 2350)
                impact(boot, a, .012, (freq, freq * 1.16), .14, .002, freq)
            impact(boot, .04, .089, (300, 1050), .37, .02)
        if material == 'rush':
            impact(boot, .019, .09, (1100, 4700), .22, .013)
        if material == 'paving':
            # Early reflections from hard walls
            boot[1415:] += boot[:-1415] * .17
            boot[2877:] += boot[:-2877] * .083
        write(material + str(take), boot)
for i in range(4):
    kit = bed(.38)
    impact(kit, 0, .09, (315, 882), .46, .035)
    impact(kit, .05, .068, (1000, 2950), .14, .023)
    for _ in range(3):
        a = rng.uniform(.044, .125)
        impact(kit, a, .008, (2000, 7400), .44)
        for hz in [1179, 2697, 4391]:
            impact(kit, a, .021, (hz, hz + 85), .078, .002, hz)
    write('harness' + str(i), kit)

# A distant pressure front with a long, diffuse tail bouncing between ridges.
rift = bed(6.8)
for i in range(11):
    a = .8 + (i / 10) ** 2 * 3.7
    impact(rift, a, .53, (29, 75), 1.18 / (i + 1), .024)
    impact(rift, a, .77, (78, 163), .42 / (i + 1), .046)
    impact(rift, a + .2, .76, (220, 790), .09 / (i + 1), .15)
impact(rift, 0, .67, (70, 171), .55, .43)
write('rift', rift)
