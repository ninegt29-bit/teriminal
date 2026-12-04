import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_REDIRECTS = 5;
const MAX_HTML_LENGTH = 2_000_000;

function isPublicIpv4(address: string) {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || !octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
    return false;
  }
  const [first, second, third] = octets;
  return !(
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 192 && second === 0 && (third === 0 || third === 2)) ||
    (first === 198 && (second === 18 || second === 19 || (second === 51 && third === 100))) ||
    (first === 203 && second === 0 && third === 113) ||
    (first === 100 && second >= 64 && second <= 127) ||
    first >= 224
  );
}

function isPublicAddress(address: string) {
  if (isIP(address) === 4) return isPublicIpv4(address);
  if (isIP(address) !== 6) return false;
  const groups = address.split(":").filter(Boolean);
  const firstGroup = Number.parseInt(groups[0] ?? "0", 16);
  return firstGroup >= 0x2000 &&
    firstGroup <= 0x3fff &&
    !(groups[0] === "2001" && groups[1] === "db8");
}

function isPublicArticleUrl(url: URL) {
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username ||
    url.password
  ) {
    return false;
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !hostname ||
    hostname.includes(":") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".test")
  ) {
    return false;
  }
  if (isIP(hostname) === 4 && !isPublicIpv4(hostname)) return false;
  return true;
}

async function assertPublicDnsResolution(url: URL) {
  const addresses = await lookup(url.hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error("Article hostname resolves to a non-public network address.");
  }
}

async function fetchArticleHtml(initialUrl: URL) {
  let url = initialUrl;
  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    if (!isPublicArticleUrl(url)) {
      throw new Error("Article URL or redirect is not a public HTTP(S) address.");
    }
    await assertPublicDnsResolution(url);
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Article source returned a redirect without a location.");
      if (redirectCount === MAX_REDIRECTS) throw new Error("Article source exceeded the redirect limit.");
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) throw new Error(`Article source returned HTTP ${response.status}.`);
    const html = await response.text();
    if (html.length > MAX_HTML_LENGTH) throw new Error("Article source is too large to process.");
    return { html, finalUrl: url.toString() };
  }
  throw new Error("Article source exceeded the redirect limit.");
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, code: string) => {
      const point = Number.parseInt(code, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&#(\d+);?/g, (_, code: string) => {
      const point = Number.parseInt(code, 10);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"');
}

function paragraphsFromHtml(html: string) {
  const cleanedHtml = html.replace(
    /<(script|style|noscript|nav|footer|header|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    " ",
  );
  const articleCandidates = [...cleanedHtml.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/gi)]
    .map((match) => match[1]);
  const mainCandidates = [...cleanedHtml.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/gi)]
    .map((match) => match[1]);
  const candidates = articleCandidates.length > 0
    ? articleCandidates
    : mainCandidates.length > 0
      ? mainCandidates
      : [cleanedHtml];
  const paragraphSets = candidates.map((candidate) =>
    [...candidate.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)]
      .map((match) =>
        decodeHtmlEntities(match[1].replace(/<[^>]*>/g, " "))
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean),
  );
  return paragraphSets.reduce(
    (best, paragraphs) => (paragraphs.length > best.length ? paragraphs : best),
    [] as string[],
  );
}

export async function GET(request: Request) {
  const rawUrl = new URL(request.url).searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "The url query parameter is required." }, { status: 400 });
  }
  let articleUrl: URL;
  try {
    articleUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "The article URL is invalid." }, { status: 400 });
  }
  if (!isPublicArticleUrl(articleUrl)) {
    return NextResponse.json({ error: "Only public HTTP(S) article URLs are allowed." }, { status: 400 });
  }

  try {
    const { html, finalUrl } = await fetchArticleHtml(articleUrl);
    return NextResponse.json(
      { paragraphs: paragraphsFromHtml(html), sourceUrl: finalUrl },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Article extraction failed.", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to retrieve the article.",
      },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
