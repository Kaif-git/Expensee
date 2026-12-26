# Expensee

A neo-brutalist expense tracker built with Expo (iOS, Android and Web). Your data never leaves the device.

## Features

- **Onboarding** — first launch walks you through currency, monthly budget and accent theme (skip anytime); existing installs are not re-prompted
- **Overview** — monthly spend, budget progress, daily average, last-7-days total, searchable expense list
- **Quick track** — one tap logs a preset expense (coffee, lunch, ride…), with an undo toast; "Repeat last" re-logs your most recent expense for today
- **Budget** — tap the budget row on the overview card to edit it; preset chips (€500…€2,500) in the editor, onboarding and Settings
- **Insights** — category breakdown, top expense, biggest spending day, month-over-month delta
- **Settings** —
  - 36 display currencies
  - 6 accent themes that recolor the whole app
  - custom categories (emoji + name + color)
  - monthly budget editor
  - CSV export (file download on web, share sheet on mobile)
  - clear all expenses
- Undo toasts for quick adds and deletions, Today/Yesterday shortcuts in the expense form
- Storage layout v2 with automatic migration from v1

## Demo mode

Open the web build at `/?demo=1` on a fresh install to fill it with sample data for a quick look around.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Scripts

```bash
npm run web                      # start the web dev server
npx expo lint                    # lint
npx tsc --noEmit                 # typecheck
npx expo export --platform web   # production web bundle into dist/
```
