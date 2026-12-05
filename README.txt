KLEV AI — Gemini connection v1

Upload all files and folders from this ZIP into the ROOT of the existing private GitHub repository KLEV-AI, replacing files with the same names. Do not upload this folder as a nested folder.

Railway:
- Keep the existing GEMINI_API_KEY variable.
- Start command is read from package.json: npm start.
- Optional variable GEMINI_MODEL defaults to gemini-3.8-flash.

The API key is read only by server.js and is never sent to the browser.
Chat history is stored locally in the browser on this device and the last 12 turns are sent to Gemini for context. No cloud database or cross-device memory is implemented yet.

If Railway's deployment fails, do not delete the existing deployment. Open the deployment logs and inspect the error first.
