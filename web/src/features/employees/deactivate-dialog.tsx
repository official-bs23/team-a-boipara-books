import { api } from '../../lib/api';
import { useLanguage } from '../../lib/language';
import { useAction } from '../../lib/use-load';
import { Button } from '../../ui/button';
import { Dialog } from '../../ui/dialog';
import { ErrorNotice } from '../../ui/notice';
import { Employee } from './employee';

interface Props {
  employee: Employee;
  onClose(): void;
  onDone(employee: Employee): void;
}

/** Asks before a step that cannot be undone, and names the person. */
export function DeactivateDialog({ employee, onClose, onDone }: Props) {
  const { t } = useLanguage();
  const { error, busy, run } = useAction();
  const deactivate = () => run(async () => onDone(await api.post<Employee>(`/employees/${employee.id}/deactivate`)));
  return (
    <Dialog title={`${t('employees.deactivate')}: ${employee.name}`} onClose={onClose}>
      <div className="stack">
        <p>{employee.name} will no longer be able to sign in. Their past work stays in the records.</p>
        <ErrorNotice error={error} />
        <div className="actions">
          <Button onClick={onClose}>{t('app.cancel')}</Button>
          <Button look="danger" disabled={busy} onClick={() => void deactivate()}>
            {t('employees.deactivate')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
