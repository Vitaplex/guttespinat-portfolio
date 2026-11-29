// Cookieless analytics. Known crawlers and automated browsers are excluded server-side.
window._paq = window._paq || [];
window._paq.push(['disableCookies']);
window._paq.push(['setDoNotTrack', true]);
window._paq.push(['setTrackerUrl', 'https://guttespinat.no/matomo/matomo.php']);
window._paq.push(['setSiteId', '1']);
window._paq.push(['enableLinkTracking']);
window._paq.push(['enableHeartBeatTimer', 15]);

const tracker = document.createElement('script');
tracker.async = true;
tracker.src = 'https://guttespinat.no/matomo/matomo.js';
document.head.appendChild(tracker);

// The markdown renderer emits this after content and the page title are ready.
let previousUrl;
document.addEventListener('guttespinat:pageview', () => {
    const url = window.location.origin + window.location.pathname;
    if (url === previousUrl) return;
    if (previousUrl) window._paq.push(['setReferrerUrl', previousUrl]);
    window._paq.push(['setCustomUrl', url]);
    window._paq.push(['setDocumentTitle', document.title]);
    window._paq.push(['trackPageView']);
    previousUrl = url;
});
