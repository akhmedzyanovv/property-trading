export interface TextPart {
  readonly text: string;
  readonly isAmount: boolean;
}

export function splitCurrencyParts(text: string): TextPart[] {
  if (!text) return [];
  const parts: TextPart[] = [];
  const regex = /(£[\d,]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), isAmount: false });
    }
    parts.push({ text: match[1], isAmount: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), isAmount: false });
  }

  return parts;
}
