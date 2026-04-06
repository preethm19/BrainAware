# BrainAware — React Dashboard Frontend

Futuristic medical-grade BCI monitoring dashboard with 3D brain visualization.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

Opens at **http://localhost:3000** (or next available port).

## Production Build

```bash
npm run build
npm run preview
```

## Structure

```
src/
├── main.jsx                   Entry point
├── App.jsx                    Root layout
├── index.css                  Global theme (grid, glass, scan-lines)
├── hooks/
│   └── useLiveData.js         Simulated live BCI telemetry
└── components/
    ├── TopNav.jsx             Navigation bar + status + chat toggle
    ├── LeftSidebar.jsx        Subject identity, hemodynamics, system status
    ├── BrainViewer.jsx        3D holographic brain (Three.js) + data overlays
    ├── RightSidebar.jsx       Orders, neural link chart, sys log, prognosis
    ├── ChatPanel.jsx          Slide-in AI companion chat
    └── ScanLines.jsx          CRT scan-line overlay
```

## Stack

- React 18 + Vite
- Tailwind CSS 3
- Three.js + @react-three/fiber + @react-three/drei
- All data is currently simulated via `useLiveData` hook
