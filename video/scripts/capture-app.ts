import { createReadStream } from "node:fs";
import { copyFile, mkdir, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { WebSocketServer, type WebSocket } from "ws";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VIDEO_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(VIDEO_ROOT, "..");
const FRONTEND_DIST = path.join(REPO_ROOT, "frontend", "dist");
const CAPTURE_DIR = path.join(VIDEO_ROOT, "public", "captures");
const CALL_AUDIO_DIR = path.join(VIDEO_ROOT, "public", "audio", "calls");
const FRONTEND_HOST = "127.0.0.1";

const mimeTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const statsPayload = {
  today: { leads: 24, calls_made: 19, qualified: 11, bookings: 5, conversion_rate: 0.58 },
  this_week: { leads: 81, calls_made: 66, qualified: 31, bookings: 14, conversion_rate: 0.38 },
  this_month: { leads: 214, calls_made: 186, qualified: 91, bookings: 37, conversion_rate: 0.43 },
  all_time: { leads: 914, calls_made: 852, qualified: 382, bookings: 160, conversion_rate: 0.42 },
};

const volumePayload = [
  { date: "Mar 01", calls: 9, qualified: 4 },
  { date: "Mar 02", calls: 12, qualified: 6 },
  { date: "Mar 03", calls: 11, qualified: 5 },
  { date: "Mar 04", calls: 15, qualified: 9 },
  { date: "Mar 05", calls: 18, qualified: 10 },
  { date: "Mar 06", calls: 17, qualified: 8 },
  { date: "Mar 07", calls: 19, qualified: 11 },
];

const leadsPayload = [
  {
    id: "lead-ahmed-001",
    name: "Ahmed Khan",
    email: "ahmed@acmepk.com",
    phone: "+923001234567",
    company: "Acme Pakistan",
    interest: "Enterprise AI calling",
    source: "website_contact_form",
    message: "We need faster lead response for our inside sales team.",
    status: "booked",
    created_at: "2026-03-07T10:00:00Z",
    updated_at: "2026-03-07T10:06:00Z",
    lead_score: 88,
  },
  {
    id: "lead-sara-002",
    name: "Sara Wilson",
    email: "sara@northpoint.io",
    phone: "+14155550123",
    company: "Northpoint",
    interest: "Inbound AI receptionist",
    source: "paid_campaign",
    message: "We want an AI front desk for inbound calls.",
    status: "qualified",
    created_at: "2026-03-07T11:00:00Z",
    updated_at: "2026-03-07T11:08:00Z",
    lead_score: 82,
  },
  {
    id: "lead-umar-003",
    name: "Umar Farooq",
    email: "umar@velocity.pk",
    phone: "+923331112233",
    company: "Velocity PK",
    interest: "Sales automation demo",
    source: "website_contact_form",
    message: "Can your AI qualify leads before a rep picks them up?",
    status: "calling",
    created_at: "2026-03-07T11:15:00Z",
    updated_at: "2026-03-07T11:16:00Z",
    lead_score: 74,
  },
];

const callsPayload = [
  {
    id: "call-ahmed-001",
    lead_id: "lead-ahmed-001",
    status: "completed",
    started_at: "2026-03-07T10:01:00Z",
    ended_at: "2026-03-07T10:07:00Z",
    created_at: "2026-03-07T10:01:00Z",
    duration_seconds: 362,
    transcript: [
      { speaker: "agent", text: "Hi Ahmed, this is Lea from LeadCall.", timestamp: "2026-03-07T10:01:05Z" },
      { speaker: "lead", text: "We need faster response when a new lead comes in.", timestamp: "2026-03-07T10:01:12Z" },
    ],
    lead_score: 88,
    score_reasoning: "Budget approved, immediate timeline, and clear operator need.",
    sentiment: "positive",
    booking_made: true,
    qualification_data: {
      budget_confirmed: true,
      timeline: "within_month",
      decision_maker: true,
      interest_level: "high",
    },
  },
  {
    id: "call-umar-003",
    lead_id: "lead-umar-003",
    status: "in_progress",
    started_at: "2026-03-07T11:16:00Z",
    created_at: "2026-03-07T11:16:00Z",
    duration_seconds: 94,
    transcript: [
      { speaker: "agent", text: "Hi Umar, this is Lea from LeadCall.", timestamp: "2026-03-07T11:16:05Z" },
      { speaker: "lead", text: "I can talk for a minute. We need speed on our inbound queue.", timestamp: "2026-03-07T11:16:12Z" },
    ],
    lead_score: 74,
    score_reasoning: "Mid-call, but early signals show budget and urgency.",
    sentiment: "positive",
    booking_made: false,
    qualification_data: {
      budget_confirmed: true,
      timeline: "within_month",
      decision_maker: true,
      interest_level: "medium",
    },
  },
];

const createToneChunk = () => {
  const sampleRate = 24000;
  const seconds = 0.5;
  const frames = Math.floor(sampleRate * seconds);
  const buffer = Buffer.alloc(frames * 2);

  for (let index = 0; index < frames; index += 1) {
    const sample = Math.sin((Math.PI * 2 * 330 * index) / sampleRate) * 0.14;
    buffer.writeInt16LE(Math.round(sample * 32767), index * 2);
  }

  return buffer.toString("base64");
};

const startFrontendServer = async () => {
  await stat(path.join(FRONTEND_DIST, "index.html"));

  const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url || "/", `http://${FRONTEND_HOST}`);
    const requestedPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
    const assetPath = path.join(FRONTEND_DIST, requestedPath);

    try {
      const assetStats = await stat(assetPath);
      if (assetStats.isFile()) {
        response.setHeader(
          "Content-Type",
          mimeTypes[path.extname(assetPath)] || "application/octet-stream"
        );
        createReadStream(assetPath).pipe(response);
        return;
      }
    } catch {
      // Fall back to index.html for SPA routes.
    }

    response.setHeader("Content-Type", "text/html; charset=utf-8");
    createReadStream(path.join(FRONTEND_DIST, "index.html")).pipe(response);
  });

  await new Promise<void>((resolve) => server.listen(0, FRONTEND_HOST, resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to resolve the frontend capture server address.");
  }
  return {
    server,
    baseUrl: `http://${FRONTEND_HOST}:${address.port}`,
  };
};

const startMockWsServer = async () => {
  const toneChunk = createToneChunk();
  const wsServer = new WebSocketServer({ port: 0, host: FRONTEND_HOST });

  wsServer.on("connection", (socket: WebSocket) => {
    socket.on("message", (message) => {
      const payload = JSON.parse(message.toString()) as { type: string; mode?: string };
      if (payload.type !== "audio_start") {
        return;
      }

      const steps =
        payload.mode === "inbound_demo"
          ? [
              { delay: 300, data: { type: "call_status", status: "in_progress" } },
              { delay: 650, data: { type: "agent_audio", data: toneChunk } },
              { delay: 820, data: { type: "transcript_update", speaker: "agent", text: "Hello, this is Lea from Acme Corp. Who am I speaking with today?" } },
              { delay: 1650, data: { type: "transcript_update", speaker: "lead", text: "Hi, my name is Ahmed Khan." } },
              { delay: 2400, data: { type: "agent_audio", data: toneChunk } },
              { delay: 2620, data: { type: "transcript_update", speaker: "agent", text: "Great to meet you, Ahmed. What kind of AI calling workflow are you looking for?" } },
            ]
          : [
              { delay: 260, data: { type: "call_status", status: "in_progress" } },
              { delay: 620, data: { type: "agent_audio", data: Buffer.from("mock-audio").toString("base64") } },
              { delay: 820, data: { type: "transcript_update", speaker: "agent", text: "Hi Ahmed, this is Lea from LeadCall. You recently asked about AI calling for your sales team." } },
              { delay: 1500, data: { type: "transcript_update", speaker: "lead", text: "Yes, we need faster response when a new lead comes in." } },
              { delay: 2100, data: { type: "agent_turn_complete" } },
              { delay: 2480, data: { type: "agent_audio", data: Buffer.from("mock-audio").toString("base64") } },
              { delay: 2700, data: { type: "transcript_update", speaker: "agent", text: "Perfect. How soon are you looking to launch, and how large is your team?" } },
              { delay: 3460, data: { type: "transcript_update", speaker: "lead", text: "We want a pilot this month for eight reps and we already have budget." } },
            ];

      steps.forEach((step) => {
        setTimeout(() => {
          if (socket.readyState === socket.OPEN) {
            socket.send(JSON.stringify(step.data));
          }
        }, step.delay);
      });
    });
  });

  await new Promise<void>((resolve) => wsServer.on("listening", () => resolve()));
  const address = wsServer.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to resolve the mock WebSocket address.");
  }
  return {
    wsServer,
    mockWsUrl: `ws://${FRONTEND_HOST}:${address.port}`,
  };
};

const seedRuntimeMocks = async (context: BrowserContext, mockWsUrl: string) => {
  await context.addInitScript(
    ({ settings, stats, volume, leads, calls, mockWsUrl }) => {
      window.localStorage.setItem(
        "leadcall.settings",
        JSON.stringify({
          businessName: "Acme Corp",
          agentVoice: "Aoede via Gemini Live",
        })
      );

      const buildJsonResponse = (payload: unknown, status = 200) =>
        Promise.resolve(
          new Response(JSON.stringify(payload), {
            status,
            headers: { "Content-Type": "application/json" },
          })
        );

      const originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof Request
              ? input.url
              : String(input);
        const requestPath = (() => {
          try {
            return new URL(url).pathname;
          } catch {
            return url;
          }
        })();

        if (!url.includes(":8000")) {
          return originalFetch(input, init);
        }

        if (requestPath === "/api/settings") {
          return buildJsonResponse(settings);
        }
        if (requestPath === "/api/dashboard/stats") {
          return buildJsonResponse(stats);
        }
        if (requestPath === "/api/dashboard/call-volume") {
          return buildJsonResponse(volume);
        }
        if (requestPath === "/api/leads" && (!init?.method || init.method === "GET")) {
          return buildJsonResponse({ leads, total: leads.length, page: 1, pages: 1 });
        }
        if (requestPath === "/api/leads" && init?.method === "POST") {
          return buildJsonResponse(
            {
              id: "lead-capture-001",
              status: "new",
              task_enqueued: true,
              call_scheduled_in_seconds: 60,
              message: "Lead created. Call will be initiated in 60 seconds.",
            },
            201
          );
        }
        if (requestPath.startsWith("/api/leads/")) {
          return buildJsonResponse({ ...leads[0], calls });
        }
        if (requestPath === "/api/calls") {
          return buildJsonResponse({ calls });
        }
        if (requestPath.startsWith("/api/calls/initiate/")) {
          return buildJsonResponse({ call_id: "call-capture-001", status: "initiated" });
        }
        if (requestPath.endsWith("/end")) {
          return buildJsonResponse({
            status: "completed",
            score: 88,
            reasoning: "Budget confirmed, urgency is clear, and the buyer wants a pilot this month.",
            follow_up_notes: "Book the team demo and send pricing after the intro call.",
          });
        }
        if (requestPath === "/api/demo/inbound-call") {
          return buildJsonResponse({ call_id: "call-inbound-demo-001", status: "initiated" });
        }
        if (requestPath === "/api/demo/inbound-call/extract") {
          return buildJsonResponse({
            name: "Ahmed Khan",
            phone: "+923001234567",
            email: "ahmed@acmepk.com",
            company: "Acme Pakistan",
            interest: "Inbound AI receptionist",
            need_summary: "Needs an AI front desk that captures every inbound lead.",
            qualification_score: 90,
            follow_up_notes: "Share inbound workflow examples.",
          });
        }
        if (requestPath.includes("/api/demo/inbound-call/") && requestPath.endsWith("/complete")) {
          return buildJsonResponse({
            status: "completed",
            score: 90,
            reasoning: "The inbound caller shared a clear need, contact details, and near-term intent.",
            follow_up_notes: "Schedule a follow-up slot for next Tuesday.",
            lead_capture: {
              name: "Ahmed Khan",
              phone: "+923001234567",
              email: "ahmed@acmepk.com",
              company: "Acme Pakistan",
              interest: "Inbound AI receptionist",
              need_summary: "Needs an AI front desk that captures every inbound lead.",
              qualification_score: 90,
              follow_up_notes: "Share inbound workflow examples.",
            },
            lead: { id: "lead-inbound-demo-001" },
          });
        }

        return buildJsonResponse({ detail: `${requestPath} not mocked` }, 404);
      };

      const NativeWebSocket = window.WebSocket;
      window.WebSocket = class extends NativeWebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          const nextUrl =
            typeof url === "string" && url.includes(":8000") ? url.replace(/ws:\/\/[^/]+/, mockWsUrl) : url;
          super(nextUrl, protocols);
        }
      };
    },
    {
      settings: { business_name: "Acme Corp", agent_voice: "Aoede" },
      stats: statsPayload,
      volume: volumePayload,
      leads: leadsPayload,
      calls: callsPayload,
      mockWsUrl,
    }
  );
};

const createContext = async (
  browser: Browser,
  mockWsUrl: string,
  recordVideo = false
) => {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    permissions: ["microphone"],
    recordVideo: recordVideo
      ? { dir: path.join(VIDEO_ROOT, ".capture-video"), size: { width: 1600, height: 900 } }
      : undefined,
  });
  await seedRuntimeMocks(context, mockWsUrl);
  return context;
};

const gotoRoute = async (page: Page, baseUrl: string, route: string) => {
  await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
};

const captureStill = async (
  browser: Browser,
  mockWsUrl: string,
  fileName: string,
  scenario: (page: Page) => Promise<void>
) => {
  const context = await createContext(browser, mockWsUrl);
  const page = await context.newPage();
  await scenario(page);
  await page.screenshot({ path: path.join(CAPTURE_DIR, fileName) });
  await context.close();
};

const captureVideo = async (
  browser: Browser,
  mockWsUrl: string,
  fileName: string,
  scenario: (page: Page) => Promise<void>
) => {
  const context = await createContext(browser, mockWsUrl, true);
  const page = await context.newPage();
  await scenario(page);
  await page.waitForTimeout(1200);
  const video = page.video();
  await context.close();
  if (!video) {
    throw new Error(`Video recording missing for ${fileName}`);
  }
  await video.saveAs(path.join(CAPTURE_DIR, fileName));
};

const prepareAssets = async () => {
  await mkdir(CAPTURE_DIR, { recursive: true });
  await mkdir(CALL_AUDIO_DIR, { recursive: true });
  await mkdir(path.join(VIDEO_ROOT, ".capture-video"), { recursive: true });

  await copyFile(
    path.join(REPO_ROOT, "logs", "playwright-inbound-demo.png"),
    path.join(CAPTURE_DIR, "demo-inbound-fallback.png")
  );
  await copyFile(
    path.join(REPO_ROOT, "frontend", "tmp_inbound_browser.wav"),
    path.join(CALL_AUDIO_DIR, "tmp_inbound_browser.wav")
  );
  await copyFile(
    path.join(REPO_ROOT, "frontend", "tmp_inbound_call.wav"),
    path.join(CALL_AUDIO_DIR, "tmp_inbound_call.wav")
  );
  await copyFile(
    path.join(REPO_ROOT, "frontend", "tmp_inbound_voice.wav"),
    path.join(CALL_AUDIO_DIR, "tmp_inbound_voice.wav")
  );
};

const main = async () => {
  await prepareAssets();
  const { server: frontendServer, baseUrl } = await startFrontendServer();
  const { wsServer, mockWsUrl } = await startMockWsServer();
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  });

  try {
    console.log("Capturing dashboard still...");
    await captureStill(browser, mockWsUrl, "dashboard-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/dashboard");
      await page.getByText("Leads Today").waitFor();
    });

    console.log("Capturing calls still...");
    await captureStill(browser, mockWsUrl, "calls-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/calls");
      await page.getByText("Call history").waitFor();
    });

    console.log("Capturing leads still...");
    await captureStill(browser, mockWsUrl, "leads-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/leads");
      await page.getByText("View").first().waitFor();
    });

    console.log("Capturing settings still...");
    await captureStill(browser, mockWsUrl, "settings-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/settings");
      await page.getByText("Save Settings").waitFor();
    });

    console.log("Capturing demo outbound still...");
    await captureStill(browser, mockWsUrl, "demo-outbound-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/demo");
      await page.getByText("Submit & Trigger AI Call").waitFor();
    });

    console.log("Capturing demo inbound still...");
    await captureStill(browser, mockWsUrl, "demo-inbound-still.png", async (page) => {
      await gotoRoute(page, baseUrl, "/demo");
      await page.getByRole("button", { name: /Inbound Customer/i }).click();
      await page.waitForTimeout(300);
      await page.getByRole("button", { name: /Simulate Incoming Call/i }).click();
      await page.waitForTimeout(600);
    });

    console.log("Capturing dashboard video...");
    await captureVideo(browser, mockWsUrl, "dashboard-tour.webm", async (page) => {
      await gotoRoute(page, baseUrl, "/dashboard");
      await page.waitForTimeout(500);
      await page.mouse.move(520, 260);
      await page.waitForTimeout(500);
      await page.mouse.move(1240, 340);
      await page.waitForTimeout(1400);
    });

    console.log("Capturing settings video...");
    await captureVideo(browser, mockWsUrl, "settings-focus.webm", async (page) => {
      await gotoRoute(page, baseUrl, "/settings");
      await page.locator("input").first().fill("Nova Ventures");
      await page.waitForTimeout(500);
      await page.locator("select").selectOption({ label: "Fenrir via Gemini Live" });
      await page.waitForTimeout(1600);
    });

    console.log("Capturing inbound demo video...");
    await captureVideo(browser, mockWsUrl, "demo-inbound.webm", async (page) => {
      await gotoRoute(page, baseUrl, "/demo");
      await page.getByRole("button", { name: /Inbound Customer/i }).click();
      await page.waitForTimeout(300);
      await page.getByRole("button", { name: /Simulate Incoming Call/i }).click();
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: /Accept Call/i }).click();
      await page.waitForTimeout(4200);
    });

    console.log("Capturing outbound demo video...");
    await captureVideo(browser, mockWsUrl, "demo-outbound.webm", async (page) => {
      await gotoRoute(page, baseUrl, "/demo");
      await page.locator('input[placeholder="Enter name"]').fill("Ahmed Khan");
      await page.locator('input[placeholder="Enter company"]').fill("Acme Pakistan");
      await page.locator('input[placeholder="Enter interest"]').fill("Enterprise AI calling");
      await page.locator("textarea").fill("We need an AI voice agent that qualifies every fresh lead.");
      await page.getByRole("button", { name: /Submit & Trigger AI Call/i }).click();
      await page.getByRole("button", { name: "Call now" }).waitFor();
      await page.getByRole("button", { name: "Call now" }).click();
      await page.waitForTimeout(7000);
    });

    console.log("Capture assets created in video/public/captures");
  } finally {
    await browser.close();
    wsServer.close();
    await new Promise<void>((resolve, reject) =>
      frontendServer.close((error) => (error ? reject(error) : resolve()))
    );
  }
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
