'use strict';

const fs = require('node:fs');
const path = require('node:path');
const folder = path.resolve(__dirname, '../..', 'assets/audio/player');
const source = fs.readFileSync(path.join(folder, 'hero-step.wav'));
const rate = source.readUInt32LE(24);
const duration = source.readUInt32LE(40) / (rate * 2);
const styles = {
  grit: {tail: .11, strike: .22, ring: .02, scrape: .23, frequency: 70},
  tile: {tail: .13, strike: .38, ring: .09, scrape: .11, frequency: 112},
  steel: {tail: .23, strike: .35, ring: .25, scrape: .10, frequency: 157},
};

for (const [surface, style] of Object.entries(styles)) {
  const count = Math.ceil(rate * (duration + style.tail));
  const wav = Buffer.alloc(44 + count * 2);
  source.copy(wav,0,0,44);
  wav.writeUInt32LE(wav.length-8,4);
  wav.writeUInt32LE(count*2,40);
  let seed = 1981;
  let previous = 0;
  for (let i=0;i<count;i++) {
    const time = i/rate;
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const noise = seed/2147483648-1;
    previous += (noise-previous)*.19;
    const raw = time<duration ? source.readInt16LE(44+2*i)/32768 : 0;
    const strike = Math.sin(time*style.frequency*Math.PI*2)*style.strike*Math.exp(-42*time);
    const t = Math.max(0,time-.029);
    const tread = previous*style.scrape*Math.exp(-21*t)*Math.min(t*260,1);
    const ring = style.ring*(Math.sin(time*391*Math.PI*2)*.57+Math.sin(time*727*Math.PI*2)*.43)*Math.exp(-time*(surface==='steel'?24:48));
    const contact = Math.min(time*1350,1);
    const level = Math.max(-1,Math.min(1,(raw*.77+strike+ring+tread)*contact));
    wav.writeInt16LE(Math.round(level*28000),44+i*2);
  }
  fs.writeFileSync(path.join(folder,'step-'+surface+'.wav'),wav);
}
