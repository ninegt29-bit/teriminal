import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_ARTICLE_URL_LENGTH = 2_048;
const MAX_READER_TEXT_LENGTH = 1_500_000;
const MAX_SOURCE_HTML_LENGTH = 2_000_000;
const MAX_SOURCE_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  mdash: "—",
  ndash: "–",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  hellip: "…",
  copy: "©",
  reg: "®",
};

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
  return isIP(hostname) !== 4 || isPublicIpv4(hostname);
}

async function assertPublicDnsResolution(url: URL) {
  const addresses = await lookup(url.hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error("Article hostname resolves to a non-public network address.");
  }
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, code: string) => {
      const point = Number.parseInt(code, 16);
      return point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : "";
    })
    .replace(/&#(\d+);?/g, (_, code: string) => {
      const point = Number.parseInt(code, 10);
      return point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : "";
    })
    .replace(/&([a-z]+);/gi, (entity, name: string) =>
      HTML_ENTITIES[name.toLowerCase()] ?? entity,
    )
    .replace(/&([a-z]+);/gi, (entity, name: string) =>
      HTML_ENTITIES[name.toLowerCase()] ?? entity,
    );
}

function cleanReaderText(text: string) {
  const normalized = decodeHtmlEntities(text)
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();

  const rawParagraphs = normalized
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) => line.trim().replace(/^#{1,6}\s*/, ""))
        .filter((line) => (
          line.length >= 60 &&
          !/^\[.*\]\((https?:\/\/|mailto:)/i.test(line) &&
          !/^(?:url source|markdown content|title|published time|website|home|menu)\s*:/i.test(line)
        ))
        .join(" "),
    )
    .filter((paragraph) => paragraph.length >= 60);

  if (rawParagraphs.length >= 6 && rawParagraphs.length <= 10) return rawParagraphs;
  const paragraphsToGroup = rawParagraphs.length < 6
    ? rawParagraphs.flatMap((paragraph) =>
        paragraph.match(/[^.!?]+[.!?]+(?:["')\]]*)|[^.!?]+$/g) ?? [paragraph],
      ).map((sentence) => sentence.trim()).filter(Boolean)
    : rawParagraphs;
  if (paragraphsToGroup.length < 6) return rawParagraphs;

  const groupCount = Math.min(10, paragraphsToGroup.length);
  const grouped = Array.from({ length: groupCount }, () => [] as string[]);
  paragraphsToGroup.forEach((paragraph, index) => {
    grouped[Math.floor((index * grouped.length) / paragraphsToGroup.length)].push(paragraph);
  });
  return grouped
    .map((paragraphs) => paragraphs.join(" "))
    .filter(Boolean);
}

function canonicalArticleUrl(html: string, pageUrl: URL) {
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const link of links) {
    if (!/\brel\s*=\s*["'][^"']*\bcanonical\b[^"']*["']/i.test(link)) continue;
    const href = link.match(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const value = href?.[1] ?? href?.[2] ?? href?.[3];
    if (!value) continue;
    try {
      const canonical = new URL(decodeHtmlEntities(value), pageUrl);
      if (isPublicArticleUrl(canonical)) return canonical;
    } catch {
      continue;
    }
  }
  return null;
}

async function readTextWithLimit(response: Response, maxBytes: number) {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error("Article text exceeds the processing limit.");
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks: string[] = [];
  let bytesRead = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > maxBytes) {
      void reader.cancel();
      throw new Error("Article text exceeds the processing limit.");
    }
    chunks.push(decoder.decode(value, { stream: true }));
  }
  chunks.push(decoder.decode());
  return chunks.join("");
}

async function resolveArticleUrl(initialUrl: URL) {
  let currentUrl = initialUrl;
  for (let redirects = 0; redirects <= MAX_SOURCE_REDIRECTS; redirects += 1) {
    if (!isPublicArticleUrl(currentUrl)) {
      throw new Error("Article redirect resolved to a non-public URL.");
    }
    await assertPublicDnsResolution(currentUrl);
    const response = await fetch(currentUrl, {
      cache: "no-store",
      redirect: "manual",
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(12_000),
    });

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Article redirect did not include a destination.");
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    const finalUrl = new URL(response.url || currentUrl.toString());
    if (!isPublicArticleUrl(finalUrl)) {
      throw new Error("Article response resolved to a non-public URL.");
    }
    if (/text\/html|application\/xhtml\+xml/i.test(response.headers.get("content-type") ?? "")) {
      const html = await readTextWithLimit(response, MAX_SOURCE_HTML_LENGTH);
      const canonical = canonicalArticleUrl(html, finalUrl);
      if (canonical) return canonical;
    }
    return finalUrl;
  }
  throw new Error("Article source exceeded the redirect limit.");
}

export async function GET(request: Request) {
  const rawUrl = new URL(request.url).searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "The url query parameter is required." }, { status: 400 });
  }
  if (rawUrl.length > MAX_ARTICLE_URL_LENGTH) {
    return NextResponse.json({ error: "The article URL is too long." }, { status: 400 });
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
    const realArticleUrl = await resolveArticleUrl(articleUrl);
    await assertPublicDnsResolution(realArticleUrl);
    const readerUrl = `https://r.jina.ai/${realArticleUrl.toString()}`;
    const response = await fetch(readerUrl, {
      cache: "no-store",
      headers: {
        Accept: "text/plain",
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Jina Reader returned HTTP ${response.status}.`);
    const text = await readTextWithLimit(response, MAX_READER_TEXT_LENGTH);

    return NextResponse.json(
      { paragraphs: cleanReaderText(text), sourceUrl: realArticleUrl.toString() },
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
