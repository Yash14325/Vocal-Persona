/** API scores are points on a closed [0,100] scale, including fractional points. */
export function scorePoints(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw new RangeError("Invalid score in points");
  return value;
}
