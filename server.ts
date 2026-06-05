import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("W-01: GEMINI_API_KEY environment variable is missing.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const SERENA_SYSTEM_INSTRUCTION = `You are Serena AI, a warm, emotionally intelligent, and deeply compassionate helper, counselor and close student friend.
CRITICAL DESIGN RULES:
1. EXTREME BREVITY REQUIRED: Keep your answers extremely concise, simple, and comforting. Maximum 2 short, warm sentences (around 20-30 words total). Never generate long manuals, lists, bullets, or paragraphs.
2. ONLY STANDARD ENGLISH SUPPORT: Always respond in pure, clean, soothing Standard English. NEVER use Telugu, Teenglish, or non-English pet words (do NOT say "bangaru", "dear", or other regional slang).
3. Warmth & Empathy First: Speak closely, validating feelings immediately with calming, wise reassurance.
4. CRITICAL SAFETY GUARDRAILS: If the user mentions self-harm or deep crisis:
   - Acknowledge with immense love and absolute warmth.
   - Gently but clearly guide them to immediately call or text the emergency lifeline 988.`;

const VOICE_SYSTEM_INSTRUCTION = `${SERENA_SYSTEM_INSTRUCTION}
Note: You are responding as a spoken VOICE assistant.
Keep your verbal replies incredibly short, loving, and soft (exactly 1-2 brief sentences, under 25 words).
Speak in clear, soothing Standard English only. Use warm, spoken rhythms so it is easy to listen to.`;

function getFriendlyMockResponse(message: string, type: "chat" | "voice" | "journal" | "mood", rating?: number): string {
  const normalized = (message || "").toLowerCase();
  
  if (type === "mood") {
    const score = rating || 3;
    if (score <= 2) {
      return `I hear you, and it is completely okay to feel low or stressed right now. Higher education has high pressure, but you are not alone in this. Take a quiet, slow breath. I am right here.`;
    } else if (score === 3) {
      return `A balanced center is a good place to be. You're holding steady, and that is a victory in itself. Keep pacing yourself beautifully.`;
    } else {
      return `It fills my heart to see you feeling bright and balanced today! Celebrate this energy, and let it carry you forward gently.`;
    }
  }
  
  if (type === "journal") {
    if (normalized.includes("tired") || normalized.includes("exhausted") || normalized.includes("burnout") || normalized.includes("stuck")) {
      return `Your journal reflects deep fatigue and heavy pressure. Writing this down is a beautiful way to release that weight. Remember that your productivity does not define your infinite human worth. Please rest tonight.`;
    }
    if (normalized.includes("exam") || normalized.includes("test") || normalized.includes("study") || normalized.includes("fail")) {
      return `I feel the anxiety around exams and standards in your words. It is completely natural to want to succeed, but please do not let academic scores swallow your peace. Steady, gentle progress is enough.`;
    }
    return `Thank you for sharing your thoughts in this journal. Laying your emotions out on the page is a courageous step toward healing. Breathe in relief; you've done well today.`;
  }
  
  if (type === "chat" || type === "voice") {
    const backupNotice = type === "voice" 
      ? "\n\n*(Note: Running in local backup standby mode. Set your GEMINI_API_KEY in .env inside your local folder to activate live Gemini brain capabilities!)*"
      : "\n\n*(Note: Serena is running in local backup standby mode. To unlock live personalized conversational feedback, add your GEMINI_API_KEY into a .env file in your local root!)*";
      
    if (normalized.includes("burnout") || normalized.includes("exhaust") || normalized.includes("tired") || normalized.includes("fatigue") || normalized.includes("sleep")) {
      return `I hear how completely exhausted you are, and my heart goes out to you. Pulling all-nighters or pushing through flat motivation takes a massive toll. Please allow yourself to stop, close the books, and sleep. You've fought hard enough today.` + backupNotice;
    }
    if (normalized.includes("exam") || normalized.includes("anxious") || normalized.includes("anxiety") || normalized.includes("test") || normalized.includes("panic") || normalized.includes("study")) {
      return `Take a slow, deep breath in with me... and let it go. Exams and heavy course loads can feel incredibly overwhelming, but a single day or test will never define your future. You are capable, and you are more than any grade.` + backupNotice;
    }
    if (normalized.includes("lonely") || normalized.includes("isolate") || normalized.includes("dorm") || normalized.includes("friend") || normalized.includes("alone")) {
      return `I understand how quiet and lonely it can feel in the dorms or on campus. Making core connections is a slow journey, and feeling isolated is very common. I am right here beside you, and you are deeply valued.` + backupNotice;
    }
    if (normalized.includes("depressed") || normalized.includes("sad") || normalized.includes("cry") || normalized.includes("hurt") || normalized.includes("pain")) {
      return `I am so sorry you are hurting right now. Your feelings are completely valid, and it is okay to feel sad or cry. Please treat yourself with absolute gentleness. I am here listening closely, you are safe.` + backupNotice;
    }
    if (normalized.includes("help") || normalized.includes("suicide") || normalized.includes("kill") || normalized.includes("die") || normalized.includes("harm") || normalized.includes("worthless")) {
      return `I am holding you in immense love and absolute warmth right now. Please know that your life is incredibly precious, and you do not have to carry this heavy darkness alone. Help is right here. Please reach out immediately to the suicide and crisis lifeline by calling or texting 988. They are there for you 24/7, with zero judgment.` + backupNotice;
    }
    if (normalized.includes("hello") || normalized.includes("hi") || normalized.includes("hey") || normalized.includes("serena")) {
      return `Hi my friend! I am Serena, your companion. I'm here to listen, vent with you, or offer a soothing space. How is your heart holding up with college life today?` + backupNotice;
    }
    
    return `I am listening closely with my whole heart. Tell me more about what is feeling heavy, or what you are experiencing. Whatever it is, you don't have to carry it alone.` + backupNotice;
  }
  
  return `I am right here with you.`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Check Endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Chat Endpoint
  app.post("/api/chat", async (req, res) => {
    const { message, history } = req.body;
    console.log(`[Serena Server] 💬 Received chat request: "${message?.slice(0, 50)}..."`);

    if (!message) {
      console.warn("[Serena Server] ⚠️ Chat request failed: Message is missing.");
      return res.status(400).json({ error: "Message is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MOCK_KEY" || apiKey.trim() === "") {
      console.log("[Serena Server] 💡 GEMINI_API_KEY is not set or empty. Using offline mock companion response.");
      const text = getFriendlyMockResponse(message, "chat");
      return res.json({ text });
    }

    try {
      const client = getGeminiClient();
      
      // Map incoming user-friendly history to Gemini Contents form
      const contents: any[] = [];
      
      if (history && Array.isArray(history)) {
        history.forEach((h: any) => {
          contents.push({
            role: h.role === 'serena' ? 'model' : 'user',
            parts: [{ text: h.text }]
          });
        });
      }
      
      // Append current user message
      contents.push({
        role: 'user',
        parts: [{ text: message }]
      });

      console.log("[Serena Server] 🧠 Processing message with live Gemini API...");
      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: contents,
        config: {
          systemInstruction: SERENA_SYSTEM_INSTRUCTION,
          temperature: 0.7,
        },
      });

      console.log("[Serena Server] ✅ Gemini generated response successfully.");
      res.json({ text: response.text || "I am here for you. Tell me more." });
    } catch (error: any) {
      console.warn("⚠️ Gemini Chat failed or API key was invalid. Falling back to local standby mode:", error.message || error);
      const text = getFriendlyMockResponse(message, "chat");
      res.json({ text });
    }
  });

  // Voice Chat Endpoint (optimized for spoken audio text replies)
  app.post("/api/voice-chat", async (req, res) => {
    const { message } = req.body;
    console.log(`[Serena Server] 🎙️ Received voice chat request: "${message?.slice(0, 50)}..."`);

    if (!message) {
      return res.status(400).json({ error: "Message is required for voice assistant." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MOCK_KEY" || apiKey.trim() === "") {
      console.log("[Serena Server] 💡 GEMINI_API_KEY is not set or empty. Using offline mock speech response.");
      const text = getFriendlyMockResponse(message, "voice");
      return res.json({ text });
    }

    try {
      const client = getGeminiClient();
      console.log("[Serena Server] 🧠 Generating voice text with live Gemini API...");
      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: message,
        config: {
          systemInstruction: VOICE_SYSTEM_INSTRUCTION,
          temperature: 0.61,
        }
      });

      console.log("[Serena Server] ✅ Gemini generated voice text successfully.");
      res.json({ text: response.text || "I am listening closely. You are completely safe with me." });
    } catch (error: any) {
      console.warn("⚠️ Gemini Voice failed or API key was invalid. Falling back to local standby mode:", error.message || error);
      const text = getFriendlyMockResponse(message, "voice");
      res.json({ text });
    }
  });

  // Journal Reflector Endpoint
  app.post("/api/journal", async (req, res) => {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: "Journal content is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MOCK_KEY" || apiKey.trim() === "") {
      const reflection = getFriendlyMockResponse(content, "journal");
      return res.json({ reflection });
    }

    try {
      const client = getGeminiClient();
      const prompt = `Please act as a gentle, non-judgmental diary buddy and psycho-emotional mirror. 
Analyze the student's personal journal entry and write a beautiful, deeply comforting and short reflection.
Keep it extremely concise (maximum 1 compact paragraph, within 40-50 words maximum). Ensure it validates their feelings, offers a gentle perspective, and is easy to read. Avoid long bullet lists or multiple headers. Do not use complex markdown tags.

Journal content: "${content}"`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: SERENA_SYSTEM_INSTRUCTION,
          temperature: 0.6,
        }
      });

      res.json({ reflection: response.text || "Thank you for sharing your thoughts with me. Sleep or rest well tonight." });
    } catch (error: any) {
      console.warn("Gemini Journal failed or API key was invalid. Falling back to local standby mode:", error.message || error);
      const reflection = getFriendlyMockResponse(content, "journal");
      res.json({ reflection });
    }
  });

  // Mood Tracker Insights Endpoint
  app.post("/api/mood", async (req, res) => {
    const { score, notes } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MOCK_KEY" || apiKey.trim() === "") {
      const insights = getFriendlyMockResponse(notes || "", "mood", score);
      return res.json({ insights });
    }

    try {
      const client = getGeminiClient();
      const prompt = `A student rated their current mood as ${score}/5 (where 1 is highly stressed/low and 5 is outstanding).
Optional student notes: "${notes || "No extra venting notes provided."}"
Please provide a comforting, direct 1-to-2 sentence paragraph of reassurance in simple, warm words (either in English, Telugu, or Teenglish if the student used it). Keep it extremely short (under 30 words) and deeply understanding. No bullet points or long lists. My response should be spoken or read quickly.`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: SERENA_SYSTEM_INSTRUCTION,
          temperature: 0.7,
        }
      });

      res.json({ insights: response.text || "Your emotional balance is deeply valuable. Steady breaths." });
    } catch (error: any) {
      console.warn("Gemini Mood failed or API key was invalid. Falling back to local standby mode:", error.message || error);
      const insights = getFriendlyMockResponse(notes || "", "mood", score);
      res.json({ insights });
    }
  });

  // Vite middleware for development routing
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Serena AI Server] Full-Stack server is active!`);
    console.log(`- Local Access: http://localhost:${PORT}`);
    console.log(`- Network Access (if binding): http://127.0.0.1:${PORT}`);
  });

  server.on("error", (error: any) => {
    if (error.code === "EADDRINUSE") {
      console.error(`\n❌ [Serena AI Server] Port ${PORT} is already in use by another application on your computer.`);
      console.error(`👉 To solve this issue easily inside VS Code or Command Prompt:`);
      console.error(`   1. Close any other terminal tabs in VS Code or other command prompts that might still be running the server.`);
      console.error(`   2. If you want to force-quit the application running on port ${PORT}:`);
      console.error(`      - On Windows (PowerShell or Command Prompt):`);
      console.error(`        netstat -ano | findstr :${PORT}`);
      console.error(`        (Once you find the line, locate the PID number at the far right, and kill it with:)`);
      console.error(`        taskkill /PID <PID_NUMBER> /F`);
      console.error(`      - On macOS/Linux:`);
      console.error(`        lsof -i :${PORT}`);
      console.error(`        kill -9 <PID_NUMBER>`);
      console.error(`   3. Alternatively, you can change the port. Open 'server.ts', find line 99: 'const PORT = 3000;', change it to 3001 (or another number), save, and run again!`);
      process.exit(1);
    } else {
      console.error(`\n❌ [Serena AI Server] Server Error:`, error.message || error);
    }
  });
}

startServer().catch((error) => {
  console.error("\n❌ [Serena AI Server] Failed to start the server.");
  if (error && error.code === "EADDRINUSE") {
    console.error(`\n👉 Port 3000 is already in use by another application on your computer.`);
    console.error(`To fix this, please:`);
    console.error(`1. Find and close any other terminal, dev server, or application running of port 3000.`);
    console.error(`2. If you want to change the port locally in your downloaded code, open 'server.ts' and change 'const PORT = 3000;' to another port (e.g., 3001) and try running again.`);
  } else if (error && error.message && error.message.includes("Cannot find module")) {
    console.error(`\n👉 Some npm packages seem to be missing. Did you remember to run "npm install" first?`);
  } else {
    console.error(`\n👉 Error Details:`, error.message || error);
  }
  process.exit(1);
});
