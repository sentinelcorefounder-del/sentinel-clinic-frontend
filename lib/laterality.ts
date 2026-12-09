export function eyeDisplayOrder(laterality: string) {
  return laterality === "right" ? 0 : laterality === "left" ? 1 : 2;
}

export function eyeDisplayLabel(laterality: string) {
  switch (laterality) {
    case "right": return "Right eye (RE/OD)";
    case "left": return "Left eye (LE/OS)";
    case "both": return "Both eyes";
    case "not_applicable": return "Not applicable";
    default: return "Laterality not recorded";
  }
}
