const CACHE_NAME = "shareyourstory-v2.1.0";
const urlsToCache = [
  "/",
  "/index.html",
  "/styles/styles.css",
  "/styles/auth.css",
  "/styles/stories.css",
  "/styles/story-detail.css",
  "/styles/story-map.css",
  "/styles/create-story.css",
  "/styles/settings.css",
  "/styles/about.css",
  "/styles/responsive.css",
  "/scripts/index.js",
  "/scripts/app.js",
  "/scripts/data/api.js",
  "/scripts/utils/camera.js",
  "/scripts/utils/notification.js",
  "/scripts/utils/install-manager.js",
  "/scripts/utils/offline-storage.js",
  "/scripts/utils/indexedDB.js",
  "/scripts/utils/transition.js",
  "/scripts/utils/ui-helpers.js",
  "/scripts/routes/routes.js",
  "/scripts/routes/url-parser.js",
  "/scripts/pages/home-page.js",
  "/scripts/pages/auth/login-page.js",
  "/scripts/pages/auth/register-page.js",
  "/scripts/pages/stories/stories-page.js",
  "/scripts/pages/stories/story-detail-page.js",
  "/scripts/pages/story-map-page.js",
  "/scripts/pages/create-story-page.js",
  "/scripts/pages/settings-page.js",
  "/scripts/pages/about-page.js",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
];

const DB_VERSION = 8;

self.addEventListener("install", (event) => {
  console.log("Service Worker installing...");
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        console.log("Opened cache, adding URLs...");
        return cache.addAll(urlsToCache).catch((error) => {
          console.log(
            "Cache addAll error (some files might be missing):",
            error
          );
        });
      })
      .then(() => {
        console.log("All resources cached successfully");
        return self.skipWaiting();
      })
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  if (event.request.url.startsWith("chrome-extension://")) return;

  if (
    event.request.destination === "script" ||
    event.request.url.includes(".js")
  ) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          console.log("Serving from cache:", event.request.url);
          return response;
        }

        return fetch(event.request)
          .then((networkResponse) => {
            // Cache the new response
            if (networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, responseToCache);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            if (event.request.url.includes(".js")) {
              return new Response(
                `console.log('Module ${event.request.url} failed to load'); export default {};`,
                { headers: { "Content-Type": "application/javascript" } }
              );
            }
          });
      })
    );
  } else if (event.request.url.includes("/v1/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request);
        })
    );
  } else {
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
});

self.addEventListener("fetch", (event) => {
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }

  if (event.request.url.includes("/v1/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request);
        })
    );
  } else {
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
});

self.addEventListener("push", (event) => {
  console.log("Push event received:", event);

  let data = {};
  if (event.data) {
    data = event.data.json();
  }

  const options = {
    body: data.body || "Ada cerita baru yang menunggu untuk dibaca!",
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-72x72.png",
    tag: "story-notification",
    data: {
      url: data.url || "/#/stories",
    },
    actions: [
      {
        action: "view",
        title: "Lihat Cerita",
      },
      {
        action: "dismiss",
        title: "Tutup",
      },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "ShareYourStory", options)
  );
});

// Notification click event
self.addEventListener("notificationclick", (event) => {
  console.log("Notification click received:", event);

  event.notification.close();

  if (event.action === "view") {
    event.waitUntil(
      clients.matchAll({ type: "window" }).then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(event.notification.data.url || "/");
        }
      })
    );
  } else if (event.action === "dismiss") {
    console.log("Notification dismissed");
  } else {
    event.waitUntil(clients.openWindow(event.notification.data.url || "/"));
  }
});

// Enhanced background sync
self.addEventListener('sync', (event) => {
    console.log('Background sync event:', event.tag);

    if (event.tag === 'sync-stories') {
        event.waitUntil(
            syncOfflineStories().catch(error => {
                console.error('Background sync failed:', error);
                // Retry logic
                return self.registration.showNotification('Sync Gagal', {
                    body: 'Gagal menyinkronisasi data offline',
                    icon: '/icons/icon-192x192.png'
                });
            })
        );
    }
});

// Enhanced sync function dengan retry
async function syncOfflineStories() {
    try {
        const db = await openDB();
        const unsyncedStories = await getUnsyncedStories(db);
        const outboxItems = await getOutboxItems(db);

        console.log(`Syncing ${unsyncedStories.length} stories and ${outboxItems.length} outbox items`);

        let successCount = 0;
        let errorCount = 0;

        // Sync stories
        for (const story of unsyncedStories) {
            try {
                await syncSingleStory(story, db);
                successCount++;
            } catch (error) {
                console.error(`Failed to sync story ${story.id}:`, error);
                errorCount++;
                
                // Update retry count
                await updateStoryRetryCount(db, story.id);
            }
        }

        // Process outbox
        for (const item of outboxItems) {
            try {
                if (item.retryCount >= 3) {
                    await updateOutboxItem(db, item.id, { status: 'failed' });
                    continue;
                }

                await processOutboxItem(item, db);
                successCount++;
            } catch (error) {
                console.error(`Failed to process outbox item ${item.id}:`, error);
                errorCount++;
                
                await updateOutboxItem(db, item.id, {
                    retryCount: item.retryCount + 1,
                    lastRetry: new Date().toISOString()
                });
            }
        }

        console.log(`Background sync completed: ${successCount} successful, ${errorCount} failed`);
        
        // Show success notification if any items were synced
        if (successCount > 0) {
            await self.registration.showNotification('Sync Berhasil', {
                body: `${successCount} item berhasil disinkronisasi`,
                icon: '/icons/icon-192x192.png',
                tag: 'sync-success'
            });
        }

        return { successCount, errorCount };

    } catch (error) {
        console.error('Background sync error:', error);
        throw error;
    }
}

// Sync single story
async function syncSingleStory(story, db) {
    try {
        let photoFile = story.photo;
        if (typeof story.photo === "string" && story.photo.startsWith("data:")) {
            photoFile = dataURLtoFile(story.photo, "offline-photo.jpg");
        }

        const token = await getAuthToken(db);
        
        const response = await fetch(`${self.location.origin}/v1/stories`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: createFormData(
                story.description,
                photoFile,
                story.lat,
                story.lon
            ),
        });

        if (response.ok) {
            const result = await response.json();
            await markStoryAsSynced(db, story.id, result.id);
            console.log("Successfully synced story:", story.id);
        } else {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
    } catch (error) {
        console.error("Error syncing story:", story.id, error);
        throw error;
    }
}

// Process outbox item
async function processOutboxItem(item, db) {
    switch (item.type) {
        case 'story':
            await syncSingleStory(item.data, db);
            await updateOutboxItem(db, item.id, { status: 'completed' });
            break;
            
        case 'favorite':
            // Handle favorite sync
            await updateOutboxItem(db, item.id, { status: 'completed' });
            break;
            
        default:
            console.warn(`Unknown outbox item type: ${item.type}`);
    }
}

// Database helper functions
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("ShareYourStoryDB", 6);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            // Handle database upgrades if needed
        };
    });
}

async function getUnsyncedStories(db) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["stories"], "readonly");
        const store = transaction.objectStore("stories");
        const index = store.index("isSynced");
        const request = index.getAll(false); // Get all unsynced stories
        
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

async function getOutboxItems(db, status = 'pending') {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["outbox"], "readonly");
        const store = transaction.objectStore("outbox");
        const index = store.index("status");
        const request = status ? index.getAll(status) : store.getAll();
        
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

async function markStoryAsSynced(db, storyId, serverId) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["stories"], "readwrite");
        const store = transaction.objectStore("stories");
        
        const getRequest = store.get(storyId);
        getRequest.onsuccess = () => {
            const story = getRequest.result;
            if (story) {
                story.isSynced = true;
                story.serverId = serverId;
                story.lastUpdated = new Date().toISOString();
                story.retryCount = 0;
                
                const updateRequest = store.put(story);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            } else {
                reject(new Error('Story not found'));
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

async function updateStoryRetryCount(db, storyId) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["stories"], "readwrite");
        const store = transaction.objectStore("stories");
        
        const getRequest = store.get(storyId);
        getRequest.onsuccess = () => {
            const story = getRequest.result;
            if (story) {
                story.retryCount = (story.retryCount || 0) + 1;
                story.lastUpdated = new Date().toISOString();
                
                const updateRequest = store.put(story);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            } else {
                reject(new Error('Story not found'));
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

async function updateOutboxItem(db, id, updates) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["outbox"], "readwrite");
        const store = transaction.objectStore("outbox");
        
        const getRequest = store.get(id);
        getRequest.onsuccess = () => {
            const item = getRequest.result;
            if (item) {
                const updatedItem = { ...item, ...updates };
                const updateRequest = store.put(updatedItem);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            } else {
                reject(new Error('Outbox item not found'));
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

async function getAuthToken(db) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(["settings"], "readonly");
        const store = transaction.objectStore("settings");
        const request = store.get("authToken");
        
        request.onsuccess = () => resolve(request.result?.value || null);
        request.onerror = () => reject(request.error);
    });
}

function dataURLtoFile(dataurl, filename) {
    const arr = dataurl.split(",");
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    const u8arr = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) {
        u8arr[i] = bstr.charCodeAt(i);
    }
    return new File([u8arr], filename, { type: mime });
}

function createFormData(description, photo, lat, lon) {
    const formData = new FormData();
    formData.append("description", description);
    if (photo) formData.append("photo", photo);
    if (lat) formData.append("lat", lat);
    if (lon) formData.append("lon", lon);
    return formData;
}

// Periodic sync check
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'periodic-sync-stories') {
        console.log('Periodic sync triggered');
        event.waitUntil(syncOfflineStories());
    }
});

// Listen for messages from the main thread
self.addEventListener('message', (event) => {
    console.log('Service Worker received message:', event.data);
    
    if (event.data.type === 'TRIGGER_SYNC') {
        syncOfflineStories().then(result => {
            event.ports[0].postMessage({ 
                type: 'SYNC_RESULT', 
                success: true, 
                result 
            });
        }).catch(error => {
            event.ports[0].postMessage({ 
                type: 'SYNC_RESULT', 
                success: false, 
                error: error.message 
            });
        });
    }
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('Service Worker activating...');
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            // Force refresh all clients
            return self.clients.claim();
        })
    );
});