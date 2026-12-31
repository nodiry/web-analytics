(function () {
  var src = new URL(document.currentScript.src);
  var key = src.searchParams.get("key");
  if (!key) return;
  function session() {
    try {
      var id = localStorage.getItem("session_id");
      if (!id) localStorage.setItem("session_id", (id = "sess-" + Math.random().toString(36).slice(2, 11)));
      return id;
    } catch (e) {
      return "sess-" + Math.random().toString(36).slice(2, 11);
    }
  }
  function send() {
    navigator.sendBeacon(
      new URL(key, src).href,
      JSON.stringify({
        url: location.origin + location.pathname,
        referrer: document.referrer,
        loadTime: performance.now(),
        session_id: session(),
      }),
    );
  }
  if (document.readyState === "complete") send();
  else addEventListener("load", send);
})();
