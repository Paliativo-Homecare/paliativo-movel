import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { List, ActivityIndicator, Text } from 'react-native-paper';
import API from '../../services/api';
import { AuthContext } from '../../context/AuthContext';

export type UserQuestionnaire = {
  questionnaireId: string;
  responseId: string;
  createdAt: string;
  nonSensitiveResponses: Record<string, number>;
  sensitiveResponses: Array<{
    decrypted: Record<string, number>;
    timestamp: string;
  }>;
};

export default function QuestionnaireByIdListScreen({ navigation }: any) {
  const { user } = useContext(AuthContext)!;
  const [items, setItems] = useState<UserQuestionnaire[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await API.get<UserQuestionnaire[]>(
          `/users/${user.uid}/questionnaires`
        );
        const sorted = res.data.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        );
        setItems(sorted);
      } catch (err) {
        console.error('Erro ao carregar envios:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user.uid]);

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
      keyExtractor={item => item.responseId}             // <–– chave única
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={styles.sep} />}
      renderItem={({ item }) => (
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('QuestionnaireResponses', {
              questionnaireId: item.questionnaireId,
              responses: [item],   // passo só este envio
            })
          }
        >
          <List.Item
            title={`Envio ${item.responseId}`}
            description={`Questionário ${item.questionnaireId} — ${new Date(
              item.createdAt
            ).toLocaleString()}`}
            left={props => <List.Icon {...props} icon="file-document" />}
          />
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16 },
  sep: { height: 1, backgroundColor: '#eee', marginVertical: 4 },
});
