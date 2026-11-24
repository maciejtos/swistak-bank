const crypto = require("node:crypto");
class RequestError extends Error {
  constructor(message, status = 400, code = "request") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");
const equal = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};
const { createGame, solved } = require("./captcha.cjs");
function createSecurity(db, { gameFactory = createGame } = {}) {
  const sql = db.sql, secret = crypto.randomBytes(32);
  let lastClean = 0;
  const mac = (value) => crypto.createHmac("sha256", secret).update(value).digest("hex");
  function limit(key, max, windowMs) {
    const now = Date.now(), id = digest(key), row = sql.prepare("SELECT * FROM Limity_Zadan WHERE id=?").get(id);
    if (row && row.until > now && row.count >= max) throw new RequestError("Za dużo prób. Odczekaj kilka minut i spróbuj ponownie.", 429, "rate");
    sql.prepare("INSERT INTO Limity_Zadan VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET count=excluded.count,until=excluded.until").run(id, row && row.until > now ? row.count + 1 : 1, row && row.until > now ? row.until : now + windowMs);
    if (now - lastClean > 6e4) {
      lastClean = now;
      sql.prepare("DELETE FROM Limity_Zadan WHERE until<?").run(now);
      sql.prepare("DELETE FROM Wyzwania_Captcha WHERE expires<?").run(now);
      sql.prepare("DELETE FROM Klienci_Bezpieczenstwa WHERE expires<?").run(now);
      sql.prepare("DELETE FROM Sesje WHERE expires<? OR idle_expires<?").run(now, now);
    }
  }
  function client(req) {
    const token = (req.headers.cookie || "").match(/(?:^|;\s*)swistak_client=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) return null;
    const id = digest(token);
    return sql.prepare("SELECT * FROM Klienci_Bezpieczenstwa WHERE id=? AND expires>?").get(id, Date.now()) || null;
  }
  function bootstrap(req, res, secure) {
    limit("bootstrap:" + req.socket.remoteAddress, 60, 6e4);
    let current = client(req);
    if (!current) {
      const token = crypto.randomBytes(32).toString("hex");
      current = { id: digest(token), expires: Date.now() + 8 * 36e5 };
      sql.prepare("INSERT INTO Klienci_Bezpieczenstwa VALUES(?,?)").run(current.id, current.expires);
      res.setHeader("Set-Cookie", `swistak_client=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure ? "; Secure" : ""}`);
    }
    return { csrfToken: mac("csrf:" + current.id) };
  }
  function requireClient(req) {
    const current = client(req);
    if (!current || !equal(req.headers["x-csrf-token"], mac("csrf:" + current.id))) throw new RequestError("Sesja formularza wygasła. Odśwież formularz.", 403, "csrf");
    return current;
  }
  function challenge(req, purpose) {
    if (!["login", "register"].includes(purpose)) throw new RequestError("Nieprawidłowy formularz.");
    const current = client(req);
    if (!current) throw new RequestError("Odśwież formularz.", 403, "csrf");
    limit("captcha:" + req.socket.remoteAddress, 60, 6e5);
    const id = crypto.randomBytes(20).toString("hex"), game = gameFactory();
    if (game.type !== "wafer-jigsaw" || game.width !== 320 || game.height !== 176 || game.piece !== 46 || !Number.isInteger(game.target) || game.target < 140 || game.target > 250 || typeof game.nonce !== "string" || !/^[a-f0-9]{24}$/.test(game.nonce) || !Number.isInteger(game.duration) || game.duration < 250 || game.duration > 5e3) throw Error("Nieprawidłowa weryfikacja");
    const encoded = JSON.stringify(game), solution = JSON.stringify({ v: 4, game, mac: mac(id + current.id + purpose + encoded) });
    sql.prepare("DELETE FROM Wyzwania_Captcha WHERE client_id=? AND purpose=?").run(current.id, purpose);
    sql.prepare("INSERT INTO Wyzwania_Captcha VALUES(?,?,?,?,?)").run(id, current.id, purpose, solution, Date.now() + 18e4);
    return { id, game, expiresIn: 180 };
  }
  function verifyCaptcha(current, purpose, answer) {
    if (!answer || typeof answer !== "object" || Array.isArray(answer) || typeof answer.id !== "string" || !/^\w{40}$/.test(answer.id) || typeof answer.answer !== "string" || answer.answer.length > 160) throw new RequestError("Wybierz pasujący wzór, aby ukończyć weryfikację.", 400, "captcha");
    const row = sql.prepare("SELECT * FROM Wyzwania_Captcha WHERE id=? AND client_id=? AND purpose=?").get(answer.id, current.id, purpose);
    if (row) sql.prepare("DELETE FROM Wyzwania_Captcha WHERE id=?").run(row.id);
    let valid = false;
    if (row && row.expires > Date.now()) {
      if (row.solution.startsWith("{")) {
        try {
          const stored = JSON.parse(row.solution);
          valid = stored.v === 4 && equal(stored.mac, mac(row.id + current.id + purpose + JSON.stringify(stored.game))) && Date.now() >= row.expires - 18e4 + stored.game.duration - 80 && solved(stored.game, answer.answer);
        } catch {
        }
      } else valid = equal(row.solution, mac(row.id + current.id + purpose + answer.answer.trim()));
    }
    if (!valid) throw new RequestError("Weryfikacja wygasła lub nie została ukończona. Spróbuj ponownie.", 400, "captcha");
  }
  return { limit, bootstrap, challenge, requireClient, verifyCaptcha };
}
function validateCall(method, args) {
  const str = (v, max, min = 1) => typeof v === "string" && v.trim().length >= min && v.length <= max;
  const number = (v) => typeof v === "number" && Number.isFinite(v) || typeof v === "string" && /^\d+(?:\.\d{1,2})?$/.test(v) && v.length <= 16;
  const object = (v, keys) => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => keys.includes(k));
  const password = (v) => typeof v === "string" && v.length >= 10 && v.length <= 128 && v.trim().length >= 10;
  const shapes = {
    "Auth.biezacy": (a) => a.length === 0,
    "Auth.wyloguj": (a) => a.length === 0,
    "Auth.zaloguj": (a) => a.length === 3 && str(a[0], 160) && typeof a[1] === "string" && a[1].length <= 128,
    "Auth.zarejestruj": (a) => a.length === 4 && str(a[0], 60) && str(a[1], 80) && password(a[2]),
    "Bank.data": (a) => a.length === 0,
    "Bank.quote": (a) => a.length === 2 && a.every(number),
    "Bank.applyCard": (a) => a.length >= 1 && a.length <= 2 && ["debit", "credit"].includes(a[0]) && (a[1] === void 0 || object(a[1], ["limit"])),
    "Bank.setCard": (a) => a.length === 1 && object(a[0], ["frozen", "dailyLimit"]),
    "Bank.transfer": (a) => a.length === 1 && object(a[0], ["kwota", "rachunek", "odbiorca", "tytul"]) && number(a[0].kwota) && str(a[0].rachunek, 80) && str(a[0].odbiorca, 100) && str(a[0].tytul, 160),
    "Bank.recipient": (a) => a.length >= 2 && a.length <= 3 && str(a[0], 100) && str(a[1], 80) && (a[2] === void 0 || str(a[2], 12)),
    "Bank.loan": (a) => a.length >= 2 && a.length <= 3 && number(a[0]) && number(a[1]) && (a[2] === void 0 || str(a[2], 160)),
    "Bank.employee": (a) => a.length === 3 && str(a[0], 80) && password(a[1]) && ["admin", "obsluga", "doradca", "makler"].includes(a[2]),
    "Bank.decide": (a) => a.length === 2 && str(a[0], 100) && ["Zaakceptowany", "Odrzucony"].includes(a[1]),
    "Bank.order": (a) => a.length >= 3 && a.length <= 4 && str(a[0], 160) && str(a[1], 12) && number(a[2]) && (a[3] === void 0 || object(a[3], ["side", "price"]))
  };
  for (const name of ["cancelLoan", "repayLoan", "removeRecipient", "handle", "toggle", "handleOrder", "cancelOrder", "finishOrder"]) shapes["Bank." + name] = (a) => a.length === 1 && str(a[0], 160);
  if (!Object.hasOwn(shapes, method)) throw new RequestError("Nieznana operacja.", 404);
  if (!Array.isArray(args) || !shapes[method](args)) throw new RequestError(method === "Auth.zarejestruj" ? "Wypełnij dane. Hasło musi mieć od 10 do 128 znaków." : "Nieprawidłowe dane formularza.");
}
module.exports = { createSecurity, validateCall, RequestError, digest };
