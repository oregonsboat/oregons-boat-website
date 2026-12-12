// The Timeline Editor's address is timeline.oregonsboat.org. Old links to
// oregonsboat.org/timeline/editor are sent there. Preview sites keep their own editor.
export async function onRequest({ request, next }) {
  const host = new URL(request.url).hostname;
  if (host === 'oregonsboat.org' || host === 'www.oregonsboat.org') {
    return Response.redirect('https://timeline.oregonsboat.org/', 302);
  }
  return next();
}
