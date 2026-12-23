import { FormEvent, useState } from 'react';
import { BookMark } from '../../app/book-mark';
import { LanguageSwitch } from '../../app/language-switch';
import { useSession } from '../../app/session';
import { useLanguage } from '../../lib/language';
import { useAction } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { ErrorNotice } from '../../ui/notice';

export function SignInPage() {
  const { signIn } = useSession();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, busy, run } = useAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => signIn(email, password));
  };

  return (
    <div className="sign-in">
      <header className="sign-in-cover">
        <p className="brand">
          <BookMark />
          {t('app.name')}
        </p>
        <p className="sign-in-lead">{t('signIn.lead')}</p>
        <div className="shelf" aria-hidden="true">
          {Array.from({ length: 14 }, (_book, index) => (
            <span key={index} />
          ))}
        </div>
      </header>
      <main className="sign-in-form">
        <div className="sign-in-top">
          <LanguageSwitch />
        </div>
        <form onSubmit={submit} className="stack" aria-labelledby="sign-in-title">
          <h1 id="sign-in-title">{t('signIn.title')}</h1>
          <ErrorNotice error={error} />
          <Field
            label={t('signIn.email')}
            type="email"
            autoComplete="username"
            required
            value={email}
            error={error?.forField('email')}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Field
            label={t('signIn.password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            error={error?.forField('password')}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" look="main" disabled={busy}>
            {t('signIn.title')}
          </Button>
        </form>
      </main>
    </div>
  );
}
