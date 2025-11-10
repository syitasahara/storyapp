const DB_NAME = "ShareYourStoryDB";
const DB_VERSION = 8; // Tingkatkan versi lagi
const STORE_STORIES = "stories";
const STORE_OUTBOX = "outbox";
const STORE_SETTINGS = "settings";
const STORE_DRAFTS = "drafts";
const STORE_FAVORITES = "favorites";

export class StoryDB {
    static db = null;
    static version = DB_VERSION;
    static isInitializing = false;
    static initializationPromise = null;

    static async init() {
        // Jika sedang initializing, return promise yang sama
        if (this.isInitializing) {
            return this.initializationPromise;
        }

        // Jika sudah ada koneksi, return
        if (this.db) {
            return this.db;
        }

        this.isInitializing = true;
        
        this.initializationPromise = new Promise((resolve, reject) => {
            console.log(`Opening IndexedDB: ${DB_NAME} version ${DB_VERSION}`);
            
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error("IndexedDB open error:", event.target.error);
                this.isInitializing = false;
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                console.log("IndexedDB opened successfully");
                this.db = event.target.result;
                this.isInitializing = false;
                
                // Handle database version change
                this.db.onversionchange = (event) => {
                    console.log('Database version change detected, closing connection');
                    this.db.close();
                    this.db = null;
                    this.showUserNotification('Database diperbarui. Silakan refresh halaman.');
                };

                this.db.onerror = (event) => {
                    console.error("Database error:", event.target.error);
                };

                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                console.log(`Database upgrade needed from version ${event.oldVersion} to ${DB_VERSION}`);
                const db = event.target.result;
                
                try {
                    this.createStores(db, event.oldVersion);
                    console.log('Database upgrade completed successfully');
                } catch (upgradeError) {
                    console.error('Database upgrade failed:', upgradeError);
                    // Jika upgrade gagal, coba buat database baru
                    this.handleUpgradeFailure(db);
                }
            };

            request.onblocked = (event) => {
                console.warn("Database upgrade blocked by other tabs");
                this.showUserNotification('Tutup tab lain yang menggunakan aplikasi ini untuk melanjutkan.');
                
                // Coba lagi setelah 2 detik
                setTimeout(() => {
                    console.log("Retrying database connection...");
                    this.db = null;
                    this.isInitializing = false;
                    resolve(this.init());
                }, 2000);
            };
        });

        return this.initializationPromise;
    }

    static createStores(db, oldVersion) {
        // Jika oldVersion adalah 0, berarti database baru
        if (oldVersion === 0) {
            this.createAllStores(db);
            return;
        }

        // Migrasi bertahap berdasarkan versi
        for (let version = oldVersion; version < DB_VERSION; version++) {
            console.log(`Migrating from version ${version} to ${version + 1}`);
            this.migrateVersion(db, version, version + 1);
        }
    }

    static createAllStores(db) {
        console.log("Creating all stores for new database");
        
        // Stories store
        const storiesStore = db.createObjectStore(STORE_STORIES, { keyPath: "id" });
        storiesStore.createIndex("createdAt", "createdAt", { unique: false });
        storiesStore.createIndex("name", "name", { unique: false });
        storiesStore.createIndex("description", "description", { unique: false });
        storiesStore.createIndex("isSynced", "isSynced", { unique: false });
        storiesStore.createIndex("hasLocation", "hasLocation", { unique: false });
        storiesStore.createIndex("lastUpdated", "lastUpdated", { unique: false });
        storiesStore.createIndex("offlineId", "offlineId", { unique: true });

        // Favorites store
        const favoritesStore = db.createObjectStore(STORE_FAVORITES, { keyPath: "id" });
        favoritesStore.createIndex("storyId", "storyId", { unique: true });
        favoritesStore.createIndex("createdAt", "createdAt", { unique: false });
        favoritesStore.createIndex("name", "name", { unique: false });

        // Outbox store
        const outboxStore = db.createObjectStore(STORE_OUTBOX, {
            keyPath: "id",
            autoIncrement: true,
        });
        outboxStore.createIndex("createdAt", "createdAt", { unique: false });
        outboxStore.createIndex("status", "status", { unique: false });
        outboxStore.createIndex("retryCount", "retryCount", { unique: false });
        outboxStore.createIndex("type", "type", { unique: false });

        // Settings store
        const settingsStore = db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });

        // Drafts store
        const draftsStore = db.createObjectStore(STORE_DRAFTS, {
            keyPath: "id",
            autoIncrement: true,
        });
        draftsStore.createIndex("createdAt", "createdAt", { unique: false });
        draftsStore.createIndex("updatedAt", "updatedAt", { unique: false });
        draftsStore.createIndex("title", "title", { unique: false });
    }

    static migrateVersion(db, fromVersion, toVersion) {
        switch (fromVersion) {
            case 0:
            case 1:
            case 2:
            case 3:
            case 4:
            case 5:
            case 6:
            case 7:
                // Untuk versi 8, pastikan favorites store ada
                if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
                    console.log("Creating favorites store during migration");
                    const favoritesStore = db.createObjectStore(STORE_FAVORITES, { keyPath: "id" });
                    favoritesStore.createIndex("storyId", "storyId", { unique: true });
                    favoritesStore.createIndex("createdAt", "createdAt", { unique: false });
                    favoritesStore.createIndex("name", "name", { unique: false });
                }
                break;
            default:
                console.log(`No migration needed from version ${fromVersion}`);
        }
    }

    static handleUpgradeFailure(db) {
        console.error('Database upgrade failed, closing connection');
        db.close();
        this.db = null;
        
        // Coba buat database baru
        this.recreateDatabase();
    }

    static async recreateDatabase() {
        console.log('Attempting to recreate database');
        try {
            // Hapus database yang lama
            await this.deleteDatabase();
            
            // Buat yang baru
            this.db = null;
            return await this.init();
        } catch (error) {
            console.error('Failed to recreate database:', error);
            throw error;
        }
    }

    static async deleteDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(DB_NAME);

            request.onsuccess = () => {
                console.log("Database deleted successfully");
                this.db = null;
                resolve();
            };

            request.onerror = () => {
                console.error("Error deleting database:", request.error);
                reject(request.error);
            };

            request.onblocked = () => {
                console.warn("Database deletion blocked");
                reject(new Error("Database deletion blocked by other tabs"));
            };
        });
    }

    static showUserNotification(message) {
        // Show notification to user
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('ShareYourStory', {
                body: message,
                icon: '/icons/icon-192x192.png'
            });
        } else {
            // Fallback: show alert
            console.warn('User notification:', message);
        }
    }

    static async ensureConnection() {
        try {
            return await this.init();
        } catch (error) {
            console.error("Database connection failed:", error);
            
            // Coba recreate database jika gagal
            if (error.name === 'VersionError' || error.message.includes('blocked')) {
                console.log('Attempting to recover from database error...');
                try {
                    return await this.recreateDatabase();
                } catch (recoveryError) {
                    console.error('Database recovery failed:', recoveryError);
                    throw recoveryError;
                }
            }
            
            throw error;
        }
    }

    // ========== FAVORITE METHODS dengan Error Handling ========== //

    static async addToFavorites(story) {
        try {
            const db = await this.ensureConnection();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readwrite");
                const store = tx.objectStore(STORE_FAVORITES);

                const favoriteItem = {
                    id: `fav_${story.id}_${Date.now()}`,
                    storyId: story.id,
                    storyData: story,
                    createdAt: new Date().toISOString(),
                    name: story.name,
                    description: story.description,
                    photoUrl: story.photoUrl,
                    lat: story.lat,
                    lon: story.lon
                };

                const request = store.put(favoriteItem);

                request.onsuccess = () => {
                    console.log("Story added to favorites:", story.id);
                    resolve(favoriteItem);
                };

                request.onerror = (e) => {
                    console.error("Add to favorites error:", e);
                    reject(new Error("Failed to add story to favorites"));
                };
            });
        } catch (error) {
            console.error("Database error in addToFavorites:", error);
            throw error;
        }
    }

    static async removeFromFavorites(storyId) {
        try {
            const db = await this.ensureConnection();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readwrite");
                const store = tx.objectStore(STORE_FAVORITES);
                
                const index = store.index("storyId");
                const request = index.get(storyId);

                request.onsuccess = () => {
                    const favorite = request.result;
                    if (favorite) {
                        const deleteRequest = store.delete(favorite.id);
                        deleteRequest.onsuccess = () => {
                            console.log("Story removed from favorites:", storyId);
                            resolve(true);
                        };
                        deleteRequest.onerror = (e) => {
                            console.error("Remove from favorites error:", e);
                            reject(new Error("Failed to remove story from favorites"));
                        };
                    } else {
                        resolve(false);
                    }
                };

                request.onerror = (e) => {
                    console.error("Find favorite error:", e);
                    reject(new Error("Failed to find favorite story"));
                };
            });
        } catch (error) {
            console.error("Database error in removeFromFavorites:", error);
            throw error;
        }
    }

    static async getFavoriteStories() {
        try {
            const db = await this.ensureConnection();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readonly");
                const request = tx.objectStore(STORE_FAVORITES).getAll();

                request.onsuccess = () => {
                    const favorites = request.result;
                    favorites.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                    resolve(favorites);
                };

                request.onerror = (e) => {
                    console.error("Get favorites error:", e);
                    reject(new Error("Failed to get favorite stories"));
                };
            });
        } catch (error) {
            console.error("Database error in getFavoriteStories:", error);
            return [];
        }
    }

    static async isFavorite(storyId) {
        try {
            const db = await this.ensureConnection();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readonly");
                const index = tx.objectStore(STORE_FAVORITES).index("storyId");
                const request = index.get(storyId);

                request.onsuccess = () => {
                    resolve(!!request.result);
                };

                request.onerror = (e) => {
                    console.error("Check favorite error:", e);
                    reject(new Error("Failed to check favorite status"));
                };
            });
        } catch (error) {
            console.error("Database error in isFavorite:", error);
            return false;
        }
    }

    // ... existing methods (getFavorite, clearFavorites, etc.) ...

    static async healthCheck() {
        try {
            const db = await this.ensureConnection();
            return {
                status: 'healthy',
                version: DB_VERSION,
                stores: Array.from(db.objectStoreNames),
                connection: 'established'
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                error: error.message,
                connection: 'failed'
            };
        }
    }

    static async forceRefresh() {
        console.log('Forcing database refresh');
        this.db = null;
        this.isInitializing = false;
        return await this.init();
    }
}

// Export singleton instance
export const storyDB = {
    async init() {
        return StoryDB.init();
    },

    // Favorite methods
    async addToFavorites(story) {
        return StoryDB.addToFavorites(story);
    },
    async removeFromFavorites(storyId) {
        return StoryDB.removeFromFavorites(storyId);
    },
    async getFavoriteStories() {
        return StoryDB.getFavoriteStories();
    },
    async isFavorite(storyId) {
        return StoryDB.isFavorite(storyId);
    },
    async getFavorite(storyId) {
        return StoryDB.getFavorite(storyId);
    },
    async clearFavorites() {
        return StoryDB.clearFavorites();
    },

    // Utility methods
    async getDatabaseSize() {
        return StoryDB.getDatabaseSize();
    },
    async clearDatabase() {
        return StoryDB.clearDatabase();
    },
    async isSupported() {
        return StoryDB.isSupported();
    },
    async healthCheck() {
        return StoryDB.healthCheck();
    },
    async forceRefresh() {
        return StoryDB.forceRefresh();
    }
};