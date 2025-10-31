<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1kYQI_83DOetzxnTotgHnKW0JdA8LLJsD

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. (تمت إزالة) التكامل مع Gemini من جهة العميل لحماية مفاتيح API. إن أردت إعادة تمكينه فعّل وسيطًا خادميًا آمنًا يتعامل مع Gemini ويخزن المفتاح في متغيرات بيئة الخادم.

## Local mock build server (SSE + real build commands)

This repository includes a local mock build server to test the APK builder UI without a real CI.

- Start the mock server:

```powershell
npm run start:server
```

- The server exposes these endpoints (base: `http://localhost:4000`):
   - `POST /api/v1/build/create` — accept `multipart/form-data` with field `project` (file) and `config` (JSON string). Returns `{ buildId }`.
   - `GET /api/v1/build/events/:id` — Server-Sent Events (SSE) stream for logs and progress. Events: `progress`, `log`, `completed`.
   - `GET /api/v1/build/status/:id` — polling endpoint returning `{ status, build }`.
   - `GET /api/v1/build/download/:id` — download APK when complete.

- To run a real build command (local testing): include `buildCommand` in the `config` you send to `/build/create` (for example: `"buildCommand": "./build.sh"` or `"buildCommand": "./gradlew assembleDebug"`). The mock server will spawn that command in a temporary working directory, stream stdout/stderr over SSE, and on exit create a mock APK artifact to download.

WARNING: Running arbitrary commands from incoming requests is potentially dangerous. Only use `buildCommand` for local development with trusted inputs.

## Deploying to Heroku (direct builds on dyno)

If you want the Heroku app to execute builds directly on the dyno (not recommended for production), follow these steps. Note that the dyno must contain the Android build toolchain (Android SDK/NDK, Java, Gradle). The easiest way is to deploy a Docker container that includes these tools.

1. Build a container image (example Dockerfile included in the repo). From the project root run:

```powershell
docker build -t my-android-builder .
```

2. Create or target your Heroku app (you already created `fgfgd`), then push the container to Heroku using the container registry:

```powershell
heroku container:login
heroku container:push web -a your-heroku-app-name
heroku container:release web -a your-heroku-app-name
```

3. Set required config vars in Heroku (Settings -> Config Vars):
   - `ALLOW_REMOTE_BUILDS=true` (allows the server to execute `buildCommand` from incoming requests)
   - (Optional) `BUILD_COMMAND_WHITELIST=gradlew,./gradlew,./build.sh` to only allow whitelisted prefixes

4. (Optional but recommended) For safety, use a worker dyno or queue the build jobs; Heroku dynos are ephemeral and build workload may exceed request time limits. The current server accepts a build request and returns a `buildId` immediately, then runs the build in the background; SSE is used to stream logs to clients.

Security note: Executing arbitrary build commands on a dyno is risky. Prefer the GitHub Actions approach (CI-based builds) for production. If you still want direct dyno builds, always use `BUILD_COMMAND_WHITELIST` and protect the build endpoints (authentication). Add Heroku app authentication or API token checks in `server/index.cjs` before accepting build submissions.
3. Run the app:
   `npm run dev`
