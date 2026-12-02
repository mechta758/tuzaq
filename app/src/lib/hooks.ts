import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import { confirmDialog, toast } from './feedback';
import { usePrefs, useSession } from './store';
import type { ActionCode, TicketDetail } from './types';

export function useLabels() {
  const lang = usePrefs((s) => s.lang);
  const q = useQuery({ queryKey: ['labels'], queryFn: api.labels, staleTime: Infinity });
  const scheme = useCallback((id: string) => q.data?.schemes[lang]?.[id] ?? q.data?.schemes.ru?.[id] ?? id, [q.data, lang]);
  const flag = useCallback((id: string) => q.data?.flags[lang]?.[id] ?? q.data?.flags.ru?.[id] ?? id, [q.data, lang]);
  return { labels: q.data, scheme, flag, demo: !!q.data?.demo };
}

/** Общее состояние: опрос раз в 3 с (как в контракте API). */
export function useAppState() {
  return useQuery({ queryKey: ['state'], queryFn: api.state, refetchInterval: 3000 });
}

export function useTicket(id: number | null) {
  return useQuery({
    queryKey: ['ticket', id],
    queryFn: () => api.ticket(id as number),
    enabled: id != null,
    // во время живой переписки — чаще
    refetchInterval: (q) => {
      const d = q.state.data as TicketDetail | undefined;
      return d?.ticket.status === 'in_work' ? 1200 : 4000;
    },
  });
}

type Action = 'launch' | 'reject' | 'report' | 'stop';

/** Действия оператора с подтверждением и тостами. */
export function useCaseActions(id: number | null) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const m = useMutation({
    mutationFn: ({ action, body }: { action: Action; body?: Record<string, unknown> }) =>
      api.action(id as number, action, body),
    onSuccess: (res) => {
      if (res.ok) toast(t('done'), 'success');
      // pick_actor: не тост, а выбор участника в мастере запуска (открываем мастер, если он закрыт)
      else if (res.code === 'pick_actor') useSession.getState().set({ wizardFor: id });
      else toast(t(`errors.${res.code}` as never, { defaultValue: t('errors.unknown') }), 'error');
    },
    onError: () => toast(t('errors.network'), 'error'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['state'] });
      qc.invalidateQueries({ queryKey: ['ticket', id] });
      qc.invalidateQueries({ queryKey: ['graph'] });
    },
  });

  const run = useCallback(
    async (action: Action, body?: Record<string, unknown>): Promise<{ ok: boolean; code: ActionCode } | null> => {
      if (id == null || m.isPending) return null;
      if (action === 'reject' && !(await confirmDialog(t('case.confirmReject', { id }), { danger: true, ok: t('case.reject') })))
        return null;
      if (action === 'stop' && !(await confirmDialog(t('case.confirmStop', { id }), { danger: true, ok: t('case.stop') })))
        return null;
      return m.mutateAsync({ action, body }).catch(() => null);
    },
    [id, m, t],
  );
  return { run, pending: m.isPending, pendingAction: m.variables?.action };
}
