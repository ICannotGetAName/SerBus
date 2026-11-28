import { searchLocations } from "../services/mvgService.js";

export async function search(req, res) {
  const query = String(req.query.query ?? "").trim();
  if (query.length < 2) return res.json({ results: [], recorded: false });
  res.json(await searchLocations(query));
}
