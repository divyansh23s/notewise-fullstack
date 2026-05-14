# NoteWise - AI-Powered Note Workspace

A full-stack application for creating, managing, and organizing notes with AI capabilities. Built with React, Node.js, Express, and MongoDB.

## Features
1. **Authentication**: Secure JWT-based signup and login.
2. **Notes Workspace**: Create, edit, auto-save, organize (tags/categories), and archive notes.
3. **AI Integration**: Generate concise summaries, action items, and suggested titles from note content using Google Gemini.
4. **Search & Filter**: Full-text keyword search and filtering by tags, categories, and archive status.
5. **Public Sharing**: Generate secure public links for individual notes.
6. **Productivity Insights**: Dashboard showing note counts, tag usage, recent activity, and a weekly activity chart.
7. **Premium UI**: Modern, responsive design with dark mode support.

## Tech Stack
*   **Frontend**: React (Vite), Zustand (State), React Router, React Markdown, Axios.
*   **Backend**: Node.js, Express, Mongoose (MongoDB), Google Generative AI SDK, JSONWebToken, Bcrypt.

## Setup Instructions

### 1. Prerequisites
*   Node.js (v18+ recommended)
*   MongoDB instance (local or MongoDB Atlas URI)
*   Google Gemini API Key (optional, falls back to mock responses if not provided)

### 2. Installation
Clone the repository, then install dependencies for both the frontend and backend.

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Environment Variables
You need to configure environment variables for both the backend and the frontend.

#### Backend
In the `backend` directory, create a `.env` file based on `.env.example`:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017
DB_NAME=notewise
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key_here
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

#### Frontend
In the `frontend` directory, create a `.env` file:
```
VITE_API_URL=http://localhost:5000
```

### 4. Running the Application
Open two terminal windows/tabs.

**Terminal 1 (Backend):**
```bash
cd backend
npm run dev
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```

The application will be available at `http://localhost:5173`.

## Architecture Overview
*   **Database**: Uses Mongoose for schema validation. The `Note` model uses text indexes for efficient keyword searching.
*   **API**: Express routes are protected by JWT middleware. Includes rate limiting for general traffic and strict limiting for AI endpoints.
*   **Frontend State**: Managed via Zustand for lightweight, boilerplate-free state management across components.
*   **AI Service**: Abstracted into a dedicated service layer (`aiService.js`) to handle prompting and JSON parsing from the LLM, with fallback mock responses.
