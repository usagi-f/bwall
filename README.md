# Matrix Digital Rain

A Matrix-style digital rain visualization with interactive effects built with React, Three.js (WebGL), and TypeScript.

## Features

- Matrix-style falling character animation (A-Z, 0-9)
- Interactive mouse/touch effects:
  - Characters avoid the cursor position
  - Click/tap creates ripple color effects
- Fully responsive design
- Mobile touch support
- High-performance WebGL rendering

## Tech Stack

- **Runtime**: Bun
- **Framework**: React + Vite
- **Graphics**: Three.js / React Three Fiber
- **Styling**: TailwindCSS
- **Language**: TypeScript
- **Linting/Formatting**: Biome
- **Testing**: Vitest
- **Validation**: Zod

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) v1.0 or higher

### Installation

```bash
bun install
```

### Development

```bash
bun run dev
```

### Build

```bash
bun run build
```

The build output will be in the `dist/` directory, ready for static hosting (e.g., GitHub Pages).

### Testing

```bash
bun run test
```

### Linting

```bash
bun run lint
bun run lint:fix
```

## Project Structure

```
src/
├── components/      # React components
│   └── MatrixRain.tsx
├── effects/         # Animation effect logic
│   ├── MatrixCharacter.ts
│   └── RippleEffect.ts
├── hooks/           # Custom React hooks
│   └── useInteraction.ts
├── schemas/         # Zod validation schemas
│   └── interaction.ts
├── __tests__/       # Unit tests
├── App.tsx
├── main.tsx
└── index.css
```

## License

MIT
