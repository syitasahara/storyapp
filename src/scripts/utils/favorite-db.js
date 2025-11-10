const DB_NAME = 'StoryFavorites';
const DB_VERSION = 1;
const STORE_NAME = 'favorites';

class FavoriteDB {
    constructor() {
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => reject(request.error);
            
            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Create store if doesn't exist
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: 'storyId' });
                    store.createIndex('createdAt', 'createdAt', { unique: false });
                    console.log('Favorites store created');
                }
            };
        });
    }

    async addFavorite(story) {
        await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const favorite = {
                storyId: story.id,
                storyData: story,
                createdAt: new Date().toISOString()
            };

            const request = store.put(favorite);

            request.onsuccess = () => {
                console.log('Story added to favorites:', story.id);
                resolve(favorite);
            };

            request.onerror = () => {
                reject(new Error('Failed to add favorite'));
            };
        });
    }

    async removeFavorite(storyId) {
        await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(storyId);

            request.onsuccess = () => {
                console.log('Story removed from favorites:', storyId);
                resolve(true);
            };

            request.onerror = () => {
                reject(new Error('Failed to remove favorite'));
            };
        });
    }

    async getFavorites() {
        await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => {
                const favorites = request.result;
                // Sort by creation date (newest first)
                favorites.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                resolve(favorites);
            };

            request.onerror = () => {
                reject(new Error('Failed to get favorites'));
            };
        });
    }

    async isFavorite(storyId) {
        await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(storyId);

            request.onsuccess = () => {
                resolve(!!request.result);
            };

            request.onerror = () => {
                reject(new Error('Failed to check favorite status'));
            };
        });
    }

    async clearFavorites() {
        await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.clear();

            request.onsuccess = () => {
                console.log('All favorites cleared');
                resolve(true);
            };

            request.onerror = () => {
                reject(new Error('Failed to clear favorites'));
            };
        });
    }
}

// Export singleton instance
export const favoriteDB = new FavoriteDB();