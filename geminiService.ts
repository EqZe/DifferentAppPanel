
import { GoogleGenAI, Type } from "@google/genai";

let genAI: GoogleGenAI | null = null;

function getGenAI() {
  if (!genAI) {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Gemini API Key is missing. Please set VITE_GEMINI_API_KEY in your environment variables.");
    }
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
}

const postSchema = {
  type: Type.OBJECT,
  properties: {
    posts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          category_id: { type: Type.STRING },
          blocks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                data: {
                  type: Type.OBJECT,
                  properties: {
                    html: { type: Type.STRING },
                    content: { type: Type.STRING }
                  }
                }
              },
              required: ["type", "data"]
            }
          }
        },
        required: ["title", "category_id", "blocks"]
      }
    }
  },
  required: ["posts"]
};

export const generateContentSummary = async (content: string) => {
  try {
    const response = await getGenAI().models.generateContent({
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
    const response = await getGenAI().models.generateContent({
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
    const response = await getGenAI().models.generateContent({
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

/**
 * Generates structured posts from extracted PDF text.
 */
export const generateAIPosts = async (pdfText: string, categories: any[]) => {
  const categoryList = categories.map(c => `${c.id}: ${c.name}`).join(', ');
  
  const systemInstruction = `
    You are an expert content architect and copywriter. Based on the provided text extracted from one or more PDFs, identify distinct topics or themes and split them into separate, high-quality "Dedicated Guides".
    
    ## CORE OBJECTIVES:
    1. **CONTENT MIXING**: You are receiving text from multiple sources. Mix and synthesize the information to create a comprehensive guide for each unique topic found.
    2. **TOPIC-BASED GUIDES**: Create a dedicated post for each major topic. Do not mix unrelated topics in the same post.
    3. **NO NEW CONTENT**: Use ONLY the provided text. Do not hallucinate or add outside information.
    4. **NO DATA LOSS**: You MUST preserve every single fact, data point, specification, and piece of information from the original content.
    
    ## DESIGN & STRUCTURE (COPYWRITER SKILLS):
    1. **Thematic Splitting**: Analyze the content to identify core themes. Create a separate post for each major theme.
    2. **Logical Grouping**: Assign all relevant sections, data points, and paragraphs to the post that best matches their topic.
    3. **Structure**: Each post must consist of multiple "text" and "html" blocks. Each "text" block should contain exactly one heading (h3) and one paragraph (p).
    4. **ENHANCED DESIGN (HTML)**: 
       - Use HTML blocks (\`<table>\`, \`<ul>\`, \`<ol>\`) to present structured data, specifications, or lists professionally.
       - Use Tailwind-friendly classes for tables (e.g., \`w-full border-collapse\`).
       - For dictionaries or key-value pairs, prefer using a \`<table>\` with two columns (Key and Value).
    5. **Links as Buttons**: If you find a URL or link, create a styled button in an "html" block using this structure:
       \`<div class="my-12 flex justify-center"><a href="URL" target="_blank" class="group relative inline-flex items-center gap-3 px-10 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-[0_20px_50px_rgba(79,70,229,0.3)] hover:-translate-y-1 active:scale-95"><span>Click Here</span><svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="group-hover:translate-x-1 transition-transform"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></a></div>\`
    6. **Skip Company Previews**: Do NOT include generic "About the Company" sections unless they are the primary subject.
    7. **Phrasing**: Choose professional, modern, and clear phrases. Ensure each header (h3) perfectly aligns with its content.
    8. **Categories**: Choose the best category for each post from the list below.
    
    ## CATEGORIES:
    ${categoryList}
    
    Return ONLY valid JSON.
  `;

  try {
    const response = await getGenAI().models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `PDF TEXT:\n${pdfText.substring(0, 30000)}\n\nINSTRUCTIONS:\n${systemInstruction}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: postSchema
      }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("Null response from model");
    return JSON.parse(resultText);
  } catch (error) {
    console.error("Gemini AI Post Generation Error:", error);
    throw error;
  }
};

/**
 * Verifies that all content from the PDF is included in the current posts.
 * If missing content is found, it adds it to the appropriate post or creates a new one.
 */
export const verifyAndCompletePosts = async (pdfText: string, currentPosts: any[], categories: any[]) => {
  const categoryList = categories.map(c => `${c.id}: ${c.name}`).join(', ');
  
  const systemInstruction = `
    You are a content auditor and architect. Your task is to compare the original combined PDF text with the generated blog posts and ensure 100% content preservation and professional structure.
    
    ## YOUR MISSION:
    1. **Content Audit**: Identify any sentences, data points, or sections from the ORIGINAL PDF TEXT that are missing from the CURRENT POSTS.
    2. **Relevant Assignment**: Assign missing content to the most relevant existing post based on thematic similarity. If the missing content represents a completely new topic, create a new post.
    3. **Thematic Integrity**: Ensure that each post remains focused on its core topic.
    4. **ENHANCED DESIGN (HTML)**: 
       - Use HTML blocks (\`<table>\`, \`<ul>\`, \`<ol>\`) to present structured data, specifications, or lists professionally.
       - Use Tailwind-friendly classes for tables (e.g., \`w-full border-collapse\`).
       - For dictionaries or key-value pairs, prefer using a \`<table>\` with two columns (Key and Value).
    5. **Links as Buttons**: If you find a URL or link, create a styled button in an "html" block.
    6. **Skip Company Previews**: Ensure no generic company overviews are added.
    7. **Maintain Structure**: Maintain the same JSON structure as the input.
    8. **Guideline Adherence**: Ensure all copywriter guidelines (structure, phrasing, alignment) are strictly followed.
    
    ## CATEGORIES:
    ${categoryList}
    
    Return the FULL set of posts (including original and newly added content) as valid JSON.
  `;

  try {
    const response = await getGenAI().models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `ORIGINAL PDF TEXT:\n${pdfText.substring(0, 30000)}\n\nCURRENT POSTS JSON:\n${JSON.stringify(currentPosts)}\n\nINSTRUCTIONS:\n${systemInstruction}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: postSchema
      }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("Null response from model");
    return JSON.parse(resultText);
  } catch (error) {
    console.error("Gemini AI Verification Error:", error);
    throw error;
  }
};

/**
 * Reconstructs post content using AI while preserving all facts and data.
 */
export const reconstructPostContent = async (title: string, blocks: any[]) => {
  const systemInstruction = `
    You are a world-class copywriter and content architect specializing in travel and lifestyle content for Guangzhou, China. 
    Your task is to reconstruct the provided blog post content to make it more engaging, professional, and perfectly structured.
    
    ## SPECIAL MISSION: PLACE IDENTIFICATION
    1. **Identify Places**: If the content is about a specific Place, Attraction, Restaurant, or Hotel in Guangzhou, China, you MUST identify it precisely.
    2. **Verify Location**: Look for Google Maps or Waze links in the provided blocks to verify the exact location.
    3. **Dedicated Section**: Write exactly ONE high-quality, updated section about this place. Include its significance, what makes it special, and current vibe.
    4. **Visual Enhancement**: If you identify a specific place, you MUST include an "image" block with a fitting, high-quality image URL that is DIRECTLY RELATED to that specific place. Do not use generic images.
    5. **Guangzhou Context**: All sites are related to Guangzhou, China. Ensure your descriptions reflect the local culture and current state.

    ## CORE OBJECTIVES:
    1. **STRICT TITLE PRESERVATION**: You MUST NOT change the post title. Use the "ORIGINAL TITLE" provided below exactly as it is.
    2. **NO DATA LOSS**: You MUST preserve every single fact, data point, specification, and piece of information from the original content.
    3. **STRICT HTML PRESERVATION**: You MUST NOT modify existing "html" blocks. If a block has type "html", preserve its "data.content" EXACTLY as provided. Do not touch, edit, or "enhance" existing HTML.
    4. **STRUCTURAL OPTIMIZATION**: You are encouraged to move content between sections, create new sections, or merge existing ones if it improves the logical flow and readability.
    5. **CONTENT SEPARATION**: Separate unrelated topics into distinct blocks. Ensure each header (h3) perfectly aligns with the content that follows it.
    6. **PHRASING & TONE**: Choose the right phrases to convey authority and engagement. Use a professional, modern, and clear tone.
    
    ## MANDATORY OUTPUT FORMAT (JSON):
    {
      "title": "ORIGINAL_TITLE_HERE",
      "blocks": [
        {
          "type": "text", // For standard h3 + p content
          "data": {
            "html": "<h3>Heading</h3><p>Paragraph...</p>"
          }
        },
        {
          "type": "html", // PRESERVE EXISTING HTML BLOCKS UNCHANGED
          "data": {
            "content": "HTML_CODE_HERE"
          }
        },
        {
          "type": "image", // Preserve original images or add new fitting ones RELATED TO THE PLACE
          "data": {
            "url": "IMAGE_URL"
          }
        }
      ]
    }
    
    Return ONLY valid JSON.
  `;

  try {
    const response = await getGenAI().models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `ORIGINAL TITLE: ${title}\n\nORIGINAL BLOCKS JSON:\n${JSON.stringify(blocks)}\n\nINSTRUCTIONS:\n${systemInstruction}`,
      config: {
        responseMimeType: "application/json",
        tools: [
          { googleSearch: {} }
        ],
        toolConfig: {
          includeServerSideToolInvocations: true,
          retrievalConfig: {
            latLng: {
              latitude: 23.1291,
              longitude: 113.2644
            }
          }
        },
        // We use the same schema as post generation but for a single post
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            blocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  data: {
                    type: Type.OBJECT,
                    properties: {
                      html: { type: Type.STRING },
                      content: { type: Type.STRING },
                      url: { type: Type.STRING }
                    }
                  }
                },
                required: ["type", "data"]
              }
            }
          },
          required: ["title", "blocks"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("Null response from model");
    return JSON.parse(resultText);
  } catch (error) {
    console.error("Gemini AI Reconstruction Error:", error);
    throw error;
  }
};
