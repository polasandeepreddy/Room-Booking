/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Firebase Hosting (free Spark plan) serves static files only, so the whole
  // site is exported to ./out at build time. All data lives in Firestore.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
