// Kabin kumandaları: hem dokunmatik ekran hem gerçek düğmeler bu işlevleri çağırır.
import { iconAtlas } from './textures.js';
import { STATIONS } from './screens.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createControls(car, A, E, scr) {
  let at = 0; const tick = () => car.tickOn && A.play('tick'), ch = () => car.on('kabin');
  const temps = () => { clearTimeout(at); at = setTimeout(() => { const t = iconAtlas(car.temp.map((v) => v.toFixed(1).replace('.', ','))), old = E.U.tIco.value; E.U.tIco.value = t; old?.dispose?.(); E.dirty(); car.poke = true; }, 60); };
  const C = {
    tick, redraw: () => { car.poke = true; }, toggle: (n) => car.toggle(n), windows: () => car.windows(), wiper: () => car.wiperNext(), dome: () => car.setDome(), horn: () => car.horn(),
    media(m) { const s = car.media; if (m === 'cal') s.play = !s.play; else { s.st = (s.st + (m === 'ileri' ? 1 : STATIONS.length - 1)) % STATIONS.length; s.play = true; } A.play('tick'); A.music(s.play, s.st); ch(); },
    volume(d) { car.vol = clamp(Math.round((car.vol + d) * 10) / 10, 0, 1); A.volume(car.vol); tick(); ch(); },
    temp(i, d) { const v = clamp(car.temp[i] + d, 17, 32); if (v === car.temp[i]) return; car.temp[i] = v; if (car.fan < 1) car.fan = 1; A.play('knob'); temps(); ch(); },
    heat(i) { car.heat[i] = (car.heat[i] + 1) % 4; A.play('button'); ch(); }, fan(d) { car.auto = false; car.fan = clamp(car.fan + d, 0, 8); A.play('knob'); A.fan(car.power ? car.fan : 0); ch(); }, ac() { car.ac = !car.ac; if (car.ac && !car.fan) car.fan = 2; A.play('button'); ch(); }, auto() { car.auto = !car.auto; if (car.auto) { car.fan = 2; car.ac = true; } A.play('button'); A.fan(car.power ? car.fan : 0); ch(); },
    ambient: (i) => car.ambient(i), charge: () => car.charge(), lights: (i) => car.setLights(i), hazard: () => car.toggleHazard(), welcome: () => car.welcome(), mode(i) { car.mode = i; tick(); ch(); }, regen(i) { car.regen = i; tick(); ch(); }, set(k) { car[k] = !car[k]; A.play(k === 'belt' ? 'buckle' : 'tick'); ch(); },
  };
  scr.api = C; return C;
}
