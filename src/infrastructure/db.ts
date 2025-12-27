// src/infrastructure/db.ts
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { NetworkInsight, GlobalStats } from '../core/interfaces';
import { AppConfig } from '../core/config';

interface InsightsDB extends DBSchema {
    insights: {
        key: string;
        value: NetworkInsight;
    };
    global_stats: {
        key: string;
        value: GlobalStats;
    };
}

export class InsightsRepository {
    private readonly DB_VERSION = 2;

    /**
     * Private helper to obtain a database connection.
     * We open the connection on each call to avoid stale connection issues in the Service Worker.
     */
    private async getDb(): Promise<IDBPDatabase<InsightsDB>> {
        return openDB<InsightsDB>(AppConfig.db.name, this.DB_VERSION, {
            upgrade(db) {
                if (!db.objectStoreNames.contains(AppConfig.db.storeName)) {
                    db.createObjectStore(AppConfig.db.storeName, { keyPath: 'url' });
                }
                if (!db.objectStoreNames.contains('global_stats')) {
                    db.createObjectStore('global_stats', { keyPath: 'id' });
                }
            },
        });
    }

    public async get(url: string): Promise<NetworkInsight | undefined> {
        const db = await this.getDb(); // בקשת חיבור טרי
        return db.get(AppConfig.db.storeName, url);
    }

    public async save(insight: NetworkInsight): Promise<void> {
        const db = await this.getDb(); // בקשת חיבור טרי
        await db.put(AppConfig.db.storeName, insight);
    }

    public async getAll(): Promise<NetworkInsight[]> {
        const db = await this.getDb(); // בקשת חיבור טרי
        return db.getAll(AppConfig.db.storeName);
    }

    public async clearAll(): Promise<void> {
        const db = await this.getDb();
        await db.clear(AppConfig.db.storeName);
        await db.clear('global_stats');
    }

    public async getGlobalStats(): Promise<GlobalStats> {
        const db = await this.getDb();
        const stats = await db.get('global_stats', 'global');
        return stats || { id: 'global', totalDocuments: 0, documentFrequency: {} };
    }

    public async saveGlobalStats(stats: GlobalStats): Promise<void> {
        const db = await this.getDb();
        await db.put('global_stats', stats);
    }
}

export const repository = new InsightsRepository();