// Simple IndexedDB implementation sebagai fallback
const DB_NAME = "StoryAppDB";
const DB_VERSION = 1;
const STORE_FAVORITES = "favorites";

class SimpleStoryDB {
    static async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => reject(request.error);
            
            request.onsuccess = () => resolve(request.result);
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
                    db.createObjectStore(STORE_FAVORITES, { keyPath: "storyId" });
                }
            };
        });
    }

    static async addToFavorites(story) {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readwrite");
                const store = tx.objectStore(STORE_FAVORITES);
                
                const favorite = {
                    storyId: story.id,
                    storyData: story,
                    createdAt: new Date().toISOString()
                };
                
                const request = store.put(favorite);
                request.onsuccess = () => resolve(favorite);
                request.onerror = () => reject(new Error("Failed to add favorite"));
            });
        } catch (error) {
            console.error('SimpleDB addToFavorites error:', error);
            throw error;
        }
    }

    static async removeFromFavorites(storyId) {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readwrite");
                const store = tx.objectStore(STORE_FAVORITES);
                const request = store.delete(storyId);
                
                request.onsuccess = () => resolve(true);
                request.onerror = () => reject(new Error("Failed to remove favorite"));
            });
        } catch (error) {
            console.error('SimpleDB removeFromFavorites error:', error);
            throw error;
        }
    }

    static async getFavoriteStories() {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readonly");
                const store = tx.objectStore(STORE_FAVORITES);
                const request = store.getAll();
                
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(new Error("Failed to get favorites"));
            });
        } catch (error) {
            console.error('SimpleDB getFavoriteStories error:', error);
            return [];
        }
    }

    static async isFavorite(storyId) {
        try {
            const db = await this.init();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_FAVORITES], "readonly");
                const store = tx.objectStore(STORE_FAVORITES);
                const request = store.get(storyId);
                
                request.onsuccess = () => resolve(!!request.result);
                request.onerror = () => reject(new Error("Failed to check favorite"));
            });
        } catch (error) {
            console.error('SimpleDB isFavorite error:', error);
            return false;
        }
    }
}

export const simpleStoryDB = {
    async addToFavorites(story) {
        return SimpleStoryDB.addToFavorites(story);
    },
    async removeFromFavorites(storyId) {
        return SimpleStoryDB.removeFromFavorites(storyId);
    },
    async getFavoriteStories() {
        return SimpleStoryDB.getFavoriteStories();
    },
    async isFavorite(storyId) {
        return SimpleStoryDB.isFavorite(storyId);
    }
};