/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        police: {
          dark: "#0b0f19",
          card: "#111827",
          border: "#1f2937",
          accent: "#3b82f6",
          alert: "#ef4444",
          success: "#10b981",
        },
        cyber: {
          teal: "#00f2fe",
          indigo: "#4facfe",
          neonRed: "#ff4d4d",
          neonOrange: "#ff9f43",
          neonGreen: "#2ed573",
        }
      },
      animation: {
        'pulse-fast': 'pulse 1.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.37)',
        'neon-teal': '0 0 15px rgba(0, 242, 254, 0.5)',
        'neon-red': '0 0 15px rgba(255, 77, 77, 0.5)',
      }
    },
  },
  plugins: [],
}
