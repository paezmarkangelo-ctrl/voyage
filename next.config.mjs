/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'placehold.co' }],
  },
  // The dev badge sits bottom-left, which is exactly where the builder's
  // docked Back button lands at mobile widths — it covers a real control and
  // makes screenshots and click-through checks lie. Compile and runtime error
  // overlays still appear without it.
  devIndicators: false,
}

export default nextConfig
