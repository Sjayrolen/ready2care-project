/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './frontend/index.html',
    './frontend/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#5C3D5E',
        accent: '#E8A0B0',
        background: '#FAF5F7',
        'secondary-accent': '#8B6E8D',
        'text-dark': '#2D1F2E',
        muted: '#C4A8C6',
        sage: '#6B8E7F',
      },
      fontFamily: {
        heading: ['Fraunces', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 4px 0 rgba(44,31,46,0.08), 0 0 0 1px rgba(44,31,46,0.04)',
        'card-hover': '0 4px 16px 0 rgba(44,31,46,0.12), 0 0 0 1px rgba(44,31,46,0.06)',
      },
      letterSpacing: {
        tighter: '-0.02em',
        wide: '0.08em',
      },
    },
  },
  plugins: [],
};
