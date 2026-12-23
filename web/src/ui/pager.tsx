import { Page } from '../lib/api';
import { formatNumber } from '../lib/format';
import { useLanguage } from '../lib/language';
import { Button } from './button';

/** Previous and next for a paged list; nothing when everything fits on one page. */
export function Pager({ meta, onPage }: { meta: Page<unknown>['meta']; onPage(page: number): void }) {
  const { language, t } = useLanguage();
  const { page, total_pages: pages } = meta;
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={t('app.pages')}>
      <Button disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t('app.previous')}
      </Button>
      <span aria-current="page">
        {formatNumber(page, language)} / {formatNumber(pages, language)}
      </span>
      <Button disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t('app.next')}
      </Button>
    </nav>
  );
}
