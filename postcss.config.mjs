/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    // Tailwind 4 moved its PostCSS entry point into a dedicated package.
    "@tailwindcss/postcss": {},
  },
};

export default config;
