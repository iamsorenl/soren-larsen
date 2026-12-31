// Live site only, so local work and previews stay out of the numbers.
const HOSTS = ['larsensoren.com', 'www.larsensoren.com'];

const pageLoaded = () => new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
});

async function start() {
    if (!HOSTS.includes(window.location.hostname)) return null;
    await pageLoaded();
    const { default: posthog } = await import('posthog-js');
    // This is PostHog's public, write-only project token.
    posthog.init('phc_BvWqdfziw6FVd85aaXygCtifSRH6Fh6qHxpm2d32Luti', {
        api_host: 'https://us.i.posthog.com',
        defaults: '2026-08-30',
        cookieless_mode: 'always',
        person_profiles: 'never',
        autocapture: true,
        capture_heatmaps: true,
        disable_session_recording: true,
        disable_surveys: true,
        // Everything is set here, so load no remote settings and no outside scripts.
        advanced_disable_flags: true,
        disable_external_dependency_loading: true,
    });
    return posthog;
}

const client = start().catch(() => null);

// Never pass anything a visitor typed.
export const track = (event, props) => client.then((posthog) => posthog?.capture(event, props)).catch(() => {});
