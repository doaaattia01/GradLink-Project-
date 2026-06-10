# 📱 GradLink Mobile API Documentation

> **Version:** 1.0.0  
> **Base URL:** `http://<SERVER_IP>:5000/api`  
> **Last Updated:** April 18, 2026

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Authentication](#authentication)
3. [Auth Endpoints](#1-auth-endpoints)
4. [Settings & Profile](#2-settings--profile-endpoints)
5. [CV Analysis & Enhancement](#3-cv-analysis--enhancement-endpoints)
6. [Jobs (Candidate)](#4-jobs-candidate-endpoints)
7. [Jobs (Recruiter)](#5-jobs-recruiter-endpoints)
8. [Interview](#6-interview-endpoints)
9. [AI Chat](#7-ai-chat-endpoints)
10. [Learning & Courses](#8-learning--courses-endpoints)
11. [Growth & Stats](#9-growth--stats-endpoints)
12. [Recruiter Agent (AI Scouting)](#10-recruiter-agent-endpoints)
13. [Notifications](#11-notifications)
14. [Data Models](#data-models)
15. [Error Handling](#error-handling)
16. [Mobile Integration Notes](#mobile-integration-notes)

---

## Getting Started

### Base URL

```
Development:  http://localhost:5000/api
LAN Access:   http://<YOUR_PC_IP>:5000/api
Production:   https://your-domain.com/api
```

### Health Check

```
GET /api/health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-04-18T16:33:00.000Z",
  "environment": "development"
}
```

### Rate Limits

| Route Group | Max Requests | Window |
|-------------|-------------|--------|
| General API | 100 | 15 min |
| Auth routes | 20 | 15 min |
| AI/CV routes | 30 | 15 min |

When rate-limited, you'll receive:
```json
{ "success": false, "message": "Too many requests, please try again later." }
```

---

## Authentication

All protected endpoints require a JWT token sent via the `Authorization` header:

```
Authorization: Bearer <JWT_TOKEN>
```

> [!IMPORTANT]
> The token is returned in the `token` field on successful login/register. Store it securely on the device (e.g., Flutter `secure_storage`, Android `EncryptedSharedPreferences`, iOS `Keychain`).

**Token lifetime:** 7 days (configurable via `JWT_EXPIRE` on server).

---

## 1. Auth Endpoints

### POST `/auth/register`

Register a new user account.

**Headers:** `Content-Type: application/json`

**Request Body:**
```json
{
  "name": "Ahmed Hassan",
  "email": "ahmed@example.com",
  "password": "securepass123",
  "role": "user",
  "companyName": "TechCorp"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `name` | string | ✅ | Max 100 chars |
| `email` | string | ✅ | Must be valid email |
| `password` | string | ✅ | Min 6 chars |
| `role` | string | ❌ | `"user"` (default) or `"recruiter"` |
| `companyName` | string | ❌ | Only for recruiters |

**Success Response (201):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "663f1a2b...",
    "name": "Ahmed Hassan",
    "email": "ahmed@example.com",
    "role": "user",
    "companyName": "",
    "selectedCareerTrack": null,
    "onboardingComplete": false,
    "xp": 0,
    "level": "Beginner",
    "badges": [],
    "subscription": { "tier": "free" },
    "settings": {
      "theme": "light",
      "emailNotifications": true,
      "weeklyReport": true
    }
  }
}
```

**Error Responses:**
- `400` — Invalid input / Email already registered
- `500` — Server error

---

### POST `/auth/login`

Login with email and password.

**Request Body:**
```json
{
  "email": "ahmed@example.com",
  "password": "securepass123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "663f1a2b...",
    "name": "Ahmed Hassan",
    "email": "ahmed@example.com",
    "role": "user",
    "companyName": "",
    "selectedCareerTrack": "frontend-developer",
    "onboardingComplete": true,
    "xp": 150,
    "level": "Intermediate",
    "badges": [
      { "id": "first_analysis", "name": "First Analysis", "icon": "🎯", "earnedAt": "2026-04-10T..." }
    ],
    "subscription": { "tier": "free" },
    "settings": { "theme": "dark", "emailNotifications": true, "weeklyReport": true }
  }
}
```

**Error Responses:**
- `400` — Invalid input types
- `401` — Invalid email or password
- `403` — Account has been suspended (banned)

---

### POST `/auth/logout`

Logout (clears server-side cookie — for mobile, just delete the stored token).

**Response (200):**
```json
{ "success": true, "message": "Logged out" }
```

---

### GET `/auth/me` 🔒

Get current authenticated user profile.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "user": { /* same user object as login response */ }
}
```

---

## 2. Settings & Profile Endpoints

> [!NOTE]
> All settings endpoints require `Authorization: Bearer <token>`.

### PUT `/settings/profile` 🔒

Update user name and/or email.

**Request Body:**
```json
{
  "name": "Ahmed M. Hassan",
  "email": "newemail@example.com"
}
```

**Response (200):**
```json
{ "success": true, "user": { /* updated user */ } }
```

---

### PUT `/settings/career-track` 🔒

Select or change the user's career track (triggers onboarding completion).

**Request Body:**
```json
{ "trackId": "frontend-developer" }
```

**Response (200):**
```json
{
  "success": true,
  "careerTrack": {
    "id": "frontend-developer",
    "title": "Frontend Developer",
    "icon": "🎨",
    "description": "...",
    "coreSkills": ["React", "JavaScript", "CSS", "HTML"],
    "optionalSkills": ["TypeScript", "Next.js"],
    "marketDemand": "high",
    "averageSalary": { "entry": 50000, "mid": 80000, "senior": 120000 }
  },
  "user": { /* updated user with onboardingComplete: true */ }
}
```

---

### GET `/settings/career-tracks` 🔒

Get all available career tracks.

**Response (200):**
```json
{
  "success": true,
  "tracks": [
    {
      "id": "frontend-developer",
      "title": "Frontend Developer",
      "icon": "🎨",
      "description": "...",
      "coreSkills": ["React", "JavaScript", "CSS"],
      "optionalSkills": ["TypeScript"],
      "marketDemand": "high",
      "isActive": true
    }
  ]
}
```

---

### PUT `/settings/theme` 🔒

```json
{ "theme": "dark" }
```
Values: `"light"` | `"dark"`

**Response:** `{ "success": true, "theme": "dark" }`

---

### PUT `/settings/notifications` 🔒

```json
{ "emailNotifications": true, "weeklyReport": false }
```

**Response:** `{ "success": true, "settings": { ... } }`

---

### PUT `/settings/subscription` 🔒

```json
{ "tier": "pro" }
```
Values: `"free"` | `"pro"` | `"premium"`

**Response:** `{ "success": true, "subscription": { "tier": "pro", "startDate": "...", "endDate": "..." } }`

---

### PUT `/settings/password` 🔒

```json
{ "currentPassword": "oldpass123", "newPassword": "newpass456" }
```

**Response:** `{ "success": true, "message": "Password updated successfully" }`

---

### DELETE `/settings/account` 🔒

Permanently delete the user's account.

**Response:** `{ "success": true, "message": "Account deleted" }`

---

## 3. CV Analysis & Enhancement Endpoints

> [!NOTE]
> All CV endpoints require `Authorization: Bearer <token>`. User must have a career track selected first.

### POST `/cv/upload` 🔒

Upload and analyze a CV file.

**Headers:**
```
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Form Data:**
| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `cv` | file | ✅ | PDF, DOC, DOCX, TXT — max 5MB |

**Success Response (201):**
```json
{
  "success": true,
  "analysis": {
    "id": "663f2a...",
    "fileName": "my_cv.pdf",
    "extractedData": {
      "skills": ["JavaScript", "React", "Node.js"],
      "experiences": [
        { "title": "Frontend Dev", "company": "TechCorp", "duration": "2 years", "details": ["..."] }
      ],
      "projects": [
        { "name": "E-commerce App", "description": "...", "technologies": ["React", "Node.js"] }
      ],
      "education": ["BSc Computer Science from Cairo University"],
      "certifications": ["AWS Cloud Practitioner"],
      "summary": "..."
    },
    "scores": {
      "overall": 72,
      "ats": 68,
      "careerReadiness": 75,
      "skillMatch": 80,
      "experience": 60,
      "cvQuality": 70,
      "marketCompetitiveness": 65
    },
    "skillGaps": {
      "critical": [{ "skill": "TypeScript", "description": "...", "impact": 15 }],
      "improvement": [{ "skill": "Testing", "description": "...", "impact": 10 }],
      "competitive": [{ "skill": "GraphQL", "description": "...", "impact": 5 }]
    },
    "analysis": {
      "summary": "...",
      "strengths": ["..."],
      "weaknesses": ["..."],
      "recommendations": ["..."]
    },
    "learningPaths": [
      {
        "skill": "TypeScript",
        "priority": 1,
        "estimatedTime": "4 weeks",
        "readinessBoost": 15,
        "courses": [
          { "title": "TypeScript Fundamentals", "provider": "Udemy", "duration": "10h", "level": "Beginner", "rating": 4.7, "impact": 15, "url": "..." }
        ]
      }
    ],
    "createdAt": "2026-04-18T..."
  },
  "user": { /* updated user with new XP and badges */ }
}
```

---

### POST `/cv/analyze-text` 🔒

Analyze raw CV text (for paste-in or sample CVs).

**Request Body:**
```json
{ "text": "Full CV text content here (min 50 chars)..." }
```

**Response:** Same structure as `/cv/upload`.

---

### POST `/cv/generate` 🔒

Generate a CV from structured manual data.

**Request Body:**
```json
{
  "userData": {
    "name": "Ahmed Hassan",
    "skills": "JavaScript, React, Node.js, CSS",
    "experience": [
      { "title": "Frontend Developer", "company": "TechCorp", "duration": "2 years", "description": "Built web apps" }
    ],
    "projects": [
      { "name": "E-commerce App", "description": "Full-stack shopping platform" }
    ],
    "education": [
      { "degree": "BSc Computer Science", "school": "Cairo University" }
    ],
    "certifications": "AWS Cloud Practitioner, React Certification"
  },
  "templateId": "modern"
}
```

**Response (201):**
```json
{
  "success": true,
  "analysisId": "663f...",
  "enhancedCV": {
    "summary": "...",
    "skills": { "core": ["JavaScript", "React"], "additional": [], "suggested": [] },
    "experiences": [{ "title": "...", "company": "...", "duration": "...", "enhanced": "...", "details": ["..."] }],
    "projects": [{ "name": "...", "enhanced": "...", "description": "...", "details": ["..."] }],
    "education": ["BSc Computer Science from Cairo University"],
    "certifications": ["AWS Cloud Practitioner"],
    "atsScore": 85,
    "improvements": ["..."],
    "keywords": [],
    "templateId": "modern"
  },
  "user": { "xp": 40, "level": "Beginner", "badges": [...] }
}
```

---

### POST `/cv/:id/enhance` 🔒

Enhance a previously analyzed CV using AI.

**Request Body:**
```json
{ "templateId": "professional" }
```

**Response (200):**
```json
{
  "success": true,
  "enhancedCV": { /* enhanced CV object */ },
  "user": { "xp": 130, "level": "Beginner", "badges": [...] }
}
```

---

### GET `/cv/history` 🔒

Get all CV analyses for the user (max 20, newest first).

**Response (200):**
```json
{
  "success": true,
  "analyses": [
    { "_id": "...", "fileName": "cv.pdf", "scores": { ... }, "careerTrack": "frontend-developer", "createdAt": "..." }
  ]
}
```

---

### GET `/cv/latest` 🔒

Get the most recent CV analysis.

**Response:** `{ "success": true, "analysis": { ... } }` (or `analysis: null` if none)

---

### GET `/cv/:id` 🔒

Get a specific CV analysis by ID.

**Response:** `{ "success": true, "analysis": { ... } }`

---

## 4. Jobs (Candidate) Endpoints

> [!NOTE]
> All candidate job endpoints require `Authorization: Bearer <token>`.

### GET `/jobs` 🔒

Browse active job listings with optional filters.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `search` | string | Search title, description, skills |
| `locationType` | string | `on-site`, `remote`, `hybrid` |
| `experienceLevel` | string | `student`, `junior`, `mid-level`, `senior` |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20) |

**Example:** `GET /api/jobs?search=react&locationType=remote&page=1`

**Response (200):**
```json
{
  "success": true,
  "jobs": [
    {
      "_id": "663f...",
      "title": "Frontend Developer",
      "companyName": "TechCorp",
      "location": "Cairo, Egypt",
      "locationType": "hybrid",
      "experienceLevel": "junior",
      "requiredSkills": ["React", "JavaScript", "CSS"],
      "salaryMin": 5000,
      "salaryMax": 8000,
      "salaryCurrency": "USD",
      "createdAt": "2026-04-15T..."
    }
  ],
  "total": 45,
  "page": 1,
  "pages": 3
}
```

---

### GET `/jobs/:jobId` 🔒

Get full details of a specific job.

**Response (200):**
```json
{
  "success": true,
  "job": {
    "_id": "...",
    "title": "Frontend Developer",
    "description": "We are looking for...",
    "companyName": "TechCorp",
    "location": "Cairo",
    "locationType": "hybrid",
    "experienceLevel": "junior",
    "requiredSkills": ["React", "JavaScript"],
    "salaryMin": 5000,
    "salaryMax": 8000,
    "salaryCurrency": "USD",
    "status": "active",
    "applicantCount": 12,
    "createdAt": "..."
  }
}
```

---

### POST `/jobs/:jobId/apply` 🔒

Apply to a job (candidates only — recruiters get `403`).

**Request Body:**
```json
{
  "coverLetter": "I am excited to apply...",
  "skills": ["React", "JavaScript", "CSS"],
  "experienceSummary": "2 years of frontend development",
  "experienceYears": 2,
  "experienceDetails": ["Built responsive web apps", "Led team of 3"],
  "education": ["BSc Computer Science"]
}
```

**Response (201):**
```json
{
  "success": true,
  "application": {
    "_id": "...",
    "job": "...",
    "applicant": "...",
    "profileSnapshot": { ... },
    "coverLetter": "...",
    "matchScore": 75,
    "matchedSkills": ["React", "JavaScript"],
    "status": "pending",
    "createdAt": "..."
  }
}
```

**Error Responses:**
- `400` — Already applied
- `403` — Recruiters cannot apply
- `404` — Job not found or inactive

---

### GET `/jobs/applications/mine` 🔒

Get all applications submitted by the current user.

**Response (200):**
```json
{
  "success": true,
  "applications": [
    {
      "_id": "...",
      "job": { "title": "Frontend Developer", "companyName": "TechCorp", "status": "active", ... },
      "status": "pending",
      "matchScore": 75,
      "matchedSkills": ["React"],
      "createdAt": "..."
    }
  ]
}
```

---

## 5. Jobs (Recruiter) Endpoints

> [!IMPORTANT]
> All recruiter endpoints require `Authorization: Bearer <token>` AND user role must be `"recruiter"`.

### POST `/jobs` 🔒 👔

Create a new job posting.

**Request Body:**
```json
{
  "title": "Backend Developer",
  "description": "We need a skilled backend developer...",
  "salaryMin": 6000,
  "salaryMax": 10000,
  "salaryCurrency": "USD",
  "locationType": "remote",
  "experienceLevel": "mid-level",
  "requiredSkills": ["Node.js", "Express", "MongoDB", "REST APIs"],
  "companyName": "TechCorp",
  "location": "Cairo, Egypt"
}
```

| Field | Type | Required | Values |
|-------|------|----------|--------|
| `title` | string | ✅ | Max 200 chars |
| `description` | string | ✅ | Max 5000 chars |
| `locationType` | string | ✅ | `on-site`, `remote`, `hybrid` |
| `experienceLevel` | string | ✅ | `student`, `junior`, `mid-level`, `senior` |
| `requiredSkills` | string[] | ❌ | Array of skill strings |
| `salaryMin` | number | ❌ | |
| `salaryMax` | number | ❌ | |
| `salaryCurrency` | string | ❌ | Default: `"USD"` |
| `companyName` | string | ❌ | Falls back to user's companyName |
| `location` | string | ❌ | |

**Response (201):** `{ "success": true, "job": { ... } }`

---

### GET `/jobs/my` 🔒 👔

Get all jobs posted by the current recruiter.

**Response:** `{ "success": true, "jobs": [ ... ] }`

---

### GET `/jobs/my/:jobId` 🔒 👔

Get a single job with application count.

**Response:** `{ "success": true, "job": { ...jobData, "applicationCount": 12 } }`

---

### PUT `/jobs/my/:jobId` 🔒 👔

Update a job posting. Send only fields to update.

**Request Body:**
```json
{
  "title": "Senior Backend Developer",
  "status": "closed"
}
```

Allowed fields: `title`, `description`, `salaryMin`, `salaryMax`, `salaryCurrency`, `locationType`, `experienceLevel`, `requiredSkills`, `companyName`, `location`, `status`.

Status values: `draft`, `pending_review`, `active`, `rejected`, `closed`, `flagged`, `removed`

---

### DELETE `/jobs/my/:jobId` 🔒 👔

Delete a job and all its applications.

**Response:** `{ "success": true, "message": "Job deleted" }`

---

### GET `/jobs/my/:jobId/applicants` 🔒 👔

Get all applicants for a specific job.

**Response:**
```json
{
  "success": true,
  "applications": [
    {
      "_id": "...",
      "applicant": { "name": "Ahmed", "email": "...", "avatar": "...", "level": "Intermediate", "xp": 150 },
      "matchScore": 85,
      "matchedSkills": ["React", "Node.js"],
      "status": "pending",
      "coverLetter": "...",
      "profileSnapshot": { ... }
    }
  ],
  "job": { ... }
}
```

---

### PUT `/jobs/my/:jobId/applicants/:appId/status` 🔒 👔

Update an application's status.

**Request Body:**
```json
{ "status": "shortlisted" }
```

Values: `"pending"`, `"reviewed"`, `"shortlisted"`, `"rejected"`

---

### GET `/jobs/recruiter/stats` 🔒 👔

Get recruiter dashboard statistics.

**Response:**
```json
{
  "success": true,
  "stats": {
    "totalJobs": 5,
    "activeJobs": 3,
    "totalApplications": 47,
    "pendingApplications": 12
  }
}
```

---

## 6. Interview Endpoints

> [!NOTE]
> All interview endpoints require `Authorization: Bearer <token>`.

### POST `/interview/start` 🔒

Start a new AI-powered interview for a job.

**Request Body:**
```json
{
  "jobId": "663f...",
  "matchScore": 80,
  "userSkills": ["React", "JavaScript"]
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `jobId` | string | ✅ | MongoDB ObjectId |
| `matchScore` | number | ✅ | Min 60 required to start |
| `userSkills` | string[] | ❌ | |

**Success Response (201):**
```json
{
  "success": true,
  "interview": {
    "_id": "...",
    "user": "...",
    "job": "...",
    "matchScore": 80,
    "status": "in_progress",
    "questions": [
      {
        "questionNumber": 1,
        "questionText": "Explain the virtual DOM in React...",
        "questionType": "general",
        "difficulty": "medium",
        "userAnswer": "",
        "score": 0,
        "feedback": ""
      }
    ],
    "totalQuestions": 3,
    "currentQuestion": 0,
    "overallDifficulty": "medium",
    "jobSnapshot": { "title": "Frontend Developer", ... },
    "expiresAt": "2026-04-18T18:33:00.000Z",
    "attemptNumber": 1
  }
}
```

**Error Responses:**
- `403` — Match score below 60%
- `429` — Retry cooldown (24h after failure)

---

### POST `/interview/evaluate` 🔒

Submit an answer and get AI evaluation.

**Request Body:**
```json
{
  "interviewId": "663f...",
  "questionIndex": 0,
  "answer": "The virtual DOM is a lightweight copy of the real DOM..."
}
```

**Response (200):**
```json
{
  "success": true,
  "evaluation": {
    "score": 85,
    "feedback": "Excellent explanation of the virtual DOM...",
    "strengths": ["Good conceptual understanding", "Clear explanation"],
    "weaknesses": ["Could mention reconciliation algorithm"]
  },
  "interview": { /* updated interview */ }
}
```

---

### POST `/interview/complete` 🔒

Complete the interview and get final results.

**Request Body:**
```json
{ "interviewId": "663f..." }
```

**Response (200):**
```json
{
  "success": true,
  "interview": {
    "status": "passed",
    "finalScore": 82,
    "passed": true,
    "resultSummary": {
      "overallFeedback": "Excellent performance! You scored 82%...",
      "strongAreas": ["React fundamentals", "Problem solving"],
      "weakAreas": ["TypeScript usage"],
      "recommendations": ["Submit your application to proceed"]
    }
  }
}
```

---

### GET `/interview/:jobId/status` 🔒

Check if user has an interview for a specific job.

**Response (200):**
```json
{
  "success": true,
  "hasInterview": true,
  "status": "passed",
  "interviewId": "663f...",
  "finalScore": 82,
  "passed": true,
  "retryAvailableAt": null,
  "attemptNumber": 1
}
```

---

### GET `/interview/detail/:id` 🔒

Get full interview details by interview ID.

**Response:** `{ "success": true, "interview": { ... } }`

---

### GET `/interview/history/mine` 🔒

Get all interviews for the current user.

**Response:**
```json
{
  "success": true,
  "interviews": [
    {
      "job": "663f...",
      "jobSnapshot": { "title": "Frontend Developer", "companyName": "TechCorp" },
      "status": "passed",
      "finalScore": 82,
      "passed": true,
      "attemptNumber": 1,
      "createdAt": "...",
      "completedAt": "..."
    }
  ]
}
```

---

## 7. AI Chat Endpoints

### POST `/chat/message` 🔒

Send a message to the AI career advisor.

**Request Body:**
```json
{
  "message": "How can I improve my React skills?",
  "history": [
    { "role": "user", "content": "Hi" },
    { "role": "assistant", "content": "Hello! How can I help?" }
  ]
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `message` | string | ✅ | Max 2000 chars |
| `history` | array | ❌ | Last 10 messages for context |

**Response (200):**
```json
{
  "success": true,
  "response": "Great question! Here are some ways to improve your React skills:\n\n1. **Build projects**...",
  "timestamp": "2026-04-18T16:33:00.000Z"
}
```

> [!TIP]
> Chat sessions are **ephemeral** — the server does not persist chat history. Store conversation history locally on the device and send the last 10 messages in the `history` array.

---

### GET `/chat/history` 🔒

Get saved chat history (legacy — may return empty).

**Response:** `{ "success": true, "messages": [ ... ] }`

---

### DELETE `/chat/clear` 🔒

Clear chat history from the database.

**Response:** `{ "success": true, "message": "Chat history cleared" }`

---

## 8. Learning & Courses Endpoints

### POST `/learning/start` 🔒

Start a learning course.

**Request Body:**
```json
{ "courseTitle": "TypeScript Fundamentals", "skill": "TypeScript" }
```

**Response (200):**
```json
{
  "success": true,
  "message": "Started: TypeScript Fundamentals",
  "user": { "xp": 160, "level": "Intermediate", "badges": [...] }
}
```

---

### POST `/learning/complete` 🔒

Mark a course as completed.

**Request Body:**
```json
{ "courseTitle": "TypeScript Fundamentals" }
```

**Response (200):**
```json
{
  "success": true,
  "message": "Completed: TypeScript Fundamentals",
  "user": { "xp": 200, "level": "Intermediate", "badges": [...] }
}
```

---

### GET `/learning/progress` 🔒

Get learning progress (in-progress and completed courses).

**Response (200):**
```json
{
  "success": true,
  "inProgress": [
    { "title": "React Advanced", "skill": "React", "startedAt": "2026-04-10T..." }
  ],
  "completed": [
    { "title": "TypeScript Fundamentals", "skill": "TypeScript", "startedAt": "...", "completedAt": "..." }
  ]
}
```

---

## 9. Growth & Stats Endpoints

### GET `/growth/stats` 🔒

Get user growth statistics.

**Response (200):**
```json
{
  "success": true,
  "stats": {
    "analysesCount": 5,
    "completedCourses": 3,
    "xp": 250,
    "level": "Intermediate",
    "badges": 4,
    "latestScores": { "overall": 78, "ats": 75, ... }
  }
}
```

---

### GET `/growth/history` 🔒

Get score history across all CV analyses (for progress charts).

**Response (200):**
```json
{
  "success": true,
  "history": [
    {
      "label": "Analysis 1",
      "date": "2026-03-01T...",
      "fileName": "cv_v1.pdf",
      "careerReadiness": 60,
      "skillMatch": 55,
      "experience": 45,
      "cvQuality": 65,
      "marketCompetitiveness": 50
    },
    {
      "label": "Analysis 2",
      "date": "2026-04-01T...",
      "fileName": "cv_v2.pdf",
      "careerReadiness": 75,
      "skillMatch": 80,
      "experience": 60,
      "cvQuality": 78,
      "marketCompetitiveness": 70
    }
  ]
}
```

---

## 10. Recruiter Agent Endpoints

> [!IMPORTANT]
> Scout and outreach management endpoints require `recruiter` role. Inbox endpoints are for candidates.

### GET `/recruiter-agent/health` 🔒 👔

Check if the AI scouting service (Ollama) is available.

**Response:** `{ "success": true, "ollamaAvailable": true, "modelLoaded": true }`

---

### POST `/recruiter-agent/scout/:jobId` 🔒 👔

AI scans all candidates and generates personalized outreach messages.

**Request Body:**
```json
{ "minMatchScore": 85 }
```

**Response (200):**
```json
{
  "success": true,
  "message": "AI Recruiter scouted 50 candidates. 3 new outreach messages sent.",
  "scoutedCount": 50,
  "matchedCount": 5,
  "outreachSent": 3,
  "results": [
    {
      "candidate": "Ahmed Hassan",
      "matchScore": 92,
      "interviewScore": 85,
      "messagePreview": "Hi Ahmed! I noticed your impressive React and Node.js skills...",
      "source": "ollama",
      "outreachId": "663f...",
      "status": "sent"
    }
  ]
}
```

---

### GET `/recruiter-agent/outreach/:jobId` 🔒 👔

Get all outreach messages for a specific job.

**Response:**
```json
{
  "success": true,
  "outreaches": [
    {
      "_id": "...",
      "candidate": { "name": "Ahmed", "email": "...", "level": "Intermediate" },
      "message": "Hi Ahmed...",
      "candidateSnapshot": { ... },
      "status": "read",
      "createdAt": "..."
    }
  ]
}
```

---

### GET `/recruiter-agent/outreach-detail/:outreachId` 🔒 👔

Get full details of a single outreach.

---

### GET `/recruiter-agent/inbox` 🔒

**For candidates.** Get all recruiter messages sent to the current user.

**Response:**
```json
{
  "success": true,
  "messages": [
    {
      "_id": "...",
      "recruiter": { "name": "Sara", "companyName": "TechCorp" },
      "job": { "title": "Frontend Developer", "companyName": "TechCorp", "location": "Cairo" },
      "message": "Hi Ahmed! We noticed your impressive profile...",
      "status": "sent",
      "createdAt": "..."
    }
  ],
  "unreadCount": 2
}
```

---

### PUT `/recruiter-agent/inbox/:outreachId/read` 🔒

Mark a recruiter message as read.

**Response:** `{ "success": true, "outreach": { ... } }`

---

### PUT `/recruiter-agent/inbox/:outreachId/respond` 🔒

Respond to a recruiter's outreach.

**Request Body:**
```json
{
  "response": "interested",
  "message": "I'm very interested in this opportunity!"
}
```

Values for `response`: `"interested"` | `"declined"`

---

## 11. Notifications

> [!NOTE]
> Notifications are managed through the Admin panel. For mobile, you can poll the notifications endpoint or implement push notifications separately.

Notification model supports types: `announcement`, `alert`, `maintenance`, `account`, `job_moderation`, `campaign`

Priority levels: `low`, `normal`, `high`, `urgent`

---

## Data Models

### User Object

```json
{
  "id": "MongoDB ObjectId",
  "name": "string",
  "email": "string",
  "role": "user | recruiter | admin | super_admin",
  "companyName": "string (recruiters)",
  "selectedCareerTrack": "string | null",
  "onboardingComplete": "boolean",
  "xp": "number",
  "level": "Beginner | Intermediate | Job-Ready | Market-Competitive",
  "badges": [{ "id": "string", "name": "string", "icon": "emoji", "earnedAt": "date" }],
  "subscription": { "tier": "free | pro | premium", "startDate": "date", "endDate": "date" },
  "settings": { "theme": "light | dark", "emailNotifications": "boolean", "weeklyReport": "boolean" }
}
```

### XP Level Thresholds

| Level | XP Required |
|-------|-------------|
| Beginner | 0 |
| Intermediate | 150 |
| Job-Ready | 300 |
| Market-Competitive | 500 |

### Available Badges

| Badge ID | Name | Icon | XP Award | Trigger |
|----------|------|------|----------|---------|
| `first_analysis` | First Analysis | 🎯 | 25 | Upload/analyze first CV |
| `cv_builder` | CV Builder | 🏗️ | 25 | Generate CV from builder |
| `cv_upgraded` | CV Upgraded | ✨ | 25 | Enhance a CV |
| `learner` | Active Learner | 📚 | 25 | Start a course |
| `achiever` | Goal Achiever | 🏆 | 25 | Complete a course |
| `interview_verified` | Interview Verified | ✅ | 25 | Pass an interview |

---

## Error Handling

### Standard Error Response

All error responses follow this format:

```json
{
  "success": false,
  "message": "Human-readable error description"
}
```

### HTTP Status Code Reference

| Code | Meaning | When |
|------|---------|------|
| `200` | Success | GET/PUT succeeded |
| `201` | Created | POST created a new resource |
| `400` | Bad Request | Invalid input, missing fields, duplicate data |
| `401` | Unauthorized | No token, expired token, invalid token |
| `403` | Forbidden | Banned account, wrong role, insufficient match score |
| `404` | Not Found | Resource doesn't exist |
| `410` | Gone | Interview expired |
| `429` | Too Many Requests | Rate limit hit or cooldown period |
| `500` | Server Error | Internal server error |

---

## Mobile Integration Notes

### 1. Token Management

```
// On Login/Register:
1. Extract `token` from response body
2. Store in secure storage (Keychain/Keystore)
3. Set as default header for all API calls:
   Authorization: Bearer <stored_token>

// On 401 response:
1. Clear stored token
2. Redirect to login screen
```

### 2. File Upload (CV)

For Flutter (Dio example):
```dart
FormData formData = FormData.fromMap({
  'cv': await MultipartFile.fromFile(filePath, filename: 'cv.pdf'),
});
Response response = await dio.post('/api/cv/upload', data: formData);
```

For React Native (axios example):
```javascript
const formData = new FormData();
formData.append('cv', { uri: fileUri, type: 'application/pdf', name: 'cv.pdf' });
await axios.post('/api/cv/upload', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
```

### 3. CORS Configuration

The server is configured to accept requests from the mobile app. For local development on the same network, use your machine's LAN IP address (e.g., `http://192.168.1.x:5000/api`).

### 4. Offline Handling

- Cache the user profile locally after login
- Cache job listings for offline browsing
- Queue CV uploads and applications for when connectivity returns
- Chat history is already ephemeral — store locally on device

### 5. Onboarding Flow

```
1. Register → receive token + user (onboardingComplete: false)
2. GET /settings/career-tracks → display career track picker
3. PUT /settings/career-track → user selects a track
4. User now has onboardingComplete: true → show main app
```

### 6. Interview Flow

```
1. GET /jobs → browse jobs
2. GET /jobs/:id → view job details
3. POST /jobs/:id/apply → apply (need skills data)
4. POST /interview/start → start AI interview (need ≥60% match)
5. Loop: POST /interview/evaluate → submit each answer
6. POST /interview/complete → finish interview, get results
7. GET /interview/:jobId/status → check status anytime
```

### 7. Polling Recommendations

| Resource | Interval | Notes |
|----------|----------|-------|
| `/auth/me` | On app resume | Refresh user data |
| `/recruiter-agent/inbox` | 60s | Check for new recruiter messages |
| `/jobs` | 5 min | Refresh job listings |
| `/growth/stats` | On dashboard load | User progress |

---

> [!TIP]
> **For Postman/Insomnia testing:** Import the base URL as an environment variable and set the `Authorization` header globally after login. All endpoints return a consistent `{ success, ...data }` format.
