/**
 * Minimal zero-dependency YAML subset parser for data-share specs.
 * Supports: nested maps, sequences of scalars/maps, inline flow maps `{ a: b }`,
 * inline flow arrays `[a, b]`, single/double-quoted strings, bare strings,
 * numbers, booleans, null, and `#` comments.
 */

export class YamlSyntaxError extends SyntaxError {
  constructor(message, lineNo) {
    super(lineNo ? `YAML error on line ${lineNo}: ${message}` : `YAML error: ${message}`);
    this.name = "YamlSyntaxError";
    this.lineNo = lineNo ?? null;
  }
}

function scanDoubleQuoted(str, start) {
  let escaped = false;
  for (let i = start + 1; i < str.length; i += 1) {
    const ch = str[i];
    if (escaped) {
      escaped = false;
    } else if (ch === "\\") {
      escaped = true;
    } else if (ch === '"') {
      return i + 1;
    }
  }
  return str.length;
}

function scanSingleQuoted(str, start) {
  for (let i = start + 1; i < str.length; i += 1) {
    if (str[i] === "'") {
      if (str[i + 1] === "'") {
        i += 1;
      } else {
        return i + 1;
      }
    }
  }
  return str.length;
}

function skipSpaces(str, i) {
  while (i < str.length && (str[i] === " " || str[i] === "\t")) i += 1;
  return i;
}

function findPlainComment(line, from) {
  for (let i = from; i < line.length; i += 1) {
    if (line[i] === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return i;
    }
  }
  return -1;
}

function stripFlowComment(line, start) {
  let depthBrace = 0;
  let depthBracket = 0;
  let atTokenStart = true;

  for (let i = start; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === " " || ch === "\t") {
      continue;
    }
    if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
    if (atTokenStart && ch === '"') {
      i = scanDoubleQuoted(line, i) - 1;
      atTokenStart = false;
      continue;
    }
    if (atTokenStart && ch === "'") {
      i = scanSingleQuoted(line, i) - 1;
      atTokenStart = false;
      continue;
    }
    if (ch === "{") {
      depthBrace += 1;
      atTokenStart = true;
    } else if (ch === "}") {
      depthBrace = Math.max(0, depthBrace - 1);
      atTokenStart = false;
    } else if (ch === "[") {
      depthBracket += 1;
      atTokenStart = true;
    } else if (ch === "]") {
      depthBracket = Math.max(0, depthBracket - 1);
      atTokenStart = false;
    } else if (ch === "," && (depthBrace > 0 || depthBracket > 0)) {
      atTokenStart = true;
    } else if (
      ch === ":" &&
      (depthBrace > 0 || depthBracket > 0) &&
      (i + 1 === line.length || /\s/.test(line[i + 1]))
    ) {
      atTokenStart = true;
    } else {
      atTokenStart = false;
    }
  }
  return line;
}

function stripValueComment(line, start) {
  const i = skipSpaces(line, start);
  if (i >= line.length) return line;
  const ch = line[i];
  if (ch === "#") {
    return line.slice(0, i);
  }
  if (ch === '"') {
    const end = scanDoubleQuoted(line, i);
    const commentIdx = findPlainComment(line, end);
    return commentIdx === -1 ? line : line.slice(0, commentIdx);
  }
  if (ch === "'") {
    const end = scanSingleQuoted(line, i);
    const commentIdx = findPlainComment(line, end);
    return commentIdx === -1 ? line : line.slice(0, commentIdx);
  }
  if (ch === "{" || ch === "[") {
    return stripFlowComment(line, i);
  }
  const commentIdx = findPlainComment(line, i);
  return commentIdx === -1 ? line : line.slice(0, commentIdx);
}

function stripComment(line) {
  let i = skipSpaces(line, 0);
  if (i >= line.length) return line;
  if (line[i] === "#") return line.slice(0, i);

  while (line[i] === "-" && (i + 1 === line.length || /\s/.test(line[i + 1]))) {
    i = skipSpaces(line, i + 1);
    if (i >= line.length) return line;
    if (line[i] === "#") return line.slice(0, i);
  }

  if (line[i] === '"' || line[i] === "'") {
    const end = line[i] === '"' ? scanDoubleQuoted(line, i) : scanSingleQuoted(line, i);
    const afterQuote = skipSpaces(line, end);
    if (
      line[afterQuote] === ":" &&
      (afterQuote + 1 === line.length || /\s/.test(line[afterQuote + 1]))
    ) {
      return stripValueComment(line, afterQuote + 1);
    }
    const commentIdx = findPlainComment(line, end);
    return commentIdx === -1 ? line : line.slice(0, commentIdx);
  }

  if (line[i] === "{" || line[i] === "[") {
    return stripFlowComment(line, i);
  }

  for (let j = i; j < line.length; j += 1) {
    const ch = line[j];
    if (ch === "#" && (j === 0 || /\s/.test(line[j - 1]))) {
      return line.slice(0, j);
    }
    if (ch === ":" && (j + 1 === line.length || /\s/.test(line[j + 1]))) {
      return stripValueComment(line, j + 1);
    }
  }
  return line;
}

function parseDoubleQuoted(str, lineNo) {
  let out = "";
  let i = 1;
  while (i < str.length) {
    const ch = str[i];
    if (ch === "\\") {
      const next = str[i + 1];
      if (next === undefined) {
        throw new YamlSyntaxError("unterminated escape sequence in double-quoted string", lineNo);
      }
      if (next === '"') out += '"';
      else if (next === "\\") out += "\\";
      else if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "/") out += "/";
      else if (next === "u") {
        const hex = str.slice(i + 2, i + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          throw new YamlSyntaxError("invalid \\uXXXX escape in double-quoted string", lineNo);
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 6;
        continue;
      } else out += next;
      i += 2;
      continue;
    }
    if (ch === '"') {
      const trailing = str.slice(i + 1).trim();
      if (trailing.length > 0) {
        throw new YamlSyntaxError(`unexpected trailing characters after closing quote: ${trailing}`, lineNo);
      }
      return out;
    }
    out += ch;
    i += 1;
  }
  throw new YamlSyntaxError("unterminated double-quoted string", lineNo);
}

function parseSingleQuoted(str, lineNo) {
  let out = "";
  let i = 1;
  while (i < str.length) {
    const ch = str[i];
    if (ch === "'") {
      if (str[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      const trailing = str.slice(i + 1).trim();
      if (trailing.length > 0) {
        throw new YamlSyntaxError(`unexpected trailing characters after closing quote: ${trailing}`, lineNo);
      }
      return out;
    }
    out += ch;
    i += 1;
  }
  throw new YamlSyntaxError("unterminated single-quoted string", lineNo);
}

function splitTopLevel(str, delimiter, lineNo) {
  const parts = [];
  let start = 0;
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  let depthBrace = 0;
  let depthBracket = 0;
  let atTokenStart = true;

  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (str[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (ch === " " || ch === "\t") {
      continue;
    }
    if (atTokenStart && ch === '"') {
      inDouble = true;
      atTokenStart = false;
    } else if (atTokenStart && ch === "'") {
      inSingle = true;
      atTokenStart = false;
    } else if (ch === "{") {
      depthBrace += 1;
      atTokenStart = true;
    } else if (ch === "}") {
      depthBrace -= 1;
      atTokenStart = false;
    } else if (ch === "[") {
      depthBracket += 1;
      atTokenStart = true;
    } else if (ch === "]") {
      depthBracket -= 1;
      atTokenStart = false;
    } else if (ch === delimiter && depthBrace === 0 && depthBracket === 0) {
      parts.push(str.slice(start, i));
      start = i + 1;
      atTokenStart = true;
    } else if (ch === "," && (depthBrace > 0 || depthBracket > 0)) {
      atTokenStart = true;
    } else if (ch === ":" && (i + 1 === str.length || /\s/.test(str[i + 1]))) {
      atTokenStart = true;
    } else {
      atTokenStart = false;
    }
  }

  if (inSingle || inDouble || depthBrace !== 0 || depthBracket !== 0) {
    throw new YamlSyntaxError("unbalanced quotes or brackets in flow collection", lineNo);
  }

  parts.push(str.slice(start));
  return parts;
}

function splitKeyValue(text, lineNo) {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  let depthBrace = 0;
  let depthBracket = 0;
  let atTokenStart = true;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (text[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (ch === " " || ch === "\t") {
      continue;
    }
    if (atTokenStart && ch === '"') {
      inDouble = true;
      atTokenStart = false;
    } else if (atTokenStart && ch === "'") {
      inSingle = true;
      atTokenStart = false;
    } else if (ch === "{") {
      depthBrace += 1;
      atTokenStart = true;
    } else if (ch === "}") {
      depthBrace -= 1;
      atTokenStart = false;
    } else if (ch === "[") {
      depthBracket += 1;
      atTokenStart = true;
    } else if (ch === "]") {
      depthBracket -= 1;
      atTokenStart = false;
    } else if (ch === "," && (depthBrace > 0 || depthBracket > 0)) {
      atTokenStart = true;
    } else if (ch === ":" && depthBrace === 0 && depthBracket === 0) {
      const next = text[i + 1];
      if (next === undefined || /\s/.test(next)) {
        const rawKey = text.slice(0, i).trim();
        if (!rawKey) {
          throw new YamlSyntaxError("empty mapping key before ':'", lineNo);
        }
        const key =
          rawKey.startsWith('"')
            ? parseDoubleQuoted(rawKey, lineNo)
            : rawKey.startsWith("'")
              ? parseSingleQuoted(rawKey, lineNo)
              : rawKey;
        const rest = text.slice(i + 1).trim();
        return { key, rest };
      }
      atTokenStart = false;
    } else if (
      ch === ":" &&
      (depthBrace > 0 || depthBracket > 0) &&
      (i + 1 === text.length || /\s/.test(text[i + 1]))
    ) {
      atTokenStart = true;
    } else {
      atTokenStart = false;
    }
  }
  return null;
}

function parseFlowMap(raw, lineNo) {
  if (!raw.endsWith("}")) {
    throw new YamlSyntaxError("unterminated flow mapping '{...}'", lineNo);
  }
  const inner = raw.slice(1, -1).trim();
  const result = {};
  if (!inner) return result;

  const entries = splitTopLevel(inner, ",", lineNo);
  for (const entry of entries) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const kv = splitKeyValue(trimmed, lineNo);
    if (!kv) {
      throw new YamlSyntaxError(`expected 'key: value' inside flow map, got '${trimmed}'`, lineNo);
    }
    result[kv.key] = parseScalar(kv.rest, lineNo);
  }
  return result;
}

function parseFlowSeq(raw, lineNo) {
  if (!raw.endsWith("]")) {
    throw new YamlSyntaxError("unterminated flow sequence '[...]'", lineNo);
  }
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const entries = splitTopLevel(inner, ",", lineNo);
  return entries
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => parseScalar(entry, lineNo));
}

function parseScalar(raw, lineNo) {
  const s = raw.trim();
  if (s === "" || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (s.startsWith('"')) return parseDoubleQuoted(s, lineNo);
  if (s.startsWith("'")) return parseSingleQuoted(s, lineNo);
  if (s.startsWith("{")) return parseFlowMap(s, lineNo);
  if (s.startsWith("[")) return parseFlowSeq(s, lineNo);
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) {
    const num = Number(s);
    if (Number.isFinite(num)) return num;
  }
  return s;
}

function isSeqLine(text) {
  return text === "-" || text.startsWith("- ");
}

export function parseYaml(source) {
  const normalized = String(source).replace(/\r\n?/g, "\n");
  const rawLines = normalized.split("\n");
  const lines = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNo = i + 1;
    const withoutComment = stripComment(rawLines[i]);
    if (!withoutComment.trim()) continue;

    const leading = withoutComment.match(/^[ \t]*/)[0];
    if (leading.includes("\t")) {
      throw new YamlSyntaxError("tabs are not allowed in indentation; use spaces", lineNo);
    }
    const text = withoutComment.slice(leading.length).trimEnd();
    if (leading.length === 0 && (text === "---" || text === "...")) {
      continue;
    }
    lines.push({
      lineNo,
      indent: leading.length,
      text,
    });
  }

  if (lines.length === 0) return null;

  let cursor = 0;

  function peek() {
    return lines[cursor] ?? null;
  }

  function parseBlock(expectedIndent) {
    const line = peek();
    if (!line) return null;
    if (isSeqLine(line.text)) {
      return parseSequence(expectedIndent);
    }
    const kv = splitKeyValue(line.text, line.lineNo);
    if (kv) {
      return parseMapping(expectedIndent);
    }
    cursor += 1;
    return parseScalar(line.text, line.lineNo);
  }

  function parseMappingValue(rest, mapIndent, lineNo) {
    if (rest.length > 0) {
      return parseScalar(rest, lineNo);
    }
    const next = peek();
    if (!next) return null;
    if (next.indent > mapIndent) {
      return parseBlock(next.indent);
    }
    if (next.indent === mapIndent && isSeqLine(next.text)) {
      return parseSequence(next.indent);
    }
    return null;
  }

  function parseMapping(mapIndent, target = {}) {
    while (cursor < lines.length) {
      const line = lines[cursor];
      if (line.indent < mapIndent) break;
      if (line.indent > mapIndent) {
        throw new YamlSyntaxError(
          `unexpected indentation (${line.indent} spaces; expected ${mapIndent})`,
          line.lineNo,
        );
      }
      if (isSeqLine(line.text)) break;

      const kv = splitKeyValue(line.text, line.lineNo);
      if (!kv) {
        throw new YamlSyntaxError(`expected 'key: value', got '${line.text}'`, line.lineNo);
      }
      cursor += 1;
      target[kv.key] = parseMappingValue(kv.rest, mapIndent, line.lineNo);
    }
    return target;
  }

  function parseSequence(seqIndent) {
    const items = [];
    while (cursor < lines.length) {
      const line = lines[cursor];
      if (line.indent < seqIndent) break;
      if (line.indent > seqIndent) {
        throw new YamlSyntaxError(
          `unexpected indentation in list (${line.indent} spaces; expected ${seqIndent})`,
          line.lineNo,
        );
      }
      if (!isSeqLine(line.text)) break;

      cursor += 1;
      const afterDash = line.text.slice(1);
      if (!afterDash.trim()) {
        const next = peek();
        if (next && next.indent > seqIndent) {
          items.push(parseBlock(next.indent));
        } else {
          items.push(null);
        }
        continue;
      }

      const spaces = afterDash.match(/^ +/)?.[0].length ?? 0;
      const itemIndent = seqIndent + 1 + spaces;
      const content = afterDash.slice(spaces);

      if (
        content.startsWith("{") ||
        content.startsWith("[") ||
        content.startsWith('"') ||
        content.startsWith("'")
      ) {
        items.push(parseScalar(content, line.lineNo));
        continue;
      }

      const kv = splitKeyValue(content, line.lineNo);
      if (kv) {
        const obj = {};
        obj[kv.key] = parseMappingValue(kv.rest, itemIndent, line.lineNo);
        const next = peek();
        if (next && next.indent === itemIndent && !isSeqLine(next.text)) {
          parseMapping(itemIndent, obj);
        }
        items.push(obj);
      } else {
        items.push(parseScalar(content, line.lineNo));
      }
    }
    return items;
  }

  const result = parseBlock(lines[0].indent);
  if (cursor < lines.length) {
    throw new YamlSyntaxError(
      `unexpected trailing content '${lines[cursor].text}'`,
      lines[cursor].lineNo,
    );
  }
  return result;
}
