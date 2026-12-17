/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // One font for the whole app (also used for mono/serif so nothing falls back to another typeface)
    fontFamily: {
      sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      serif: ['Inter', 'system-ui', 'sans-serif'],
      mono: ['Inter', 'system-ui', 'sans-serif'],
    },
    // Fixed type scale (px) used everywhere
    fontSize: {
      xs: ['11px', { lineHeight: '16px' }],
      sm: ['13px', { lineHeight: '18px' }],
      base: ['14px', { lineHeight: '20px' }],
      lg: ['16px', { lineHeight: '24px' }],
      xl: ['18px', { lineHeight: '26px' }],
      '2xl': ['22px', { lineHeight: '28px' }],
      '3xl': ['26px', { lineHeight: '32px' }],
      '4xl': ['30px', { lineHeight: '36px' }],
    },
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
