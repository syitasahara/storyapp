const routes = {
    "/": () => import("../pages/home-page.js"),
    "/home": () => import("../pages/home-page.js"),
    "/stories": () => import("../pages/stories/stories-page.js"),
    "/stories/:id": () => import("../pages/stories/story-detail-page.js"),
    "/story/:id": () => import("../pages/stories/story-detail-page.js"),
    "/story-map": () => import("../pages/story-map-page.js"),
    "/map": () => import("../pages/story-map-page.js"),
    "/create-story": () => import("../pages/create-story-page.js"),
    "/create": () => import("../pages/create-story-page.js"),
    "/settings": () => import("../pages/settings-page.js"),
    "/about": () => import("../pages/about-page.js"),
    "/auth/login": () => import("../pages/auth/login-page.js"),
    "/login": () => import("../pages/auth/login-page.js"),
    "/auth/register": () => import("../pages/auth/register-page.js"),
    "/register": () => import("../pages/auth/register-page.js"),
    "/offline-stories": () => import("../pages/offline-stories-page.js"),
    "/favorites": () => import("../pages/stories/favorite-stories-page.js"),
};

// Helper function untuk handle dynamic imports
export const getPageClass = async (url) => {
    try {
        // Handle root path
        if (url === "/" || url === "") {
            const module = await routes["/home"]();
            return module.default || module;
        }

        // Cari exact match terlebih dahulu
        if (routes[url]) {
            const module = await routes[url]();
            return module.default || module;
        }

        // Cari pattern match untuk dynamic routes
        for (const route in routes) {
            if (route.includes(":")) {
                const routePattern = "^" + route.replace(/:\w+/g, "([^/]+)") + "$";
                const regex = new RegExp(routePattern);
                if (regex.test(url)) {
                    const module = await routes[route]();
                    return module.default || module;
                }
            }
        }

        console.warn("No route found for:", url);
        return null;
    } catch (error) {
        console.error("Error getting page class:", error);
        return null;
    }
};

export default routes;