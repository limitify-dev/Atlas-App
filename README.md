# Atlas App

Mobile client for the Atlas school management platform, built with Expo + React Native + Expo Router.

## Overview

Atlas App provides role-based mobile experiences for:

- `admin`
- `dm` (discipline manager)
- `parent`

It integrates with the Atlas API for authentication, attendance, conduct, announcements, notifications, and real-time messaging.

## Tech Stack

- Expo SDK `54`
- React Native `0.81`
- React `19`
- Expo Router (file-based routing)
- TanStack Query (server-state caching)
- Socket.IO client (real-time chat/presence)
- Expo Notifications (push notifications)
- NativeWind + TailwindCSS
- Expo Secure Store (session persistence)

## Project Structure

```txt
Atlas-App/
├── app/                  # Expo Router screens and route groups
│   ├── (auth)/           # Login, onboarding, forgot-password
│   ├── (app)/            # Authenticated routes
│   │   ├── (admin)/
│   │   ├── (dm)/
│   │   └── parent/
│   └── (staff-modal)/    # Chat/contact/detail modals
├── src/
│   ├── api/              # API client, config, service modules
│   ├── components/       # Reusable UI and feature components
│   ├── context/          # Auth, socket, theme providers
│   ├── hooks/            # Domain and utility hooks
│   └── types/            # Shared TypeScript types
├── assets/               # Icons, splash assets, illustrations
├── app.config.js         # Dynamic Expo config (dev/prod variant)
└── eas.json              # EAS build profiles
```

## Prerequisites

- Node.js `18+` (Node `20+` recommended)
- npm `9+`
- Xcode (for iOS local builds)
- Android Studio + SDK (for Android local builds)
- Expo CLI (via `npx expo`)

## Environment Variables

Create `.env` in `Atlas-App/`:

```env
EXPO_PUBLIC_API_URL=http://<your-local-ip>:4000
EXPO_PUBLIC_WEB_URL=http://<your-local-ip>:3000
# Optional overrides:
# EXPO_PUBLIC_API_URL_DEV=http://<dev-api>
# EXPO_PUBLIC_API_URL_PROD=https://<prod-api>
# EXPO_PUBLIC_WEB_URL_DEV=http://<dev-web>
# EXPO_PUBLIC_WEB_URL_PROD=https://<prod-web>
# APP_VARIANT=development
```

Notes:

- On physical devices, use your machine's LAN IP (not `localhost`).
- `APP_VARIANT=development` enables the `Atlas (Dev)` app identity in `app.config.js`.

## Installation

```bash
npm install
```

## Run the App

```bash
# Start Expo dev server
npm run start

# Run native Android build/dev client
npm run android

# Run native iOS build/dev client
npm run ios

# Run web target
npm run web
```

## Available Scripts

- `npm run start` - start Expo development server
- `npm run android` - build/run Android via `expo run:android`
- `npm run ios` - build/run iOS via `expo run:ios`
- `npm run prebuild` - generate/update native iOS/Android projects
- `npm run web` - run Expo Web
- `npm run lint` - run ESLint + Prettier checks
- `npm run format` - auto-fix lint + format issues

## Authentication and Routing

- Root layout initializes providers: Auth, QueryClient, Theme, Socket.
- If no valid session, users are redirected to `/(auth)/login`.
- After login, users are routed by role:
  - `parent` -> `/(app)/parent`
  - `dm` -> `/(app)/(dm)`
  - `admin` -> `/(app)/(admin)`

## Core Features

- Role-based dashboards and navigation
- Student and attendance workflows
- Conduct and discipline management
- Parent academics and financial views
- Announcements and notification center
- Real-time messaging (direct/group/channel)
- Push notification registration + deep-link handling

## API Integration

API services are in `src/api/services/*` and share a central config in `src/api/config.ts`.

Default fallback endpoints:

- Development API: `http://192.168.1.66:4000`
- Production API: `https://fantastic-amphibian-limitify-1df037f5.koyeb.app`

Set `EXPO_PUBLIC_API_URL` to your actual backend to avoid fallback assumptions.

## EAS Build Profiles

Defined in `eas.json`:

- `development` - development client, internal distribution
- `preview` - internal distribution preview build
- `production` - production build with production env vars

Examples:

```bash
eas build -p ios --profile development
eas build -p android --profile preview
eas build -p ios --profile production
```

## Troubleshooting

- Metro cache issues:

```bash
npx expo start -c
```

- App cannot reach local API from phone:
  - Verify API host is reachable on same Wi-Fi
  - Use LAN IP in `.env`
  - Check firewall and backend port exposure

- Native dependency issues after package changes:

```bash
npm run prebuild
```

## Related Repositories

- `Atlas-API` - backend services and data layer
- `Atlas-Web` - web client
