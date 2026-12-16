import { clsx } from 'clsx';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangeRole, useConsoleSession, useConsoleUser, useInviteMember, useMembers, useRemoveMember } from '../../../api/consoleClient';
import { ACCOUNT_PATTERN } from '../../../api/constraints';
import { consoleRoleValues } from '../../../api/schema';
import type { Member, Role } from '../../../api/types';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { ConfirmChange } from '../../../components/change/ConfirmChange';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { HintedHeading } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import { ArrowIcon, Button, Select, SubmitButton, TextField } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import table from '../../../ui/table.module.css';
import styles from './MembersPage.module.css';

/** Who may sign in to the console and what each may change; administrators add members, change roles and remove them. */
export function MembersPage() {
  const { t } = useTranslation();
  const members = useMembers();
  const user = useConsoleUser();
  const administering = user.can.administer;
  const admins = members.filter(member => member.role === 'admin');
  const [notice, setNotice] = useState('');
  return (
    <div className={styles.page}>
      <ConsoleHeader title={t('console.members.title')} about={<><p>{t('console.members.about')}</p>{!administering && <p>{t('console.members.readOnly')}</p>}</>} />
      <div className={clsx(table.table, styles.members)} role="table" aria-label={t('console.members.title')}>
        <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
          <span role="columnheader">{t('console.members.column.member')}</span>
          <span role="columnheader">{t('console.members.column.role')}</span>
          <span role="columnheader">{t('console.members.column.joined')}</span>
          <span role="columnheader">{t('console.members.column.lastSignedIn')}</span>
          <span role="columnheader"><span className="visually-hidden">{t('console.members.column.actions')}</span></span>
        </div>
        {members.map(member => <MemberRow key={member.account} member={member} self={member.account === user.account}
          administering={administering} lastAdmin={admins.length === 1 && member.role === 'admin'} onNotice={setNotice} />)}
      </div>
      {notice && <p className="t-small c-ok" role="status">{notice}</p>}
      {administering && <InviteForm onNotice={setNotice} />}
    </div>
  );
}

/** A member with their role; an administrator changes the role in place and removes the member after asking again. */
function MemberRow({ member, self, administering, lastAdmin, onNotice }: {
  member: Member; self: boolean; administering: boolean; lastAdmin: boolean; onNotice: (message: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const changeRole = useChangeRole(member.account);
  const remove = useRemoveMember(member.account);
  const [action, setAction] = useState<Role | 'remove'>();
  const close = () => setAction(undefined);
  const ask = (next: Role | 'remove') => {
    if (remove.isPending || changeRole.isPending) {
      return;
    }
    onNotice('');
    remove.reset();
    changeRole.reset();
    setAction(next);
  };
  const confirm = () => {
    if (action === 'remove') {
      remove.mutate(undefined, { onSuccess: () => {
        onNotice(t('console.members.removed', { account: member.account }));
        close();
      } });
    } else if (action) {
      changeRole.mutate(action, { onSuccess: close });
    }
  };
  return (
    <div className={table.row} role="row">
      <span role="cell" className={styles.who}>
        <span className="t-label">{member.name}{self && <span className="c-faint"> · {t('console.members.you')}</span>}</span>
        <span className="t-mono c-faint">{member.account}</span>
      </span>
      <span role="cell" className={styles.role}>
        {administering && !lastAdmin
          ? <Select label={t('console.members.roleOf', { name: member.name })} value={member.role} onChange={ask} choices={consoleRoleValues.map(role => ({ value: role, label: t(`console.roles.${role}`) }))} />
          : <span className="t-small">{t(`console.roles.${member.role}`)}</span>}
        {changeRole.isSuccess && <span className="t-micro c-ok" role="status">{t('console.members.changed')}</span>}
      </span>
      <span role="cell" className="t-mono c-faint">{dateTimeOf(locale, member.joinedAt)}</span>
      <span role="cell" className="t-mono c-faint">{member.lastSignedInAt ? dateTimeOf(locale, member.lastSignedInAt) : t('console.members.never')}</span>
      <span role="cell" className={styles.actions}>
        {administering && (lastAdmin
          ? <span className={clsx(styles.handoff, 't-micro c-muted')}>{t('console.members.handoff')}</span>
          : <Button variant="quiet" onClick={() => ask('remove')}>{t('console.members.remove')}</Button>)}
      </span>
      {action && administering && !lastAdmin && (
        <ConfirmChange
          title={t(action === 'remove' ? 'console.members.confirmRemove' : 'console.members.confirmRole')}
          confirm={t(action === 'remove' ? 'console.members.remove' : 'console.members.apply')}
          pending={changeRole.isPending || remove.isPending} onCancel={close} onConfirm={confirm}
        >
          <p className="t-label">{member.name} · {member.account}{self && ` · ${t('console.members.you')}`}</p>
          <p className={clsx(styles.transition, 't-body')}>{t(`console.roles.${member.role}`)} <ArrowIcon direction="right" /> {action === 'remove' ? t('console.members.noAccess') : t(`console.roles.${action}`)}</p>
          <p className="t-small c-muted">{action === 'remove' ? t('console.members.removalEffect') : t(`console.members.abilities.${action}`)}</p>
          <ChangeFailure error={changeRole.error ?? remove.error} reasons={{ 409: t('console.members.lastAdministrator') }} />
        </ConfirmChange>
      )}
    </div>
  );
}

/** Adds a member by the account they will sign in with, their name and their role. */
function InviteForm({ onNotice }: { onNotice: (message: string) => void }) {
  const { t } = useTranslation();
  const invite = useInviteMember();
  const { demo } = useConsoleSession();
  const [account, setAccount] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('viewer');
  const [confirming, setConfirming] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onNotice('');
    invite.reset();
    setConfirming(true);
  };
  return (
    <form className={clsx(content.panel, styles.invite)} onSubmit={submit}>
      <HintedHeading rank="h2" className="t-heading" title={t('console.members.invite.title')} about={<><p>{t('console.members.invite.note')}</p>{demo && <p>{t('console.members.invite.demoNote', { password: demo.password })}</p>}</>} />
      <div className={styles.fields}>
        <TextField label={t('console.members.invite.account')} type="text" autoComplete="off" value={account} onChange={setAccount} pattern={{ regex: ACCOUNT_PATTERN, hint: t('console.signIn.accountHint') }} />
        <TextField label={t('console.members.invite.name')} type="text" autoComplete="off" value={name} onChange={setName} />
        <div className={styles.field}>
          <span className="t-micro c-muted" aria-hidden="true">{t('console.members.invite.role')}</span>
          <Select label={t('console.members.invite.role')} value={role} onChange={setRole} choices={consoleRoleValues.map(value => ({ value, label: t(`console.roles.${value}`) }))} />
        </div>
      </div>
      <div className={styles.actions}>
        <p className="t-small c-muted">{t(`console.members.abilities.${role}`)}</p>
        <InfoHint label={t('console.members.compare')}>{consoleRoleValues.map(value => (
          <p key={value}>{t(`console.roles.${value}`)} · {t(`console.members.abilities.${value}`)}</p>
        ))}</InfoHint>
      </div>
      <div><SubmitButton variant="solid" pending={invite.isPending}>{t('console.members.invite.submit')}</SubmitButton></div>
      {confirming && (
        <ConfirmChange title={t('console.members.confirmInvite')} confirm={t('console.members.invite.submit')} pending={invite.isPending}
          onCancel={() => setConfirming(false)} onConfirm={() => invite.mutate({ account, name, role }, { onSuccess: () => {
            onNotice(t('console.members.invited', { account }));
            setAccount('');
            setName('');
            setRole('viewer');
            setConfirming(false);
          } })}>
          <p className="t-label">{name} · {account}</p>
          <p className="t-small">{t(`console.roles.${role}`)} · {t(`console.members.abilities.${role}`)}</p>
          <ChangeFailure error={invite.error} reasons={{ 409: t('console.members.invite.exists') }} />
        </ConfirmChange>
      )}
    </form>
  );
}
