import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DocumentsSection } from './documents-section';

it('keeps both catalog anchors and pairs each credential with its per-copy fee', () => {
  const html = renderToStaticMarkup(<DocumentsSection />);
  expect(html).toContain('id="documents"');
  expect(html).toContain('id="pricing"');
  const rows = html.match(/<li>[\s\S]*?<\/li>/g) ?? [];
  expect(rows).toHaveLength(6);
  for (const [name, price] of Object.entries({
    'Transcript of Records': 500,
    Diploma: 300,
    'Good Moral Character': 100,
    'Certificate of Enrollment': 200,
    'Certificate of Grades': 150,
    'Honorable Dismissal': 250,
  })) {
    const row = rows.find((item) => item.includes(name));
    expect(row).toContain(`₱${price}`);
    expect(row).toContain('href="/auth/sign-in"');
  }
});
