import React, { useEffect, useState, useContext, useMemo } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { List, ActivityIndicator, Text } from 'react-native-paper';
import API from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { getUserQuestionnairesLocal } from "../../services/userQuestionnairesLocal";

import { firestore } from '../../../firebaseConfig';
import {
  collection,
  getDocs,
  query,
  where,
  documentId,
} from 'firebase/firestore';

/** TIPOS ALINHADOS COM O BACKEND */
export type UserQuestionnaire = {
  questionnaireId: string;
  responseId: string;
  createdAt: string;
  nonSensitiveResponses: Record<string, any>; // << antes era number
  sensitiveResponses: Array<{
    encryptedPayload: string; // << antes era decrypted
    timestamp: string;
  }>;
};

export default function QuestionnaireByIdListScreen({ navigation }: any) {
  const { user } = useContext(AuthContext)!;
  const [items, setItems] = useState<UserQuestionnaire[]>([]);
  const [loading, setLoading] = useState(true);

  // mapa: formIdBase -> título
  const [formTitles, setFormTitles] = useState<Record<string, string>>({});

  // helper: quebra em grupos de N
  function chunk<T>(arr: T[], size: number): T[][] {
    const res: T[][] = [];
    for (let i = 0; i < arr.length; i += size) res.push(arr.slice(i, i + size));
    return res;
  }

  // extrai o ID base do forms removendo sufixo de timestamp, se houver
  const getBaseFormId = (qid: string) => qid.split('_')[0];

  // ids base únicos a partir dos itens carregados
  const baseIds = useMemo(() => {
    const set = new Set(items.map(i => getBaseFormId(i.questionnaireId)));
    return Array.from(set);
  }, [items]);

  // carrega envios (bimodal: backend ou local)
  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const cfgRes = await API.get("/config/routing");
        const useBackend: boolean = !!(cfgRes.data?.useBackendRouting ?? cfgRes.data?.hasBackend);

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
        console.error("Erro ao carregar envios:", err);
      } finally {
        if (alive) setLoading(false);
      }
    }

    setLoading(true);
    load();

    return () => { alive = false; };
  }, [user.uid]);

  // busca títulos no Firestore em lotes de até 10
  useEffect(() => {
    let alive = true;

    async function hydrateTitles(ids: string[]) {
      if (ids.length === 0) return;

      try {
        const batches = chunk(ids, 10);
        const acc: Record<string, string> = {};

        for (const batch of batches) {
          const qRef = query(
            collection(firestore, 'forms'),
            where(documentId(), 'in', batch)
          );
          const snap = await getDocs(qRef);

          // marca os que vieram
          snap.forEach(docSnap => {
            const data = docSnap.data() as any;
            const title = (data?.name ?? data?.quizName ?? '').trim();
            acc[docSnap.id] = title || '(Sem título)'; // evita string vazia "falsy"
          });

          // e também marca os que NÃO vieram (para não deixar 'aguarde' eterno)
          for (const id of batch) {
            if (!(id in acc)) acc[id] = '(Form não encontrado)';
          }
        }

        if (alive) {
          setFormTitles(prev => ({ ...prev, ...acc }));
        }
      } catch (err) {
        console.error('Erro ao buscar títulos dos forms:', err);
        // ainda assim, evite loader infinito
        const fallback: Record<string, string> = {};
        ids.forEach(id => { if (!(id in formTitles)) fallback[id] = '(Título indisponível)'; });
        if (Object.keys(fallback).length && alive) {
          setFormTitles(prev => ({ ...prev, ...fallback }));
        }
      }
    }

    hydrateTitles(baseIds);

    return () => { alive = false; };
  }, [baseIds]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator animating size="large" />
        <Text>Carregando envios…</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.center}>
        <Text>Nenhum envio encontrado.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.responseId}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.sep} />}
      renderItem={({ item }) => {
        const baseId = getBaseFormId(item.questionnaireId);

        // ✔️ considere "tem chave?" em vez de "valor truthy"
        const hasTitle = Object.prototype.hasOwnProperty.call(formTitles, baseId);
        const title = hasTitle ? formTitles[baseId] : 'Aguarde…';

        return (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('QuestionnaireResponses', {
                questionnaireId: item.questionnaireId,
                responses: [item],
              })
            }
          >
            <List.Item
              title={title}
              description={`Questionário ${item.questionnaireId} — ${new Date(
                item.createdAt
              ).toLocaleString()}`}
              left={props => <List.Icon {...props} icon="file-document" />}
              right={props => !hasTitle ? <ActivityIndicator {...props} /> : null}
            />
          </TouchableOpacity>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16 },
  sep: { height: 1, backgroundColor: '#eee', marginVertical: 4 },
});
