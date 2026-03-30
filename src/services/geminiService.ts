import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAI() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not defined in environment variables.");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

export interface Word {
  word: string;
  meaning: string;
  example: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

export interface Topic {
  title: string;
  words: Word[];
}

export async function generateTopicFromFile(fileData: string, mimeType: string): Promise<Topic> {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          {
            inlineData: {
              data: fileData,
              mimeType: mimeType
            }
          },
          {
            text: `Extract 5-10 key vocabulary words strictly from the provided document/image. 
            For each word, provide a simple meaning, an example sentence, and a difficulty level (Easy, Medium, Hard).
            The target audience is children. Return the result in JSON format with a title and the words array.`
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          words: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                meaning: { type: Type.STRING },
                example: { type: Type.STRING },
                difficulty: { type: Type.STRING, enum: ["Easy", "Medium", "Hard"] }
              },
              required: ["word", "meaning", "example", "difficulty"]
            }
          }
        },
        required: ["title", "words"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function checkSentence(word: string, sentence: string): Promise<{ score: number; feedback: string }> {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Evaluate this sentence formed by a child using the word "${word}": "${sentence}".
    Check for grammar, relevance, and correct usage of the word.
    Provide a score (0 to 3) and a short, encouraging feedback message.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER, description: "0: Incorrect, 1: Partial, 2: Good, 3: Perfect" },
          feedback: { type: Type.STRING }
        },
        required: ["score", "feedback"]
      }
    }
  });

  return JSON.parse(response.text);
}
