/** Heat adds roughly 0.6% to running time per degree of apparent temperature above 15°C. */
const HEAT_BASE_C = 15;
const HEAT_COST_PER_C = 0.006;

export function heatFactor(tempC: number | null): number {
  return tempC === null || tempC <= HEAT_BASE_C ? 1 : 1 + HEAT_COST_PER_C * (tempC - HEAT_BASE_C);
}
