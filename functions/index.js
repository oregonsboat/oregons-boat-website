// "/" on timeline.oregonsboat.org is the Timeline Editor (Cloudflare Access signs curators in).
// On every other host this does nothing and the homepage is served as usual.
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (url.hostname === 'timeline.oregonsboat.org') {
    return env.ASSETS.fetch(new Request(new URL('/timeline/editor', url), request));
  }
  return next();
}
