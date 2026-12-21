export const N = 14; // strips per page
// t: 0 = flat on the right, 1 = flat on the left. The outer edge trails the spine.
export function curl(t) {
  const bend = 100 * Math.sin(Math.PI * t);
  return { start: 180 * t + bend / 2, step: -bend / (N - 1) };
}
