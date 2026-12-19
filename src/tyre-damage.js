const AMBIENT_PRESSURE = 1.01325
const REFERENCE_K = 22 + 273.15

/** Record a deterministic tyre strike. speedMs is the wheel's normal impact speed. */
export function impactTyre(w, speedMs) {
  if (!Number.isFinite(speedMs) || speedMs < 7.5) return false

  // A hard curb or body strike can cut the sidewall. A near-critical tread is
  // more vulnerable, while ordinary curb vibration leaves the tyre unchanged.
  const criticalWear = Number.isFinite(w.wear) && w.wear >= 0.985
  const puncture = speedMs >= 10.5 || criticalWear && speedMs >= 8.5
  if (puncture) {
    w.punctured = true
    w.inflation = Math.min(Number.isFinite(w.inflation) ? w.inflation : 1, 0.55)
    return true
  }

  w.punctured = true
  w.inflation = Math.min(Number.isFinite(w.inflation) ? w.inflation : 1, 0.88)
  return true
}

/** Advance sidewall leaks and derive the gauge pressure after thermal update. */
export function updateLeak(w, dt) {
  if (!Number.isFinite(w.inflation)) w.inflation = 1
  if (w.punctured && dt > 0 && Number.isFinite(dt)) {
    // A rotating wheel pumps air through a tear faster than a stopped wheel.
    const rpmFactor = 1 + Math.min(Math.abs(Number(w.omega) || 0) / 80, 1.5)
    const rate = w.inflation <= 0.56 ? 0.035 : 0.0035
    w.inflation *= Math.exp(-rate * rpmFactor * dt)
    w.inflation = Math.max(0, Math.min(1, w.inflation))
  }

  const basePressure = Number.isFinite(w.basePressure) ? w.basePressure : 2.2
  const airTemp = Number.isFinite(w.airTemp) ? w.airTemp : 22
  const thermalRatio = (airTemp + 273.15) / REFERENCE_K
  const gaugePressure = (basePressure + AMBIENT_PRESSURE) * thermalRatio - AMBIENT_PRESSURE
  w.pressure = Math.max(0, gaugePressure * w.inflation)
  return w.pressure
}
