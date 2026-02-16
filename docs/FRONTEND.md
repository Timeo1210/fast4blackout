# Fast4Blackout - Frontend Documentation

## Overview

The frontend is a modern React single-page application (SPA) providing a mobile-first interface for browsing photo albums and viewing AI-matched photos.

## Technology Stack

| Category | Technology | Purpose |
|----------|------------|---------|
| Framework | React 19 | UI component library |
| Routing | TanStack Router | Type-safe file-based routing |
| Data Fetching | TanStack Query | Server state management and caching |
| Build Tool | Vite | Fast development and optimized builds |
| Styling | Tailwind CSS 4 | Utility-first CSS framework |
| UI Components | Radix UI | Accessible headless components |
| Validation | Zod | Schema validation for API responses |
| Auth | Supabase Auth | Authentication with OAuth support |
| Icons | Lucide React | Icon library |
| Notifications | Sonner | Toast notifications |

## Project Structure

```
apps/frontend/
├── src/
│   ├── components/
│   │   ├── auth/               # Authentication components
│   │   │   ├── SignInForm.tsx
│   │   │   ├── SignUpForm.tsx
│   │   │   ├── SignOut.tsx
│   │   │   └── SignInWithGoogleButton.tsx
│   │   ├── ui/                 # Reusable UI components (shadcn-style)
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── input.tsx
│   │   │   └── ...
│   │   ├── albumCard.tsx       # Album preview card
│   │   ├── photoCard.tsx       # Individual photo display
│   │   ├── photoGallery.tsx    # Photo grid with selection
│   │   ├── uploadFile.tsx      # Face upload component
│   │   └── layout.tsx          # Page layout wrapper
│   ├── routes/                 # TanStack Router pages
│   │   ├── __root.tsx          # Root layout
│   │   ├── index.tsx           # Landing page
│   │   ├── sign-in.tsx         # Sign in page
│   │   ├── sign-up.tsx         # Sign up page
│   │   ├── dashboard.tsx       # Album listing
│   │   ├── on-boarding.tsx     # New user face upload flow
│   │   ├── albums/
│   │   │   └── $albumId.tsx    # Album detail with photo gallery
│   │   └── auth/
│   │       ├── callback.tsx    # OAuth callback handler
│   │       └── auth-code-error.tsx
│   ├── services/               # API layer
│   │   ├── auth.api.ts         # Auth-related API calls
│   │   ├── auth.schema.ts      # Auth response schemas
│   │   ├── dashboard.api.ts    # Album/photo API calls
│   │   ├── dashboard.schema.ts # Dashboard response schemas
│   │   ├── minio.api.ts        # Presigned URL generation
│   │   ├── minio.schema.ts     # MinIO schemas
│   │   ├── queries.ts          # TanStack Query definitions
│   │   └── upload.ts           # File upload utilities
│   ├── hooks/
│   │   ├── useMutation.ts      # Custom mutation hook
│   │   └── useUserDeviceMobile.ts
│   ├── lib/
│   │   ├── supabase.ts         # Supabase client setup
│   │   ├── types.gen.ts        # Generated Supabase types
│   │   └── utils.ts            # Utility functions (cn, etc.)
│   ├── router.tsx              # Router configuration
│   └── routeTree.gen.ts        # Auto-generated route tree
├── public/                     # Static assets
├── package.json
├── vite.config.ts
├── tsconfig.json
└── Dockerfile
```

## Key Features

### Authentication Flow
- Supabase Auth integration with SSR support
- Google OAuth sign-in option
- Protected routes with `beforeLoad` guards
- Session management via cookies

### Onboarding Flow
1. Welcome screen explaining the process
2. Face photo upload with camera support
3. AI processing with progress indicator
4. Photo selection for training improvement
5. Redirect to dashboard

### Dashboard
- Grid display of available albums
- Cover images fetched via presigned URLs
- Sorted by creation date (most recent first)
- Responsive grid layout

### Album Detail / Photo Gallery
- Toggle between "My Photos" (AI-filtered) and "All Photos"
- Face highlighting with bounding boxes
- Multi-select for download/share
- Training feedback system (confirm/reject matches)
- Mobile-native share API integration
- Desktop download fallback

## Data Flow

```
User Action
    │
    ▼
TanStack Query (cache check)
    │
    ├── Cache Hit → Return cached data
    │
    └── Cache Miss
            │
            ▼
        API Service Layer (services/*.api.ts)
            │
            ▼
        Zod Validation (services/*.schema.ts)
            │
            ▼
        Supabase Client / Backend API
            │
            ▼
        Response → Update cache → Re-render
```

## Styling Approach

- **Tailwind CSS 4**: Latest version with improved performance
- **shadcn/ui pattern**: Components in `ui/` folder are customizable primitives
- **Radix UI**: Accessible base components (tooltips, switches, etc.)
- **tw-animate-css**: Animation utilities
- **Mobile-first**: Responsive design prioritizing mobile experience

## Type Safety

- **Generated Supabase types**: `types.gen.ts` auto-generated from database schema
- **Zod schemas**: Runtime validation of API responses
- **TanStack Router**: Type-safe routing with validated search params
- **TypeScript strict mode**: Full type coverage

## Environment Configuration

```env
VITE_SUPABASE_URL=         # Supabase project URL
VITE_SUPABASE_ANON_KEY=    # Supabase anonymous key
VITE_BACKEND_URL=          # Backend API URL
VITE_DEEPFACE_TRESHOLD=    # Face matching threshold
VITE_MINIO_*=              # MinIO configuration
```

## Running the Frontend

```bash
# Development
cd apps/frontend
pnpm install
pnpm dev        # Starts on port 3000

# Production build
pnpm build
pnpm serve      # Preview production build

# Type generation
pnpm supabase:types-gen   # Regenerate Supabase types
```

## Key Design Decisions

- **TanStack ecosystem**: Router + Query for type-safe, cache-first data management
- **Suspense boundaries**: Loading states handled at route level
- **Mobile-first UX**: Native share API, touch-friendly interactions
- **Optimistic updates**: Training feedback updates immediately
- **Progressive enhancement**: Works without JS for basic content
