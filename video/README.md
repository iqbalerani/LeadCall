# LeadCall Remotion Video

This workspace renders the hackathon submission video for LeadCall.

## Commands

```bash
cd video
npm install
npm run video:capture
npm run video:voice
npm run video:render
```

## Notes

- `video:capture` serves the built frontend from `../frontend/dist`, mocks the API and WebSocket layers, then records reusable screenshots and browser clips into `public/captures`.
- `video:voice` uses Google Cloud Text-to-Speech and writes scene audio into `public/audio/voiceover` plus a duration manifest into `src/data/voiceover-manifest.json`.
- `video:render` outputs:
  - `out/leadcall-gemini-live-demo.mp4`
  - `out/leadcall-thumbnail.png`

## Environment

Copy `.env.example` to `.env` and point `GOOGLE_APPLICATION_CREDENTIALS` to a valid Google Cloud service-account file with Text-to-Speech access.

If voice credentials are not available yet, the video still previews and renders with the checked-in fallback timing manifest; narration will simply be omitted until `video:voice` is run successfully.
