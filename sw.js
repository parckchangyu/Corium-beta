// Session-protected game files always go through server authentication.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request,{cache:"no-cache"}).catch(() => new Response(
    '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CORIUM BETA</title><h1>서버에 연결할 수 없습니다</h1><p>인터넷 연결을 확인한 뒤 다시 열어 주세요.</p><a href="./">다시 연결</a></html>',
    {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}}
  )));
});
