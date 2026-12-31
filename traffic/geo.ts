const month = new Date().toISOString().slice(0, 7);
const res = await fetch(`https://download.db-ip.com/free/dbip-country-lite-${month}.mmdb.gz`);
if (!res.ok) throw new Error(`country database: HTTP ${res.status}`);
await Bun.write("geoip.mmdb", Bun.gunzipSync(new Uint8Array(await res.arrayBuffer())));
