export type GasLevel = -2 | -1 | 0 | 1 | 2
export interface GasObservation {
  level: GasLevel
  weight: number
}

/** Kiresuk–Sherman T-score. Weights must be positive and levels within the GAS scale. */
export function gasTScore(goals: GasObservation[], rho = 0.3): number {
  if (!Number.isFinite(rho) || rho < 0 || rho > 1) throw new RangeError('Invalid rho')
  if (!goals.length) throw new RangeError('At least one goal is required')
  let weighted = 0,
    weights = 0,
    squares = 0
  for (const { level, weight } of goals) {
    if (
      !Number.isInteger(level) ||
      level < -2 ||
      level > 2 ||
      !Number.isFinite(weight) ||
      weight <= 0
    )
      throw new RangeError('Invalid goal')
    weighted += weight * level
    weights += weight
    squares += weight * weight
  }
  return 50 + (10 * weighted) / Math.sqrt((1 - rho) * squares + rho * weights * weights)
}

export function distribution(values: number[]) {
  if (!values.length || values.some((v) => !Number.isFinite(v)))
    throw new RangeError('Invalid values')
  const sorted = [...values].sort((a, b) => a - b)
  const percentile = (p: number) => {
    const i = (sorted.length - 1) * p
    return sorted[Math.floor(i)] + (sorted[Math.ceil(i)] - sorted[Math.floor(i)]) * (i % 1)
  }
  return {
    count: sorted.length,
    mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    q1: percentile(0.25),
    median: percentile(0.5),
    q3: percentile(0.75),
  }
}
