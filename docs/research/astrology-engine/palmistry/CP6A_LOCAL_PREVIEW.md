# Run the CP6A Palmistry preview locally

The preview uses the existing disposable local PostgreSQL stack. Its launcher fixes the database endpoint to `127.0.0.1:5544` and clears external provider credentials. Follow the dependency setup in [Local Testing](../../../LOCAL_TESTING.md) before starting the servers. Use ordinary local authentication with the synthetic accounts created by setup.

1. From `backend/` in a dedicated PowerShell terminal, start PostgreSQL. The command uses a Palmistry-specific data folder outside Git.

   ```powershell
   $env:MYBHAGYA_LOCAL_DB_DIR = Join-Path $env:TEMP 'mybhagya-palmistry-preview'
   npm run local:db
   ```

2. From `backend/` in a second terminal, seed the local test accounts and start the API.

   ```powershell
   npm run local:setup
   $env:PALMISTRY_LOCAL_PREVIEW = '1'
   npm run local:backend
   ```

   The launcher supplies `NODE_ENV=development`, the local `DATABASE_URL`, the local JWT/OTP keys and `PORT=5001`. The preview API accepts only a loopback peer and applies the existing feature setting, authentication, validation and usage limit. If the feature was previously switched off in your **local** test database, use the local main admin account to enable the existing Palm Reading feature setting. A fresh local database leaves this setting at its default.

3. From `backend/` in a third terminal, start Vite.

   ```powershell
   $env:VITE_PALMISTRY_LOCAL_PREVIEW = '1'
   npm run local:frontend
   ```

   The launcher supplies `VITE_API_URL=http://localhost:5001/api`. The page requires Vite development mode and loopback hosts for both the browser and API. Open [localhost Palmistry](http://localhost:8082/palm-reading). Sign in as `local.user@example.com` with the temporary password printed by local setup. The first hand detection loads the existing MediaPipe browser runtime and standard hand-landmark model from their CDN URLs. Palm photos stay on the device.

4. Upload a consented JPG, PNG or WebP photo of one open palm, or capture one with the camera. Keep the hand and wrist inside the frame and use even lighting. Check the preview and confirm the visible side, photographed hand, mirror status and dominant hand. Follow each visible crease using drag or points. Undo or reset wrong traces, confirm at least one trace, and mark any unclear lines as unsure or not visible. If you cannot see a crease clearly, leave it without a trace.

5. Select **Generate standard report** and inspect the photo overlay, measured characteristics, interpretations, references and limitations. In browser DevTools, the request is `POST http://localhost:5001/api/palm-reading/standard-report`. The request body has `observation` only. A successful response has `data.generatedBy = "deterministic-rule-engine"` and `data.usedLLM = false`. To correct a line, select **Edit traces**. Use **Retake photo** to discard the current session.

6. Stop the servers with Ctrl+C. Remove the preview opt-ins from the two shells to disable access on restart.

   ```powershell
   Remove-Item Env:PALMISTRY_LOCAL_PREVIEW -ErrorAction SilentlyContinue
   Remove-Item Env:VITE_PALMISTRY_LOCAL_PREVIEW -ErrorAction SilentlyContinue
   ```

The photographed side is confirmed by the user and cross-checked against landmark orientation and the supplied mirror setting. MediaPipe detects hand landmarks. The current preview uses explicit user tracing for line geometry. Trace thresholds are provisional and normalized to the photograph, so the report includes no physical dimensions, line-depth measurements or 3D mount prominence.
