import User from "../models/User.js";

// Demo-grade login: the client sends the id of the user it logged in as.
// There is no password and no token, so this must not be used for real users.
export default function authMiddleware(req, res, next) {
  const id = Number(req.headers["x-user-id"]);
  const user = Number.isInteger(id) ? User.findById(id) : null;
  if (!user) return res.status(401).json({ message: "Not logged in" });
  req.user = user;
  next();
}
