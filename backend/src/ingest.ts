import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { DATA_DIR, THEMES_DIR, listLanguages, listThemes, newId, ThemeReel } from './model';

const TASKS_FILE = path.join(DATA_DIR, 'translation-tasks.json');
const R_RE = /const\s+R\s*=\s*(\[[\s\S]*?\])\s*;/;

export interface TranslationLanguageItem {
  lang: string;
  targetFile: string;
  status: 'pending' | 'done';
}

export interface TranslationTask {
  id: string;
  createdAt: number;
  updatedAt: number;
  status: 'pending' | 'in_progress' | 'done';
  theme: string;
  sourceLang: string;
  sourceFile: string;
  reelCount: number;
  reels: { title: string; hook: string; lineCount: number }[];
  existingLanguages: string[];
  missingLanguages: TranslationLanguageItem[];
}

function cleanSegment(raw: string): string {
  return path.basename(raw.trim()).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
}

export function parseThemeHtmlContent(html: string): { title: string; sub: string; reels: ThemeReel[] } {
  const m = html.match(R_RE);
  if (!m) {
    throw new Error('No `const R = [...]` reel array found in the HTML file.');
  }
  const reels = vm.runInNewContext('(' + m[1] + ')', Object.create(null), { timeout: 300 }) as ThemeReel[];
  if (!Array.isArray(reels) || reels.length === 0) {
    throw new Error('The `const R = [...]` array is empty or invalid.');
  }
  const rawTitle = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const title = rawTitle.replace(/\s*[—–-]\s*TheAgentStands.*$/i, '').trim();
  const sub = (html.match(/<p class="sub">([\s\S]*?)<\/p>/i) || [])[1]?.trim() || '';
  return { title, sub, reels };
}

export function collectKnownLanguages(excludeTheme?: string): string[] {
  const counts = new Map<string, number>();
  for (const t of listThemes()) {
    if (excludeTheme && t === excludeTheme) continue;
    for (const lang of listLanguages(t)) {
      counts.set(lang, (counts.get(lang) || 0) + 1);
    }
  }
  return Array.from(counts.keys()).sort();
}

export function loadTranslationTasks(): TranslationTask[] {
  if (!fs.existsSync(TASKS_FILE)) return [];
  try {
    const raw = fs.readFileSync(TASKS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTranslationTasks(tasks: TranslationTask[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2), 'utf-8');
}

function deriveTaskStatus(items: TranslationLanguageItem[]): TranslationTask['status'] {
  if (items.length === 0 || items.every((i) => i.status === 'done')) return 'done';
  if (items.some((i) => i.status === 'done')) return 'in_progress';
  return 'pending';
}

export function ingestThemeHtml(input: {
  html: string;
  themeName?: string;
  lang?: string;
}): {
  theme: string;
  lang: string;
  file: string;
  reelCount: number;
  task: TranslationTask;
} {
  const { html } = input;
  if (!html || typeof html !== 'string') {
    throw new Error('Missing HTML content.');
  }

  const parsed = parseThemeHtmlContent(html);
  const theme = cleanSegment(input.themeName || parsed.title || '');
  const lang = cleanSegment(input.lang || 'en');

  if (!theme) {
    throw new Error('Could not determine theme name. Please provide a theme name.');
  }
  if (!lang) {
    throw new Error('Could not determine language code (e.g. en, pt-BR, es).');
  }

  const themeDir = path.join(THEMES_DIR, theme);
  fs.mkdirSync(themeDir, { recursive: true });

  const fileName = `${theme} - ${lang}.html`;
  const targetPath = path.join(themeDir, fileName);
  fs.writeFileSync(targetPath, html, 'utf-8');

  const existingLanguages = listLanguages(theme);
  const knownLanguages = collectKnownLanguages(theme);
  const missingLangCodes = knownLanguages.filter((l) => !existingLanguages.includes(l));

  const now = Date.now();
  const tasks = loadTranslationTasks();

  // If previous tasks exist for this theme, mark this newly ingested language as done in them.
  for (const t of tasks) {
    if (t.theme === theme) {
      if (!t.existingLanguages.includes(lang)) {
        t.existingLanguages = [...t.existingLanguages, lang].sort();
      }
      for (const item of t.missingLanguages) {
        if (item.lang === lang) item.status = 'done';
      }
      t.status = deriveTaskStatus(t.missingLanguages);
      t.updatedAt = now;
    }
  }

  const missingLanguages: TranslationLanguageItem[] = missingLangCodes.map((l) => ({
    lang: l,
    targetFile: `${theme} - ${l}.html`,
    status: 'pending',
  }));

  const newTask: TranslationTask = {
    id: 'tt_' + now.toString(36) + newId().slice(0, 4),
    createdAt: now,
    updatedAt: now,
    status: deriveTaskStatus(missingLanguages),
    theme,
    sourceLang: lang,
    sourceFile: fileName,
    reelCount: parsed.reels.length,
    reels: parsed.reels.map((r) => ({
      title: String(r.n || 'Untitled reel'),
      hook: String(r.hook || ''),
      lineCount: Array.isArray(r.l) ? r.l.length : 0,
    })),
    existingLanguages,
    missingLanguages,
  };

  tasks.unshift(newTask);
  saveTranslationTasks(tasks);

  return {
    theme,
    lang,
    file: path.relative(THEMES_DIR, targetPath),
    reelCount: parsed.reels.length,
    task: newTask,
  };
}

export function updateTranslationTask(
  id: string,
  patch: { lang?: string; langStatus?: 'pending' | 'done'; status?: TranslationTask['status'] },
): TranslationTask | null {
  const tasks = loadTranslationTasks();
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;

  if (patch.lang && patch.langStatus) {
    const item = task.missingLanguages.find((m) => m.lang === patch.lang);
    if (item) item.status = patch.langStatus;
    task.status = deriveTaskStatus(task.missingLanguages);
  }
  if (patch.status) {
    task.status = patch.status;
  }
  task.updatedAt = Date.now();
  saveTranslationTasks(tasks);
  return task;
}

export function deleteTranslationTask(id: string): boolean {
  const tasks = loadTranslationTasks();
  const next = tasks.filter((t) => t.id !== id);
  if (next.length === tasks.length) return false;
  saveTranslationTasks(next);
  return true;
}
