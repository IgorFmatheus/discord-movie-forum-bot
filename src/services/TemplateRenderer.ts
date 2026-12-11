import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_LOCALE, type Locale } from '../i18n/index.js';
import type { Movie } from '../types/movie.js';
import { isBlank, truncate } from '../utils/text.js';

const DEFAULT_TEMPLATES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates');

export interface ForumPostContent {
  /** Thread title. */
  name: string;
  /** First message of the thread. */
  content: string;
}

/**
 * Builds the post title and body from the templates in `templates/<locale>/`.
 * Files are read on every post, so editing a template needs no restart.
 */
export class TemplateRenderer {
  static readonly MAX_MESSAGE_LENGTH = 2000;
  static readonly MAX_THREAD_NAME_LENGTH = 100;
  private static readonly PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

  constructor(
    private readonly templatesDir: string = DEFAULT_TEMPLATES_DIR,
    private readonly titleFile = 'title.txt',
    private readonly bodyFile = 'post.md',
  ) {}

  /**
   * Replaces `{{field}}` with values from `data`. Lines where ALL fields are empty
   * are dropped, so the post never shows dangling "N/A" fields.
   */
  render(template: string, data: object): string {
    const values = data as Record<string, unknown>;
    const output: string[] = [];

    for (const line of template.replace(/\r\n/g, '\n').split('\n')) {
      const keys = [...line.matchAll(TemplateRenderer.PLACEHOLDER)].map((m) => m[1] ?? '');
      if (keys.length > 0 && keys.every((k) => isBlank(values[k]))) continue;
      output.push(
        line.replace(TemplateRenderer.PLACEHOLDER, (_, k: string) => (isBlank(values[k]) ? '—' : String(values[k]))),
      );
    }

    return output.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  async buildPost(movie: Movie, locale: Locale = DEFAULT_LOCALE): Promise<ForumPostContent> {
    const [titleTemplate, bodyTemplate] = await Promise.all([
      this.load(locale, this.titleFile),
      this.load(locale, this.bodyFile),
    ]);
    return {
      name: truncate(this.render(titleTemplate, movie), TemplateRenderer.MAX_THREAD_NAME_LENGTH),
      content: this.renderWithinLimit(bodyTemplate, movie),
    };
  }

  /** If over Discord's limit, shortens the plot so the other fields still fit. */
  private renderWithinLimit(template: string, movie: Movie): string {
    const max = TemplateRenderer.MAX_MESSAGE_LENGTH;
    let content = this.render(template, movie);
    const excess = content.length - max;
    if (excess > 0 && movie.plot) {
      const plot = truncate(movie.plot, Math.max(movie.plot.length - excess, 50));
      content = this.render(template, { ...movie, plot });
    }
    return truncate(content, max);
  }

  private load(locale: Locale, file: string): Promise<string> {
    return readFile(path.join(this.templatesDir, locale, file), 'utf8');
  }
}
