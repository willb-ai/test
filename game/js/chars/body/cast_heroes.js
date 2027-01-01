// Pizarro and Atahualpa: the reference for everyone else's quality.
import { addPerson } from './people.js';
addPerson('pizarro', {
  height: 1.8, hero: true, sex: 'm', age: 52, calm: true, rest: { browDown: .16, press: .10 },
  body: { muscle: .35, lean: .35, vshape: .3 },
  face: { headFat: -.55, faceRect: .35, temple: -.35, browOut: .35, browAngle: -.15, noseHump: .75, noseConvex: .25, noseLong: .35, noseW1: -.25, noseDeep: .35, noseTip: .25, asymNose: .55, asymNose2: .35, cheekBone: .45, cheekVol: -.65, cheekIn: -.3, chinTall: .25, chinOut: .2, jawBone: .25, lipUp: -.35, lipLow: -.25, mouthWide: .1, mouthAngle: -.2, laughLine: .5, eyeBag: .4, eyeFoldAngle: .35, eyeSize: -.12, asymBrow: .3, asymMouth: .2, earSize: .2 },
  skin: { sheet: 'eu_mid', relief: 'mid', tone: '#b9876a', flush: .75, beardShade: .35, dirt: .22, sweat: .2, scalp: .5 }, eyes: { iris: '#5f7480', red: .5 }, brows: { style: 7, color: '#3a2f29' }, hair: { style: 'swept', color: '#2f2722', color2: '#8d867e' }, beard: { style: 'beard_thin', color: '#3a302a', color2: '#9b948b' },
});
addPerson('atahualpa', {
  height: 1.83, hero: true, sex: 'm', age: 31, calm: true, rest: { blinkL: .10, blinkR: .10 },
  race: { asian: .42 }, body: { muscle: .45, heavy: .12 },
  face: { faceOval: .2, headWide: .15, cheekBone: .6, cheekY: .2, noseHump: .55, noseConvex: .55, noseLong: .3, noseW3: .3, noseWide: .15, noseFlare: .2, noseDeep: .35, browOut: .2, lipUp: .2, lipLow: .25, mouthWide: .15, mouthAngle: -.1, chinOut: .2, jawBone: .4, eyeFold: .3, epicanthus: .25, eyeOutY: .2, asymBrow: .15, earLobe: .6, neckWide: .2 },
  skin: { sheet: 'an_young', relief: 'young', tone: '#9a5f3c', flush: .4, dirt: .03, sweat: .12, scalp: .9 }, eyes: { iris: '#2e170b', iris2: '#5b2d12', red: .95, sclera: '#cdbdae' }, brows: { style: 9, color: '#0e0a0a' }, hair: { style: 'cropped', color: '#0d0a0c' },
});
