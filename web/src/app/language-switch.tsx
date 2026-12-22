import { useLanguage } from '../lib/language';
import { Button } from '../ui/button';

/** Shows the name of the other language, in that language. */
export function LanguageSwitch() {
  const { language, setLanguage, t } = useLanguage();
  const other = language === 'en' ? 'bn' : 'en';
  return (
    <Button look="quiet" lang={other} onClick={() => setLanguage(other)}>
      {t('app.otherLanguage')}
    </Button>
  );
}
