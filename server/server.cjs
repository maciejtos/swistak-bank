const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), crypto = require("node:crypto");
const { createGzip } = require("node:zlib");
const { open, hash, verifyAsync } = require("./database.cjs");
const { createSecurity, validateCall, RequestError, digest } = require("./security.cjs");
const root = path.resolve(__dirname, ".."), publicRoot = path.join(root, "public"), core = fs.readFileSync(path.join(__dirname, "bank-core.js"), "utf8");
function readBody(req) {
  return new Promise((resolve, reject) => {
    let chunks = [], size = 0, done = false;
    req.on("data", (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > 32768) {
        done = true;
        chunks = [];
        reject(new RequestError("Żądanie jest za duże.", 413));
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      if (!done) {
        done = true;
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch {
          reject(new RequestError("Nieprawidłowy JSON."));
        }
      }
    });
    req.on("error", () => {
      if (!done) {
        done = true;
        reject(new RequestError("Przerwano żądanie."));
      }
    });
    req.on("close", () => {
      if (!done) {
        done = true;
        reject(new RequestError("Przerwano żądanie."));
      }
    });
  });
}
function start({ port = Number(process.env.PORT || 8765), file = process.env.SWISTAK_DB || path.join(root, "data", "swistak.sqlite"), gameFactory } = {}) {
  const db = open(file), security = createSecurity(db, { gameFactory }), dummy = hash(crypto.randomBytes(24).toString("hex"));
  let hashing = 0;
  function context(login = null) {
    let state = db.read();
    const ctx = { crypto, console, Error: (message) => new RequestError(message, message === "Brak uprawnień." ? 403 : 400, "business"), document: { getElementById: () => null }, location: {}, localStorage: { getItem: (k) => k === "swistak_bank_v1" && state ? JSON.stringify(state) : null, setItem: (k, v) => {
      if (k === "swistak_bank_v1") {
        state = JSON.parse(v);
        db.save(state);
      }
    } }, sessionStorage: { getItem: () => login, setItem() {
    }, removeItem() {
    } } };
    ctx.window = ctx;
    vm.runInNewContext(core, ctx, { timeout: 1e3 });
    return ctx;
  }
  db.transaction(() => context().Auth.biezacy());
  const server = http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cache-Control", "no-store");
    const json = (status, value) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(value));
    };
    let url, origin, secure;
    try {
      const host = new URL("http://" + req.headers.host), configured = process.env.SWISTAK_PUBLIC_ORIGIN ? new URL(process.env.SWISTAK_PUBLIC_ORIGIN) : null;
      if (configured ? host.host !== configured.host : !["127.0.0.1", "localhost"].includes(host.hostname)) throw Error();
      origin = configured?.origin || host.origin;
      secure = origin.startsWith("https:");
      url = new URL(req.url, origin);
    } catch {
      json(403, { error: "Niedozwolony adres serwera." });
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        if (req.headers.origin && req.headers.origin !== origin || req.headers["sec-fetch-site"] === "cross-site") throw new RequestError("Niedozwolone źródło żądania.", 403);
        if (url.pathname === "/api/health") {
          if (req.method !== "GET") throw new RequestError("Użyj GET.", 405);
          return json(200, { application: "swistak-bank", status: "ok" });
        }
        security.limit("api:" + req.socket.remoteAddress, 240, 6e4);
        if (url.pathname === "/api/security") {
          if (req.method !== "GET") throw new RequestError("Użyj GET.", 405);
          return json(200, security.bootstrap(req, res, secure));
        }
        if (url.pathname === "/api/captcha") {
          if (req.method !== "GET") throw new RequestError("Użyj GET.", 405);
          security.requireClient(req);
          return json(200, security.challenge(req, url.searchParams.get("purpose")));
        }
        if (url.pathname !== "/api/rpc") throw new RequestError("Nie znaleziono operacji.", 404);
        if (req.method !== "POST") throw new RequestError("Użyj POST.", 405);
        if (String(req.headers["content-type"]).split(";")[0].trim().toLowerCase() !== "application/json") throw new RequestError("Wymagany JSON.", 415);
        const client = security.requireClient(req), body = await readBody(req);
        if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((k) => !["method", "args"].includes(k))) throw new RequestError("Nieprawidłowe żądanie.");
        const { method, args = [] } = body;
        validateCall(method, args);
        const token = (req.headers.cookie || "").match(/(?:^|;\s*)swistak_session=([a-f0-9]{64})(?:;|$)/)?.[1], now = Date.now();
        const session = token ? db.sql.prepare("SELECT s.* FROM Sesje s JOIN Uzytkownicy u ON u.login_uzytkownika=s.login WHERE token=? AND expires>? AND idle_expires>? AND client_id=? AND u.czy_aktywny=1").get(digest(token), now, now, client.id) : null;
        if (session) db.sql.prepare("UPDATE Sesje SET idle_expires=? WHERE token=?").run(Math.min(session.expires, now + 20 * 6e4), session.token);
        if (method === "Auth.zaloguj") {
          security.limit("login:" + req.socket.remoteAddress, 12, 10 * 6e4);
          security.verifyCaptcha(client, "login", args[2]);
          const [login, password] = args, user = db.sql.prepare("SELECT * FROM Uzytkownicy WHERE login_uzytkownika=?").get(login.trim().toLowerCase());
          if (hashing >= 4) throw new RequestError("Serwer jest zajęty. Spróbuj za chwilę.", 429, "rate");
          hashing++;
          let valid;
          try {
            valid = await verifyAsync(password, user?.haslo_uzytkownika || dummy);
          } finally {
            hashing--;
          }
          const latest = user && db.sql.prepare("SELECT * FROM Uzytkownicy WHERE id_uzytkownika=?").get(user.id_uzytkownika);
          valid = !!(valid && latest?.czy_aktywny && latest.haslo_uzytkownika === user.haslo_uzytkownika);
          db.sql.prepare("INSERT INTO Logi_Logowania(id_uzytkownika,data_proby,adres_ip,status_logowania) VALUES(?,?,?,?)").run(user?.id_uzytkownika || null, (/* @__PURE__ */ new Date()).toISOString(), req.socket.remoteAddress, valid ? "Sukces" : "Błąd");
          if (valid) {
            const next = crypto.randomBytes(32).toString("hex");
            db.transaction(() => {
              db.sql.prepare('UPDATE Uzytkownicy SET data_ostatniego_logowania=? WHERE id_uzytkownika=?').run(new Date().toISOString(),user.id_uzytkownika);
              if (session) db.sql.prepare("DELETE FROM Sesje WHERE token=?").run(session.token);
              db.sql.prepare("INSERT INTO Sesje(token,login,expires,idle_expires,client_id) VALUES(?,?,?,?,?)").run(digest(next), user.login_uzytkownika, now + 8 * 36e5, now + 20 * 6e4, client.id);
              db.sql.prepare("UPDATE Uzytkownicy SET data_ostatniego_logowania=? WHERE id_uzytkownika=?").run((/* @__PURE__ */ new Date()).toISOString(), user.id_uzytkownika);
            });
            res.setHeader("Set-Cookie", `swistak_session=${next}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure ? "; Secure" : ""}`);
          }
          return json(200, { result: valid });
        }
        if (method === "Auth.wyloguj") {
          if (session) db.sql.prepare("DELETE FROM Sesje WHERE token=?").run(session.token);
          res.setHeader("Set-Cookie", `swistak_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? "; Secure" : ""}`);
          return json(200, { result: null });
        }
        if (method === "Auth.zarejestruj") {
          security.limit("register:" + req.socket.remoteAddress, 5, 36e5);
          security.verifyCaptcha(client, "register", args[3]);
          return json(200, { result: db.transaction(() => context().Auth.zarejestruj(...args.slice(0, 3))) });
        }
        if (method === "Auth.biezacy") return json(200, { result: session ? context(session.login).Auth.biezacy() : null });
        if (!session) throw new RequestError("Zaloguj się ponownie.", 401, "session");
        const name = method.slice(5), result = db.transaction(() => {
          const value = context(session.login).Bank[name](...args);
          if (["handle", "decide"].includes(name)) db.sql.prepare("UPDATE Wnioski_Pozyczkowe SET id_pracownika=? WHERE id_wniosku=?").run(session.login, args[0]);
          return value ?? null;
        });
        return json(200, { result });
      } catch (error) {
        const safe = error instanceof RequestError;
        if (!safe) console.error("Błąd API:", error.code || error.name || "internal");
        if (error.status === 429) res.setHeader("Retry-After", "60");
        json(safe ? error.status : 500, { error: safe ? error.message : "Nie udało się wykonać operacji. Spróbuj ponownie.", code: safe ? error.code : "internal" });
      }
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }
    let filePath;
    try {
      filePath = path.resolve(publicRoot, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
    } catch {
      res.writeHead(400);
      return res.end();
    }
    if (!filePath.startsWith(publicRoot + path.sep)) {
      res.writeHead(404);
      return res.end();
    }
    fs.realpath(filePath, (error, real) => {
      if (error || !real.startsWith(publicRoot + path.sep)) {
        res.writeHead(404);
        return res.end("Nie znaleziono strony.");
      }
      fs.stat(real, (error2, stat) => {
        if (error2 || !stat.isFile()) {
          res.writeHead(404);
          return res.end("Nie znaleziono strony.");
        }
        const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff2": "font/woff2", ".json": "application/json", ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8" };
        const ext = path.extname(real);
        if (!types[ext]) {
          res.writeHead(404);
          return res.end();
        }
        if (ext !== ".html") res.setHeader("Cache-Control", url.searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=3600");
        // Validate cached files without sending their contents again.
        const compress = stat.size > 1024 && /\.(html|js|mjs|css|svg|json|txt)$/.test(ext) && /\bgzip\b(?!\s*;\s*q=0(?:[.,]0*)?(?:[,\s]|$))/i.test(req.headers["accept-encoding"] || "");
        const etag = 'W/"' + stat.size.toString(16) + '-' + stat.mtimeMs.toString(16) + '"';
        res.setHeader("ETag", etag);
        res.setHeader("Vary", "Accept-Encoding");
        if (req.headers["if-none-match"]?.split(/,\s*/).includes(etag)) {
          res.writeHead(304); return res.end();
        }
        res.setHeader("Content-Type", types[ext]);
        if (compress) res.setHeader("Content-Encoding", "gzip");
        else res.setHeader("Content-Length", stat.size);
        res.writeHead(200);
        if (req.method === "HEAD") return res.end();
        const stream = fs.createReadStream(real).on("error", () => res.destroy());
        res.on("close", () => stream.destroy());
        if (compress) stream.pipe(createGzip({ level: 4 }).on("error", () => res.destroy())).pipe(res);
        else stream.pipe(res);
      });
    });
  });
  server.requestTimeout = 15e3;
  server.headersTimeout = 1e4;
  server.keepAliveTimeout = 5e3;
  server.maxHeadersCount = 40;
  server.maxRequestsPerSocket = 100;
  server.listen(port, "127.0.0.1", () => console.log(`Świstak Bank: http://127.0.0.1:${server.address().port}/`));
  server.on("close", () => db.sql.close());
  return { server, db };
}
if (require.main === module) start();
module.exports = { start, readBody };
