/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#08101f",
        panel: "#101b30",
        edge: "#20304d",
        accent: "#3b82f6",
        success: "#10b981",
        warning: "#f59e0b",
        danger: "#ef4444",
        muted: "#9ca3af"
      },
      fontFamily: {
        display: ["Sora", "sans-serif"],
        body: ["Manrope", "sans-serif"]
      },
      boxShadow: {
        aura: "0 24px 60px rgba(8, 16, 31, 0.45)"
      }
    },
  },
  plugins: [],
};

