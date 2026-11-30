/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0F1E3D',
          blue: '#1D63ED',
          'blue-hover': '#1552C9',
          canvas: '#F4F7FC',
          border: '#E5ECF6',
        },
        aging: {
          '0-10': '#2563EB',
          '11-30': '#F59E0B',
          '31-50': '#F97316',
          '50+': '#EF4444',
        }
      },
      borderRadius: {
        '2xl': '1rem',
      }
    },
  },
  plugins: [],
}
