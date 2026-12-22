import { FormEvent, useState } from 'react';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/language';
import { useAction, useLoad } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { Loaded } from '../../ui/loaded';
import { ErrorNotice, Notice } from '../../ui/notice';

interface Settings {
  open_orders_cap: number;
}

export function SettingsPage() {
  const { t } = useLanguage();
  const settings = useLoad('settings', () => api.get<Settings>('/settings'));
  return (
    <>
      <h1>{t('nav.settings')}</h1>
      <Loaded from={settings}>{(current) => <CapForm current={current.open_orders_cap} />}</Loaded>
    </>
  );
}

function CapForm({ current }: { current: number }) {
  const { t } = useLanguage();
  const [cap, setCap] = useState(String(current));
  const [saved, setSaved] = useState<number | null>(null);
  const { error, busy, run } = useAction();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(null);
    void run(async () => {
      const answer = await api.patch<Settings>('/settings', { open_orders_cap: Number(cap) });
      setSaved(answer.open_orders_cap);
    });
  };

  return (
    <form onSubmit={submit} className="card stack narrow">
      <ErrorNotice error={error} />
      {saved !== null && <Notice tone="good">Saved. The next order that moves uses {saved}.</Notice>}
      <Field
        label={t('settings.cap')}
        hint="When every colleague who could take an order already holds this many, it goes to the manager."
        type="number"
        min={1}
        max={100}
        required
        value={cap}
        error={error?.forField('open_orders_cap')}
        onChange={(event) => setCap(event.target.value)}
      />
      <Button type="submit" look="main" disabled={busy}>
        {t('app.save')}
      </Button>
    </form>
  );
}
