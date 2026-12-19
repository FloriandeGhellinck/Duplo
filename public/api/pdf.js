// Serves the official LEGO building-instruction PDFs through our own
// domain so they can be read inside the app (LEGO blocks direct embedding).
//   /api/pdf?set=10473&list=1  -> JSON list of booklet URLs for the set
//   /api/pdf?set=10473&i=0     -> the PDF itself, streamed inline
const UA = "Mozilla/5.0 (compatible; BriqueBox/1.0)";

async function bookletUrls(set) {
  const page = await fetch(
    `https://www.lego.com/fr-be/service/building-instructions/${set}`,
    { headers: { "User-Agent": UA } });
  if (!page.ok) return [];
  const html = await page.text();
  const found = html.match(
    new RegExp(`https://assets\\.prod\\.dbix\\.i\\.lego\\.com/pdf/${set}/[^"\\\\ ]+\\.pdf`, "g")) || [];
  return [...new Set(found)];
}

export default async function handler(req, res) {
  const set = String(req.query.set || "").replace(/[^0-9a-zA-Z]/g, "");
  if (!set) return res.status(400).json({ error: "set manquant" });
  const urls = await bookletUrls(set);
  if (req.query.list) {
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
    return res.json({ set, booklets: urls.length });
  }
  const url = urls[Number(req.query.i || 0)];
  if (!url) return res.status(404).json({ error: "notice introuvable chez LEGO" });
  const pdf = await fetch(url, { headers: { "User-Agent": UA } });
  if (!pdf.ok) return res.status(502).json({ error: "PDF LEGO inaccessible" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${set}.pdf"`);
  res.setHeader("Cache-Control", "s-maxage=604800, stale-while-revalidate=2592000");
  res.send(Buffer.from(await pdf.arrayBuffer()));
}
