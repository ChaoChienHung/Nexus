import { describe, expect, it } from 'vitest';
import { quickNotePreview, renderQuickNote } from './quickNoteMarkdown';

const labels = { labelFor: (id: string) => (id === 'doc.known' ? 'Known <Doc>' : undefined) };
const render = (source: string) => renderQuickNote(source, labels);

describe('renderQuickNote', () => {
  it('renders inline and display math but leaves code and prices alone', () => {
    expect(render('Loss $\\nabla L$ here')).toContain('class="katex"');
    expect(render('$$\na_1 *b* c_2\n$$')).toContain('katex-display');
    expect(render('Costs $5 and $10 today')).not.toContain('katex');
    expect(render('Use `$x$` here')).toContain('<code>$x$</code>');
  });

  it('shows raw HTML as text and drops script links', () => {
    expect(render('<img src=x onerror=alert(1)>')).not.toContain('<img');
    expect(render('a <b onclick="x()">b</b>')).not.toContain('<b');
    expect(render('[go](javascript:alert(1))')).not.toContain('href');
  });

  it('links known documents and leaves unknown ones as text', () => {
    expect(render('[[doc.known#Part|]]')).not.toContain('data-doc-id');
    expect(render('[[doc.known#Part]]')).toContain('data-section="Part">Known &lt;Doc&gt; § Part</a>');
    expect(render('[[doc.gone]]')).not.toContain('<a');
  });

  it('keeps tables scrollable and shows task lists', () => {
    expect(render('| a |\n| - |\n| b |')).toContain('<div class="md-table-wrap"><table>');
    expect(render('- [x] done')).toContain('type="checkbox"');
  });
});

it('previews a note as one plain line', () => {
  expect(quickNotePreview('# Head\n\n- [ ] **Do** [this](http://x.y)\n> `code`')).toBe('Head Do this code');
  expect(quickNotePreview('因為 $\\pi$ 是 $5 到 $10')).toBe('因為 … 是 $5 到 $10');
});
