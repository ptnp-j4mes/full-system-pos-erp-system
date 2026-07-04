/** @type {import('next').NextConfig} */
const nextConfig = process.env.CAP_BUILD
  ? { output: "export", images: { unoptimized: true } } // static bundle for Capacitor Android
  : {};

export default nextConfig;
