// Difference function with cumulative mean normalization (YIN). Ignore very
// quiet frames, wait for the first good trough, then refine the period.
export function estimatePitch(signal: Float32Array, rate: number) {
  const n = signal.length >> 1
  const frame = new Float32Array(n)
  let level = 0
  for (let i = 0; i < n; i++) {
    frame[i] = (signal[2 * i] + signal[2 * i + 1]) / 2
    level += frame[i] * frame[i]
  }
  if (level / n < 0.000018) return 0
  rate /= 2
  const lower = Math.floor(rate / 1100),
    limit = Math.min(n >> 1, Math.floor(rate / 45))
  const size = n - limit
  const diff = new Float32Array(limit + 1)
  let sum = 0
  diff[0] = 1
  for (let lag = 1; lag <= limit; lag++) {
    let d = 0
    for (let j = 0; j < size; j++) {
      const v = frame[j] - frame[j + lag]
      d += v * v
    }
    sum += d
    diff[lag] = sum > 0 ? (d * lag) / sum : 1
    if (lag > lower && diff[lag - 1] < 0.14 && diff[lag] >= diff[lag - 1]) {
      const a = diff[lag - 2],
        b = diff[lag - 1],
        c = diff[lag]
      const precise = lag - 1 + (0.5 * (a - c)) / (a - 2 * b + c || 1)
      return rate / precise
    }
  }
  return 0
}
