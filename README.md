# HROS Frontend Application

This directory contains the Next.js production frontend for **HROS** (Human Resources Operations, Team Workspace, Project & Task Management Platform).

## Technologies
- **Framework**: Next.js 14 (App Router)
- **UI & Styling**: React 18, TypeScript, Tailwind CSS
- **Icons**: Lucide React
- **Real-Time Client**: Socket.IO Client
- **State & Auth**: React Context (`AuthContext`, `SocketContext`, `ToastProvider`)
- **API Client**: Typed HTTP fetcher connecting to `/api/v1`

## Key Pages & Workflows
- `/login`: Workspace authentication (`Welcome to HROS`)
- `/setup`: First-time primary Administrator account initialization
- `/join-workspace`: Employee invitation token acceptance & registration
- `/dashboard`: Role-aware dashboard (Executive metrics & quick actions for Admin; personal tasks & deadlines for User)
- `/projects` & `/projects/[id]`: Project portfolio, milestone progress, and team assignments
- `/tasks` & `/tasks/[id]`: Kanban board & table views, interactive checklists, comments, and progress reports
- `/reports`: Evidence submission and Admin approval decisions
- `/team`: Workspace team directory and account status toggles
- `/invitations`: Employee invitation dispatch, token lifecycle, and delivery tracking
- `/chat`: Real-time project channels and direct messaging
- `/announcements`: Company broadcasts and urgent notices
- `/analytics`: High-level operational metrics and workload allocation
- `/audit-logs`: Immutable system security and activity log
- `/profile`: Profile information, avatar upload, and password management

## Development & Production Commands
```bash
# Install dependencies
npm install

# Run development server (runs on port 3000)
npm run dev

# Build production bundle
npm run build

# Start production server
npm start
```

## Environment Configuration
See `.env.example`:
```dotenv
NEXT_PUBLIC_APP_NAME="HROS"
NEXT_PUBLIC_APP_TAGLINE="Team Workspace, HR Operations & Task Management"
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_WS_URL=http://localhost:5000
```
