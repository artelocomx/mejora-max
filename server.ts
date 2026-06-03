import express from "express";
import path from "path";
import multer from "multer";
import sharp from "sharp";
import fs from "fs";
import os from "os";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from 'url';

// Provide ESM fallback for __dirname just in case, while supporting CJS
const getDirname = () => {
  try {
    return __dirname;
  } catch (e) {
    return path.dirname(fileURLToPath(import.meta.url));
  }
};
const __distDir = getDirname();

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
    );
  },
});
const upload = multer({ storage });

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Simple CORS/JSON
  app.use(express.json());

  const apiRouter = express.Router();

  // Upload endpoint: saves file and returns ID
  apiRouter.post("/upload", (req, res, next) => {
    upload.single("image")(req, res, (err) => {
      if (err) {
        console.error("Upload error:", err);
        return res.status(500).json({ error: "Upload failed", details: err.message });
      }
      if (!req.file) {
        return res.status(400).json({ error: "No image provided" });
      }
      res.json({ id: req.file.filename });
    });
  });

  // Chunked upload to avoid Nginx 413 Request Entity Too Large
  apiRouter.post("/upload_chunk", express.raw({ type: "application/octet-stream", limit: "1mb" }), (req, res) => {
    try {
      const fileId = req.query.fileId as string;
      const chunkIndex = parseInt(req.query.chunkIndex as string);
      const totalChunks = parseInt(req.query.totalChunks as string);
      
      if (!fileId || isNaN(chunkIndex) || isNaN(totalChunks)) {
        return res.status(400).json({ error: "Missing parameters" });
      }
      
      const filePath = path.join(UPLOADS_DIR, fileId);
      
      // Append the chunk using synchronous or asynchronous append
      fs.appendFileSync(filePath, req.body as Buffer);
      
      if (chunkIndex === totalChunks - 1) {
        // Validation: wait... we just append chunks in order.
        return res.json({ id: fileId });
      } else {
        return res.json({ status: "chunk_received" });
      }
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  // Process and serve image
  apiRouter.get("/image/:id", async (req, res) => {
    try {
      const fileId = req.params.id;
      const filePath = path.join(UPLOADS_DIR, fileId);

      if (!fs.existsSync(filePath)) {
        return res.status(404).send("File not found");
      }

      const {
        denoise = "0",
        upscale = "1",
        softness = "0", // Oil Paint feel
        sharpen = "0",
        clarity = "100", // Will treat as contrast multiplier combo
        saturation = "100",
        preview = "false",
        format = preview === "true" ? "webp" : "webp",
      } = req.query as Record<string, string>;

      let image = sharp(filePath).rotate();
      const metadata = await image.metadata();

      const originalWidth = metadata.width || 1024;
      const isPreview = preview === "true";

      // 1. Denoise (simulates Camera Raw NR)
      const denoiseVal = parseInt(denoise);
      if (denoiseVal > 0) {
        // Use a very light blur to avoid destroying edges
        const blurSigma = (denoiseVal / 100) * 0.5;
        if (blurSigma >= 0.3) {
          image = image.blur(blurSigma);
        }
      }

      // 2. Softness (Oil Paint feel)
      const softVal = parseInt(softness);
      if (softVal > 0) {
        // Median filter creates a stylized painterly effect but is very destructive at high values.
        // Cap the median size strictly to preserve image structure.
        // During preview we limit size more strictly to improve performance
        const pSize = isPreview ? (softVal > 15 ? 3 : (softVal > 0 ? 3 : 0)) : (softVal > 15 ? 5 : (softVal > 0 ? 3 : 0));
        let size = Math.max(0, pSize);
        if (size > 0 && size % 2 === 0) size += 1; // ensure odd
        if (size > 0) {
          image = image.median(size);
        }
      }

      // 3. Contrast, Local Contrast (Clarity) & Saturation
      const satInput = parseInt(saturation) || 0;
      const vibranceInput = parseInt(req.query.vibrance as string) || 0;
      
      const totalSatLevel = satInput + (vibranceInput * 0.5);
      const satVal = Math.max(0, 1 + (totalSatLevel / 100));
      
      const clarityVal = 1 + ((parseInt(clarity) || 0) / 100);
      
      const totalContrast = Math.max(0, 1 * (1 + (clarityVal - 1) * 0.5));

      if (satVal !== 1) {
        // Simulates Vibrance / Saturation
        image = image.modulate({ saturation: satVal });
      }

      if (totalContrast !== 1) {
        image = image.linear(totalContrast, -(128 * totalContrast) + 128);
      }

      // 4. Sharpen (Simulates High Pass overlay + Camera Raw Sharpening)
      const sharpVal = parseInt(sharpen);
      if (sharpVal > 0) {
        const sigma = 0.5 + (sharpVal / 100) * 3; // Equivalent to high pass radius
        const flat = 1 + (sharpVal / 100) * 2;
        const jagged = 2 + (sharpVal / 100) * 4;
        image = image.sharpen({ sigma, m1: flat, m2: jagged });
      }

      // 5. Upscale / Resize
      let sUpscale = parseInt(upscale);
      if (isPreview) {
        if (originalWidth > 1200) {
           image = image.resize({ width: 1200, withoutEnlargement: true, fastShrinkOnLoad: true });
        }
      } else if (!isPreview && sUpscale > 1 && metadata.width) {
        image = image.resize({ width: Math.round(originalWidth * sUpscale) });
      }

      // Output formatting
      const finalFormat = (['png', 'jpeg', 'webp'].includes(format) ? format : 'webp') as 'png' | 'jpeg' | 'webp';
      
      let processedBuffer;
      if (finalFormat === 'png') processedBuffer = await image.png().toBuffer();
      else if (finalFormat === 'jpeg') processedBuffer = await image.jpeg({ quality: 90 }).toBuffer();
      else processedBuffer = await image.webp({ quality: 90 }).toBuffer();

      res.set("Content-Type", `image/${finalFormat}`);
      res.set("Cache-Control", "public, max-age=31536000"); // Cache aggressively by URL
      
      if (req.query.download === "true") {
        res.set("Content-Disposition", `attachment; filename="PrintFix_${fileId}.${finalFormat}"`);
      }
      
      res.send(processedBuffer);
    } catch (error) {
       console.error("Image processing error:", error);
       res.status(500).send("Error processing image");
    }
  });

  app.use("/api", apiRouter);

  // Vite development middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const distPath = __distDir;
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
