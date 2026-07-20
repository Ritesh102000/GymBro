# fp-mobile

The primary GymBro application for both iOS and Android, built from one Expo
React Native codebase. It includes customer and trainer navigation, secure
sessions, retry-safe API calls, booking, workouts, progress, messages, privacy,
and device/deep-link boundaries.

## Run on devices

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm start
```

- Press `i` for the iOS Simulator.
- Press `a` for an Android emulator.
- Scan the QR code with a physical device and set `EXPO_PUBLIC_API_URL` to the
  computer's LAN address instead of `localhost`.

The app never contains provider or OpenAI keys. Native credentials and EAS
project identifiers must be supplied only through approved secret stores.

## Native marketplace flow

Both iOS and Android implement live trainer discovery, 3–6 recurring training
days per week, a server-authoritative three-week quote, full upfront sandbox
payment, the confirmed 9–18-session schedule, private trainer-client chat, and
mutually approved session-time changes. Trainer accounts also receive a native
weekday/hour editor and paid-client list.

API calls use bearer authentication, single-flight refresh-token rotation, and
idempotency keys for retry-safe mobile mutations. Android Emulator uses
`10.0.2.2`; iOS Simulator uses `127.0.0.1`; physical devices require the Mac's
LAN address in `EXPO_PUBLIC_API_URL`.
