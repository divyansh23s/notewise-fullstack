require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function listModels() {
  if (!process.env.GEMINI_API_KEY) {
    console.log("No GEMINI_API_KEY found");
    return;
  }
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // There is no explicit listModels method on the genAI instance in some versions,
    // but we can fetch it via the REST API if needed.
    // Wait, let's try calling generateContent with 'gemini-1.5-flash' and catch the exact error, 
    // or try 'gemini-1.5-pro', 'gemini-2.0-flash'.
    const modelsToTest = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro', 'gemini-2.0-flash', 'gemini-2.0-pro-exp-02-05'];
    
    for (const modelName of modelsToTest) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        await model.generateContent("Hello");
        console.log(`✅ SUCCESS: ${modelName}`);
        return; // Stop at first success
      } catch (err) {
        console.log(`❌ FAILED: ${modelName} - ${err.message.split('\\n')[0]}`);
      }
    }
  } catch (error) {
    console.error("Error:", error);
  }
}

listModels();
