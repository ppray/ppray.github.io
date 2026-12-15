#!/usr/bin/env node
// 中特《填空连击》题库构建：
//   国关复习/《中国特色社会主义理论与实践（含经济）》人大题库答案.html
//   + games/zhongte-cloze/overrides.mjs
//   → games/zhongte-cloze/bank.json
//
// 用法：
//   node scripts/zhongte-cloze/build.mjs          # 校验并生成
//   node scripts/zhongte-cloze/build.mjs --check  # 只校验并检查 bank.json 是否过期
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC_HTML = path.join(ROOT, '国关复习/《中国特色社会主义理论与实践（含经济）》人大题库答案.html');
const SRC_URL = '/国关复习/《中国特色社会主义理论与实践（含经济）》人大题库答案.html';
const OVERRIDES_PATH = path.join(ROOT, 'games/zhongte-cloze/overrides.mjs');
const OUT_PATH = path.join(ROOT, 'games/zhongte-cloze/bank.json');
const CHECK = process.argv.includes('--check');
const MAX_CHIPS = 11;
const MIN_BLANKS = 2;
const MAX_BLANKS = 6;
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';

const CHAPTERS = [
  { id: 'sz-term-a', label: '思政名解 · A级必背', desc: '高频核心名词解释' },
  { id: 'jj-term-a', label: '经济名解 · A级必背', desc: '经院核心名词解释' },
  { id: 'sz-term-bc', label: '思政名解 · B/C级', desc: '拓展与基础概念' },
  { id: 'jj-term-bc', label: '经济名解 · B/C级', desc: '拓展与基础概念' },
  { id: 'sz-short-a', label: '思政简答 · A级必背', desc: '高频主干简答题' },
  { id: 'jj-short-a', label: '经济简答 · A级必背', desc: '经院高频简答题' },
  { id: 'sz-short-bc', label: '思政简答 · B/C级', desc: '拓展简答题' },
  { id: 'jj-short-bc', label: '经济简答 · B/C级', desc: '拓展简答题' },
  { id: 'sz-essay-a', label: '思政论述 · A级必背', desc: '核心论述题采分点' },
  { id: 'jj-essay-a', label: '经济论述 · A级必背', desc: '经院核心论述题' },
  { id: 'sz-essay-bc', label: '思政论述 · B级', desc: '进阶论述题' },
  { id: 'jj-essay-bc', label: '经济论述 · B/C级', desc: '进阶论述题' },
];

// 领域核心词表（作为 kw-tag 无法直接对齐原文时的补充候选，按长度降序优先长词）
const DOMAIN_TERMS = [
  '习近平新时代中国特色社会主义思想', '马克思主义中国化时代化', '中国特色社会主义道路', '中国特色社会主义制度',
  '中国特色社会主义理论体系', '中国特色社会主义文化', '人类命运共同体', '社会主义现代化强国', '中华民族伟大复兴',
  '社会主义初级阶段', '社会主义市场经济', '高水平社会主义市场经济体制', '全国统一大市场', '供给侧结构性改革',
  '新发展理念', '新发展格局', '新质生产力', '高质量发展', '中国式现代化', '全过程人民民主',
  '全面从严治党', '全面依法治国', '全面深化改革', '全面建成小康社会', '总体国家安全观',
  '五位一体', '四个全面', '四个自信', '四个意识', '两个维护', '两个结合', '两个确立',
  '两个毫不动摇', '公有制为主体', '多种所有制经济共同发展', '按劳分配为主体', '多种分配方式并存',
  '人民代表大会制度', '政治协商制度', '民族区域自治制度', '基层群众自治制度', '根本政治制度', '基本政治制度', '基本经济制度',
  '共同富裕', '以人民为中心', '绿水青山就是金山银山', '绿水青山', '金山银山',
  '共建共治共享', '共商共建共享', '制度型开放', '双循环', '扩大内需', '有效市场', '有为政府',
  '国有经济', '混合所有制', '现代企业制度', '法人治理结构', '委托代理', '激励相容', '软预算约束',
  '渐进式改革', '激进式改革', '增量改革', '双轨制', '摸着石头过河', '休克疗法', '帕累托改进',
  '比较优势', '后发优势', '自主创新', '产业结构优化升级', '现代化产业体系', '实体经济', '数字经济',
  '初级分配', '再分配', '第三次分配', '社会保障体系', '宏观调控', '财政政策', '货币政策',
  '人口老龄化', '中等收入陷阱', '逆全球化', '多边主义', '人类文明新形态', '党的领导', '自我革命',
  '意识形态', '文化软实力', '核心价值观', '依法治国', '依宪治国', '生态文明', '碳达峰', '碳中和',
  '乡村振兴', '区域协调发展', '新型举国体制', '统一战线', '一国两制', '和平发展道路', '独立自主',
  '所有权', '占有权', '使用权', '收益权', '处分权', '产权制度', '生产要素', '资源配置', '市场机制',
  '外部性', '公共物品', '信息不对称', '道德风险', '逆向选择', '交易费用', '路径依赖', '制度变迁',
  '凯恩斯主义', '新自由主义', '华盛顿共识', '北京共识', '发展中国家', '生产力', '生产关系', '经济基础', '上层建筑',
  '改革开放', '四项基本原则', '经济建设', '科教兴国', '人才强国', '创新驱动', '绿色发展', '协调发展',
  '开放发展', '共享发展', '制度优势', '治理效能', '国家治理体系', '治理能力现代化', '法治政府', '法治社会',
  '文化自信', '精神动力', '行动指南', '根本遵循', '根本保证', '生命线', '第一动力', '首要任务',
  '基本国情', '主要矛盾', '根本任务', '战略安排', '两步走', '现代化经济体系', '金融强国', '贸易强国',
  '制造强国', '农业强国', '教育强国', '科技强国', '人才强国', '文化强国', '健康中国', '美丽中国', '平安中国',
  '非公有制经济', '民营经济', '集体经济', '股份制', '劳动者', '按要素分配', '城乡融合', '新型城镇化',
  '国有企业', '资产专用性', '剩余索取权', '剩余控制权', '内部人控制', '股东至上', '利益相关者',
  '均衡增长', '非均衡增长', '主导部门', '联系效应', '全要素生产率', '技术进步', '资本积累', '人力资本',
  '通货膨胀', '通货紧缩', '菲利普斯曲线', '国际收支', '充分就业', '经济增长', '物价稳定', '公平与效率',
].sort((a, b) => b.length - a.length);

// 语义分组干扰词池（当找到同类答案时优先从同组抽干扰项，提升迷惑性与区分度）
const DISTRACTOR_GROUPS = [
  ['根本政治制度', '基本政治制度', '基本经济制度', '重要政治制度', '核心分配制度'],
  ['公有制为主体', '私有制为主体', '混合所有制为主导', '国有经济为主体'],
  ['有效市场', '有为政府', '计划指令', '自由放任', '行政审批', '市场失灵'],
  ['以经济建设为中心', '以阶级斗争为纲', '以高速增长为中心', '以政治建设为中心'],
  ['创新驱动', '要素驱动', '投资拉动', '规模扩张', '低成本竞争'],
  ['共同富裕', '同步富裕', '平均主义', '两极分化', '先富带动后富'],
  ['渐进式改革', '激进式改革', '休克疗法', '全盘私有化', '双轨制', '增量改革'],
  ['帕累托改进', '零和博弈', '囚徒困境', '卡尔多改进', '纳什均衡'],
  ['占有', '使用', '收益', '处分', '抵押', '租赁', '转让', '继承'],
  ['所有权', '经营权', '控制权', '索取权', '债权', '股权', '管理权'],
  ['初次分配', '再分配', '第三次分配', '平均分配', '行政调拨'],
  ['按劳分配', '按要素分配', '按需分配', '平均分配', '按资分配'],
  ['财政政策', '货币政策', '产业政策', '贸易政策', '汇率政策', '收入政策'],
  ['经济增长', '充分就业', '物价稳定', '国际收支平衡', '财政盈余', '汇率固定'],
  ['静态效率', '动态效率', '分配效率', '配置效率', '帕累托效率'],
  ['社会主义现代化强国', '全面小康社会', '中等发达国家', '高收入国家'],
  ['中国式现代化', '西方现代化', '传统工业化', '依附性发展'],
  ['马克思主义中国化时代化', '西方经济学本土化', '教条主义照搬', '实用主义改良'],
  ['和平发展道路', '霸权扩张道路', '冷战对抗思维', '零和博弈逻辑', '单边主义'],
  ['多边主义', '单边主义', '贸易保护主义', '孤立主义', '集团政治'],
  ['共商共建共享', '赢者通吃', '单边主导', '零和博弈', '排他性同盟'],
  ['人类命运共同体', '霸权稳定论', '修昔底德陷阱', '文明冲突论'],
  ['新发展理念', '传统发展观', '唯GDP论', '粗放型增长', '外延式扩张'],
  ['新发展格局', '单一外向型经济', '闭关锁国', '传统国际大循环'],
  ['新质生产力', '传统粗放产能', '虚拟泡沫经济', '单一资源依赖'],
  ['高质量发展', '高速度增长', '规模优先增长', '粗放型扩张'],
  ['全过程人民民主', '西式竞争性选举', '精英主义政治', '程序形式民主'],
  ['党的领导', '多党轮流执政', '三权分立', '去政治化'],
  ['全面从严治党', '党政分开', '基层自治替代', '放松纪律约束'],
  ['总体国家安全观', '绝对军事安全观', '传统地缘政治观', '单一经济安全观'],
  ['绿色发展', '先污染后治理', '高耗能高排放', '末端治理模式'],
  ['供给侧结构性改革', '单纯需求刺激', '全面价格管制', '大水漫灌'],
  ['国内大循环', '国际大循环', '出口导向战略', '进口替代战略'],
  ['制度型开放', '要素流动型开放', '单向资本开放', '完全自由放任'],
  ['委托代理', '道德风险', '逆向选择', '软预算约束', '内部人控制', '寻租行为'],
  ['股东至上', '利益相关者', '经理人主导', '内部人控制', '家族治理'],
  ['华盛顿共识', '北京共识', '拉美模式', '东亚模式', '苏联模式'],
  ['实体经济', '虚拟经济', '泡沫经济', '金融空转'],
  ['比较优势', '后发优势', '竞争优势', '绝对优势', '路径依赖'],
  ['自主创新', '技术引进依赖', '模仿跟随战略', '低端锁定'],
  ['碳达峰', '碳中和', '碳关税', '碳排放'],
  ['1978', '1992', '2012', '2017', '2022', '2035', '2049'],
  ['1978年', '1992年', '2001年', '2012年', '2017年', '2020年', '2035年'],
];

const decodeHTML = (s) => s
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/<[^>]+>/g, '')
  .replace(/\s+/g, ' ')
  .trim();

function parseQuestions(html) {
  const articles = [...html.matchAll(/<article class="q-card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
  return articles.map((a) => {
    const qid = a.match(/data-qid="([^"]+)"/)[1];
    const type = a.match(/data-type="([^"]+)"/)[1];
    const source = a.match(/data-source="([^"]+)"/)[1];
    const grade = a.match(/data-grade="([^"]+)"/)[1];
    const srcBadge = decodeHTML(a.match(/class="src-badge[^"]*">([\s\S]*?)<\/span>/)[1]);
    const gradeBadge = decodeHTML(a.match(/class="grade-badge[^"]*">([\s\S]*?)<\/span>/)[1]);
    const title = decodeHTML(a.match(/<h3 class="q-title">([\s\S]*?)<\/h3>/)[1]);
    const mnemonic = decodeHTML(a.match(/class="mnemonic-text">([\s\S]*?)<\/div>/)[1]);
    const kws = [...a.matchAll(/class="kw-tag">([\s\S]*?)<\/span>/g)].map((m) => decodeHTML(m[1]));

    if (type === 'term') {
      const def = decodeHTML(a.match(/<div class="def-box">([\s\S]*?)<\/div>/)[1]);
      return { qid, type, source, grade, srcBadge, gradeBadge, title, mnemonic, kws, def };
    }
    const summary = decodeHTML(a.match(/<div class="summary-box">[\s\S]*?<p>([\s\S]*?)<\/p>/)[1]);
    const pts = [...a.matchAll(/<div class="answer-point">[\s\S]*?<div class="point-title"><span class="point-num">\d+<\/span><span>([\s\S]*?)<\/span><\/div>[\s\S]*?<div class="point-body">([\s\S]*?)<\/div>/g)].map((m) => ({
      title: decodeHTML(m[1]),
      body: decodeHTML(m[2]),
    }));
    return { qid, type, source, grade, srcBadge, gradeBadge, title, mnemonic, kws, summary, pts };
  });
}

function chapterOf(q) {
  const track = q.source === 'jj' ? 'jj' : 'sz';
  const grade = q.grade === 'A' ? 'a' : 'bc';
  return `${track}-${q.type}-${grade}`;
}

function normalizeTitleStem(title) {
  return title
    .replace(/^(?:简述|试述|试论|论述|谈谈|分析|请比较分析|请比较|比较分析|结合[^，,]+，?(?:简述|谈一谈|分析|试论)?)/, '')
    .replace(/[“”"（）()《》？?。．、]/g, '')
    .trim();
}

function isBadCandidate(cand, titleStem) {
  if (!cand || cand.length < 2 || cand.length > 16) return true;
  if (/^[的了着过和与及是在有为等以对从中之、，。；：！？“”（）\d]+$/.test(cand)) return true;
  if (/^(?:的|和|与|及|在|中|为|以|对|从|律上|上|力与|是)/.test(cand)) {
    // 允许合法的固定政经术语
    if (!/^(?:中国|中华|中央|中观|中高速|中等|和谐|和为贵|与时俱进|为人民|为中华)/.test(cand)) return true;
  }
  if (/(?:的权利|是制度)$/.test(cand)) return true;
  if (/^(?:主要|基本|重要|核心|根本|关键|重要意义|重大意义|基本内涵|基本特征|基本要求|现状|问题|对策|必要性|方面|维度|内容|特征|特点|原则|关系|含义|作用|机制|途径|措施|方法)$/.test(cand)) return true;
  if (titleStem && (titleStem === cand || (cand.length >= 3 && titleStem.includes(cand)))) return true;
  return false;
}

// 从 kw-tag 派生按匹配优先级排列的候选词列表
function expandKeywords(kws) {
  const out = [];
  const seen = new Set();
  const push = (w) => {
    const s = w.trim().replace(/^[“"《]+|[”"》]+$/g, '');
    if (s.length >= 2 && !seen.has(s)) { seen.add(s); out.push(s); }
  };
  for (const kw of kws) {
    push(kw);
    // 去掉中间「的」「与」「和」「及」后的变体暂由片段匹配处理，先拆标点
    for (const part of kw.split(/[、，,/；;：:（）()“”"]+/)) {
      push(part);
      for (const sub of part.split(/[和与及的]/)) push(sub);
    }
  }
  return out;
}

// 在文本中寻找不重叠、不紧贴的候选挖空区间
function pickSpans(text, candidates, targetMin = 3, targetMax = 5, protectedPrefixEnd = 0) {
  const spans = [];
  const usedStrings = new Set();

  const canPlace = (start, end) => {
    if (start < protectedPrefixEnd) return false;
    // 避免紧贴：相邻空位之间至少保留 2 个字符，让句子有上下文可读
    for (const sp of spans) {
      if (!(end + 2 <= sp.start || start >= sp.end + 2)) return false;
    }
    return true;
  };

  for (const cand of candidates) {
    if (spans.length >= targetMax) break;
    if (usedStrings.has(cand)) continue;
    let idx = text.indexOf(cand, protectedPrefixEnd);
    while (idx !== -1) {
      if (canPlace(idx, idx + cand.length)) {
        spans.push({ start: idx, end: idx + cand.length, word: cand });
        usedStrings.add(cand);
        break;
      }
      idx = text.indexOf(cand, idx + 1);
    }
  }

  // 若仍不足 targetMin，放宽间隔限制（至少间隔 1 个字符）再扫一轮
  if (spans.length < targetMin) {
    for (const cand of candidates) {
      if (spans.length >= targetMin) break;
      if (usedStrings.has(cand)) continue;
      let idx = text.indexOf(cand, protectedPrefixEnd);
      while (idx !== -1) {
        const ok = idx >= protectedPrefixEnd && spans.every((sp) => endBefore(idx, idx + cand.length, sp));
        if (ok) {
          spans.push({ start: idx, end: idx + cand.length, word: cand });
          usedStrings.add(cand);
          break;
        }
        idx = text.indexOf(cand, idx + 1);
      }
    }
  }

  return spans.sort((a, b) => a.start - b.start);
}

function endBefore(start, end, sp) {
  return end + 1 <= sp.start || start >= sp.end + 1;
}

function buildPassageFromSpans(text, spans) {
  const p = [];
  const b = [];
  let cursor = 0;
  spans.forEach((sp, idx) => {
    if (sp.start > cursor) p.push(text.slice(cursor, sp.start));
    p.push(idx);
    b.push(sp.word);
    cursor = sp.end;
  });
  if (cursor < text.length) p.push(text.slice(cursor));
  return { p, b };
}

function extractCandidatesForQuestion(q) {
  const titleStem = normalizeTitleStem(q.title);
  const kwCands = expandKeywords(q.kws).filter((c) => !isBadCandidate(c, titleStem));

  // 提取引号内短词（常为核心专有名词/比喻）
  const fullSource = q.type === 'term' ? q.def : `${q.summary}\n${q.pts.map((pt) => pt.title).join('\n')}`;
  const quoted = [...fullSource.matchAll(/[“《](\S{2,12}?)[”》]/g)]
    .map((m) => m[1])
    .filter((c) => !isBadCandidate(c, titleStem) && !c.includes('，') && !c.includes('。'));

  // 领域核心词表命中
  const domainHits = DOMAIN_TERMS.filter((t) => fullSource.includes(t) && !isBadCandidate(t, titleStem));

  // 仅取引号内的 3~8 字专有短语或明确词缀结尾的干净词组（去掉前导「的/和/与/在/中」等虚词）
  const tailCands = [];
  const cleanPhrase = (s) => s.replace(/^[的了着过在为以对从和与及]+/, '').replace(/[的与和及]$/, '').trim();
  if (q.type === 'term') {
    const segs = fullSource.split(/[，。；：、（）()]/);
    for (const seg of segs) {
      const m = seg.match(/([\u4e00-\u9fa5]{2,5}(?:制度|体系|机制|原则|战略|政策|模式|理论|思想|路线|方针|权能|能力|水平|结构|效应|市场|政府|企业))/);
      if (m) {
        const w = cleanPhrase(m[1]);
        if (!isBadCandidate(w, titleStem)) tailCands.push(w);
      }
    }
  } else {
    for (const pt of q.pts) {
      const m = pt.title.match(/([\u4e00-\u9fa5]{2,5}(?:制度|体系|机制|原则|战略|政策|模式|理论|思想|路线|方针|基础|保障|动力|支撑|能力|水平|结构|格局|道路|优势|路径|环境|法治|民主|安全))/);
      if (m) {
        const w = cleanPhrase(m[1]);
        if (!isBadCandidate(w, titleStem)) tailCands.push(w);
      }
    }
  }

  const ordered = [];
  const seen = new Set();
  for (const list of [kwCands, quoted, domainHits, tailCands]) {
    for (const w of list) {
      if (!seen.has(w)) { seen.add(w); ordered.push(w); }
    }
  }
  return ordered;
}

function buildQuestionText(q) {
  if (q.type === 'term') {
    // 保护「<标题>是指 / 是...」开头的题干标题本身不被挖空，同时保留完整定义
    let prefixEnd = 0;
    const bare = q.title.replace(/[“”"《》]/g, '');
    if (q.def.startsWith(q.title)) prefixEnd = q.title.length;
    else if (q.def.startsWith(bare)) prefixEnd = bare.length;
    return { text: q.def, protectedPrefixEnd: prefixEnd };
  }
  // 简答/论述：考场破题 + 编号要点，紧凑清晰
  const lines = [q.summary];
  q.pts.forEach((pt, idx) => {
    lines.push(`${CIRCLED[idx] || `${idx + 1}.`} ${pt.title}`);
  });
  return { text: lines.join('\n'), protectedPrefixEnd: 0 };
}

function generateAutoCloze(q) {
  const { text, protectedPrefixEnd } = buildQuestionText(q);
  const candidates = extractCandidatesForQuestion(q);

  let spans = [];
  if (q.type === 'term') {
    spans = pickSpans(text, candidates, 3, 5, protectedPrefixEnd);
    // 若定义本身不足 3 个空，尝试放开开头保护之外的子句，或从 body 再补
  } else {
    // 简答/论述尽量分散到各个要点与破题中，每行最多取 2 个空
    const lines = text.split('\n');
    let offset = 0;
    const lineSpans = [];
    const used = new Set();
    // 先保证尽可能多行命中 1 个核心词
    const lineRanges = lines.map((line) => {
      const start = offset;
      offset += line.length + 1;
      return { line, start };
    });
    for (const cand of candidates) {
      if (lineSpans.length >= 5) break;
      if (used.has(cand)) continue;
      for (const lr of lineRanges) {
        const countInLine = lineSpans.filter((s) => s.lineStart === lr.start).length;
        if (countInLine >= 2) continue;
        const idx = lr.line.indexOf(cand);
        if (idx === -1) continue;
        const absStart = lr.start + idx;
        const absEnd = absStart + cand.length;
        if (lineSpans.every((sp) => absEnd + 2 <= sp.start || absStart >= sp.end + 2)) {
          lineSpans.push({ start: absStart, end: absEnd, word: cand, lineStart: lr.start });
          used.add(cand);
          break;
        }
      }
    }
    spans = lineSpans.sort((a, b) => a.start - b.start);
    // 如果还不够 3 个空，退回全文扫描（保留完整语义）
    if (spans.length < 3) {
      spans = pickSpans(text, candidates, 3, 5, 0);
    }
  }

  return buildPassageFromSpans(text, spans);
}

// 从语义组 + 全题库术语池为一道题挑选 2~4 个高质量干扰项
function pickDistractors(b, passageText, sameBucketPool, globalPool, seedStr) {
  const maxChips = Math.min(MAX_CHIPS, Math.max(6, b.length + 4));
  const want = Math.min(4, Math.max(2, maxChips - b.length));
  if (want <= 0) return [];

  const ansSet = new Set(b);
  const visibleText = passageText; // 仅包含未挖空字符串部分

  const isLegal = (cand, chosen) => {
    if (!cand || cand.length < 2 || cand.length > 14) return false;
    if (ansSet.has(cand) || chosen.includes(cand)) return false;
    if (visibleText.includes(cand)) return false;
    // 不与任何答案或已选干扰项互为子串（避免二义或暴露）
    for (const a of b) {
      if (a.includes(cand) || cand.includes(a)) return false;
    }
    for (const c of chosen) {
      if (c.includes(cand) || cand.includes(c)) return false;
    }
    return true;
  };

  // 确定性伪随机偏移，保证每次构建结果稳定幂等（--check 不会飘）
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;

  const chosen = [];
  // 1. 优先从同语义分组挑选
  for (const ans of b) {
    for (const grp of DISTRACTOR_GROUPS) {
      if (grp.some((g) => g === ans || ans.includes(g) || g.includes(ans))) {
        const rotated = grp.map((_, idx) => grp[(idx + hash) % grp.length]);
        for (const cand of rotated) {
          if (chosen.length >= want) break;
          if (isLegal(cand, chosen)) chosen.push(cand);
        }
      }
    }
  }

  // 2. 从同版本同题型候选池选长度相近的真实术语
  const avgLen = b.reduce((s, w) => s + w.length, 0) / Math.max(1, b.length);
  const scoredPool = (pool) => pool
    .map((w, idx) => ({ w, score: Math.abs(w.length - avgLen) + (((idx + hash) % 17) * 0.05) }))
    .sort((x, y) => x.score - y.score)
    .map((x) => x.w);

  for (const cand of scoredPool(sameBucketPool)) {
    if (chosen.length >= want) break;
    if (isLegal(cand, chosen)) chosen.push(cand);
  }
  for (const cand of scoredPool(globalPool)) {
    if (chosen.length >= want) break;
    if (isLegal(cand, chosen)) chosen.push(cand);
  }

  return chosen;
}

function validateItem(it, seenIds) {
  const errs = [];
  if (!it.id || seenIds.has(it.id)) errs.push(`重复或缺失 id: ${it.id}`);
  seenIds.add(it.id);
  if (!it.q) errs.push(`${it.id}: 缺少 q`);
  if (!Array.isArray(it.b) || it.b.length < MIN_BLANKS || it.b.length > MAX_BLANKS) {
    errs.push(`${it.id}: 空位数量为 ${it.b ? it.b.length : 0}（要求 ${MIN_BLANKS}~${MAX_BLANKS}）`);
  }
  if (!Array.isArray(it.p)) errs.push(`${it.id}: p 不是数组`);
  else {
    const slots = it.p.filter(Number.isInteger);
    if (slots.length !== it.b.length || !slots.every((v, i) => v === i)) {
      errs.push(`${it.id}: 空位顺序异常 [${slots.join(',')}]`);
    }
  }
  const d = it.d || [];
  if (it.b.length + d.length > MAX_CHIPS) errs.push(`${it.id}: 总词卡数 ${it.b.length + d.length} 超过 ${MAX_CHIPS}`);
  for (const x of d) {
    if (it.b.includes(x)) errs.push(`${it.id}: 干扰项与答案重合「${x}」`);
    for (const a of it.b) {
      if (a !== x && (a.includes(x) || x.includes(a))) {
        errs.push(`${it.id}: 干扰项「${x}」与答案「${a}」互为子串`);
      }
    }
  }
  if (new Set(d).size !== d.length) errs.push(`${it.id}: 干扰项重复`);
  if (it.g) {
    const flat = it.g.flat();
    const okG = Array.isArray(it.g)
      && it.g.every((grp) => Array.isArray(grp) && grp.length >= 2 && grp.every((k) => Number.isInteger(k) && k >= 0 && k < it.b.length))
      && new Set(flat).size === flat.length;
    if (!okG) errs.push(`${it.id}: g 不合法`);
  }
  return errs;
}

async function main() {
  const html = fs.readFileSync(SRC_HTML, 'utf8');
  const questions = parseQuestions(html);
  const overrides = fs.existsSync(OVERRIDES_PATH)
    ? (await import(`${pathToFileURL(OVERRIDES_PATH).href}?t=${Date.now()}`)).default || {}
    : {};

  // 第一轮先提取所有题的答案和基础词池，用于交叉生成真实干扰项
  const drafts = questions.map((q) => {
    const ov = overrides[q.qid] || null;
    const auto = ov && ov.p && ov.b ? null : generateAutoCloze(q);
    const p = ov && ov.p ? ov.p : auto.p;
    const b = ov && ov.b ? ov.b : auto.b;
    return { q, ov, p, b };
  });

  // 按 (source, type) 建候选术语池
  const bucketPools = new Map();
  const globalPool = new Set();
  for (const d of drafts) {
    const key = `${d.q.source === 'jj' ? 'jj' : 'sz'}|${d.q.type}`;
    if (!bucketPools.has(key)) bucketPools.set(key, new Set());
    for (const w of d.b) { bucketPools.get(key).add(w); globalPool.add(w); }
    for (const kw of expandKeywords(d.q.kws)) {
      if (kw.length >= 2 && kw.length <= 12) { bucketPools.get(key).add(kw); globalPool.add(kw); }
    }
  }

  const seenIds = new Set();
  const errors = [];
  const items = drafts.map(({ q, ov, p, b }) => {
    const chId = chapterOf(q);
    const visibleText = p.filter((x) => typeof x === 'string').join('');
    const key = `${q.source === 'jj' ? 'jj' : 'sz'}|${q.type}`;
    let dList;
    if (ov && Array.isArray(ov.d)) {
      // 过滤覆写干扰项中可能出现在可见题面中的词
      dList = ov.d.filter((x) => !b.includes(x) && !visibleText.includes(x));
    } else {
      dList = pickDistractors(b, visibleText, [...(bucketPools.get(key) || [])], [...globalPool], q.qid);
    }

    const wDefault = q.type === 'term'
      ? `踩分关键词：${q.kws.join(' · ')}`
      : `${q.pts.map((pt, i) => `${i + 1}. ${pt.title}：${pt.body}`).join('\n')}\n\n踩分关键词：${q.kws.join(' · ')}`;

    const item = {
      id: q.qid,
      chapter: chId,
      from: `${q.srcBadge} · ${q.gradeBadge}`,
      link: `${SRC_URL}#${q.qid}`,
      q: (ov && ov.q) || (q.type === 'term' ? `名词解释：${q.title}` : q.title),
      p,
      b,
      d: dList,
      s: (ov && ov.s) || q.mnemonic,
      w: (ov && ov.w) || wDefault,
    };
    if (ov && ov.g) item.g = ov.g;
    if (ov && ov.hint) item.hint = ov.hint;

    errors.push(...validateItem(item, seenIds));
    return item;
  });

  if (questions.length !== 258) {
    errors.push(`源 HTML 解析题数为 ${questions.length}，应为 258`);
  }

  if (errors.length) {
    console.error(`中特《填空连击》题库校验失败（${errors.length} 处）：`);
    for (const e of errors.slice(0, 30)) console.error('  ✗', e);
    if (errors.length > 30) console.error(`  … 还有 ${errors.length - 30} 处`);
    process.exit(1);
  }

  const out = {
    version: 1,
    generatedBy: 'scripts/zhongte-cloze/build.mjs',
    total: {
      items: items.length,
      blanks: items.reduce((n, it) => n + it.b.length, 0),
      chapters: CHAPTERS.length,
    },
    chapters: CHAPTERS,
    items,
  };
  const json = `${JSON.stringify(out, null, 2)}\n`;

  if (CHECK) {
    const cur = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : '';
    if (cur !== json) {
      console.error('games/zhongte-cloze/bank.json 已过期，请运行 node scripts/zhongte-cloze/build.mjs');
      process.exit(1);
    }
    console.log(`校验通过（最新）：${out.total.items} 题 · ${out.total.blanks} 个空 · ${out.total.chapters} 章`);
    return;
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, json);
  console.log(`已生成 games/zhongte-cloze/bank.json：${out.total.items} 题 · ${out.total.blanks} 个空 · ${out.total.chapters} 章`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
