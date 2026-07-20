import React, { useEffect, useState, useContext, useMemo } from 'react';
import { View, FlatList, TouchableOpacity } from 'react-native';
import { Text, Card, ActivityIndicator, useTheme, Chip } from 'react-native-paper';
import API from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { getUserQuestionnairesLocal } from '../../services/userQuestionnairesLocal';
import { firestore } from '../../../firebaseConfig';
import {
  collection,
  getDocs,
  query,
  where,
  documentId,
} from 'firebase/firestore';

export type UserQuestionnaire = {
  questionnaireId: string;
  responseId: string;
  createdAt: string;
  nonSensitiveResponses: Record<string, any>;
  sensitiveResponses: Array<{
    encryptedPayload: string;
    timestamp: string;
  }>;
};

export default function QuestionnaireByIdListScreen({ navigation }: any) {
  const { user } = useContext(AuthContext)!;
  const [items, setItems] = useState<UserQuestionnaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [formTitles, setFormTitles] = useState<Record<string, string>>({});
  const theme = useTheme();

  function chunk<T>(arr: T[], size: number): T[][] {
    const res: T[][] = [];
    for (let i = 0; i < arr.length; i += size) res.push(arr.slice(i, i + size));
    return res;
  }

  const getBaseFormId = (qid: string) => qid.split('_')[0];

  const baseIds = useMemo(() => {
    const set = new Set(items.map((i) => getBaseFormId(i.questionnaireId)));
    return Array.from(set);
  }, [items]);

  function formatarDataBR(iso: string, tz = 'America/Sao_Paulo') {
    const d = new Date(iso);
    return `${d.toLocaleDateString('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' })} às ${d.toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })}`;
  }

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        async function tryGet(url: string, tries = 2, delayMs = 600) {
          let lastErr;
          for (let i = 0; i < tries; i++) {
            try {
              return await API.get(url, { timeout: 8000 });
            } catch (e: any) {
              lastErr = e;
              const msg = e?.message || '';
              const code = e?.code || '';
              if (msg.includes('Network') || code === 'ECONNABORTED') {
                await new Promise((r) => setTimeout(r, delayMs));
                continue;
              }
              throw e;
            }
          }
          throw lastErr;
        }

        let useBackend = false;
        try {
          const cfgRes = await tryGet('/config/routing');
          useBackend = !!(cfgRes.data?.useBackendRouting ?? cfgRes.data?.hasBackend);
        } catch (e) {}

        let data: UserQuestionnaire[] = [];
        if (useBackend) {
          const res = await API.get<UserQuestionnaire[]>(`/users/${user.uid}/questionnaires`);
          data = res.data ?? [];
        } else {
          data = await getUserQuestionnairesLocal(user.uid);
        }

        const sorted = data.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

        if (alive) setItems(sorted);
      } catch (err) {
        console.error('Erro ao carregar envios:', err);
      } finally {
        if (alive) setLoading(false);
      }
    }
    setLoading(true);
    load();
    return () => { alive = false; };
  }, [user.uid]);

  useEffect(() => {
    let alive = true;
    async function hydrateTitles(ids: string[]) {
      if (ids.length === 0) return;
      try {
        const batches = chunk(ids, 10);
        const acc: Record<string, string> = {};
        for (const batch of batches) {
          const qRef = query(collection(firestore, 'forms'), where(documentId(), 'in', batch));
          const snap = await getDocs(qRef);
          snap.forEach((docSnap) => {
            const data = docSnap.data() as any;
            const title = (data?.name ?? data?.quizName ?? '').trim();
            acc[docSnap.id] = title || '(Sem título)';
          });
          for (const id of batch) {
            if (!(id in acc)) acc[id] = '(Form não encontrado)';
          }
        }
        if (alive) setFormTitles((prev) => ({ ...prev, ...acc }));
      } catch (err) {
        console.error('Erro ao buscar títulos dos forms:', err);
      }
    }
    hydrateTitles(baseIds);
    return () => { alive = false; };
  }, [baseIds]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 12, color: theme.colors.onSurfaceVariant }}>Carregando respostas…</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>📭</Text>
        <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Nenhum envio encontrado
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.responseId}
        contentContainerStyle={{ padding: 16, rowGap: 10 }}
        renderItem={({ item }) => {
          const baseId = getBaseFormId(item.questionnaireId);
          const hasTitle = Object.prototype.hasOwnProperty.call(formTitles, baseId);
          const title = hasTitle ? formTitles[baseId] : null;

          return (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('QuestionnaireResponses', {
                  title: title ?? '—',
                  questionnaireId: item,
                  responses: [item],
                })
              }
            >
              <Card style={{ borderRadius: 16, elevation: 2, backgroundColor: theme.colors.surface }}>
                <Card.Content style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: theme.colors.secondaryContainer,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 14,
                      }}
                    >
                      <Text style={{ fontSize: 20 }}>📄</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      {title ? (
                        <Text
                          variant="titleSmall"
                          style={{ color: theme.colors.onSurface, fontWeight: '700' }}
                          numberOfLines={1}
                        >
                          {title}
                        </Text>
                      ) : (
                        <ActivityIndicator size={14} color={theme.colors.primary} />
                      )}
                      <Text
                        variant="bodySmall"
                        style={{ color: theme.colors.onSurfaceVariant, marginTop: 3 }}
                      >
                        {formatarDataBR(item.createdAt)}
                      </Text>
                    </View>

                    <Text style={{ fontSize: 20, color: theme.colors.outline }}>›</Text>
                  </View>
                </Card.Content>
              </Card>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}
