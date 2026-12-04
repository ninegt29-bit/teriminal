import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_ARTICLE_URL_LENGTH = 2_048;
const MAX_READER_TEXT_LENGTH = 1_500_000;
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
    await assertPublicDnsResolution(articleUrl);
    const readerUrl = `https://r.jina.ai/${articleUrl.toString()}`;
    const response = await fetch(readerUrl, {
      cache: "no-store",
      headers: {
        Accept: "text/plain",
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`Jina Reader returned HTTP ${response.status}.`);
    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_READER_TEXT_LENGTH) {
      throw new Error("Article text exceeds the processing limit.");
    }
    const text = await response.text();
    if (text.length > MAX_READER_TEXT_LENGTH) {
      throw new Error("Article text exceeds the processing limit.");
    }

    return NextResponse.json(
      { paragraphs: cleanReaderText(text), sourceUrl: articleUrl.toString() },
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
