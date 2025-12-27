/// <reference lib="webworker" />
export type {};
declare const self: ServiceWorkerGlobalScope;

import { repository } from './infrastructure/db';
import { TextAnalyzer } from './core/analyzer';
import type {NetworkInsight} from './core/interfaces';
import { AppConfig } from './core/config';

// Communication channel for UI updates
const channel = new BroadcastChannel('network-events');

/**
 * URL-based Mutex to prevent race conditions when multiple requests
 * to the same endpoint update the database simultaneously.
 */
class UrlMutex {
    private locks: Map<string, Promise<void>> = new Map();

    async acquire(url: string): Promise<() => void> {
        while (this.locks.has(url)) {
            await this.locks.get(url);
        }
        let releaseLock: () => void;
        const lockPromise = new Promise<void>((resolve) => {
            releaseLock = () => {
                this.locks.delete(url);
                resolve();
            };
        });
        this.locks.set(url, lockPromise);
        return releaseLock!;
    }
}
const mutex = new UrlMutex();


// --- LIFECYCLE EVENTS ---

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event: ExtendableEvent) => {
    event.waitUntil(self.clients.claim());
});


// --- MAIN LOGIC ---

self.addEventListener('fetch', (event: FetchEvent) => {
    const request = event.request;

    // Filter logic using Config
    if (request.method !== 'GET' || !request.url.startsWith(AppConfig.api.baseUrl)) {
        return;
    }

    event.respondWith(handleRequest(request));
});

async function handleRequest(request: Request): Promise<Response> {
    try {
        const response = await fetch(request);
        const responseClone = response.clone();

        // Offload processing to background to avoid blocking the main response
        processResponseInBackground(request.url, responseClone);

        return response;
    } catch (error) {
        throw error;
    }
}

async function processResponseInBackground(url: string, response: Response) {
    let release: (() => void) | undefined;
    try {
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            return;
        }

        const data = await response.json();
        const newStats = TextAnalyzer.analyzePayload(data);

        // Critical Section start
        release = await mutex.acquire(url);
        
        // 1. Get existing data and global stats
        const [existing, globalStats] = await Promise.all([
            repository.get(url),
            repository.getGlobalStats()
        ]);

        // 2. Update Global Stats (Document Frequency)
        if (!existing) {
            globalStats.totalDocuments += 1;
            // First time seeing this URL - increment DF for all words in it
            for (const word of Object.keys(newStats)) {
                globalStats.documentFrequency[word] = (globalStats.documentFrequency[word] || 0) + 1;
            }
        } else {
            // URL exists - check if new words appeared that weren't there before
            for (const word of Object.keys(newStats)) {
                if (!(word in existing.wordStats)) {
                    globalStats.documentFrequency[word] = (globalStats.documentFrequency[word] || 0) + 1;
                }
            }
        }

        let finalRecord: NetworkInsight;

        // 3. Logic to Create or Update
        if (existing) {
            finalRecord = {
                ...existing,
                totalRequests: existing.totalRequests + 1,
                lastUpdated: Date.now(),
                wordStats: TextAnalyzer.mergeStats(existing.wordStats, newStats)
            };
        } else {
            finalRecord = {
                url,
                method: 'GET',
                totalRequests: 1,
                lastUpdated: Date.now(),
                wordStats: newStats
            };
        }

        // 4. Calculate TF-IDF
        finalRecord.tfidfScores = TextAnalyzer.computeTFIDF(
            finalRecord.wordStats,
            globalStats.totalDocuments,
            globalStats.documentFrequency
        );

        // 5. Save everything
        await Promise.all([
            repository.save(finalRecord),
            repository.saveGlobalStats(globalStats)
        ]);
        
        console.log(`[SW] Updated: ${url} (Total Docs: ${globalStats.totalDocuments})`);

        // 4. Send Success Message to UI
        channel.postMessage({
            type: 'PROCESS_COMPLETE',
            url: url
        });

    } catch (err) {
        console.error('[SW] Processing failed:', err);
    } finally {
        if (release) {
            release();
        }
    }
}