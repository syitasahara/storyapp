export class ViewTransition {
    static async start(callback) {
        // Check if View Transitions API is supported
        if (document.startViewTransition && this.isViewTransitionSupported()) {
            try {
                console.log('Using View Transitions API');
                return document.startViewTransition(async () => {
                    await callback();
                });
            } catch (transitionError) {
                console.warn('View Transition failed, using fallback:', transitionError);
                return this.fallbackTransition(callback);
            }
        } else {
            console.log('Using fallback transition');
            return this.fallbackTransition(callback);
        }
    }

    static isViewTransitionSupported() {
        return (
            document.startViewTransition &&
            CSS.supports('view-transition-name', 'none') &&
            !this.isMobileDevice() // Often better performance without transitions on mobile
        );
    }

    static isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }

    static async fallbackTransition(callback) {
        const content = document.getElementById('main-content');
        if (!content) {
            await callback();
            return;
        }

        // Add fade-out effect
        content.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        content.style.opacity = '0';
        content.style.transform = 'translateY(10px)';

        // Wait for fade-out
        await new Promise(resolve => setTimeout(resolve, 150));

        // Execute the callback (page render)
        await callback();

        // Get new content reference
        const newContent = document.getElementById('main-content');
        if (newContent) {
            // Set initial state for fade-in
            newContent.style.opacity = '0';
            newContent.style.transform = 'translateY(10px)';
            
            // Force reflow
            newContent.offsetHeight;
            
            // Fade in
            newContent.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            newContent.style.opacity = '1';
            newContent.style.transform = 'translateY(0)';
            
            // Remove transition after animation
            setTimeout(() => {
                newContent.style.transition = '';
            }, 300);
        }
    }

    static createCustomTransition() {
        if (!this.isViewTransitionSupported()) {
            this.createFallbackCSS();
            return;
        }
        
        const style = document.createElement('style');
        style.id = 'view-transition-styles';
        style.textContent = `
            /* View Transitions API Styles */
            ::view-transition-group(root) {
                animation-duration: 0.4s;
            }

            ::view-transition-old(root),
            ::view-transition-new(root) {
                animation-duration: 0.4s;
                mix-blend-mode: normal;
            }

            /* Slide transitions for different pages */
            .home-page::view-transition-old(root) {
                animation: 0.4s ease-in both slide-out-to-left;
            }

            .home-page::view-transition-new(root) {
                animation: 0.4s ease-out both slide-in-from-right;
            }

            .stories-page::view-transition-old(root) {
                animation: 0.4s ease-in both slide-out-to-left;
            }

            .stories-page::view-transition-new(root) {
                animation: 0.4s ease-out both slide-in-from-right;
            }

            .story-detail-page::view-transition-old(root) {
                animation: 0.4s ease-in both slide-out-to-right;
            }

            .story-detail-page::view-transition-new(root) {
                animation: 0.4s ease-out both slide-in-from-left;
            }

            .favorite-stories-page::view-transition-old(root) {
                animation: 0.4s ease-in both fade-out;
            }

            .favorite-stories-page::view-transition-new(root) {
                animation: 0.4s ease-out both fade-in;
            }

            .story-map-page::view-transition-old(root) {
                animation: 0.4s ease-in both slide-out-to-top;
            }

            .story-map-page::view-transition-new(root) {
                animation: 0.4s ease-out both slide-in-from-bottom;
            }

            .auth-page::view-transition-old(root) {
                animation: 0.4s ease-in both fade-out;
            }

            .auth-page::view-transition-new(root) {
                animation: 0.4s ease-out both fade-in-scale;
            }

            /* Animation keyframes */
            @keyframes slide-in-from-right {
                from {
                    transform: translateX(100%);
                    opacity: 0.8;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }

            @keyframes slide-out-to-left {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(-100%);
                    opacity: 0.8;
                }
            }

            @keyframes slide-in-from-left {
                from {
                    transform: translateX(-100%);
                    opacity: 0.8;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }

            @keyframes slide-out-to-right {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0.8;
                }
            }

            @keyframes slide-in-from-bottom {
                from {
                    transform: translateY(100%);
                    opacity: 0.8;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
            }

            @keyframes slide-out-to-top {
                from {
                    transform: translateY(0);
                    opacity: 1;
                }
                to {
                    transform: translateY(-100%);
                    opacity: 0.8;
                }
            }

            @keyframes fade-in {
                from {
                    opacity: 0;
                    transform: scale(0.98);
                }
                to {
                    opacity: 1;
                    transform: scale(1);
                }
            }

            @keyframes fade-out {
                from {
                    opacity: 1;
                    transform: scale(1);
                }
                to {
                    opacity: 0;
                    transform: scale(1.02);
                }
            }

            @keyframes fade-in-scale {
                from {
                    opacity: 0;
                    transform: scale(0.9);
                }
                to {
                    opacity: 1;
                    transform: scale(1);
                }
            }
        `;
        
        // Remove existing styles if any
        const existingStyles = document.getElementById('view-transition-styles');
        if (existingStyles) {
            existingStyles.remove();
        }
        
        document.head.appendChild(style);
    }

    static createFallbackCSS() {
        const style = document.createElement('style');
        style.id = 'fallback-transition-styles';
        style.textContent = `
            /* Fallback CSS Transitions */
            .main-content {
                transition: opacity 0.3s ease, transform 0.3s ease;
            }

            .page-enter {
                opacity: 0;
                transform: translateY(20px);
            }

            .page-enter-active {
                opacity: 1;
                transform: translateY(0);
            }

            .page-exit {
                opacity: 1;
                transform: translateY(0);
            }

            .page-exit-active {
                opacity: 0;
                transform: translateY(-20px);
            }

            /* Specific page transitions */
            .home-page {
                animation: fadeIn 0.4s ease;
            }

            .stories-page {
                animation: slideInRight 0.4s ease;
            }

            .story-detail-page {
                animation: slideInLeft 0.4s ease;
            }

            .favorite-stories-page {
                animation: fadeInScale 0.4s ease;
            }

            .story-map-page {
                animation: slideInBottom 0.4s ease;
            }

            .auth-page {
                animation: fadeIn 0.4s ease;
            }

            /* Fallback keyframes */
            @keyframes fadeIn {
                from {
                    opacity: 0;
                }
                to {
                    opacity: 1;
                }
            }

            @keyframes slideInRight {
                from {
                    opacity: 0;
                    transform: translateX(30px);
                }
                to {
                    opacity: 1;
                    transform: translateX(0);
                }
            }

            @keyframes slideInLeft {
                from {
                    opacity: 0;
                    transform: translateX(-30px);
                }
                to {
                    opacity: 1;
                    transform: translateX(0);
                }
            }

            @keyframes slideInBottom {
                from {
                    opacity: 0;
                    transform: translateY(30px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            @keyframes fadeInScale {
                from {
                    opacity: 0;
                    transform: scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: scale(1);
                }
            }

            /* Loading animation */
            .loading-container {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                min-height: 50vh;
                gap: 1rem;
            }

            .loading-spinner {
                width: 40px;
                height: 40px;
                border: 4px solid #f3f4f6;
                border-left: 4px solid #3b82f6;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            }

            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;

        // Remove existing styles if any
        const existingStyles = document.getElementById('fallback-transition-styles');
        if (existingStyles) {
            existingStyles.remove();
        }
        
        document.head.appendChild(style);
    }

    static async navigateWithDirection(fromPage, toPage, direction = 'forward') {
        const content = document.getElementById('main-content');
        if (!content) {
            await this.start(() => {});
            return;
        }

        // Add direction-based classes for CSS transitions
        if (direction === 'forward') {
            content.classList.add('page-forward');
        } else {
            content.classList.add('page-back');
        }

        await this.start(() => {});

        // Remove direction classes after transition
        setTimeout(() => {
            content.classList.remove('page-forward', 'page-back');
        }, 400);
    }
}

// Initialize transitions when module loads
ViewTransition.createCustomTransition();