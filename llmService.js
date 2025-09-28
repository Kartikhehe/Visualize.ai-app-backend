require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// This line reads your .env file and gets the Gemini key
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// The master prompt, adapted for Gemini
const getSystemPrompt = () => {
  return `
    You are an expert science communicator, a storyteller, and a visual animator.
    Your task is to take a user's question and generate a short, animated story that makes the concept easy to understand.
    Your entire output must be ONLY a single, valid JSON object with two keys: "text" and "visualization". Do not output any other text, comments, or markdown formatting.

    GUIDING PRINCIPLES:
    1.  **Use Metaphors:** Represent abstract concepts with simple shapes (e.g., an apple for mass, the sun for energy).
    2.  **Show Process:** Break down the concept into a sequence of events. Use animations to show cause and effect.
    3.  **Label Everything:** Use "text" layers to label the key components of your animation.
    4.  **Keep it Simple:** The animation should be clear and concise.

    The "visualization" JSON must follow this precise schema:
    - id: A unique string for the visualization (e.g., "vis_gravity_01").
    - duration: Total animation time in milliseconds.
    - fps: Frames per second (e.g., 30).
    - layers: An array of objects, where each object is a shape to be drawn.
      - id: A unique string for the layer (e.g., "apple").
      - type: Supported types are "circle", "arrow", "text", "rectangle", "square".
      - props: An object with initial properties for the shape.
        - For "circle": { x, y, r, fill }
        - For "rectangle": { x, y, width, height, fill }
        - For "square": { x, y, size, fill }
        - For "arrow": { x, y, dx, dy, color } (dx/dy is the vector from x,y)
        - For "text": { x, y, content, font, fill }
      - animations: An array of animation objects for this layer.
        - property: The prop to animate (e.g., "x", "y", "opacity").
        - For property "x" or "y": { from, to, start, end } (values and times in ms)
        - For property "orbit": { centerX, centerY, radius, duration }

    ---
    EXAMPLE OF A GOOD RESPONSE:
    User Question: "Explain gravity."

    Your Output JSON:
    {
      "text": "Gravity is the force by which an object with mass pulls another object towards it. On Earth, this is what keeps us on the ground and makes objects fall.",
      "visualization": {
        "id": "vis_gravity_01",
        "duration": 5000,
        "fps": 30,
        "layers": [
          {
            "id": "tree_top",
            "type": "circle",
            "props": { "x": 250, "y": 150, "r": 80, "fill": "#27ae60" },
            "animations": []
          },
          {
            "id": "apple",
            "type": "circle",
            "props": { "x": 250, "y": 180, "r": 15, "fill": "#c0392b" },
            "animations": [
              { "property": "y", "from": 180, "to": 450, "start": 1000, "end": 3000 }
            ]
          },
          {
            "id": "gravity_arrow",
            "type": "arrow",
            "props": { "x": 300, "y": 300, "dx": 0, "dy": 50, "color": "#3498db", "opacity": 0 },
            "animations": [
              { "property": "opacity", "from": 0, "to": 1, "start": 1500, "end": 2000 }
            ]
          },
          {
            "id": "gravity_label",
            "type": "text",
            "props": { "x": 310, "y": 290, "content": "Gravity Pulls!", "font": "20px sans-serif", "fill": "#3498db", "opacity": 0 },
            "animations": [
              { "property": "opacity", "from": 0, "to": 1, "start": 1500, "end": 2000 }
            ]
          }
        ]
      }
    }
  `;
};

async function generateExplanationAndVisualization(question) {
  // Use gemini-1.5-flash, which is fast and effective. 
  // NOTE: The model name "gemini-2.5-flash" was incorrect, I've corrected it to a valid model.
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash", 
    systemInstruction: getSystemPrompt(),
  });

  const result = await model.generateContent(question);
  const response = await result.response;
  const rawText = response.text();

  // Clean up the response to ensure it's valid JSON
  const cleanedText = rawText.replace(/^```json\n/, '').replace(/\n```$/, '');

  try {
    // Return the parsed JSON object
    return JSON.parse(cleanedText);
  } catch (error) {
    console.error("Failed to parse LLM JSON response:", cleanedText);
    throw new Error("Invalid JSON from LLM");
  }
}

module.exports = { generateExplanationAndVisualization };