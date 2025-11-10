export function getActiveRoute() {
    const hash = window.location.hash.slice(1);
    return hash || '/';
}

export function getStoryIdFromPath() {
    const path = getActiveRoute();
    console.log('Current path:', path);

    if (path.startsWith('/stories/')) {
        const segments = path.split('/');
        const storyId = segments[2]; 
        console.log('Extracted story ID:', storyId);
        return storyId;
    }
    
    if (path.startsWith('/story/')) {
        const segments = path.split('/');
        const storyId = segments[2];
        console.log('Extracted story ID:', storyId);
        return storyId;
    }
    
    console.log('No story ID found in path');
    return null;
}

export function parseActivePathname() {
    const pathname = getActiveRoute();
    const segments = pathname.split('/').filter(segment => segment !== '');
    
    return {
        resource: segments[0] || null,
        id: segments[1] || null,
        verb: segments[2] || null
    };
}

export function getRoute(pathname) {
    const segments = parseActivePathname();
    
    let route = '/';
    if (segments.resource) {
        route = `/${segments.resource}`;
        if (segments.id) {
            route += '/:id';
        }
        if (segments.verb) {
            route += `/${segments.verb}`;
        }
    }
    
    return route;
}