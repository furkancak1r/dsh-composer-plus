// The routes that read or change this Mac's security state (audit log, agent profiles, diagnostics,
// worktree cleanup, a task handed to Damon) answer only two callers: the dsh desktop window and a
// browser that signed in to dsh itself. A phone, a paired device, another computer, an API client
// and another site get no.
const DESKTOP_COOKIE = 'dsh-desktop-session';
// dsh's token sign-in: `v1.` is a browser, `v2.` is an API client. dsh signs the version with the body.
const BROWSER_COOKIE = /^dsh-auth-[A-Za-z0-9_-]{43}=v1\./;

// dsh 0.2.3 and later: `connection.admit` reads the service `connection.authentication` for its
// caller, and Cordis throws when the caller did not inject it. dsh 0.2.2 does not have the service,
// so a scope of its own waits for it and the plugin still starts there. dsh 0.4 renamed the service
// to `connection:authentication` and still takes the old name for now: one scope waits for each name.
const scopes = new WeakMap();
export function installDesktopRequest(ctx) {
  for (const name of ['connection.authentication', 'connection:authentication']) {
    ctx.inject?.(['connection', name], (scope) => {
      scopes.set(ctx, scope);
      scope.effect(() => () => { if (scopes.get(ctx) === scope) scopes.delete(ctx); });
    });
  }
}

export function desktopRequest(ctx, request) {
  try {
    const { headers: h, method, url, signal } = request;
    const { connection } = scopes.get(ctx) ?? ctx;
    if (h.has('x-composer-plus-via') || !h.has('host')) return false;
    // dsh's HTTP bridge uses http://dsh.internal/ for Request.url: compare the original authority.
    const origin = new URL((ctx.get?.('webServer')?.protocol ?? 'http:') + '//' + h.get('host')).origin;
    const site = h.get('sec-fetch-site');
    if ((site !== null && site !== 'same-origin') || (h.has('origin') && h.get('origin') !== origin)) return false;
    if (method !== 'GET' && !/^application\/json(?:;|$)/i.test(h.get('content-type') ?? '')) return false;
    const browser = site === 'same-origin' && (method === 'GET' || h.has('origin'));

    // dsh 0.2.2 and earlier: one Peer for all browsers that signed in. Later versions never admit it.
    const shared = connection.browserPeer ?? connection.operator;
    if (browser && shared && connection.admit(request)?.peer === shared) return true;
    // dsh 0.2.3 and later: each sign-in has its own Peer, and all of them are owners. The cookie
    // tells them apart, so dsh checks only that cookie: a false desktop or browser cookie next to a
    // valid cookie of another kind must not pass.
    const cookies = (h.get('cookie') ?? '').split(';').map((c) => c.trim());
    const owner = (picked) => {
      if (!picked.length) return false;
      const headers = new Headers(h);
      headers.set('cookie', picked.join('; '));
      return connection.admit({ url, method, headers, signal })?.peer?.principal?.kind === 'owner';
    };
    // The desktop shell checks the page's origin, removes `origin` and `sec-fetch-site`, and adds a
    // secret that only the shell and this Host know.
    return owner(cookies.filter((c) => c.startsWith(DESKTOP_COOKIE + '='))) ||
      (browser && owner(cookies.filter((c) => BROWSER_COOKIE.test(c))));
  } catch { return false; }
}
