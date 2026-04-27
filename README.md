# Personal Fitness Tracker AI Assistant

A full-stack web application designed for users to log workouts, track progress, and get AI-powered fitness recommendations using Gemini. Built with simplicity, safety, and a premium aesthetic in mind.

## Features
- **User Profile Setup**: Track age, fitness goals, and fitness levels.
- **Workout Log**: Log activities such as Running, Gym, Yoga, Walking, and more, including duration, intensity, and user notes.
- **Progress Dashboard**: View total minutes spent exercising, a 7-day progress bar chart, and recent workout history. Delete workouts easily.
- **AI Coach (Gemini Integration)**: Generates safe, realistic fitness recommendations based on your profile and recent activity. Includes built-in safety guardrails to protect users from unsafe diet advice or exercising routines.

## Prerequisites
- Node.js (v14 or higher)
- npm

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure API Keys:**
   - Copy the example environment file:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and add your Gemini API Key (`GEMINI_API_KEY=your_key_here`).

3. **Start the application:**
   ```bash
   npm start
   ```

4. **Access the application:**
   - Open your browser and navigate to `http://localhost:3000`

## Safety Features included
- **Under 14 Safety Block**: Disallows children from using the app natively.
- **Unsafe Terms Filter**: Filters out unsafe vocabulary (e.g. extreme diets, steroids) from users and blocks AI queries containing them.
- **Gemini Guardrails**: Forces Gemini to not give medical diagnosis, requires safe workout advice, and adds mandatory disclaimers.
- **Response Validation**: Checks Gemini's final response for safety compliance before revealing it to the user.
