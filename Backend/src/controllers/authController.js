import User from "../models/User.js";

const USERNAME = /^[A-Za-z0-9_-]{2,20}$/;

// Logs in with a username; the account is created on first use.
export function login(req, res) {
  const username = String(req.body?.username ?? "").trim();
  if (!USERNAME.test(username)) {
    return res
      .status(400)
      .json({ message: "Username must be 2-20 characters: letters, digits, - or _" });
  }
  const existing = User.findByUsername(username);
  if (existing) return res.json({ user: existing, created: false });
  res.status(201).json({ user: User.create(username), created: true });
}
