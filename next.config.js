const rehearsalApi = "https://sentinel-clinic-backend-staging.onrender.com";
const isRehearsal = process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "sentinel/consolidation";

const config = {
  allowedDevOrigins: ["127.0.0.1"],
};

if (isRehearsal) {
  const previewHost = process.env.VERCEL_BRANCH_URL;
  if (process.env.NEXT_PUBLIC_API_URL !== rehearsalApi ||
      !previewHost || !/^[a-z0-9-]+\.vercel\.app$/i.test(previewHost)) {
    throw new Error("The rehearsal preview requires its Vercel branch host and the isolated staging API URL.");
  }

  // Host-only cookies must belong to the preview origin for server-rendered sessions.
  config.env = {
    NEXT_PUBLIC_API_URL: `https://${previewHost}`,
    SENTINEL_REHEARSAL_API_ORIGIN: rehearsalApi,
  };
  config.skipTrailingSlashRedirect = true;
  config.rewrites = async () => [
    { source: "/api/:path*/", destination: `${rehearsalApi}/api/:path*/` },
    { source: "/api/:path*", destination: `${rehearsalApi}/api/:path*` },
    { source: "/media/:path*", destination: `${rehearsalApi}/media/:path*` },
  ];
}

module.exports = config;
