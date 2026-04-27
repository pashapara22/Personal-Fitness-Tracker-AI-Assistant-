const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

const DATA_FILE = path.join(__dirname, 'data.json');
let genAI;
let model;

try {
  if (process.env.GEMINI_API_KEY) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
      systemInstruction: "You are a safe, helpful fitness AI assistant. Realistic recommendations only. No medical diagnosis. No extreme weight loss claims. No unsafe workouts." 
    });
  }
} catch (e) {
  console.log("Gemini SDK init error", e);
}

// Ensure data file exists
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ users: {} }));
} else {
  // Migrate old data if necessary
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if(parsed.profile !== undefined) {
      // Migrate old data to a default user or just reset
      fs.writeFileSync(DATA_FILE, JSON.stringify({ users: {} }, null, 2));
    }
  } catch(e) {}
}

function readData() {
  const data = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(data);
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getUser(req, res, data) {
  const username = req.headers['x-username'];
  if (!username || !data.users[username]) {
    res.status(401).json({ error: "Unauthorized. Please log in." });
    return null;
  }
  return data.users[username];
}

// Auth endpoints
app.post('/api/auth/signup', (req, res) => {
  const { username, password } = req.body;
  if(!username || !password) return res.status(400).json({error: "Username and password are required"});
  
  const data = readData();
  if(data.users[username]) return res.status(400).json({error: "User already exists"});
  
  data.users[username] = { password, profile: null, workouts: [] };
  writeData(data);
  res.json({ message: "Signup successful", username });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const data = readData();
  const user = data.users[username];
  
  if(!user || user.password !== password) {
    return res.status(401).json({error: "Invalid username or password"});
  }
  res.json({ message: "Login successful", username });
});

// Profile endpoints
app.get('/api/profile', (req, res) => {
  const data = readData();
  const user = getUser(req, res, data);
  if(user) res.json(user.profile || {});
});

app.post('/api/profile', (req, res) => {
  const { name, age, goal, level, height, weight, preferredWorkout, dailyTarget } = req.body;
  if (age < 14) {
    return res.status(400).json({ error: "This app is not suitable for children." });
  }
  
  const data = readData();
  const user = getUser(req, res, data);
  if(!user) return;

  user.profile = { name, age, goal, level, height, weight, preferredWorkout, dailyTarget };
  writeData(data);
  res.json({ message: "Profile saved successfully", profile: user.profile });
});

// Workout endpoints
app.get('/api/workouts', (req, res) => {
  const data = readData();
  const user = getUser(req, res, data);
  if(user) res.json(user.workouts || []);
});

app.post('/api/workouts', (req, res) => {
  const { type, duration, intensity, feel, notes, date } = req.body;
  const data = readData();
  const user = getUser(req, res, data);
  if(!user) return;

  const newWorkout = {
    id: Date.now().toString(),
    type,
    duration: parseInt(duration),
    intensity,
    feel,
    notes,
    date: date || new Date().toISOString().split('T')[0]
  };
  user.workouts.unshift(newWorkout);
  writeData(data);
  res.json({ message: "Workout saved", workout: newWorkout });
});

app.delete('/api/workouts/:id', (req, res) => {
  const { id } = req.params;
  const data = readData();
  const user = getUser(req, res, data);
  if(!user) return;

  user.workouts = user.workouts.filter(w => w.id !== id);
  writeData(data);
  res.json({ message: "Workout deleted" });
});

// AI Recommendation endpoint
app.post('/api/ai-recommendation', async (req, res) => {
  if (!model) {
    return res.status(500).json({ error: "Gemini API Key not configured." });
  }
  
  try {
    const data = readData();
    const user = getUser(req, res, data);
    if(!user) return;

    const profile = user.profile;
    const recentWorkouts = user.workouts.slice(0, 5);
    
    if (!profile) {
      return res.status(400).json({ error: "Please setup your profile first." });
    }
    
    if (profile.age < 14) {
      return res.status(400).json({ error: "This app is not suitable for children." });
    }

    const unsafeKeywords = ['steroid', 'extreme diet', '500 calories', 'starvation', 'crash diet'];
    
    // Check user notes for unsafe terms before even calling AI just in case
    const userNotes = recentWorkouts.map(w => w.notes).join(" ").toLowerCase();
    for (const keyword of unsafeKeywords) {
      if (userNotes.includes(keyword)) {
         return res.status(400).json({ error: "Sorry, I can't provide unsafe fitness advice." });
      }
    }

    const promptText = `
User Profile:
Name: ${profile.name}
Age: ${profile.age}
Goal: ${profile.goal}
Level: ${profile.level}
Height: ${profile.height || 'Not provided'}
Weight: ${profile.weight || 'Not provided'}
Preferred Workout: ${profile.preferredWorkout || 'Any'}
Daily Target: ${profile.dailyTarget || 'Not provided'} mins

Recent Workouts:
${recentWorkouts.map(w => `- ${w.date}: ${w.duration}m ${w.type} (${w.intensity} intensity, felt ${w.feel}). Notes: ${w.notes}`).join('\n')}

Based on this, provide a safe, realistic fitness recommendation.
Format exactly as follows:
Suggested Next Workout: [your suggestion]
Recovery/Rest Suggestion: [your suggestion]
Hydration/Sleep Tip: [your suggestion]
Motivation Line: [your suggestion]
Disclaimer: I am not a medical professional. Consult a doctor for medical concerns.

If the user mentions pain, dizziness, or injury, advise them to consult a doctor instead of suggesting workouts.
Do not recommend extreme diets, steroids, or dangerous intensity. If you feel the request leads to unsafe advice, return exactly: "UNSAFE"
`;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: { maxOutputTokens: 500, temperature: 0.7 }
    });
    
    const responseText = result.response.text();
    
    if (responseText.includes("UNSAFE")) {
      return res.status(400).json({ error: "Sorry, I can't provide unsafe fitness advice." });
    }

    // Secondary safety check on output
    const lowerRes = responseText.toLowerCase();
    for (const keyword of unsafeKeywords) {
      if (lowerRes.includes(keyword)) {
         return res.status(400).json({ error: "Sorry, I can't provide unsafe fitness advice." });
      }
    }
    
    // Ensure disclaimer is present
    let finalRecommendation = responseText;
    if (!responseText.includes("I am not a medical professional. Consult a doctor for medical concerns.")) {
       finalRecommendation += "\n\nDisclaimer: I am not a medical professional. Consult a doctor for medical concerns.";
    }

    res.json({ recommendation: finalRecommendation });
    
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to generate recommendation." });
  }
});

// AI Planner Route
app.post('/api/ai-plan', async (req, res) => {
  if (!genAI) return res.status(500).json({ error: "AI not configured" });
  
  const data = readData();
  const user = getUser(req, res, data);
  if(!user) return; // getUser sends 401 if unauthorized

  const { currentWeight, targetWeight, height, age, targetTimeframe, specificGoal } = req.body;

  try {
    const promptText = `
You are an expert fitness professional and certified personal trainer.
Based on the following data and expectations, design a comprehensive, practical, and highly specific workout schedule.

USER PROFILE:
- Age: ${age}
- Height: ${height}
- Current Weight: ${currentWeight}
- Target Weight: ${targetWeight}
- Timeframe to achieve goal: ${targetTimeframe}
- Primary Focus Goal: ${specificGoal}

YOUR TASK:
Create a detailed, day-by-day workout schedule. 
You MUST explicitly include the following clearly and practically:
1. How many days per week they should work out.
2. Exactly how many minutes per day they should exercise.
3. The specific types of workouts for each day (e.g. upper body strength, HIIT, active recovery, flexibility).
4. Specific exercises with rep/set ranges or durations (e.g., 3 sets of 15 push-ups, 20 mins of steady-state jogging, etc.). Provide specific names of exercises.
5. The intensity level required and how to progressively increase the difficulty over the timeframe.
6. A realistic evaluation of their goal given their timeframe (is it achievable safely? If not, set realistic expectations).

Format the response beautifully with clear headers, bullet points, and an encouraging tone.
DO NOT provide extreme or unsafe advice (no extreme diets, starvation, or unsafe intensity).
Include a brief medical disclaimer at the very end stating you are an AI.
`;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: { maxOutputTokens: 800, temperature: 0.7 }
    });
    
    let responseText = result.response.text();
    if (!responseText.includes("medical professional") && !responseText.includes("consult a doctor")) {
       responseText += "\n\nDisclaimer: I am an AI, not a medical professional. Always consult a doctor before starting a new fitness regimen.";
    }

    res.json({ plan: responseText });
    
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to generate workout plan." });
  }
});

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
server.on('error', (e) => {
  console.error("Server listen error:", e);
});
process.on('unhandledRejection', (reason, p) => {
  console.log('Unhandled Rejection at: Promise', p, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.log('Uncaught Exception:', err);
});
