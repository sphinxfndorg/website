import test from 'node:test';
import assert from 'node:assert/strict';
import { blogHtmlHasMarkup, sanitizeBlogContent, sanitizeBlogHtml } from './blog-html-sanitizer.js';

test('removes active content, event handlers, style, and unsafe URLs', () => {
  const output = sanitizeBlogHtml('<p onclick="alert(1)" style="color:red">Safe<script>alert(1)</script><img src="x" onerror="alert(2)"></p><iframe src="https://evil.test">frame</iframe><a href="javascript:alert(3)">bad</a><a href="data:text/html,x">data</a>');
  assert.equal(output, '<p>Safe<img src="x"></p><a>bad</a><a>data</a>');
  assert.doesNotMatch(output, /onclick|onerror|style=|script|iframe|javascript:|data:/i);
});

test('preserves editorial formatting, HTTPS and relative links, and approved images only', () => {
  const output = sanitizeBlogHtml('<h2>Heading</h2><p><strong>Bold</strong> <em>emphasis</em> <a href="https://example.com/path?q=1" onclick="x">external</a> <a href="../guide">relative</a></p><img src="/images/chart.png" alt="Chart"><img src="https://sphinxfnd.org/images/logo.png" alt="Logo"><img src="https://evil.example/image.png" alt="bad">');
  assert.equal(output, '<h2>Heading</h2><p><strong>Bold</strong> <em>emphasis</em> <a href="https://example.com/path?q=1">external</a> <a href="../guide">relative</a></p><img src="/images/chart.png" alt="Chart"><img src="https://sphinxfnd.org/images/logo.png" alt="Logo"><img alt="bad">');
});

test('parses malformed markup before sanitizing instead of relying on tag regexes', () => {
  const output = sanitizeBlogHtml('<p>safe <strong>bold</p><script><p>attack</p>');
  assert.equal(output, '<p>safe <strong>bold</strong></p>');
  assert.doesNotMatch(output, /attack|script/i);
});

test('preserves plain Markdown characters like > and & while still sanitizing HTML markup', () => {
  const markdown = '## Flow\n\nA -> B & C\n\n`a < b`';
  assert.equal(blogHtmlHasMarkup(markdown), false);
  assert.equal(sanitizeBlogContent(markdown), markdown);

  const htmlWithScript = '<p>Safe & sound -></p><script>alert(1)</script>';
  assert.equal(blogHtmlHasMarkup(htmlWithScript), true);
  assert.equal(sanitizeBlogContent(htmlWithScript), '<p>Safe &amp; sound -&gt;</p>');

  const scriptOnly = '<script>alert(1)</script>';
  assert.equal(blogHtmlHasMarkup(scriptOnly), true);
  assert.equal(sanitizeBlogContent(scriptOnly), '');
});
