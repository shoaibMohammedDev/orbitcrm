function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

export function emailTemplate(title: string, paragraphs: string[], link?: string): string {
  const body = paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("\n");
  const callToAction = link
    ? `<p><a href="${escapeHtml(link)}" style="background:#4338ca;color:#ffffff;padding:12px 18px;border-radius:8px;text-decoration:none;display:inline-block">Open link</a></p>`
    : "";

  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.5"><h1>${escapeHtml(title)}</h1>${body}${callToAction}<hr><p style="color:#64748b;font-size:12px">OrbitCRM</p></body></html>`;
}
