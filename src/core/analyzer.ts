// src/core/analyzer.ts

// Common words to ignore in analysis to reduce noise.
const STOP_WORDS = new Set([
    'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'in', 'to', 'of', 'for', 'it', 'this', 'that', 'with',
    'from', 'by', 'be', 'or', 'as', 'are', 'was', 'were','et','aut','qui','est','est','apt','ut','quia','quo',
    'של', 'את', 'על', 'עם', 'זה', 'או', 'כי', 'אם', 'לא', 'כן', 'הוא', 'היא',
    // Technical suffixes and TLDs to filter out noise from emails and domains
    'com', 'net', 'org', 'edu', 'gov', 'mil', 'biz', 'info', 'io', 'me', 'tv', 'co', 'uk', 'il'
]);

export class TextAnalyzer {

    /**
     * Main entry point: Takes a JSON payload, extracts text, and counts words.
     * This fulfills the task requirement for simple algorithmic summarization.
     */
    public static analyzePayload(payload: any): Record<string, number> {
        const textContent = this.extractTextFromObject(payload);
        return this.computeFrequency(textContent);
    }

    /**
     * Recursively extracts all string values from a complex JSON object/array.
     */
    private static extractTextFromObject(data: any): string {
        if (!data) return '';

        if (typeof data === 'string') return data;

        if (Array.isArray(data)) {
            return data.map(item => this.extractTextFromObject(item)).join(' ');
        }

        if (typeof data === 'object') {
            return Object.values(data)
                .map(val => this.extractTextFromObject(val))
                .join(' ');
        }
        return '';
    }

    /**
     * Tokenizes text and calculates frequency (TF).
     */
    private static computeFrequency(text: string): Record<string, number> {
        const wordMap: Record<string, number> = {};

        // Normalize: lowercase -> replace non-alphanumeric (except spaces and hyphens) with space -> split by whitespace
        const tokens = text.toLowerCase()
            .replace(/[^\w\s\u0590-\u05FF-]/g, ' ')
            .split(/\s+/);

        for (let token of tokens) {
            // Apply basic stemming
            token = this.stem(token);

            // Filter out short words, stop words, and pure numbers
            if (token.length < 2 || STOP_WORDS.has(token) || /^\d+$/.test(token)) {
                continue;
            }
            wordMap[token] = (wordMap[token] || 0) + 1;
        }
        return wordMap;
    }

    /**
     * Basic stemming to unify words like 'users' and 'user'.
     */
    private static stem(word: string): string {
        // Very basic English plural removal
        if (word.length > 3 && word.endsWith('s')) {
            // Check if it's not a common word ending in 's' that isn't plural
            if (!['is', 'as', 'was', 'less', 'ness'].some(suffix => word.endsWith(suffix))) {
                return word.slice(0, -1);
            }
        }
        return word;
    }

    /**
     * Calculates upgraded TF-IDF scores using Logarithmic scaling and Smoothing.
     * TF (scaled) = 1 + log10(count)
     * IDF (smoothed) = log10(N / (1 + df)) + 1
     */
    public static computeTFIDF(
        wordStats: Record<string, number>,
        totalDocs: number,
        docFrequency: Record<string, number>
    ): Record<string, number> {
        const scores: Record<string, number> = {};
        const N = totalDocs || 1;

        for (const [word, count] of Object.entries(wordStats)) {
            const df = docFrequency[word] || 0;
            
            // 1. Logarithmic TF scaling (prevents very frequent words from dominating)
            const tf = 1 + Math.log10(count);
            
            // 2. IDF calculation with better smoothing
            // We use (1 + df) to avoid division by zero and match standard practices
            const idf = Math.log10(N / (1 + df)) + 1;
            
            scores[word] = tf * idf;
        }

        return scores;
    }

    /**
     * Smart merge of two frequency maps.
     * Ensures that existing data is not overwritten but rather updated with new occurrences.
     */
    public static mergeStats(
        existing: Record<string, number>,
        incoming: Record<string, number>
    ): Record<string, number> {
        const merged = { ...existing };

        for (const [word, count] of Object.entries(incoming)) {
            merged[word] = (merged[word] || 0) + count;
        }
        return merged;
    }
}