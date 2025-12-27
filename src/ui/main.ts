// src/ui/main.ts
import { repository } from '../infrastructure/db.ts';
import { AppConfig, getApiUrl } from '../core/config';
import '../style.css';

const resultsDiv = document.getElementById('results') as HTMLDivElement;

// --- TOAST MANAGER ---
const toastContainer = document.getElementById('toast-container') as HTMLDivElement;

/**
 * Shared channel with the Service Worker to receive notifications 
 * when network requests have been fully processed and analyzed.
 */
const channel = new BroadcastChannel('network-events');
let processCounter = 1;

/**
 * Tracks active notification elements by URL to allow updating 
 * their status (e.g., from loading to success) once processing completes.
 */
const activeToasts = new Map<string, HTMLDivElement>();

// האזנה להודעות מה-Service Worker
channel.onmessage = (event) => {
    if (event.data.type === 'PROCESS_COMPLETE') {
        const url = event.data.url;
        const toastElement = activeToasts.get(url);

        if (toastElement) {
            // 1. שנה ל-Success
            toastElement.classList.add('success');

            // 2. מחק מהמפה
            activeToasts.delete(url);

            // 3. חכה 3 שניות ואז תעלים
            setTimeout(() => {
                toastElement.classList.add('fade-out');
                // אחרי האנימציה מחק מה-DOM
                setTimeout(() => toastElement.remove(), 500);
            }, 3000);
        }
    }
};


// 1. Register Service Worker
if ('serviceWorker' in navigator) {
    /**
     * Register the Service Worker. 
     * We use 'module' type because sw.ts uses ES modules (imports).
     * The scope '/' allows it to intercept requests from the root.
     */
    navigator.serviceWorker.register(
        new URL('../sw.ts', import.meta.url),
        { type: 'module', scope: '/' }
    )
        .then(registration => {
            console.log('[UI] SW Registered with scope:', registration.scope);
        })
        .catch(err => console.error('[UI] SW Fail:', err));
}

// 2. Button Handlers - Make Requests
document.getElementById('btnUsers')?.addEventListener('click', async () => {
    const url = getApiUrl(AppConfig.api.endpoints.users);

    // Show initial loading state. 
    // The Service Worker will notify us via BroadcastChannel once analysis is done.
    showLoader(url, 'Fetching Users Data...');

    await fetch(url);
});

document.getElementById('btnPosts')?.addEventListener('click', async () => {
    const url = getApiUrl(AppConfig.api.endpoints.posts);

    showLoader(url, 'Fetching Posts Data...');

    await fetch(url);
});

// 3. Show Insights Handler
document.getElementById('btnInsights')?.addEventListener('click', async () => {
    const allData = await repository.getAll();

    if (allData.length === 0) {
        printToScreen('No insights yet. Click the fetch buttons first!');
        return;
    }

    let html = '<h2>Stored Insights (TF-IDF Ranked)</h2>';
    allData.forEach(item => {
        // Use TF-IDF scores for ranking if available, else fallback to raw counts
        const statsToUse = item.tfidfScores || item.wordStats;
        
        const topWords = Object.entries(statsToUse)
            .sort((a, b) => b[1] - a[1])
            .slice(0, AppConfig.logic.maxTopWordsToDisplay)
            .map(([word, score]) => {
                const displayScore = score.toFixed(2);
                return `${word} (${displayScore})`;
            })
            .join(', ');

        html += `
            <div class="card">
                <h3>${item.url}</h3>
                <p><strong>Total Requests:</strong> ${item.totalRequests}</p>
                <p><strong>Last Updated:</strong> ${new Date(item.lastUpdated).toLocaleTimeString()}</p>
                <p><strong>Top Meaningful Words (TF-IDF):</strong> ${topWords}</p>
            </div>
        `;
    });

    resultsDiv.innerHTML = html;
});

document.getElementById('btnClear')?.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to delete all saved insights?')) {
        return;
    }

    try {
        await repository.clearAll();

        // 1. ניקוי המסך
        resultsDiv.innerHTML = '';
        processCounter = 1;

        // 2. הצגת ה-Toast הירוק
        showSuccessToast('Database cleared successfully!');

    } catch (err) {
        console.error(err);
        alert('Failed to clear database');
    }
});

// Helper
function printToScreen(msg: string) {
    resultsDiv.innerHTML = `<p>${msg}</p>`;
}

function showLoader(url: string, processName: string) {
    const id = processCounter++;

    // יצירת האלמנט
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <div class="loader"></div>
        <div class="check-icon">✓</div>
        <div>
            <strong>Process #${id}</strong><br>
            <span style="font-size: 0.85em">${processName}</span>
        </div>
    `;

    toastContainer.appendChild(toast);

    // שמירה במפה כדי שנוכל לעדכן אותו אחר כך
    // (אנחנו מניחים ש-URL הוא המזהה הייחודי לבקשה כרגע)
    activeToasts.set(url, toast);
}

function showSuccessToast(message: string) {
    const toast = document.createElement('div');
    // אנחנו נותנים לה ישר את המחלקה success
    toast.className = 'toast success';
    toast.innerHTML = `
        <div class="check-icon" style="display: inline-block;">✓</div>
        <div>
            <strong>System Notification</strong><br>
            <span style="font-size: 0.85em">${message}</span>
        </div>
    `;

    toastContainer.appendChild(toast);

    // הסרה אוטומטית אחרי 3 שניות
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

