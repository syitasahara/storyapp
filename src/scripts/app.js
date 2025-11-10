import routes from "./routes/routes.js";
import { getActiveRoute } from "./routes/url-parser.js";
import { ViewTransition } from "./utils/transition.js";

class App {
    constructor({ content, drawerButton, navigationDrawer }) {
        this.content = content;
        this.drawerButton = drawerButton;
        this.navigationDrawer = navigationDrawer;
        this.currentPage = null;
        this.isLoading = false;

        this.setupDrawer();
        this.setupGlobalErrorHandling();
    }

    setupDrawer() {
        if (!this.drawerButton || !this.navigationDrawer) {
            console.warn('Drawer elements not found');
            return;
        }

        this.drawerButton.addEventListener("click", () => {
            const isExpanded = this.navigationDrawer.classList.toggle("open");
            this.drawerButton.setAttribute("aria-expanded", isExpanded);
            this.drawerButton.innerHTML = isExpanded ? "✕" : "☰";
        });

        document.addEventListener("click", (event) => {
            if (
                !this.navigationDrawer.contains(event.target) &&
                !this.drawerButton.contains(event.target)
            ) {
                this.closeDrawer();
            }
        });

        this.navigationDrawer.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => this.closeDrawer());
        });
    }

    setupGlobalErrorHandling() {
        window.addEventListener('error', (event) => {
            console.error('Global error:', event.error);
        });

        window.addEventListener('unhandledrejection', (event) => {
            console.error('Unhandled promise rejection:', event.reason);
        });
    }

    closeDrawer() {
        if (this.navigationDrawer) {
            this.navigationDrawer.classList.remove("open");
        }
        if (this.drawerButton) {
            this.drawerButton.setAttribute("aria-expanded", "false");
            this.drawerButton.innerHTML = "☰";
        }
    }

    async renderPage() {
        if (this.isLoading) return;
        
        this.isLoading = true;
        
        try {
            const activePath = getActiveRoute();
            console.log("Rendering page for URL:", activePath);

            await ViewTransition.start(async () => {
                const PageClass = await this.getPageClassForRoute(activePath);

                if (!PageClass) {
                    await this.showNotFound();
                    return;
                }

                await this.renderPageContent(PageClass, activePath);
            });

        } catch (error) {
            console.error("Page rendering error:", error);
            await this.showError(error, activePath);
        } finally {
            this.isLoading = false;
        }
    }

    async getPageClassForRoute(route) {
        try {
            // Handle root path
            if (route === "/" || route === "") {
                const module = await routes["/home"]();
                return module.default || module;
            }

            // Exact match
            if (routes[route]) {
                const module = await routes[route]();
                return module.default || module;
            }

            // Pattern match for dynamic routes
            for (const routePattern in routes) {
                if (routePattern.includes(":")) {
                    const pattern = "^" + routePattern.replace(/:\w+/g, "([^/]+)") + "$";
                    const regex = new RegExp(pattern);
                    if (regex.test(route)) {
                        const module = await routes[routePattern]();
                        return module.default || module;
                    }
                }
            }

            return null;
        } catch (error) {
            console.error("Error getting page class:", error);
            return null;
        }
    }

    async renderPageContent(PageClass, activePath) {
        console.log("Instantiating page class:", PageClass.name);
        const page = new PageClass();
        
        // Set story ID for detail pages
        if (activePath.startsWith('/stories/') || activePath.startsWith('/story/')) {
            const storyId = this.extractStoryId(activePath);
            if (storyId && page.setStoryId) {
                page.setStoryId(storyId);
            }
        }

        const content = this.content || document.getElementById("main-content");
        if (!content) {
            throw new Error("Main content element not found");
        }

        // Show loading
        this.showLoading();

        // Render page content
        const pageContent = await page.render();
        if (pageContent) {
            content.innerHTML = pageContent;
        }

        // Run afterRender if exists
        if (typeof page.afterRender === "function") {
            await page.afterRender();
        }

        // Update navigation
        this.updateActiveNav(activePath);

        console.log("Page rendered successfully:", activePath);
    }

    extractStoryId(path) {
        const segments = path.split('/').filter(segment => segment !== '');
        return segments[segments.length - 1];
    }

    showLoading() {
        const content = this.content || document.getElementById("main-content");
        if (!content) return;

        content.innerHTML = `
            <div class="loading-container">
                <div class="loading-spinner"></div>
                <p>Memuat halaman...</p>
            </div>
        `;
    }

    updateActiveNav(currentRoute) {
        if (!this.navigationDrawer) return;

        const navLinks = this.navigationDrawer.querySelectorAll(".nav-link");
        navLinks.forEach((link) => {
            link.classList.remove("active");
            const linkHref = link.getAttribute("href").replace("#", "");

            if (currentRoute === linkHref || 
                (currentRoute.startsWith(linkHref) && linkHref !== "/" && linkHref !== "")) {
                link.classList.add("active");
            }
        });
    }

    async showNotFound() {
        const content = this.content || document.getElementById("main-content");
        content.innerHTML = `
            <section class="container error-page">
                <div class="error-content">
                    <h1>404 - Halaman Tidak Ditemukan</h1>
                    <p>Halaman yang Anda cari tidak ada atau telah dipindahkan.</p>
                    <div class="error-actions">
                        <a href="#/" class="btn btn-primary">Kembali ke Beranda</a>
                        <a href="#/stories" class="btn btn-secondary">Lihat Cerita</a>
                    </div>
                </div>
            </section>
        `;
    }

    async showError(error, route) {
        console.error("Page rendering error:", error);

        let errorMessage = "Gagal memuat halaman";
        let errorDetails = error.message;

        if (error.name === "TypeError" && error.message.includes("Failed to fetch dynamically imported module")) {
            errorMessage = "Koneksi Terputus";
            errorDetails = "Aplikasi sedang dalam mode offline. Beberapa fitur mungkin tidak tersedia.";
        } else if (error.name === "NetworkError" || !navigator.onLine) {
            errorMessage = "Tidak Ada Koneksi Internet";
            errorDetails = "Periksa koneksi internet Anda dan coba lagi.";
        } else if (error.message.includes("Database")) {
            errorMessage = "Masalah Database";
            errorDetails = "Terjadi masalah dengan penyimpanan lokal. Silakan refresh halaman.";
        }

        const content = this.content || document.getElementById("main-content");
        content.innerHTML = `
            <section class="container error-page">
                <div class="error-content">
                    <h1>${errorMessage}</h1>
                    <p>${errorDetails}</p>
                    <div class="error-actions">
                        <button onclick="location.reload()" class="btn btn-primary">Refresh Halaman</button>
                        <a href="#/" class="btn btn-secondary">Kembali ke Beranda</a>
                        ${!navigator.onLine ? `
                            <button onclick="this.disabled=true; setTimeout(() => location.reload(), 1000)" class="btn btn-outline">
                                🔄 Coba Koneksi
                            </button>
                        ` : ""}
                    </div>
                </div>
            </section>
        `;
    }
}

export default App;