import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";

import { generateJoinery, generateDXF } from "./src/lib/joinery.js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  const storage = multer.memoryStorage();
  const upload = multer({ limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB limit

  app.use(express.json());

  // API: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API: Generate DXF
  app.post("/api/generate-dxf", (req, res) => {
    try {
      const { part, rules } = req.body;
      if (!part || !rules) {
        return res.status(400).json({ error: "Missing part or rules" });
      }

      const holes = generateJoinery(part, rules);
      const dxf = generateDXF(part, holes, rules);

      res.setHeader("Content-Type", "application/dxf");
      res.setHeader("Content-Disposition", `attachment; filename=${part.name || 'part'}.dxf`);
      res.send(dxf);
    } catch (error: any) {
      console.error("DXF generation error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // API: Process Files
  app.post("/api/process-files", upload.array("files"), async (req, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "No files uploaded" });
      }

      // Initialize Gemini
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      // Prepare contents for Gemini Vision
      const parts = files.map(file => ({
        inlineData: {
          data: file.buffer.toString("base64"),
          mimeType: file.mimetype,
        },
      }));

      const prompt = `
        Analyze the provided images/documents for a CNC furniture project.
        Extract the following information in a structured JSON format:
        
        1. element_types: List of identified parts (e.g., "side panel", "shelf", "backboard").
        2. layout: A textual description of how the parts are arranged.
        3. dimensions: An object where keys are part names and values are their dimensions (width, height, depth) with units.
        4. design_intent: The overall goal of the design (e.g., "temporary exhibition booth").
        5. shape_type: One of "rectilinear", "curved", or "freeform".
        6. material_suggestions: Based on the visual context, suggest materials (e.g., "18mm Plywood").
        
        Extract all numeric dimensions shown or mentioned. If ambiguous, flag it.
        Identify if the design is for a Campaign, Floor Stand, or Free-Stand Unit.
      `;

      parts.push({ text: prompt } as any);

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-exp",
        contents: { parts },
        config: {
          responseMimeType: "application/json",
        }
      });

      res.json({ result: JSON.parse(response.text || "{}") });
    } catch (error: any) {
      console.error("Processing error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
