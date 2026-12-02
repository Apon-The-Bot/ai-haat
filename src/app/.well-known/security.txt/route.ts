export const dynamic = "force-static";

// RFC 9116. Expires is set to one year after the build that generated this response.
export function GET() {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    "Contact: mailto:security@aihaat.shop",
    `Expires: ${expires}`,
    "Preferred-Languages: en, bn",
    "Canonical: https://aihaat.shop/.well-known/security.txt",
    "",
  ].join("\n");
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
