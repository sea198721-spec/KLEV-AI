# KLEV AI — starter

Mobile-first prototype for the KLEV AI virtual pet.

## Included
- White pet card and a round black fluffy mascot (high-resolution PNG 3D-style mascot).
- Food, sleep and play controls.
- Pet status meters saved locally in the browser.
- Chat interface placeholder.
- PWA manifest and service worker.

## Important limitations
This starter is a web prototype, **not** a native iOS app or a real iOS Home Screen widget. A real iOS widget must later be implemented with SwiftUI + WidgetKit and built/signatured on macOS (locally or through a cloud Mac).
The chat currently uses a demo response. No AI provider, account system, cloud memory, push notifications, or voice service is connected yet.

## Run
Serve this folder from an HTTPS static host or local web server. Do not open `index.html` as a `file://` URL because the service worker requires a web origin.

## Next implementation steps
1. Connect a secure backend endpoint for AI chat; keep provider keys on the server.
2. Add server-side user identity and durable memory storage.
3. Add voice input/output with explicit permissions.
4. Implement the native iOS app and WidgetKit extension.


## Lively pet update
- Gentle idle floating and blink-like squash animation.
- Feed, sleep, wake and play reactions.
- Needs are saved locally and change gradually over time.
- The chat remains a clearly marked placeholder; no AI API key is included.
