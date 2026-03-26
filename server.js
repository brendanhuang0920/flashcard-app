const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const OpenAI = require("openai");

const app = express();

if (!process.env.OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY in environment variables.");
  process.exit(1);
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Open the app homepage
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "flashcard.html"));
});

// AI route
app.post("/generate", async (req, res) => {
  try {
    const { word } = req.body;

    if (!word || !word.trim()) {
      return res.status(400).json({ error: "Word is required" });
    }

    const response = await client.responses.create({
      model: "gpt-5",
      input: `You are an English vocabulary helper.

Check whether "${word}" is a real English word or a valid English phrase.

If it is NOT a real word or valid phrase, return ONLY this JSON:
{
  "error": "not_word"
}

If it IS a real word or valid phrase, return ONLY valid JSON in exactly this format:
{
  "definition": "...",
  "example": "...",
  "example2": "...",
  "chinese": "..."
}

Rules:
- definition: short, simple, clear English
- example: one natural sentence using the word correctly
- example2: a different natural sentence using the word correctly
- chinese: Traditional Chinese translation
- no markdown
- no extra text
- output valid JSON only`
    });

    const text = (response.output_text || "").trim();
    console.log("AI RAW RESPONSE:", text);

    let data;
    try {
      data = JSON.parse(text);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      return res.status(500).json({
        error: "AI returned invalid data. Please try again."
      });
    }

    if (data.error === "not_word") {
      return res.status(400).json({
        error: "Not a valid word"
      });
    }

    return res.json({
      definition: data.definition || "",
      example: data.example || "",
      example2: data.example2 || "",
      chinese: data.chinese || ""
    });
  } catch (err) {
    console.error("FULL SERVER ERROR:", err);

    if (err.code === "insufficient_quota") {
      return res.status(500).json({
        error: "Your OpenAI API quota is used up. Add billing or credits to continue."
      });
    }

    return res.status(500).json({
      error: err.message || "AI failed"
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});