
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateContentSummary = async (content: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Summarize the following text in exactly 2 short sentences for a meta description: "${content}"`,
    });
    return response.text || "Summary generation failed.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "AI Error: Could not generate summary.";
  }
};

export const suggestTasksFromPost = async (title: string, content: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Based on this blog post titled "${title}", suggest 3 action items or tasks to promote it. Return only a bulleted list.`,
    });
    return response.text || "No suggestions available.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "AI Error: Could not suggest tasks.";
  }
};

/**
 * Parses a China Purchasing Trip Schedule extracted as CSV text into a standardized JSON format.
 * Includes strict year resolution and flight integrity protocols.
 */
export const parseExcelSchedule = async (csvData: string) => {
  const now = new Date();
  const currentDate = now.toLocaleDateString('en-GB');
  const currentYear = now.getFullYear();
  const nextYear = currentYear + 1;
  
  // Truncate CSV if it's extremely long to prevent "signal aborted" due to payload size
  const sanitizedCsv = csvData.length > 50000 ? csvData.substring(0, 50000) + "...[truncated]" : csvData;

  const systemInstruction = `
# PROMPT FOR GEMINI AI: China Purchasing Trip Schedule Parser

## CONTEXT
Today: ${currentDate} (Year: ${currentYear}). Valid years: ${currentYear}, ${nextYear}.

## MANDATORY LOGIC
1. **YEAR AMBIGUITY**: Spreadsheets often have old dates (e.g., 2024/2025). Based on today, resolve the trip to the MOST RELEVANT YEAR (${currentYear} or ${nextYear}). 
2. **FORCE YEAR**: Override years in the text to match your chosen "Correct Trip Year". 
3. **NO MIXED YEARS**: All dates in the output MUST have the same year unless it's Dec 31 -> Jan 1.
4. **FLIGHT INTEGRITY**: Combine all flight info (number, route, times) into ONE single event of type "flight". Do not split arrival/departure into two items.
5. **BUSINESS SPLITTING**: Split business items by product or location into separate events.

## JSON SCHEMA
{
  "person_name": "string",
  "schedule": {
    "days": {
      "1": {
        "agent_he": "string", "agent_en": "string", "date": "DD.MM.YY", "day_of_week": "string",
        "events": { "1": { "description_he": "string", "description_en": "string", "time": "HH:MM", "type": "flight|business|accommodation|personal" } }
      }
    }
  }
}

Return ONLY valid JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `CSV DATA:\n${sanitizedCsv}\n\nINSTRUCTIONS:\n${systemInstruction}`,
      config: {
        responseMimeType: "application/json"
      }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("Null response from model");
    return JSON.parse(resultText);
  } catch (error: any) {
    console.error("Gemini Parsing Error:", error);
    if (error.name === 'AbortError') {
      throw new Error("Request was aborted. The file might be too complex or the connection was interrupted.");
    }
    throw error;
  }
};
