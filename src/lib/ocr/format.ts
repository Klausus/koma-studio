/** Tamaño legible: «8 MB», «0,6 MB». */
export function mb(bytes: number): string {
  const v = bytes / 1e6;
  return `${v >= 10 ? Math.round(v) : v.toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
}
