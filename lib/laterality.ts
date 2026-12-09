export function eyeDisplayOrder(laterality: string) {
  return laterality === "right" ? 0 : laterality === "left" ? 1 : 2;
}
