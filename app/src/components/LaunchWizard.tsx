// Мастер запуска агента: чек-лист правовой модели (context/02_legal_concept.md) перед кнопкой «Запустить».
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAppState, useCaseActions } from '@/lib/hooks';
import { LAUNCH_MODES, type LaunchMode } from '@/lib/launch';
import { useSession } from '@/lib/store';
import { radius, useBreakpoint, useTheme } from '@/lib/theme';
import type { Actor, Ticket } from '@/lib/types';
import { Button, Checkbox, Chip, IconButton, Select, SimTag, Txt } from './ui';

/** То же правило, что hub.find_actor: участник стенда, чей @username есть в контактах заявки. */
function findActor(contacts: string[], actors: Actor[]): Actor | undefined {
  const names = new Set(contacts.filter((c) => c.startsWith('@')).map((c) => c.slice(1).toLowerCase()));
  return actors.find((a) => !!a.username && names.has(a.username));
}

export function LaunchWizard({ ticket }: { ticket: Ticket }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const open = useSession((s) => s.wizardFor === ticket.id);
  const setS = useSession((s) => s.set);
  const { data } = useAppState();
  const { run, pending } = useCaseActions(ticket.id);
  const [basis, setBasis] = useState(false);
  const [consent, setConsent] = useState(false);
  const [rules, setRules] = useState(false);
  const [term, setTerm] = useState(30);
  const [picked, setPicked] = useState<number | 'auto' | null>(null); // null — вариант по умолчанию
  const [needActor, setNeedActor] = useState(false);
  const [openPicker, setOpenPicker] = useState(0);
  const [mode, setMode] = useState<LaunchMode>('reply');

  useEffect(() => {
    if (open) {
      setBasis(false);
      setConsent(false);
      setRules(false);
      setTerm(30);
      setPicked(null);
      setNeedActor(false);
      setMode('reply');
    }
  }, [open]);

  const close = () => setS({ wizardFor: null });
  const ready = basis && consent && rules;
  const actors = data?.actors ?? [];
  // «Автоматически» показываем, только если аккаунт из заявки зарегистрирован; иначе — первый участник.
  const autoActor = findActor(ticket.contacts ?? [], actors);
  const actor: number | 'auto' | undefined = picked ?? (autoActor ? 'auto' : actors[0]?.chat_id);

  const launch = async () => {
    const res = await run('launch', {
      prosecutor_consent: true,
      term_days: term,
      mode,
      ...(typeof actor === 'number' ? { actor_chat_id: actor } : {}),
    });
    if (res?.ok) close();
    else if (res?.code === 'pick_actor') {
      // аккаунт не найден — сразу открываем выбор участника, а не только показываем ошибку
      setNeedActor(true);
      setPicked(actors[0]?.chat_id ?? null);
      setOpenPicker((n) => n + 1);
    }
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay, alignItems: 'center', justifyContent: bp === 'phone' ? 'flex-end' : 'center', padding: bp === 'phone' ? 0 : 16 }]}>
        <View
          accessibilityRole="dialog"
          aria-modal
          style={{
            width: '100%', maxWidth: 600, maxHeight: '94%', backgroundColor: t.surface, overflow: 'hidden', borderWidth: 1, borderColor: t.border,
            borderRadius: radius.xl, borderBottomLeftRadius: bp === 'phone' ? 0 : radius.xl, borderBottomRightRadius: bp === 'phone' ? 0 : radius.xl,
          }}
        >
          <View style={{ backgroundColor: t.header, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="shield-checkmark" size={22} color={t.onHeader} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="h2" color={t.onHeader}>{tr('wizard.title')}</Txt>
              <Txt v="small" color={t.onHeaderMuted}>{tr('ticketN', { id: ticket.id })}</Txt>
            </View>
            <IconButton icon="close" label={tr('close')} color={t.onHeader} onPress={close} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }}>
            <Txt v="small" muted>{tr('wizard.subtitle')}</Txt>
            <Checkbox checked={basis} onChange={setBasis} label={tr('wizard.basis', { id: ticket.id })} hint={tr('wizard.basisHint')} />
            <View style={{ gap: 8 }}>
              <Checkbox checked={consent} onChange={setConsent} label={tr('wizard.consent')} hint={tr('wizard.consentHint')} />
              {consent && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 48, flexWrap: 'wrap' }}>
                  <Txt v="small" muted>{tr('wizard.term')}:</Txt>
                  {[7, 14, 30].map((d) => (
                    <Chip key={d} label={String(d)} active={term === d} onPress={() => setTerm(d)} />
                  ))}
                  <SimTag />
                </View>
              )}
            </View>
            <Checkbox checked={rules} onChange={setRules} label={tr('wizard.rules')} hint={tr('wizard.rulesHint')} />
            {/* режим запуска (раздел 12): кто пишет первым; преступное предложение в любом случае делает вербовщик */}
            <View accessibilityRole="radiogroup" accessibilityLabel={tr('wizard.mode')} style={{ gap: 8 }}>
              <Txt w="semibold">{tr('wizard.mode')}</Txt>
              <View style={{ flexDirection: bp === 'phone' ? 'column' : 'row', gap: 8 }}>
                {LAUNCH_MODES.map((m) => {
                  const on = mode === m;
                  const title = m === 'reply' ? tr('wizard.modeReply') : tr('wizard.modeWait');
                  const hint = m === 'reply' ? tr('wizard.modeReplyHint') : tr('wizard.modeWaitHint');
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${title}. ${hint}`}
                      onPress={() => setMode(m)}
                      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                        flex: bp === 'phone' ? undefined : 1, flexDirection: 'row', gap: 10, padding: 12, minHeight: 44,
                        borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.accent : t.border,
                        backgroundColor: on ? t.accentSoft : hovered ? t.surfaceAlt : t.surface,
                      })}
                    >
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? t.accent : t.textFaint} style={{ marginTop: 1 }} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name={m === 'reply' ? 'chatbubble-ellipses-outline' : 'hourglass-outline'} size={15} color={on ? t.accent : t.textMuted} />
                          <Txt w="semibold" color={on ? t.accent : undefined}>{title}</Txt>
                        </View>
                        <Txt v="small" muted>{hint}</Txt>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={{ gap: 6, padding: 12, borderRadius: radius.md, borderWidth: needActor ? 2 : 1, borderColor: needActor ? t.warning : t.border }}>
              <Txt w="semibold">{tr('wizard.actor')}</Txt>
              {actors.length === 0 ? (
                <Txt v="small" color={t.warning}>{tr('wizard.actorNone')}</Txt>
              ) : (
                <Select
                  label={tr('wizard.actor')}
                  icon="person-outline"
                  value={actor ?? 'auto'}
                  onChange={(v) => { setPicked(v); setNeedActor(false); }}
                  openSignal={openPicker}
                  options={[
                    ...(autoActor ? [{ value: 'auto' as const, label: tr('wizard.actorAuto', { name: `@${autoActor.username}` }) }] : []),
                    ...actors.map((a) => ({ value: a.chat_id, label: `${a.name}${a.username ? ' · @' + a.username : ''}` })),
                  ]}
                />
              )}
              {actors.length > 0 && !autoActor && !needActor && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="information-circle-outline" size={16} color={t.textMuted} />
                  <Txt v="small" muted style={{ flex: 1 }}>{tr('wizard.actorNotFound')}</Txt>
                </View>
              )}
              {needActor && <Txt v="small" color={t.warning}>{tr('errors.pick_actor')}</Txt>}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: t.accentSoft }}>
              <Ionicons name="information-circle-outline" size={18} color={t.accent} />
              <Txt v="small" style={{ flex: 1 }}>{tr('wizard.legal')}</Txt>
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: t.border, flexWrap: 'wrap' }}>
            <Button label={tr('wizard.cancel')} onPress={close} />
            <Button kind="primary" size="lg" icon="play" label={tr('wizard.launch')} disabled={!ready} loading={pending} onPress={launch} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
