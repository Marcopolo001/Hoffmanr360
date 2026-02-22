// ============================================================================
// manifest.json - PWA Configuration
// ============================================================================

{
  "name": "Hoffman 360 - מערכת ניהול שיפוצים",
  "short_name": "Hoffman 360",
  "description": "מערכת ניהול שיפוצים מתקדמת עם OCR, AI ו-Cloud Storage",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "dir": "rtl",
  "lang": "he-IL",
  "theme_color": "#1F6B4F",
  "background_color": "#ffffff",
  "icons": [
    {
      "src": "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect fill='%231F6B4F' width='192' height='192'/><text x='50%' y='50%' font-size='120' font-weight='bold' fill='white' text-anchor='middle' dominant-baseline='central'>H</text><text x='50%' y='75%' font-size='40' fill='%2327AE60' text-anchor='middle' dominant-baseline='central'>360</text></svg>",
      "sizes": "192x192",
      "type": "image/svg+xml",
      "purpose": "any"
    },
    {
      "src": "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><rect fill='%231F6B4F' width='512' height='512'/><text x='50%' y='50%' font-size='300' font-weight='bold' fill='white' text-anchor='middle' dominant-baseline='central'>H</text><text x='50%' y='75%' font-size='100' fill='%2327AE60' text-anchor='middle' dominant-baseline='central'>360</text></svg>",
      "sizes": "512x512",
      "type": "image/svg+xml",
      "purpose": "any maskable"
    }
  ],
  "categories": ["business", "productivity"],
  "screenshots": [
    {
      "src": "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 540 720'><rect fill='%23f5f5f5' width='540' height='720'/><rect fill='%231F6B4F' width='540' height='100'/><text x='270' y='60' font-size='40' font-weight='bold' fill='white' text-anchor='middle'>Hoffman 360</text><text x='270' y='200' font-size='30' fill='%231F6B4F' text-anchor='middle'>📊 ניהול שיפוצים</text><text x='270' y='280' font-size='24' fill='%23666' text-anchor='middle'>• OCR Blueprint Analysis</text><text x='270' y='340' font-size='24' fill='%23666' text-anchor='middle'>• AI Photo Detection</text><text x='270' y='400' font-size='24' fill='%23666' text-anchor='middle'>• Voice Transcription</text><text x='270' y='460' font-size='24' fill='%23666' text-anchor='middle'>• PDF Quote Generation</text></svg>",
      "sizes": "540x720",
      "type": "image/svg+xml"
    }
  ],
  "shortcuts": [
    {
      "name": "צור פרויקט חדש",
      "short_name": "פרויקט חדש",
      "description": "צור פרויקט שיפוץ חדש",
      "url": "/project/new",
      "icons": [
        {
          "src": "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect fill='%2327AE60' width='192' height='192'/><text x='96' y='96' font-size='120' text-anchor='middle' dominant-baseline='central'>+</text></svg>",
          "sizes": "192x192"
        }
      ]
    },
    {
      "name": "צור הצעה",
      "short_name": "הצעה",
      "description": "צור הצעת מחיר חדשה",
      "url": "/quotes",
      "icons": [
        {
          "src": "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect fill='%23FFC107' width='192' height='192'/><text x='96' y='96' font-size='120' text-anchor='middle' dominant-baseline='central'>💰</text></svg>",
          "sizes": "192x192"
        }
      ]
    }
  ],
  "prefer_related_applications": false,
  "permissions": [
    "camera",
    "microphone",
    "geolocation",
    "notifications"
  ]
}

---

// ============================================================================
// service-worker.js - PWA Service Worker
// ============================================================================

const CACHE_NAME = 'hoffman360-v1';
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/offline.html',
  '/css/style.css',
  '/js/app.js'
];

// Install event - cache resources
self.addEventListener('install', event => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Caching app shell');
        return cache.addAll(URLS_TO_CACHE).catch(() => {
          console.log('Some resources could not be cached');
        });
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean old caches
self.addEventListener('activate', event => {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // API calls - network first
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Cache successful API responses
          if (response.ok) {
            const cache = caches.open(CACHE_NAME);
            cache.then(c => c.put(request, response.clone()));
          }
          return response;
        })
        .catch(() => {
          // Return cached response if network fails
          return caches.match(request);
        })
    );
    return;
  }

  // Static resources - cache first
  event.respondWith(
    caches.match(request)
      .then(response => {
        if (response) {
          return response;
        }

        return fetch(request)
          .then(response => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type === 'error') {
              return response;
            }

            // Clone the response
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // Return offline page if both cache and network fail
            return caches.match('/offline.html');
          });
      })
  );
});

// Background sync for offline quote submission
self.addEventListener('sync', event => {
  if (event.tag === 'sync-quotes') {
    event.waitUntil(
      fetch('/api/quotes/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })
    );
  }
});

// Push notifications
self.addEventListener('push', event => {
  const data = event.data.json();
  const options = {
    body: data.body,
    icon: '/img/icon-192.png',
    badge: '/img/icon-192.png',
    tag: data.tag || 'notification',
    requireInteraction: false
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' })
      .then(clientList => {
        // Check if window already open
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        // Open new window
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
  );
});

---

// ============================================================================
// index.html - Add this to HEAD section
// ============================================================================

<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#1F6B4F">
    <meta name="description" content="Hoffman 360 - מערכת ניהול שיפוצים מלאה עם OCR, AI ו-PDF">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Hoffman 360">
    
    <!-- PWA Manifest -->
    <link rel="manifest" href="/manifest.json">
    
    <!-- App Icons -->
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect fill='%231F6B4F' width='192' height='192'/><text x='96' y='96' font-size='120' font-weight='bold' fill='white' text-anchor='middle' dominant-baseline='central'>H</text></svg>">
    <link rel="apple-touch-icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect fill='%231F6B4F' width='192' height='192'/><text x='96' y='96' font-size='120' font-weight='bold' fill='white' text-anchor='middle' dominant-baseline='central'>H</text></svg>">
    
    <!-- Title -->
    <title>Hoffman 360 - מערכת ניהול שיפוצים</title>
    
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto;
            background: #f5f5f5;
            direction: rtl;
        }
        .container { max-width: 1400px; margin: 0 auto; padding: 20px; }
        .header {
            background: linear-gradient(135deg, #1F6B4F 0%, #27AE60 100%);
            color: white;
            padding: 40px 30px;
            border-radius: 15px;
            margin-bottom: 30px;
            text-align: center;
        }
        .install-prompt {
            background: white;
            padding: 20px;
            border-radius: 10px;
            margin: 20px 0;
            box-shadow: 0 4px 15px rgba(0,0,0,0.1);
            display: none;
        }
        .install-prompt.show { display: block; }
        .btn {
            background: linear-gradient(135deg, #1F6B4F 0%, #27AE60 100%);
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 8px;
            cursor: pointer;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏗️ Hoffman 360</h1>
            <p>מערכת ניהול שיפוצים Production Ready</p>
        </div>
        
        <div id="installPrompt" class="install-prompt">
            <h3>📱 התקן כאפליקציה</h3>
            <p>לחץ כדי להוסיף את האפליקציה למסך הבית שלך</p>
            <button class="btn" id="installBtn">הוסף למסך הבית</button>
        </div>

        <!-- Rest of app content -->
    </div>

    <script>
        // ============================================================================
        // PWA Installation Logic
        // ============================================================================

        let deferredPrompt;
        const installButton = document.getElementById('installBtn');
        const installPrompt = document.getElementById('installPrompt');

        // Listen for beforeinstallprompt event
        window.addEventListener('beforeinstallprompt', e => {
            e.preventDefault();
            deferredPrompt = e;
            installPrompt.classList.add('show');
        });

        // Handle install button click
        installButton.addEventListener('click', async () => {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                console.log(`User response: ${outcome}`);
                deferredPrompt = null;
                installPrompt.classList.remove('show');
            }
        });

        // Handle app installed
        window.addEventListener('appinstalled', () => {
            console.log('PWA was installed');
            installPrompt.classList.remove('show');
        });

        // ============================================================================
        // Service Worker Registration
        // ============================================================================

        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/service-worker.js')
                    .then(registration => {
                        console.log('Service Worker registered:', registration);
                    })
                    .catch(error => {
                        console.log('Service Worker registration failed:', error);
                    });
            });
        }

        // ============================================================================
        // Push Notifications Setup
        // ============================================================================

        function setupNotifications() {
            if ('Notification' in window && navigator.serviceWorker) {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        console.log('Notifications enabled');
                    }
                });
            }
        }

        // Call on app load
        window.addEventListener('load', setupNotifications);
    </script>
</body>
</html>
