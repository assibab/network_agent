// src/core/config.ts

export const AppConfig = {
    db: {
        name: 'NetworkIntelligenceDB',
        storeName: 'insights',
        version: 1
    },

    api: {
        baseUrl: 'https://jsonplaceholder.typicode.com',
        endpoints: {
            users: '/users',
            posts: '/posts'
        }
    },

    logic: {
        minWordLength: 2,
        maxTopWordsToDisplay: 5
    },

    ui: {
        refreshRate: 5000
    }
} as const; // <--- הוסף את זה כאן!

// זה אומר ל-TS: "הערכים האלה הם קבועים (Literals) ולא סתם strings"

export const getApiUrl = (endpoint: string) => `${AppConfig.api.baseUrl}${endpoint}`;