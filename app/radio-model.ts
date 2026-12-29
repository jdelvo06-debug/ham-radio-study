export const repeater = (rx: number, shift: number, tone: number) => {
  const tx = rx + shift;
  return {
    tx,
    listening: rx === 145310,
    access: tx === 144710 && tone === 100,
  };
};
export const dipole = (wire: number, bearing: number) =>
  Math.sin(((wire - bearing) * Math.PI) / 180) ** 2;
export function match(line: number, load: number, forward: number) {
  const gamma = Math.abs((load - line) / (load + line));
  return { ratio: (1 + gamma) / (1 - gamma), reflected: forward * gamma ** 2 };
}
// Both endpoints 3 m from a straight wall. Equal, fixed path amplitudes,
// no phase change at reflection and a 2 m wavelength isolate phase effects.
export function pathsAt(x: number) {
  const bounce = Math.hypot(x, 6),
    turns = (bounce - x) / 2;
  return { bounce, turns, power: Math.cos(Math.PI * turns) ** 2 };
}
