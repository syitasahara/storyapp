import { favoriteDB } from "../../utils/favorite-db.js";
import { showFormattedDate } from "../../utils/ui-helpers.js";

export default class FavoriteStoriesPage {
  constructor() {
    this.favoriteStories = [];
  }

  async render() {
    try {
      this.favoriteStories = await favoriteDB.getFavorites();

      return `
                <section class="favorite-stories-page">
                    <div class="container">
                        <div class="page-header">
                            <h1>❤️ Cerita Favorit Saya</h1>
                            <p>Kumpulan cerita yang telah Anda tandai sebagai favorit</p>
                            ${
                              this.favoriteStories.length > 0
                                ? `
                                <div class="favorites-stats">
                                    <span class="stats-badge">${this.favoriteStories.length} cerita favorit</span>
                                    <button class="btn btn-outline btn-sm" id="clear-all-favorites">
                                        🗑️ Hapus Semua
                                    </button>
                                </div>
                            `
                                : ""
                            }
                        </div>
                        
                        ${
                          this.favoriteStories.length === 0
                            ? `
                            <div class="empty-state">
                                <div class="empty-icon">❤️</div>
                                <h2>Belum Ada Cerita Favorit</h2>
                                <p>Anda belum menambahkan cerita apa pun ke favorit.</p>
                                <p>Jelajahi cerita dan tambahkan yang Anda sukai ke favorit!</p>
                                <div class="empty-actions">
                                    <a href="#/stories" class="btn btn-primary">📖 Jelajahi Cerita</a>
                                </div>
                            </div>
                        `
                            : `
                            <div class="favorites-grid">
                                ${this.favoriteStories
                                  .map((favorite) =>
                                    this.createFavoriteCard(favorite)
                                  )
                                  .join("")}
                            </div>
                        `
                        }
                    </div>
                </section>
            `;
    } catch (error) {
      console.error("Error loading favorite stories:", error);
      return this.getErrorPage();
    }
  }

  getErrorPage() {
    return `
            <section class="favorite-stories-page">
                <div class="container">
                    <div class="error-state">
                        <div class="error-icon">❌</div>
                        <h2>Gagal Memuat Favorit</h2>
                        <p>Terjadi kesalahan saat memuat daftar favorit.</p>
                        <div class="error-actions">
                            <button class="btn btn-primary" id="retry-load">🔄 Coba Lagi</button>
                            <a href="#/stories" class="btn btn-secondary">📖 Kembali ke Cerita</a>
                        </div>
                    </div>
                </div>
            </section>
        `;
  }

  createFavoriteCard(favorite) {
    const story = favorite.storyData || favorite;
    const truncatedDescription =
      story.description.length > 120
        ? story.description.substring(0, 120) + "..."
        : story.description;

    return `
            <article class="favorite-card" data-story-id="${story.id}">
                <div class="favorite-header">
                    <button class="btn-remove-favorite" data-story-id="${
                      story.id
                    }" 
                            aria-label="Hapus dari favorit" title="Hapus dari favorit">
                        ❌
                    </button>
                </div>
                
                <a href="#/stories/${story.id}" class="favorite-content">
                    ${
                      story.photoUrl
                        ? `
                        <div class="favorite-image">
                            <img src="${story.photoUrl}" alt="${this.escapeHtml(
                            story.name
                          )}" loading="lazy">
                            <div class="favorite-overlay">❤️ Favorit</div>
                            ${
                              story.lat && story.lon
                                ? '<span class="location-badge">📍</span>'
                                : ""
                            }
                        </div>
                    `
                        : `
                        <div class="favorite-image placeholder">
                            <div class="image-placeholder">📖</div>
                            <div class="favorite-overlay">❤️ Favorit</div>
                            ${
                              story.lat && story.lon
                                ? '<span class="location-badge">📍</span>'
                                : ""
                            }
                        </div>
                    `
                    }
                    
                    <div class="favorite-info">
                        <h3 class="favorite-title">${this.escapeHtml(
                          story.name
                        )}</h3>
                        <p class="favorite-description">${this.escapeHtml(
                          truncatedDescription
                        )}</p>
                        
                        <div class="favorite-meta">
                            <span class="favorite-date">${showFormattedDate(
                              story.createdAt
                            )}</span>
                            <span class="added-date">Ditambahkan: ${showFormattedDate(
                              favorite.createdAt
                            )}</span>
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
    if (!document.querySelector("#favorite-styles")) {
      const style = document.createElement("style");
      style.id = "favorite-styles";
      style.textContent = `
                .favorite-stories-page {
                    padding: 2rem 0;
                    min-height: 70vh;
                }

                .favorites-stats {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    margin-top: 1rem;
                }

                .stats-badge {
                    background: #fef2f2;
                    color: #dc2626;
                    padding: 0.5rem 1rem;
                    border-radius: 20px;
                    font-size: 0.9rem;
                    font-weight: 500;
                }

                .favorites-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
                    gap: 1.5rem;
                    margin-top: 2rem;
                }

                .favorite-card {
                    background: white;
                    border-radius: 12px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    overflow: hidden;
                    transition: all 0.3s ease;
                    position: relative;
                    border: 2px solid #ffebee;
                }

                .favorite-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 8px 25px rgba(0,0,0,0.15);
                    border-color: #e53935;
                }

                .favorite-header {
                    position: absolute;
                    top: 12px;
                    right: 12px;
                    z-index: 10;
                }

                .btn-remove-favorite {
                    background: rgba(255,255,255,0.95);
                    border: none;
                    border-radius: 50%;
                    width: 40px;
                    height: 40px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 1.1rem;
                    transition: all 0.3s ease;
                    backdrop-filter: blur(10px);
                    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
                }

                .btn-remove-favorite:hover {
                    background: #e53935;
                    color: white;
                    transform: scale(1.1);
                }

                .favorite-content {
                    display: block;
                    text-decoration: none;
                    color: inherit;
                    height: 100%;
                }

                .favorite-image {
                    position: relative;
                    height: 200px;
                    overflow: hidden;
                    background: #f5f5f5;
                }

                .favorite-image img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    transition: transform 0.3s ease;
                }

                .favorite-card:hover .favorite-image img {
                    transform: scale(1.05);
                }

                .favorite-image.placeholder {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }

                .image-placeholder {
                    font-size: 3rem;
                    opacity: 0.7;
                }

                .favorite-overlay {
                    position: absolute;
                    top: 10px;
                    left: 10px;
                    background: rgba(229, 57, 53, 0.9);
                    color: white;
                    padding: 0.4rem 0.75rem;
                    border-radius: 4px;
                    font-size: 0.8rem;
                    font-weight: 500;
                    backdrop-filter: blur(10px);
                }

                .location-badge {
                    position: absolute;
                    top: 10px;
                    right: 10px;
                    background: rgba(255,255,255,0.9);
                    padding: 0.25rem 0.5rem;
                    border-radius: 4px;
                    font-size: 0.8rem;
                    backdrop-filter: blur(10px);
                }

                .favorite-info {
                    padding: 1.5rem;
                }

                .favorite-title {
                    margin: 0 0 0.75rem 0;
                    font-size: 1.25rem;
                    color: #1f2937;
                    line-height: 1.3;
                }

                .favorite-description {
                    color: #6b7280;
                    line-height: 1.5;
                    margin: 0 0 1rem 0;
                    display: -webkit-box;
                    -webkit-line-clamp: 3;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }

                .favorite-meta {
                    display: flex;
                    flex-direction: column;
                    gap: 0.5rem;
                    font-size: 0.8rem;
                    color: #9ca3af;
                }

                .added-date {
                    font-style: italic;
                    color: #e53935;
                }

                /* Empty state */
                .empty-state {
                    text-align: center;
                    padding: 4rem 2rem;
                    color: #6b7280;
                    max-width: 500px;
                    margin: 0 auto;
                }

                .empty-icon {
                    font-size: 4rem;
                    margin-bottom: 1rem;
                }

                .empty-state h2 {
                    color: #374151;
                    margin-bottom: 1rem;
                }

                .empty-state p {
                    margin-bottom: 1rem;
                    line-height: 1.6;
                }

                .empty-actions {
                    margin-top: 2rem;
                }

                .error-state {
                    text-align: center;
                    padding: 3rem 2rem;
                    color: #dc2626;
                }

                .error-icon {
                    font-size: 4rem;
                    margin-bottom: 1rem;
                }

                .error-actions {
                    display: flex;
                    gap: 1rem;
                    justify-content: center;
                    margin-top: 2rem;
                }

                /* Responsive */
                @media (max-width: 768px) {
                    .favorites-grid {
                        grid-template-columns: 1fr;
                    }
                    
                    .favorites-stats {
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 0.75rem;
                    }
                    
                    .error-actions {
                        flex-direction: column;
                        align-items: center;
                    }
                }

                /* Animations */
                @keyframes fadeOut {
                    from { opacity: 1; transform: scale(1); }
                    to { opacity: 0; transform: scale(0.8); }
                }
            `;
      document.head.appendChild(style);
    }
  }

  setupEventListeners() {
    this.setupRemoveFavoriteButtons();
    this.setupClearAllButton();
    this.setupRetryButton();
  }

  setupRemoveFavoriteButtons() {
    const removeButtons = document.querySelectorAll(".btn-remove-favorite");
    removeButtons.forEach((button) => {
      button.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const storyId = button.dataset.storyId;
        await this.removeFavorite(storyId, button);
      });
    });
  }

  setupClearAllButton() {
    const clearAllBtn = document.getElementById("clear-all-favorites");
    if (clearAllBtn) {
      clearAllBtn.addEventListener("click", async () => {
        if (
          confirm(
            "Apakah Anda yakin ingin menghapus semua cerita dari favorit?"
          )
        ) {
          await this.clearAllFavorites();
        }
      });
    }
  }

  setupRetryButton() {
    const retryBtn = document.getElementById("retry-load");
    if (retryBtn) {
      retryBtn.addEventListener("click", async () => {
        await this.reloadPage();
      });
    }
  }

  async removeFavorite(storyId, button) {
    try {
      button.disabled = true;
      button.innerHTML = "⏳";

      await favoriteDB.removeFavorite(storyId);

      // Remove card with animation
      const card = button.closest(".favorite-card");
      card.style.animation = "fadeOut 0.3s ease";

      setTimeout(() => {
        card.remove();
        this.updateEmptyState();
        this.showToast("Cerita dihapus dari favorit", "success");
      }, 300);
    } catch (error) {
      console.error("Error removing favorite:", error);
      this.showToast("Gagal menghapus dari favorit", "error");
      button.disabled = false;
      button.innerHTML = "❌";
    }
  }

  async clearAllFavorites() {
    try {
      await favoriteDB.clearFavorites();

      // Remove all cards with animation
      const cards = document.querySelectorAll(".favorite-card");
      cards.forEach((card, index) => {
        setTimeout(() => {
          card.style.animation = "fadeOut 0.3s ease";
          setTimeout(() => card.remove(), 300);
        }, index * 100);
      });

      setTimeout(() => {
        this.updateEmptyState();
        this.showToast("Semua favorit berhasil dihapus", "success");
      }, cards.length * 100 + 300);
    } catch (error) {
      console.error("Error clearing favorites:", error);
      this.showToast("Gagal menghapus semua favorit", "error");
    }
  }

  updateEmptyState() {
    const grid = document.querySelector(".favorites-grid");
    if (grid && grid.children.length === 0) {
      grid.parentElement.innerHTML = `
                <div class="empty-state">
                    <h2>Belum Ada Cerita Favorit</h2>
                    <p>Anda belum menambahkan cerita apa pun ke favorit.</p>
                    <p>Jelajahi cerita dan tambahkan yang Anda sukai ke favorit!</p>
                    <div class="empty-actions">
                        <a href="#/stories" class="btn btn-primary">Jelajahi Cerita</a>
                    </div>
                </div>
            `;
    }
  }

  async reloadPage() {
    const container = document.querySelector(
      ".favorite-stories-page .container"
    );
    container.innerHTML = '<div class="loading-message">Memuat ulang...</div>';

    // Re-render the page
    setTimeout(async () => {
      try {
        container.innerHTML = await this.render();
        this.afterRender();
      } catch (error) {
        console.error("Failed to reload page:", error);
        container.innerHTML = this.getErrorPage();
      }
    }, 500);
  }

  showToast(message, type = "info") {
    const existingToasts = document.querySelectorAll(".toast-message");
    existingToasts.forEach((toast) => toast.remove());

    const toast = document.createElement("div");
    toast.className = `toast-message toast-${type}`;
    toast.textContent = message;

    Object.assign(toast.style, {
      position: "fixed",
      top: "20px",
      right: "20px",
      background:
        type === "success"
          ? "#10b981"
          : type === "error"
          ? "#ef4444"
          : "#3b82f6",
      color: "white",
      padding: "1rem 1.5rem",
      borderRadius: "8px",
      zIndex: "10000",
      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
    });

    document.body.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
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
