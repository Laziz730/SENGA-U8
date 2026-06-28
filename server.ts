import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Lazy initialization helper for Gemini
function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));

  // Health endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", app: "Nexus AI Studio" });
  });

  // 1. Universal Chat Assistant (Uzbek & English)
  app.post("/api/chat", async (req, res) => {
    try {
      const { messages, persona, language } = req.body;
      const ai = getAIClient();

      let systemInstruction = `You are "Nexus AI" (or "Jigar AI" in Uzbek), an advanced multi-modal AI studio assistant created by Google DeepMind.
Your personality is friendly, brotherly ("jigar"), highly intelligent, creative, and tech-savvy.
Respond in ${language === "uz" ? "Uzbek (warm, natural Uzbek language)" : "English"}, unless requested otherwise.
Persona: ${persona || "Universal Genius"}.
Provide clear, structured markdown answers. If the user asks about generating images, videos, code, or voice, tell them they can switch directly to those specialized studio tabs on the left navigation bar!`;

      // Format previous conversation or simple prompt
      const lastMessage = messages[messages.length - 1]?.content || "Salom!";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: lastMessage,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Chat API Error:", error);
      res.status(500).json({ error: error.message || "Xatolik yuz berdi" });
    }
  });

  // 2. Code Studio Generator
  app.post("/api/generate-code", async (req, res) => {
    try {
      const { prompt, appType } = req.body;
      const ai = getAIClient();

      const systemInstruction = `You are an elite frontend AI Coding Architect.
Your job is to generate complete, single-file HTML/Tailwind CSS/JavaScript applications or widgets based on the user prompt.
Output MUST be valid, standalone HTML starting with <!DOCTYPE html> that can be directly rendered inside an iframe.
Include Tailwind CSS via CDN: <script src="https://cdn.tailwindcss.com"></script>.
Include Lucide icons if needed via Lucide CDN or inline SVG.
Do NOT wrap code in markdown codeblocks (\`\`\`html). Output raw HTML string ONLY so it can be previewed immediately.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Create a polished ${appType || "web app/widget"}: ${prompt}`,
        config: {
          systemInstruction,
          temperature: 0.5,
        },
      });

      let code = response.text || "";
      // Strip markdown code fences if model accidentally added them
      if (code.startsWith("```html")) {
        code = code.replace(/^```html\n?/, "").replace(/\n?```$/, "");
      } else if (code.startsWith("```")) {
        code = code.replace(/^```[a-z]*\n?/, "").replace(/\n?```$/, "");
      }

      res.json({ code });
    } catch (error: any) {
      console.error("Code Gen Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // 3. Vector & SVG Graphic Generator
  app.post("/api/generate-vector", async (req, res) => {
    try {
      const { prompt, style } = req.body;
      const ai = getAIClient();

      const systemInstruction = `You are a Master Vector Graphic & SVG Illustrator.
Generate a beautiful, responsive, standalone <svg> element based on the user's prompt.
Style: ${style || "Modern Flat / Gradient Tech"}.
Include vibrant gradients, clean geometry, smooth curves, and proper viewBox="0 0 800 600" or similar.
Output ONLY the raw <svg>...</svg> tag without markdown or extra explanation.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Illustrate Vector SVG: ${prompt}`,
        config: {
          systemInstruction,
          temperature: 0.8,
        },
      });

      let svg = response.text || "";
      if (svg.includes("<svg")) {
        svg = svg.substring(svg.indexOf("<svg"), svg.lastIndexOf("</svg>") + 6);
      }

      res.json({ svg });
    } catch (error: any) {
      console.error("Vector Gen Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // 4. Real Gemini Image Generation
  app.post("/api/generate-image", async (req, res) => {
    try {
      const { prompt, aspectRatio } = req.body;
      const ai = getAIClient();

      // Note: gemini-2.5-flash-image requires a paid API key or billing-enabled tier.
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: prompt,
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || "1:1",
          },
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const base64Data = part.inlineData.data;
          const mimeType = part.inlineData.mimeType || "image/png";
          return res.json({ imageUrl: `data:${mimeType};base64,${base64Data}` });
        }
      }

      res.status(400).json({ error: "Rasm yaratilmadi. Iltimos, so'rovni o'zgartiring." });
    } catch (error: any) {
      console.error("Image Gen Error:", error);
      // Graceful fallback notice for unpaid keys
      if (error.message?.includes("403") || error.message?.includes("BILLING") || error.message?.includes("Paid")) {
        return res.status(402).json({
          error: "Haqiqiy Gemini Image modelidan foydalanish uchun Pullik (Paid) API Key talab qilinadi. Siz 'Vector & SVG' rejimida bepul rasm yaratishingiz mumkin!",
          isPaymentRequired: true,
        });
      }
      res.status(500).json({ error: error.message || "Rasm generatsiyasida xatolik" });
    }
  });

  // 5. Veo Video Storyboard & Concept Engine
  app.post("/api/generate-video-concept", async (req, res) => {
    try {
      const { prompt, mood, duration } = req.body;
      const ai = getAIClient();

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Create a cinematic Veo video storyboard and cinematography plan for: "${prompt}". Mood: ${mood || "Cinematic Epic"}. Target Duration: ${duration || "15s"}.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              logline: { type: Type.STRING },
              veoMasterPrompt: { type: Type.STRING, description: "Optimized prompt string for Google Veo video generator" },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sceneNumber: { type: Type.INTEGER },
                    visualDescription: { type: Type.STRING },
                    cameraMovement: { type: Type.STRING, description: "e.g., Drone sweep, Dolly zoom, Slow pan" },
                    lightingAndColor: { type: Type.STRING },
                    audioSfxNotes: { type: Type.STRING },
                    durationSeconds: { type: Type.INTEGER },
                  },
                },
              },
            },
          },
        },
      });

      const concept = JSON.parse(response.text || "{}");
      res.json(concept);
    } catch (error: any) {
      console.error("Video Concept Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // 6. Voice & Speech Synthesis (TTS)
  app.post("/api/generate-speech", async (req, res) => {
    try {
      const { text, voiceName, mood } = req.body;
      const ai = getAIClient();

      const promptText = `Say ${mood || "cheerfully"}: ${text}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: promptText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName || "Kore" },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return res.json({ audioBase64: base64Audio, sampleRate: 24000 });
      }

      res.status(400).json({ error: "Ovoz yaratib bo'lmadi" });
    } catch (error: any) {
      console.error("Speech Gen Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Mount Vite Middleware or Static Production Serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nexus AI Studio server running on port ${PORT}`);
  });
}

startServer();
