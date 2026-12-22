import { DOCUMENT_KINDS, type DocumentKind, type MyMaster, needsDocuments } from '@beauty/contract';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useSaveMaster } from '@/api/queries';
import { type Message, useI18n } from '@/i18n';
import { pickDocument } from '@/lib/document';
import { Button } from '@/ui/controls';
import { Icon } from '@/ui/Icon';
import { ActionError, Box, Tag } from '@/ui/layout';
import { Text } from '@/ui/Text';
import { useColors } from '@/ui/theme';

export const DOCUMENT_NAMES: Record<DocumentKind, Message> = {
  diploma: 'Диплом или сертификат',
  permit: 'Разрешение на процедуры',
};

/** Shown only to masters of injections and laser: without checked documents nobody can see them. */
export function DocumentsBox({ master }: { master: MyMaster }) {
  const colors = useColors();
  const { t } = useI18n();
  const [problem, setProblem] = useState<Message | null>(null);
  const upload = useSaveMaster(({ kind, fileBase64 }: { kind: DocumentKind; fileBase64: string }) =>
    api.put<MyMaster>(`/master/documents/${kind}`, { fileBase64 }),
  );
  if (!master.services.some((s) => needsDocuments(s.category))) return null;
  const { status, uploaded } = master.documents;

  async function choose(kind: DocumentKind) {
    setProblem(null);
    try {
      const file = await pickDocument();
      if (file === 'too-big') setProblem('Файл слишком большой, нужен до 6 МБ.');
      else if (file) upload.mutate({ kind, fileBase64: file.base64 });
    } catch {
      setProblem('Этот файл не подходит. Нужен PDF, JPEG, PNG или WebP.');
    }
  }
  return (
    <Box>
      <View style={styles.row}>
        <Icon name="document" size={28} color={colors.accent} />
        <Text variant="heading" style={{ flex: 1 }}>
          {t('Документы')}
        </Text>
        {status === 'verified' ? <Tag tone="ok" title={t('Документы проверены')} /> : null}
        {status === 'review' ? <Tag tone="pink" title={t('На проверке')} /> : null}
      </View>
      {status === 'rejected' ? (
        <Text role="alert" color="danger">
          {t('Документы не подошли. Загрузите другие.')}
        </Text>
      ) : null}
      {DOCUMENT_KINDS.map((kind) => {
        const done = uploaded.includes(kind);
        return (
          <View key={kind} style={{ gap: 6 }}>
            <View style={styles.row}>
              <Text variant="strong" style={{ flex: 1 }}>
                {t(DOCUMENT_NAMES[kind])}
              </Text>
              {done ? <Icon name="check" size={20} color={colors.ok} /> : null}
            </View>
            <Button
              title={t(done ? 'Изменить' : 'Загрузить файл')}
              compact
              kind="secondary"
              disabled={upload.isPending}
              loading={upload.isPending && upload.variables.kind === kind}
              onPress={() => void choose(kind)}
            />
          </View>
        );
      })}
      {problem ? (
        <Text role="alert" color="danger">
          {t(problem)}
        </Text>
      ) : null}
      <ActionError error={upload.error} />
      <Text variant="small">
        {t(
          status === 'verified'
            ? 'Если загрузить другой файл, профиль скроется до новой проверки.'
            : 'Профиль появится у клиенток после проверки документов.',
        )}{' '}
        {t('Документы видит только администратор.')}
      </Text>
    </Box>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
});
