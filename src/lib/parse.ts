// Turn pasted URLs or an uploaded CSV into target rows.

export interface TargetInput {
  name: string;
  linkedin_url: string;
  note: string;
}

/** Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows.filter((r) => r.some((f) => f.trim()));
}

const isProfileUrl = (s: string) => /^https?:\/\/\S+\/in\/[^/?#\s]+/i.test(s.trim());

/** CSV with a header row: name, linkedin_url, note (note optional, column order free). */
export function targetsFromCsv(text: string): TargetInput[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const col = (re: RegExp) => header.findIndex((h) => re.test(h.trim().toLowerCase()));
  const iName = col(/^name$/);
  const iUrl = col(/linkedin|url/);
  const iNote = col(/note|why|reason/);
  if (iUrl < 0) throw new Error("CSV needs a linkedin_url column");
  return rows
    .map((r) => ({
      name: (iName >= 0 ? r[iName] : "")?.trim() ?? "",
      linkedin_url: r[iUrl]?.trim() ?? "",
      note: (iNote >= 0 ? r[iNote] : "")?.trim() ?? "",
    }))
    .filter((t) => isProfileUrl(t.linkedin_url));
}

/** One URL per line (or separated by spaces/commas). */
export function targetsFromUrls(text: string): TargetInput[] {
  return text
    .split(/[\s,]+/)
    .filter(isProfileUrl)
    .map((linkedin_url) => ({ name: "", linkedin_url: linkedin_url.trim(), note: "" }));
}
