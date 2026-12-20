// AMP has been retired because the standard responsive homepage is the canonical version.
// Redirect legacy AMP URLs to the canonical homepage instead of publishing a duplicate URL.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return Response.redirect(new URL("/", request.url), 308);
}
