import { storyApi } from '../../data/api.js';
import { favoriteDB } from '../../utils/favorite-db.js';
import { showFormattedDate } from '../../utils/ui-helpers.js';

export default class StoriesPage {
    constructor() {
        this.stories = [];
        this.currentPage = 1;
        this.hasMore = true;
        this.withLocation = false;
        this.favoriteStatus = {}; // { storyId: boolean }
    }

    async render() {
        try {
            const response = await storyApi.getStories(this.currentPage, 20, this.withLocation ? 1 : 0);
            this.stories = response.listStory || [];
            this.hasMore = (response.listStory || []).length === 20;

            // Load favorite status for all stories
            await this.loadFavoriteStatus();

        } catch (error) {
            console.error('Error loading stories:', error);
            this.stories = [];
        }

        const isLoggedIn = !!localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || '{}');

        return `
            <section class="stories-page">
                <div class="container">
                    <div class="page-header">
                        <h1>📖 Kumpulan Cerita</h1>
                        <div class="page-actions">
                            <button class="btn ${this.withLocation ? 'btn-primary' : 'btn-secondary'}" id="toggle-location">
                                ${this.withLocation ? '📍 Dengan Lokasi' : '🌍 Semua Cerita'}
                            </button>
                            <a href="#/map" class="btn btn-outline">🗺️ Lihat Peta</a>
                            <a href="#/favorites" class="btn btn-outline">❤️ Favorit Saya</a>
                            ${
                                isLoggedIn
                                    ? `<a href="#/create-story" class="btn btn-primary">✍️ Tulis Cerita</a>`
                                    : `<a href="#/login" class="btn btn-primary">🔐 Masuk untuk Menulis</a>`
                            }
                        </div>
                    </div>
                    
                    ${!isLoggedIn ? `
                        <div class="guest-notice">
                            <p>👋 Anda sedang melihat cerita sebagai tamu. <a href="#/login">Masuk</a> untuk menulis cerita kamu!</p>
                        </div>
                    ` : ''}
                    
                    ${this.stories.length === 0 ? `
                        <div class="no-stories">
                            <div class="no-stories-icon">📝</div>
                            <h3>Belum ada cerita yang tersedia</h3>
                            ${!isLoggedIn ? `
                                <p><a href="#/login" class="auth-link">Masuk</a> atau <a href="#/register" class="auth-link">daftar</a> untuk mulai berbagi cerita!</p>
                            ` : `
                                <p><a href="#/create-story" class="auth-link">Tulis cerita pertama Anda</a> dan bagikan pengalaman menarik!</p>
                            `}
                        </div>
                    ` : `
                        <div class="stories-grid">
                            ${this.stories.map(story => this.createStoryCard(story)).join('')}
                        </div>
                    `}
                    
                    ${this.hasMore ? `
                        <div class="load-more-container">
                            <button id="load-more" class="btn btn-outline">📥 Muat Lebih Banyak</button>
                        </div>
                    ` : ''}
                </div>
            </section>
        `;
    }

    createStoryCard(story) {
        const isFavorite = this.favoriteStatus[story.id] || false;
        const truncatedDescription = story.description.length > 150 
            ? story.description.substring(0, 150) + '...' 
            : story.description;

        return `
            <article class="story-card" data-story-id="${story.id}">
                <div class="story-card-header">
                    <button class="btn-favorite ${isFavorite ? 'favorited' : ''}" 
                            data-story-id="${story.id}"
                            aria-label="${isFavorite ? 'Hapus dari favorit' : 'Tambahkan ke favorit'}"
                            title="${isFavorite ? 'Hapus dari favorit' : 'Tambahkan ke favorit'}">
                        ${isFavorite ? '❤️' : '🤍'}
                    </button>
                </div>
                
                <a href="#/stories/${story.id}" class="story-link">
                    ${story.photoUrl ? `
                        <div class="story-image">
                            <img src="${story.photoUrl}" alt="Foto cerita ${story.name}" loading="lazy">
                            ${story.lat && story.lon ? '<span class="location-badge">📍</span>' : ''}
                        </div>
                    ` : `
                        <div class="story-image placeholder">
                            <div class="image-placeholder">📖</div>
                            ${story.lat && story.lon ? '<span class="location-badge">📍</span>' : ''}
                        </div>
                    `}
                    
                    <div class="story-content">
                        <div class="story-header">
                            <h3 class="story-title">${this.escapeHtml(story.name)}</h3>
                            <span class="story-date">${showFormattedDate(story.createdAt)}</span>
                        </div>
                        <p class="story-excerpt">${this.escapeHtml(truncatedDescription)}</p>
                        <div class="story-footer">
                            <span class="story-author">👤 Oleh: ${this.escapeHtml(story.name)}</span>
                            ${isFavorite ? '<span class="favorite-badge">❤️ Favorit</span>' : ''}
                        </div>
                    </div>
                </a>
            </article>
        `;
    }

    async afterRender() {
        this.loadCSS();
        this.setupEventListeners();
    }

    loadCSS() {
        if (!document.querySelector('#stories-styles')) {
            const style = document.createElement('style');
            style.id = 'stories-styles';
            style.textContent = `
                .stories-page {
                    padding: 2rem 0;
                }

                .page-header {
                    margin-bottom: 2rem;
                }

                .page-actions {
                    display: flex;
                    gap: 0.75rem;
                    align-items: center;
                    flex-wrap: wrap;
                    margin-top: 1rem;
                }

                .guest-notice {
                    background: #e3f2fd;
                    border: 1px solid #bbdefb;
                    border-radius: 8px;
                    padding: 1rem;
                    margin-bottom: 2rem;
                    text-align: center;
                }

                .no-stories {
                    text-align: center;
                    padding: 3rem 1rem;
                    color: #666;
                }

                .no-stories-icon {
                    font-size: 4rem;
                    margin-bottom: 1rem;
                }

                .stories-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
                    gap: 1.5rem;
                    margin-bottom: 2rem;
                }

                .story-card {
                    background: white;
                    border-radius: 12px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    overflow: hidden;
                    transition: all 0.3s ease;
                    position: relative;
                }

                .story-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 8px 25px rgba(0,0,0,0.15);
                }

                .story-card-header {
                    position: absolute;
                    top: 12px;
                    right: 12px;
                    z-index: 10;
                }

                .btn-favorite {
                    background: rgba(255,255,255,0.95);
                    border: none;
                    border-radius: 50%;
                    width: 44px;
                    height: 44px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 1.3rem;
                    transition: all 0.3s ease;
                    backdrop-filter: blur(10px);
                    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
                }

                .btn-favorite:hover {
                    background: #ffebee;
                    transform: scale(1.1);
                }

                .btn-favorite.favorited {
                    background: #ffebee;
                    color: #e53935;
                }

                .btn-favorite.favorited:hover {
                    background: #ffcdd2;
                }

                .story-link {
                    display: block;
                    text-decoration: none;
                    color: inherit;
                    height: 100%;
                }

                .story-image {
                    position: relative;
                    height: 200px;
                    overflow: hidden;
                    background: #f5f5f5;
                }

                .story-image img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    transition: transform 0.3s ease;
                }

                .story-card:hover .story-image img {
                    transform: scale(1.05);
                }

                .story-image.placeholder {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }

                .image-placeholder {
                    font-size: 3rem;
                    opacity: 0.7;
                }

                .location-badge {
                    position: absolute;
                    top: 10px;
                    left: 10px;
                    background: rgba(255,255,255,0.9);
                    padding: 0.25rem 0.5rem;
                    border-radius: 4px;
                    font-size: 0.8rem;
                    backdrop-filter: blur(10px);
                }

                .story-content {
                    padding: 1.5rem;
                }

                .story-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    margin-bottom: 0.75rem;
                }

                .story-title {
                    margin: 0;
                    font-size: 1.25rem;
                    color: #1f2937;
                    line-height: 1.3;
                    flex: 1;
                }

                .story-date {
                    font-size: 0.8rem;
                    color: #6b7280;
                    white-space: nowrap;
                    margin-left: 1rem;
                }

                .story-excerpt {
                    color: #6b7280;
                    line-height: 1.5;
                    margin: 0 0 1rem 0;
                    display: -webkit-box;
                    -webkit-line-clamp: 3;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }

                .story-footer {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 0.9rem;
                    color: #9ca3af;
                }

                .favorite-badge {
                    background: #ffebee;
                    color: #e53935;
                    padding: 0.25rem 0.5rem;
                    border-radius: 4px;
                    font-size: 0.8rem;
                    font-weight: 500;
                }

                .load-more-container {
                    text-align: center;
                    margin-top: 2rem;
                }

                @media (max-width: 768px) {
                    .stories-grid {
                        grid-template-columns: 1fr;
                    }
                    
                    .page-actions {
                        flex-direction: column;
                        align-items: stretch;
                    }
                    
                    .story-header {
                        flex-direction: column;
                        gap: 0.5rem;
                    }
                    
                    .story-date {
                        margin-left: 0;
                    }
                }
            `;
            document.head.appendChild(style);
        }
    }

    setupEventListeners() {
        this.setupFavoriteButtons();
        this.setupFilterToggle();
        this.setupLoadMore();
        this.setupStoryCards();
    }

    setupFavoriteButtons() {
        const favoriteButtons = document.querySelectorAll('.btn-favorite');
        favoriteButtons.forEach(button => {
            button.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                const storyId = button.dataset.storyId;
                await this.toggleFavorite(storyId, button);
            });
        });
    }

    async toggleFavorite(storyId, button) {
        try {
            const story = this.stories.find(s => s.id === storyId);
            if (!story) {
                this.showToast('Cerita tidak ditemukan', 'error');
                return;
            }

            const isCurrentlyFavorite = this.favoriteStatus[storyId];

            if (isCurrentlyFavorite) {
                // Remove from favorites
                await favoriteDB.removeFavorite(storyId);
                this.favoriteStatus[storyId] = false;
                button.classList.remove('favorited');
                button.innerHTML = '🤍';
                button.setAttribute('aria-label', 'Tambahkan ke favorit');
                button.setAttribute('title', 'Tambahkan ke favorit');
                this.showToast('Cerita dihapus dari favorit', 'info');
                
                // Update favorite badge in footer
                this.updateFavoriteBadge(storyId, false);
            } else {
                // Add to favorites
                await favoriteDB.addFavorite(story);
                this.favoriteStatus[storyId] = true;
                button.classList.add('favorited');
                button.innerHTML = '❤️';
                button.setAttribute('aria-label', 'Hapus dari favorit');
                button.setAttribute('title', 'Hapus dari favorit');
                this.showToast('Cerita ditambahkan ke favorit', 'success');
                
                // Update favorite badge in footer
                this.updateFavoriteBadge(storyId, true);
            }
        } catch (error) {
            console.error('Error toggling favorite:', error);
            this.showToast('Gagal mengubah status favorit', 'error');
        }
    }

    updateFavoriteBadge(storyId, isFavorite) {
        const storyCard = document.querySelector(`.story-card[data-story-id="${storyId}"]`);
        if (storyCard) {
            const footer = storyCard.querySelector('.story-footer');
            let badge = footer.querySelector('.favorite-badge');
            
            if (isFavorite && !badge) {
                badge = document.createElement('span');
                badge.className = 'favorite-badge';
                badge.textContent = '❤️ Favorit';
                footer.appendChild(badge);
            } else if (!isFavorite && badge) {
                badge.remove();
            }
        }
    }

    async loadFavoriteStatus() {
        try {
            // Reset favorite status
            this.favoriteStatus = {};
            
            // Load all favorites
            const favorites = await favoriteDB.getFavorites();
            
            // Set favorite status for all stories
            this.stories.forEach(story => {
                this.favoriteStatus[story.id] = favorites.some(fav => fav.storyId === story.id);
            });
            
            console.log('Favorite status loaded:', this.favoriteStatus);
        } catch (error) {
            console.error('Error loading favorite status:', error);
            // Set all to false if error
            this.stories.forEach(story => {
                this.favoriteStatus[story.id] = false;
            });
        }
    }

    setupFilterToggle() {
        const toggleBtn = document.getElementById('toggle-location');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                this.withLocation = !this.withLocation;
                this.currentPage = 1;
                this.reloadStories();
            });
        }
    }

    setupLoadMore() {
        const loadMoreBtn = document.getElementById('load-more');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => this.loadMoreStories());
        }
    }

    setupStoryCards() {
        const storyCards = document.querySelectorAll('.story-card');
        storyCards.forEach(card => {
            const link = card.querySelector('.story-link');
            if (link) {
                link.addEventListener('click', (e) => {
                    // Let the link handle navigation naturally
                    console.log('Navigating to story detail');
                });
            }
        });
    }

    async reloadStories() {
        try {
            const response = await storyApi.getStories(1, 20, this.withLocation ? 1 : 0);
            this.stories = response.listStory || [];
            this.hasMore = (response.listStory || []).length === 20;
            this.currentPage = 1;
            
            // Reload favorite status
            await this.loadFavoriteStatus();
            
            // Re-render component
            const app = document.querySelector('.stories-page');
            if (app) {
                app.innerHTML = await this.render();
                await this.afterRender();
            }
        } catch (error) {
            console.error('Error reloading stories:', error);
        }
    }

    async loadMoreStories() {
        this.currentPage++;

        try {
            const loadMoreBtn = document.getElementById('load-more');
            const originalText = loadMoreBtn.textContent;

            loadMoreBtn.textContent = 'Memuat...';
            loadMoreBtn.disabled = true;

            const response = await storyApi.getStories(this.currentPage, 20, this.withLocation ? 1 : 0);
            const newStories = response.listStory || [];

            this.stories = [...this.stories, ...newStories];
            this.hasMore = newStories.length === 20;

            // Load favorite status for new stories
            await this.loadFavoriteStatus();

            const storiesGrid = document.querySelector('.stories-grid');
            newStories.forEach(story => {
                const storyElement = this.createStoryCard(story);
                storiesGrid.insertAdjacentHTML('beforeend', storyElement);
            });

            // Re-setup event listeners for new cards
            this.setupFavoriteButtons();
            this.setupStoryCards();

            if (!this.hasMore) {
                loadMoreBtn.remove();
            } else {
                loadMoreBtn.textContent = originalText;
                loadMoreBtn.disabled = false;
            }
        } catch (error) {
            console.error('Error loading more stories:', error);
            const loadMoreBtn = document.getElementById('load-more');
            loadMoreBtn.textContent = 'Coba Lagi';
            loadMoreBtn.disabled = false;
        }
    }

    showToast(message, type = 'info') {
        // Remove existing toasts
        const existingToasts = document.querySelectorAll('.toast-message');
        existingToasts.forEach(toast => toast.remove());
        
        const toast = document.createElement('div');
        toast.className = `toast-message toast-${type}`;
        toast.textContent = message;
        
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            background: type === 'success' ? '#10b981' : 
                       type === 'error' ? '#ef4444' : '#3b82f6',
            color: 'white',
            padding: '1rem 1.5rem',
            borderRadius: '8px',
            zIndex: '10000',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            animation: 'slideIn 0.3s ease'
        });
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }
        }, 3000);
    }

    escapeHtml(unsafe) {
        if (!unsafe) return "";
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
}