let ctx;
function play(seconds, sample, type, freq, volume, loop = false) {
  ctx ||= new AudioContext(); ctx.resume();
  const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = sample(i / len);
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; src.loop = loop; f.type = type; f.frequency.value = freq; g.gain.value = volume;
  src.connect(f).connect(g).connect(ctx.destination); src.start();
  return src;
}
export const rustle = () => play(0.45, p => (Math.random() * 2 - 1) * Math.sin(Math.PI * p) ** 2 * (Math.random() > 0.97 ? 1 : 0.3), 'bandpass', 2400, 0.25);
