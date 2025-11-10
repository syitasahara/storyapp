import { storyApi } from '../data/api.js';
import { showFormattedDate, debounce } from '../utils/ui-helpers.js';

export default class StoryMapPage {
    constructor() {
        this.stories = [];
        this.filteredStories = [];
        this.map = null;
        this.markers = [];
        this.currentPopup = null;
        this.baseLayers = {};
        this.overlayLayers = {};
        this.layerControl = null;
    }

    async render() {
        try {
            const response = await storyApi.getStories(1, 50, true);
            this.stories = response.listStory ? response.listStory.filter(story => story.lat && story.lon) : [];
            this.filteredStories = this.stories;
        } catch (error) {
            console.error('Error loading stories for map:', error);
            this.stories = [];
            this.filteredStories = [];
        }

        return `
            <section class="story-map-page">
                <div class="container">
                    <div class="page-header">
                        <h1>Peta Cerita</h1>
                        <div class="map-controls">
                            <div class="search-container">
                                <input 
                                    type="text" 
                                    id="story-search" 
                                    placeholder="Cari cerita berdasarkan nama atau deskripsi..." 
                                    aria-label="Cari cerita"
                                    class="search-input"
                                >
                            </div>
                            <div class="map-stats">
                                <span class="stories-count" id="stories-count">
                                    ${this.stories.length} cerita dengan lokasi
                                </span>
                            </div>
                            <div class="map-actions">
                                <button id="toggle-heatmap" class="btn btn-secondary">Toggle Heatmap</button>
                                <a href="#/stories" class="btn btn-secondary">Lihat Daftar</a>
                                <a href="#/create" class="btn btn-primary">Tulis Cerita</a>
                            </div>
                        </div>
                    </div>
                    
                    <div class="map-layout">
                        <aside class="stories-sidebar" aria-label="Daftar cerita di peta">
                            <div class="sidebar-header">
                                <h2 class="sidebar-title">Daftar Cerita</h2>
                                <button class="btn-toggle-sidebar" aria-label="Sembunyikan sidebar">◀</button>
                            </div>
                            <div class="stories-list" role="list" aria-label="Daftar cerita">
                                ${this.getStoriesList()}
                            </div>
                        </aside>
                        
                        <main class="map-container">
                            <div id="story-map" class="story-map" role="application" aria-label="Peta cerita interaktif">
                                <p class="loading-message">Memuat peta...</p>
                            </div>
                            <div class="map-legend">
                                <div class="legend-item">
                                    <span class="legend-marker default"></span>
                                    <span>Cerita</span>
                                </div>
                                <div class="legend-item">
                                    <span class="legend-marker highlighted"></span>
                                    <span>Dipilih</span>
                                </div>
                                <div class="legend-item">
                                    <span class="legend-marker heatmap"></span>
                                    <span>Heatmap</span>
                                </div>
                            </div>
                        </main>
                    </div>
                </div>
            </section>
        `;
    }

    async afterRender() {
        this.loadCSS();
        await this.initializeMap();
        this.setupEventListeners();
        this.updateStoriesCount();
    }

    loadCSS() {
        if (!document.querySelector('link[href*="story-map.css"]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = '/styles/story-map.css';
            document.head.appendChild(link);
        }

        // Load custom map styles
        this.loadMapStyles();
    }

    loadMapStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .custom-marker {
                background: transparent;
                border: none;
            }
            
            .marker-container {
                position: relative;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            
            .marker-pin {
                width: 30px;
                height: 30px;
                background: #3b82f6;
                border: 3px solid white;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                box-shadow: 0 2px 5px rgba(0,0,0,0.3);
                transition: all 0.3s ease;
            }
            
            .marker-glow {
                position: absolute;
                top: 50%;
                left: 50%;
                width: 40px;
                height: 40px;
                background: rgba(59, 130, 246, 0.3);
                border-radius: 50%;
                transform: translate(-50%, -50%);
                animation: pulse 2s infinite;
            }
            
            .marker-hover .marker-pin {
                background: #ef4444;
                transform: rotate(-45deg) scale(1.2);
            }
            
            .marker-active .marker-pin {
                background: #10b981;
                transform: rotate(-45deg) scale(1.3);
            }
            
            @keyframes pulse {
                0% {
                    transform: translate(-50%, -50%) scale(1);
                    opacity: 1;
                }
                100% {
                    transform: translate(-50%, -50%) scale(2);
                    opacity: 0;
                }
            }
            
            .legend-marker.default {
                display: inline-block;
                width: 20px;
                height: 20px;
                background: #3b82f6;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                margin-right: 8px;
            }
            
            .legend-marker.highlighted {
                display: inline-block;
                width: 20px;
                height: 20px;
                background: #10b981;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                margin-right: 8px;
            }
            
            .legend-marker.heatmap {
                display: inline-block;
                width: 20px;
                height: 20px;
                background: linear-gradient(45deg, blue, cyan, lime, yellow, red);
                border-radius: 4px;
                margin-right: 8px;
            }
        `;
        document.head.appendChild(style);
    }

    async initializeMap() {
        try {
            const mapContainer = document.getElementById('story-map');
            
            if (!mapContainer) {
                throw new Error('Map container not found');
            }

            // Initialize Leaflet map
            this.map = L.map('story-map').setView([-2.5489, 118.0149], 5); // Center on Indonesia

            // Define multiple tile layers
            const openStreetMap = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19
            });

            const satellite = L.tileLayer('https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
                maxZoom: 20,
                subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
                attribution: '© Google Satellite'
            });

            const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
                maxZoom: 17,
                attribution: '© OpenTopoMap'
            });

            // Add base layers to map
            this.baseLayers = {
                "OpenStreetMap": openStreetMap,
                "Satellite": satellite,
                "Terrain": terrain
            };

            // Add default layer
            this.baseLayers["OpenStreetMap"].addTo(this.map);

            // Create layer control
            this.layerControl = L.control.layers(this.baseLayers, this.overlayLayers, {
                position: 'topright',
                collapsed: true
            }).addTo(this.map);

            // Add scale control
            L.control.scale({ imperial: false }).addTo(this.map);

            // Add stories markers
            this.filteredStories.forEach(story => {
                this.addMarker(story);
            });

            if (this.markers.length > 0) {
                const group = new L.featureGroup(this.markers);
                this.map.fitBounds(group.getBounds().pad(0.1));
            }

            // Remove loading message
            const loadingMessage = mapContainer.querySelector('.loading-message');
            if (loadingMessage) {
                loadingMessage.remove();
            }

            console.log('Map initialized successfully');

        } catch (error) {
            console.error('Error initializing map:', error);
            this.showMapError(error);
        }
    }

    // FIX: Add missing showMapError method
    showMapError(error) {
        const mapContainer = document.getElementById('story-map');
        if (!mapContainer) return;

        mapContainer.innerHTML = `
            <div class="error-message">
                <h3>⚠️ Gagal Memuat Peta</h3>
                <p>Terjadi kesalahan saat memuat peta. Pastikan koneksi internet Anda stabil.</p>
                <p class="error-detail">Detail: ${error.message}</p>
                <div class="error-actions">
                    <button onclick="location.reload()" class="btn btn-primary">Coba Lagi</button>
                    <button onclick="this.showSimpleMap()" class="btn btn-secondary">Mode Sederhana</button>
                </div>
            </div>
        `;

        // Add retry button event listener
        const retryButton = mapContainer.querySelector('.btn-primary');
        if (retryButton) {
            retryButton.addEventListener('click', () => {
                location.reload();
            });
        }

        // Add simple map fallback
        const simpleMapButton = mapContainer.querySelector('.btn-secondary');
        if (simpleMapButton) {
            simpleMapButton.addEventListener('click', () => {
                this.showSimpleMap();
            });
        }
    }

    // Simple map fallback without layers
    showSimpleMap() {
        const mapContainer = document.getElementById('story-map');
        if (!mapContainer) return;

        try {
            mapContainer.innerHTML = '<div class="loading-message">Memuat peta sederhana...</div>';
            
            // Simple map without layers
            this.map = L.map('story-map').setView([-2.5489, 118.0149], 5);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(this.map);

            // Add basic markers
            this.filteredStories.forEach(story => {
                const marker = L.marker([parseFloat(story.lat), parseFloat(story.lon)])
                    .addTo(this.map)
                    .bindPopup(this.createPopupContent(story));
                
                this.markers.push(marker);
            });

            if (this.markers.length > 0) {
                const group = new L.featureGroup(this.markers);
                this.map.fitBounds(group.getBounds().pad(0.1));
            }

        } catch (error) {
            console.error('Error loading simple map:', error);
            mapContainer.innerHTML = `
                <div class="error-message">
                    <h3>❌ Peta Tidak Tersedia</h3>
                    <p>Maaf, fitur peta tidak dapat diakses saat ini.</p>
                    <a href="#/stories" class="btn btn-primary">Lihat Daftar Cerita</a>
                </div>
            `;
        }
    }

    addMarker(story) {
        // Custom icon
        const customIcon = L.divIcon({
            className: 'custom-marker',
            html: this.createMarkerHTML(story),
            iconSize: [40, 40],
            iconAnchor: [20, 40]
        });

        const marker = L.marker([parseFloat(story.lat), parseFloat(story.lon)], {
            icon: customIcon
        }).addTo(this.map);

        marker.bindPopup(this.createPopupContent(story));
        marker.storyId = story.id;

        marker.on('click', () => {
            this.highlightStory(story.id);
            this.centerMapOnStory(story);
        });

        marker.on('popupopen', () => {
            this.currentPopup = marker;
            this.highlightStory(story.id);
        });

        marker.on('mouseover', () => {
            const element = marker.getElement();
            if (element) {
                element.classList.add('marker-hover');
            }
        });

        marker.on('mouseout', () => {
            const element = marker.getElement();
            if (element) {
                element.classList.remove('marker-hover');
            }
        });

        this.markers.push(marker);
        return marker;
    }

    createMarkerHTML(story) {
        return `
            <div class="marker-container" data-story-id="${story.id}">
                <div class="marker-pin"></div>
                <div class="marker-glow"></div>
            </div>
        `;
    }

    createPopupContent(story) {
        return `
            <div class="map-popup">
                <h3>${this.escapeHtml(story.name)}</h3>
                <p class="popup-date">${showFormattedDate(story.createdAt)}</p>
                <p class="popup-excerpt">${this.escapeHtml(story.description.substring(0, 100))}...</p>
                <div class="popup-actions">
                    <a href="#/stories/${story.id}" class="btn btn-primary btn-small">Baca Selengkapnya</a>
                    <button class="btn btn-secondary btn-small" onclick="navigator.clipboard.writeText('${story.lat}, ${story.lon}')">Salin Lokasi</button>
                </div>
            </div>
        `;
    }

    centerMapOnStory(story) {
        if (story.lat && story.lon) {
            this.map.setView([parseFloat(story.lat), parseFloat(story.lon)], 15, {
                animate: true,
                duration: 1
            });
        }
    }

    setupEventListeners() {
        const searchInput = document.getElementById('story-search');
        if (searchInput) {
            searchInput.addEventListener('input', debounce((e) => {
                this.filterStories(e.target.value);
            }, 300));
        }

        const toggleBtn = document.querySelector('.btn-toggle-sidebar');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                const sidebar = document.querySelector('.stories-sidebar');
                sidebar.classList.toggle('collapsed');
                toggleBtn.textContent = sidebar.classList.contains('collapsed') ? '▶' : '◀';
            });
        }

        const heatmapBtn = document.getElementById('toggle-heatmap');
        if (heatmapBtn) {
            heatmapBtn.addEventListener('click', () => {
                this.toggleHeatmap();
            });
        }

        this.attachStoryListListeners();
    }

    toggleHeatmap() {
        // Simple heatmap implementation
        if (this.heatmapLayer) {
            this.map.removeLayer(this.heatmapLayer);
            this.heatmapLayer = null;
            return;
        }

        const heatData = this.stories
            .filter(story => story.lat && story.lon)
            .map(story => [parseFloat(story.lat), parseFloat(story.lon), 0.5]); // Intensity 0.5

        this.heatmapLayer = L.heatLayer(heatData, {
            radius: 25,
            blur: 15,
            maxZoom: 17,
            gradient: {
                0.4: 'blue',
                0.6: 'cyan',
                0.7: 'lime',
                0.8: 'yellow',
                1.0: 'red'
            }
        }).addTo(this.map);
    }

    attachStoryListListeners() {
        const storyItems = document.querySelectorAll('.story-list-item');
        storyItems.forEach(item => {
            item.addEventListener('click', () => {
                const storyId = item.dataset.storyId;
                this.highlightStory(storyId);
            });

            item.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const storyId = item.dataset.storyId;
                    this.highlightStory(storyId);
                }
            });
        });
    }

    filterStories(searchTerm) {
        const term = searchTerm.toLowerCase().trim();
        
        if (!term) {
            this.filteredStories = this.stories;
        } else {
            this.filteredStories = this.stories.filter(story => 
                story.name.toLowerCase().includes(term) ||
                story.description.toLowerCase().includes(term)
            );
        }

        // Clear existing markers
        this.markers.forEach(marker => this.map.removeLayer(marker));
        this.markers = [];

        // Add filtered markers
        this.filteredStories.forEach(story => {
            this.addMarker(story);
        });

        // Update stories list
        const storiesList = document.querySelector('.stories-list');
        if (storiesList) {
            storiesList.innerHTML = this.getStoriesList();
        }

        this.updateStoriesCount();
        this.attachStoryListListeners();

        // Fit bounds to show all filtered markers
        if (this.filteredStories.length > 0) {
            const group = new L.featureGroup(this.markers);
            this.map.fitBounds(group.getBounds().pad(0.1));
        }
    }

    getStoriesList() {
        if (this.filteredStories.length === 0) {
            return `
                <div class="no-stories-message">
                    <p>📭</p>
                    <p>Tidak ada cerita yang sesuai dengan pencarian.</p>
                </div>
            `;
        }

        return this.filteredStories.map(story => `
            <article 
                class="story-list-item" 
                data-story-id="${story.id}"
                tabindex="0"
                role="listitem"
                aria-label="Cerita ${this.escapeHtml(story.name)}"
            >
                <div class="list-item-content">
                    <h3 class="story-title">${this.escapeHtml(story.name)}</h3>
                    <p class="story-date">${showFormattedDate(story.createdAt)}</p>
                    <p class="story-excerpt">${this.escapeHtml(story.description.substring(0, 100))}...</p>
                </div>
                <button class="btn-view-on-map" aria-label="Tampilkan lokasi ${this.escapeHtml(story.name)} di peta" data-story-id="${story.id}">
                    📍
                </button>
            </article>
        `).join('');
    }

    updateStoriesCount() {
        const countElement = document.getElementById('stories-count');
        if (countElement) {
            countElement.textContent = `${this.filteredStories.length} cerita ditemukan`;
        }
    }

    highlightStory(storyId) {
        // Reset all markers
        this.markers.forEach(marker => {
            const element = marker.getElement();
            if (element) {
                element.classList.remove('marker-active', 'marker-hover');
            }
        });

        // Find and highlight the target marker
        const marker = this.markers.find(m => m.storyId === storyId);
        if (marker) {
            const element = marker.getElement();
            if (element) {
                element.classList.add('marker-active');
            }

            if (this.currentPopup) {
                this.currentPopup.closePopup();
            }

            marker.openPopup();
            this.currentPopup = marker;

            // Center map on marker
            this.map.panTo(marker.getLatLng());

            // Highlight in list
            const listItems = document.querySelectorAll('.story-list-item');
            listItems.forEach(item => {
                item.classList.remove('active');
                if (item.dataset.storyId === storyId) {
                    item.classList.add('active');
                    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            });
        }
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

    destroy() {
        if (this.map) {
            this.map.remove();
        }
        if (this.heatmapLayer) {
            this.map.removeLayer(this.heatmapLayer);
        }
    }
}