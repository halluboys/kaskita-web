export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'kaskita.haluboy.org') {
      url.protocol = 'https:';
      url.hostname = 'kaskita.sookeystore.com';
      url.port = '';
      return Response.redirect(url, 301);
    }
    return env.ASSETS.fetch(request);
  },
};
