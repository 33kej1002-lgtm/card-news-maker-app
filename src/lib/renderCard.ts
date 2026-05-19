export type CardKind = "cover" | "body" | "final";

export type RenderCardOptions = {
  image: HTMLImageElement;
  kind: CardKind;
  brand: string;
  title: string;
  subtitle?: string;
  body?: string;
};

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const FONT_FAMILY =
  '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", Arial, sans-serif';

type TextFit = {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  paragraphGap: number;
};

export async function renderCardToBlob(options: RenderCardOptions): Promise<Blob> {
  const canvas = renderCardToCanvas(options);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

  if (!blob) {
    throw new Error("PNG 파일을 만들지 못했습니다.");
  }

  return blob;
}

export function renderCardToDataUrl(options: RenderCardOptions): string {
  return renderCardToCanvas(options).toDataURL("image/png");
}

function renderCardToCanvas({
  image,
  kind,
  brand,
  title,
  subtitle = "",
  body = "",
}: RenderCardOptions): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas를 사용할 수 없습니다.");
  }

  drawCoverImage(ctx, image);

  if (kind === "cover") {
    drawCoverShade(ctx);
    drawCoverText(ctx, title, subtitle);
  } else if (kind === "final") {
    drawBodyShade(ctx);
    drawFinalText(ctx, body || title);
  } else {
    drawBodyShade(ctx);
    drawBodyText(ctx, title, body);
  }

  drawBrand(ctx, brand);
  return canvas;
}

function drawCoverImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  const imageRatio = image.naturalWidth / image.naturalHeight;
  const canvasRatio = CARD_WIDTH / CARD_HEIGHT;

  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;
  let sourceX = 0;
  let sourceY = 0;

  if (imageRatio > canvasRatio) {
    sourceWidth = image.naturalHeight * canvasRatio;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / canvasRatio;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    CARD_WIDTH,
    CARD_HEIGHT,
  );
}

function drawCoverShade(ctx: CanvasRenderingContext2D) {
  const bottomGradient = ctx.createLinearGradient(0, CARD_HEIGHT * 0.48, 0, CARD_HEIGHT);
  bottomGradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  bottomGradient.addColorStop(0.42, "rgba(0, 0, 0, 0.46)");
  bottomGradient.addColorStop(1, "rgba(0, 0, 0, 0.92)");
  ctx.fillStyle = bottomGradient;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const sideGradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, 0);
  sideGradient.addColorStop(0, "rgba(0, 0, 0, 0.22)");
  sideGradient.addColorStop(0.5, "rgba(0, 0, 0, 0)");
  sideGradient.addColorStop(1, "rgba(0, 0, 0, 0.18)");
  ctx.fillStyle = sideGradient;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

function drawBodyShade(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.filter = "blur(6px)";
  ctx.drawImage(ctx.canvas, -10, -10, CARD_WIDTH + 20, CARD_HEIGHT + 20);
  ctx.restore();

  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

function drawCoverText(ctx: CanvasRenderingContext2D, title: string, subtitle: string) {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.34)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  const left = 88;
  const maxWidth = CARD_WIDTH - left * 2;
  let cursorY = CARD_HEIGHT * 0.57;

  if (subtitle.trim()) {
    const subtitleLines = wrapText(ctx, subtitle.trim(), maxWidth, 44, 54, 500);
    ctx.font = `500 ${subtitleLines.fontSize}px ${FONT_FAMILY}`;
    subtitleLines.lines.forEach((line) => {
      if (line) {
        ctx.fillText(line, left, cursorY);
      }
      cursorY += subtitleLines.lineHeight;
    });
    cursorY += 26;
  }

  const titleLines = wrapText(ctx, title.trim(), maxWidth, 82, 94, 900);
  ctx.font = `900 ${titleLines.fontSize}px ${FONT_FAMILY}`;
  titleLines.lines.forEach((line) => {
    if (line) {
      ctx.fillText(line, left, cursorY);
    }
    cursorY += titleLines.lineHeight;
  });

  ctx.shadowColor = "transparent";
}

function drawBodyText(ctx: CanvasRenderingContext2D, title: string, body: string) {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  const left = 92;
  const top = 650;
  const maxWidth = CARD_WIDTH - left * 2;
  let cursorY = top;

  if (title.trim()) {
    const titleLines = wrapText(ctx, title.trim(), maxWidth, 50, 62, 800, 3);
    ctx.font = `800 ${titleLines.fontSize}px ${FONT_FAMILY}`;
    titleLines.lines.forEach((line) => {
      if (line) {
        ctx.fillText(line, left, cursorY);
      }
      cursorY += titleLines.lineHeight;
    });
    cursorY += 70;
  }

  const bodyLines = fitParagraph(ctx, body.trim(), maxWidth, CARD_HEIGHT - cursorY - 210);
  ctx.font = `400 ${bodyLines.fontSize}px ${FONT_FAMILY}`;
  bodyLines.lines.forEach((line) => {
    if (line === "") {
      cursorY += bodyLines.paragraphGap;
      return;
    }

    ctx.fillText(line, left, cursorY);
    cursorY += bodyLines.lineHeight;
  });

  ctx.shadowColor = "transparent";
}

function drawFinalText(ctx: CanvasRenderingContext2D, text: string) {
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  const maxWidth = CARD_WIDTH - 190;
  const maxHeight = CARD_HEIGHT - 350;
  const textBlock = fitParagraph(ctx, text.trim(), maxWidth, maxHeight, {
    startSize: 37,
    minSize: 26,
    lineHeightRatio: 1.46,
    paragraphGapRatio: 0.98,
  });
  const blockHeight = measureTextBlockHeight(
    textBlock.lines,
    textBlock.lineHeight,
    textBlock.paragraphGap,
  );
  let cursorY = Math.max(126, (CARD_HEIGHT - blockHeight) / 2 - 16);

  ctx.font = `400 ${textBlock.fontSize}px ${FONT_FAMILY}`;
  textBlock.lines.forEach((line) => {
    if (line === "") {
      cursorY += textBlock.paragraphGap;
      return;
    }

    ctx.fillText(line, CARD_WIDTH / 2, cursorY);
    cursorY += textBlock.lineHeight;
  });

  ctx.shadowColor = "transparent";
}

function drawBrand(ctx: CanvasRenderingContext2D, brand: string) {
  const text = brand.trim() || "@BOOKMAUM";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 28px ${FONT_FAMILY}`;
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 8;
  ctx.fillText(text, CARD_WIDTH / 2, CARD_HEIGHT - 108);
  ctx.shadowColor = "transparent";
}

function fitParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  options: {
    startSize?: number;
    minSize?: number;
    lineHeightRatio?: number;
    paragraphGapRatio?: number;
    weight?: number;
  } = {},
): TextFit {
  const startSize = options.startSize ?? 46;
  const minSize = options.minSize ?? 30;
  const lineHeightRatio = options.lineHeightRatio ?? 1.55;
  const paragraphGapRatio = options.paragraphGapRatio ?? 1;
  const weight = options.weight ?? 400;

  for (let fontSize = startSize; fontSize >= minSize; fontSize -= 2) {
    const lineHeight = Math.round(fontSize * lineHeightRatio);
    const paragraphGap = Math.round(lineHeight * paragraphGapRatio);
    const lines = wrapLines(ctx, text, maxWidth, fontSize, weight);

    if (measureTextBlockHeight(lines, lineHeight, paragraphGap) <= maxHeight) {
      return { lines, fontSize, lineHeight, paragraphGap };
    }
  }

  const fontSize = minSize;
  const lineHeight = Math.round(fontSize * lineHeightRatio);
  const paragraphGap = Math.round(lineHeight * paragraphGapRatio);
  const allLines = wrapLines(ctx, text, maxWidth, fontSize, weight);
  const lines = trimLinesToHeight(allLines, maxHeight, lineHeight, paragraphGap);

  if (lines.length > 0 && allLines.length > lines.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[.。…\s]*$/, "")}...`;
  }

  return { lines, fontSize, lineHeight, paragraphGap };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  weight: number,
  maxLines?: number,
) {
  let currentSize = fontSize;
  let lines = wrapLines(ctx, text, maxWidth, currentSize, weight);

  while (maxLines && lines.length > maxLines && currentSize > 28) {
    currentSize -= 2;
    lines = wrapLines(ctx, text, maxWidth, currentSize, weight);
  }

  return {
    lines: maxLines ? lines.slice(0, maxLines) : lines,
    fontSize: currentSize,
    lineHeight: Math.round(lineHeight * (currentSize / fontSize)),
  };
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontSize: number,
  weight: number,
) {
  ctx.font = `${weight} ${fontSize}px ${FONT_FAMILY}`;

  const paragraphs = text.split(/\n/).map((line) => line.trim());
  const lines: string[] = [];

  paragraphs.forEach((paragraph) => {
    if (!paragraph) {
      lines.push("");
      return;
    }

    const words = paragraph.split(/\s+/);
    let currentLine = "";

    words.forEach((word) => {
      const nextLine = currentLine ? `${currentLine} ${word}` : word;

      if (ctx.measureText(nextLine).width <= maxWidth) {
        currentLine = nextLine;
        return;
      }

      if (currentLine) {
        lines.push(currentLine);
      }

      if (ctx.measureText(word).width <= maxWidth) {
        currentLine = word;
      } else {
        const splitWords = splitLongWord(ctx, word, maxWidth);
        lines.push(...splitWords.slice(0, -1));
        currentLine = splitWords[splitWords.length - 1] ?? "";
      }
    });

    if (currentLine) {
      lines.push(currentLine);
    }
  });

  return lines;
}

function splitLongWord(ctx: CanvasRenderingContext2D, word: string, maxWidth: number) {
  const chunks: string[] = [];
  let chunk = "";

  Array.from(word).forEach((letter) => {
    const nextChunk = `${chunk}${letter}`;
    if (ctx.measureText(nextChunk).width <= maxWidth) {
      chunk = nextChunk;
      return;
    }

    if (chunk) {
      chunks.push(chunk);
    }
    chunk = letter;
  });

  if (chunk) {
    chunks.push(chunk);
  }

  return chunks;
}

function measureTextBlockHeight(lines: string[], lineHeight: number, paragraphGap: number) {
  return lines.reduce((total, line) => total + (line === "" ? paragraphGap : lineHeight), 0);
}

function trimLinesToHeight(
  lines: string[],
  maxHeight: number,
  lineHeight: number,
  paragraphGap: number,
) {
  const trimmed: string[] = [];
  let height = 0;

  for (const line of lines) {
    const nextHeight = line === "" ? paragraphGap : lineHeight;
    if (height + nextHeight > maxHeight) {
      break;
    }
    trimmed.push(line);
    height += nextHeight;
  }

  return trimmed;
}
