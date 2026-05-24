const CACHE_NAME = 'aionskill-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/login.html',
  '/register.html',
  '/register-trainer.html',
  '/register-employer.html',
  '/register-coo.html',
  '/register-admin.html',
  '/admin.html',
  '/trainer.html',
  '/aptitude-test.html',
  '/css/style.css',
  '/css/aptitude.css',
  '/js/firebase-config.js',
  '/js/firebase-init.js',
  '/js/auth.js',
  '/js/login.js',
  '/js/register.js',
  '/js/session.js',
  '/js/protect.js',
  '/js/student-dashboard.js',
  '/js/trainer-dashboard.js',
  '/js/admin-dashboard.js',
  '/js/employer-dashboard.js',
  '/js/coo-dashboard.js',
  '/js/analytics-dashboard.js',
  '/js/communication-dashboard.js',
  '/js/settings.js',
  '/js/aionmind.js',
  '/js/aptitude-system.js',
  '/js/aptitude-student.js',
  '/js/aptitude-admin.js',
  '/js/load-from-json.js',
  '/js/load-aptitude-questions.js',
  '/js/aptitude-data-loader.js',
  '/js/skill-media-handler.js',
  '/js/media-upload.js',
  '/js/cloudinary-upload.js',
  '/js/trainer-dashboard-v2.js',
  '/js/admin.js',
  '/js/trainer.js',
  '/js/communication-system.js',
  '/js/contract-management.js',
  '/js/background-checks.js',
  '/js/salary-negotiation.js',
  '/js/offer-letter.js',
  '/js/interview-scheduling.js',
  '/js/job-analytics.js',
  '/js/assignment-grading.js',
  '/js/quiz-system.js',
  '/js/messaging.js',
  '/js/gamification.js',
  '/dashboard/student.html',
  '/dashboard/trainer.html',
  '/dashboard/admin.html',
  '/dashboard/employer.html',
  '/dashboard/coo.html',
  '/dashboard/analytics.html',
  '/dashboard/communication.html',
  '/manifest.json',
  '/data/aptitude-questions.json',
  // External libraries
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

// Install event - cache resources
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache:', CACHE_NAME);
        // Try to cache all resources, but continue if some fail
        return Promise.all(
          urlsToCache.map(url => {
            return fetch(url, { mode: 'no-cors' })
              .then(response => {
                if (response.ok || response.type === 'opaque') {
                  return cache.put(url, response);
                }
                return Promise.resolve();
              })
              .catch(err => {
                console.log('Failed to cache:', url, err);
                return Promise.resolve();
              });
          })
        );
      })
      .catch(err => console.log('Cache open error:', err))
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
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
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', event => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Skip Firebase Realtime Database and Firestore calls, but still cache static assets
  if (event.request.url.includes('firestore.googleapis') || 
      event.request.url.includes('firebaseio') ||
      event.request.url.includes('identitytoolkit.googleapis')) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // Return cached version if available
        if (response) {
          return response;
        }

        return fetch(event.request).then(response => {
          // Don't cache non-successful responses
          if (!response || response.status !== 200 || response.type === 'error') {
            return response;
          }

          // Clone the response
          const responseToCache = response.clone();

          // Cache successful responses
          caches.open(CACHE_NAME)
            .then(cache => {
              cache.put(event.request, responseToCache);
            });

          return response;
        });
      })
      .catch(() => {
        // Return offline page ONLY for navigation requests (HTML)
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        // For everything else (JS, CSS, images), just return the error
        return null;
      })
  );
});

// Handle messages from clients
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
