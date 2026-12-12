/** @type {import('next').NextConfig} */
const nextConfig = {
  // The 3D views live in the sound lab (/lab); keep old links working.
  async redirects() {
    return [{ source: "/viewIn3D", destination: "/lab", permanent: true }];
  },
  // The sleep logger's service worker (scope /sleep only) must never be served from a cache,
  // or an update could not reach phones. Nothing else is affected.
  async headers() {
    return [
      {
        source: "/sleep-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
