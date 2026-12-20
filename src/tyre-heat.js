import {updateLeak} from './tyre-damage.js'
// Compact tread thermodynamics. Temperatures model the working surface, not
// the whole carcass. Pressure follows the ideal gas law at fixed volume.
export const AMBIENT_TYRE_C = 22

export function initialiseTyre(w, pressure = 2.2, ambient = AMBIENT_TYRE_C) {
  w.basePressure = pressure
  w.temp = ambient
  w.airTemp = ambient
  w.wear = 0
  w.inflation = 1
  w.punctured = false
  w.pressure = pressure
}

export function stepTyre(w, dt, speed, dissipatedPower, wearRate=1) {
  if (!(dt > 0) || !Number.isFinite(dt)) return
  const power = Math.max(0, Number.isFinite(dissipatedPower) ? dissipatedPower : 0)
  // Slip work heats the tread. Airflow and conduction cool it continuously.
  const cooling = 5.5 + Math.min(Math.abs(speed), 80) * 2.15
  const heatCapacity = 2500
  w.temp += dt * (power - cooling * (w.temp - AMBIENT_TYRE_C)) / heatCapacity
  w.temp = Math.max(AMBIENT_TYRE_C, Math.min(220, w.temp))
  // The air follows the carcass more slowly than the contact patch.
  w.airTemp += dt*((w.temp-w.airTemp)/45-(w.airTemp-AMBIENT_TYRE_C)/90)
  // Abrasion follows slip work, with faster wear at high tread temperatures.
  const thermalWear = 1 + Math.max(0, w.temp - 90) * 0.008
  w.wear = Math.min(1, w.wear + power * dt * thermalWear * wearRate / 4.2e7)
  if(w.wear>=1)w.punctured=true
  updateLeak(w,dt)
}

export function tyreGrip(w) {
  const cold = Math.max(0, 68 - w.temp)
  const hot = Math.max(0, w.temp - 92)
  const thermal = Math.max(0.82, 1 - cold * 0.0012 - hot * 0.0017)
  return thermal * (1 - 0.12 * w.wear) * (0.32 + 0.68*w.inflation)
}
