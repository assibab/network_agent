# Network Intelligence Agent

An intelligent network monitoring tool that analyzes HTTP traffic in real-time using Service Workers and TF-IDF analysis.

## Features
- **Zero-latency interception**: Uses Service Workers to intercept and analyze network requests in the background without blocking the UI.
- **TF-IDF Analysis**: Extracts meaningful keywords from JSON responses, filtering out common "stop words" and boilerplate data.
- **Persistent Storage**: Saves aggregated insights in IndexedDB.
- **Race Condition Protection**: Implements a URL-based Mutex to ensure data integrity during concurrent requests.
- **Modern Tech Stack**: Built with TypeScript, Vite, and `idb`.

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation
1. Clone the repository:
   ```bash
   git clone <your-repository-url>
   cd network-agent
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Theoretical Discussion
For a deep dive into the architecture, storage strategies, and security considerations, see [ARCHITECTURE_HW.md](./ARCHITECTURE_HW.md).

## Project Structure
- `src/core`: Core logic including the `TextAnalyzer` and configuration.
- `src/infrastructure`: Data access layer (IndexedDB).
- `src/ui`: Main UI and Service Worker registration.
- `src/sw.ts`: Service Worker logic for network interception and background processing.
