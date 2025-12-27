// src/core/interfaces.ts

/**
 * Represents the aggregated data for a specific API Endpoint.
 * This is the object we will store in IndexedDB as the 'Value'.
 */
export interface NetworkInsight {
    url: string;               // The Primary Key (Source 15)
    method: string;            // e.g., 'GET'
    totalRequests: number;     // How many times we fetched this URL (for aggregation context)
    lastUpdated: number;       // Timestamp

    /**
     * A map of word frequencies.
     * Key = the word, Value = count of occurrences across all responses.
     * We will use this to calculate TF (Term Frequency).
     */
    wordStats: Record<string, number>;
    /**
     * TF-IDF scores for the top words.
     * Calculated as: TF * log(N / DF)
     */
    tfidfScores?: Record<string, number>;
}

/**
 * Global statistics needed for TF-IDF calculation.
 */
export interface GlobalStats {
    id: 'global';
    totalDocuments: number;           // Total unique URLs processed (N)
    documentFrequency: Record<string, number>; // How many documents contain each word (DF)
}
