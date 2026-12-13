const apiOrigin = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const rehearsalOrigin = process.env.SENTINEL_REHEARSAL_API_ORIGIN;

export function resolveApiAssetUrl(fileUrl?: string | null) {
  if (!fileUrl) return "";
  if (!fileUrl.startsWith("http")) return `${apiOrigin}${fileUrl}`;

  // Render emits absolute content URLs. Preview cookies belong to the Vercel origin.
  if (rehearsalOrigin && fileUrl.startsWith(`${rehearsalOrigin}/api/`)) {
    return `${apiOrigin}${fileUrl.slice(rehearsalOrigin.length)}`;
  }
  return fileUrl;
}
