/// 小爱 Markdown 预处理（对齐 Web `assistant_markdown.ts`）。
library;

import 'assistant_format.dart';

final _sectionLabelRe = RegExp(r'^【([^】]+)】\s*(.*)$');

/// 系统 prompt 内部标签，不应提升为 ### 标题展示给用户。
bool _isInternalPromptLabel(String label) {
  if (label.contains('快懂模式') ||
      label.contains('教案模式') ||
      label.startsWith('标准模式') ||
      label.startsWith('Markdown 规范')) {
    return true;
  }
  return false;
}
final _followupHeadRe = RegExp(
  r'^[ \t]*(?:###\s*相关追问|【相关追问】|\[相关追问\]|相关追问\s*[:：])\s*$',
);

final _orderedCnRe = RegExp(r'^(\s*)(\d+)[、.)）]\s+(.*)$');
final _circledOrderedRe = RegExp(r'^(\s*)([①②③④⑤⑥⑦⑧⑨⑩⑪⑫])[、.)）]?\s*(.*)$');

const _circledToNum = {
  '①': '1',
  '②': '2',
  '③': '3',
  '④': '4',
  '⑤': '5',
  '⑥': '6',
  '⑦': '7',
  '⑧': '8',
  '⑨': '9',
  '⑩': '10',
  '⑪': '11',
  '⑫': '12',
};

/// 将「1、」「①」等规范为 Markdown 有序列表「1. 」。
String normalizeOrderedLists(String text) {
  return text.split('\n').map((line) {
    final circled = _circledOrderedRe.firstMatch(line);
    if (circled != null) {
      final mark = circled.group(2)!;
      final num = _circledToNum[mark] ?? mark;
      return '${circled.group(1)}$num. ${circled.group(3)}';
    }
    final cn = _orderedCnRe.firstMatch(line);
    if (cn != null) return '${cn.group(1)}${cn.group(2)}. ${cn.group(3)}';
    return line;
  }).join('\n');
}

/// 将【摘要】等标签行提升为 Markdown 三级标题。
String promoteSectionLabels(String text) {
  return text
      .split('\n')
      .map((line) {
        final trimmed = line.trim();
        if (trimmed.isEmpty || _followupHeadRe.hasMatch(trimmed)) {
          return line;
        }
        final m = _sectionLabelRe.firstMatch(trimmed);
        if (m == null) return line;
        final label = m.group(1)!;
        if (_isInternalPromptLabel(label)) {
          final rest = m.group(2)?.trim() ?? '';
          return rest.isNotEmpty ? rest : '';
        }
        final rest = m.group(2) ?? '';
        return rest.isNotEmpty ? '### $label\n\n$rest' : '### $label';
      })
      .join('\n');
}

/// 展示用 Markdown 正文（流式仅安全截取；完成后完整清洗 + 分段）。
String prepareAssistantMarkdown(String text, {required bool streaming}) {
  var raw = streaming ? streamingSafeBody(text) : bodyText(text);
  if (streaming) {
    raw = stripTrailingReferences(raw);
    raw = joinOrphanFootnotes(raw);
  }
  raw = promoteSectionLabels(raw);
  raw = normalizeOrderedLists(raw);
  if (!streaming) raw = breakLongPlainBlocks(raw);
  return stripProseLeadingIndent(raw);
}

/// 半屏解读折叠态：提取摘要/概览首句（兼容 Markdown 与旧【摘要】）。
({String summary, String body}) extractSummaryLead(String text) {
  final mdBullet = RegExp(
    r'(?:^|\n)###\s*(?:摘要|本章概览|卷概览)\s*\n+\s*[-*•]\s*([^\n#]+)',
  ).firstMatch(text);
  if (mdBullet != null) {
    final summary = mdBullet.group(1)!.trim();
    final body = text
        .replaceFirst(
          RegExp(
            r'(?:^|\n)###\s*(?:摘要|本章概览|卷概览)\s*\n+\s*[-*•]\s*[^\n#]+',
          ),
          '',
        )
        .trim();
    return (summary: summary, body: body);
  }
  final md = RegExp(
    r'(?:^|\n)###\s*(?:摘要|本章概览|卷概览)\s*\n+([^\n#]+)',
  ).firstMatch(text);
  if (md != null) {
    final summary = md.group(1)!.trim().replaceFirst(RegExp(r'^[-*•]\s+'), '');
    final body = text
        .replaceFirst(
          RegExp(r'(?:^|\n)###\s*(?:摘要|本章概览|卷概览)\s*\n+[^\n#]+'),
          '',
        )
        .trim();
    return (summary: summary, body: body);
  }
  final legacy = RegExp(r'【摘要】\s*([^\n【]+)').firstMatch(text);
  if (legacy != null) {
    final summary = legacy.group(1)!.trim();
    final body = text.replaceFirst(RegExp(r'【摘要】\s*[^\n【]+'), '').trim();
    return (summary: summary, body: body);
  }
  return (summary: '', body: text);
}

int? parseCitationHref(String? href) {
  final m = RegExp(r'^#cite-(\d{1,2})$').firstMatch(href ?? '');
  return m != null ? int.tryParse(m.group(1)!) : null;
}

/// 与 [prepareAssistantMarkdown] 同义，供旧调用方使用。
String prepareAssistantDisplay(String text, {required bool streaming}) =>
    prepareAssistantMarkdown(text, streaming: streaming);
