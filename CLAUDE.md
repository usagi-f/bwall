# Project Guidelines

This is a Matrix-style digital rain visualization project.

## Development Environment

- **Runtime**: Bun (not Node.js)
- **Package Manager**: bun install (not npm/yarn/pnpm)
- **Build Tool**: Vite
- **Framework**: React with TypeScript

## Commands

```bash
bun install          # Install dependencies
bun run dev          # Start development server
bun run build        # Build for production (outputs to dist/)
bun run preview      # Preview production build
bun run test         # Run tests with Vitest
bun run lint         # Check code with Biome
bun run lint:fix     # Fix lint issues
bun run format       # Format code with Biome
```

## Architecture

- **src/components/** - React components (MatrixRain visualization)
- **src/effects/** - Animation logic (character movement, ripple effects)
- **src/hooks/** - Custom React hooks (interaction handling)
- **src/schemas/** - Zod validation schemas for user interactions
- **src/__tests__/** - Unit tests

## Key Technologies

- Three.js / React Three Fiber for WebGL rendering
- TailwindCSS for styling
- Zod for runtime validation
- Biome for linting and formatting
- Vitest for testing

## Code Style

- Use Biome for linting and formatting
- TypeScript strict mode enabled
- All user interactions validated with Zod schemas
