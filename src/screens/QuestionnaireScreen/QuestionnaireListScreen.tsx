import React, { useEffect, useState } from 'react';
import { View, FlatList, TouchableOpacity } from 'react-native';
import { Text, Card, ActivityIndicator, useTheme } from 'react-native-paper';
import API, { ensureBaseURL } from '../../services/api';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { firestore } from '../../../firebaseConfig';

const QuestionnaireListScreen = ({ navigation }: { navigation: any }) => {
  const [questionnaires, setQuestionnaires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const theme = useTheme();

  useEffect(() => {
    const fetchData = async () => {
      try {
        await ensureBaseURL();
        let useBackend = false;
        try {
          const cfgRes = await API.get('/config/routing');
          useBackend = cfgRes.data.useBackendRouting;
        } catch (e) {}

        let data;
        if (useBackend) {
          const res = await API.get('/forms');
          data = (res.data || []).filter(
            (d: any) => d.formType === 'questionnaire' && !d.mandatory
          );
        } else {
          const q = query(collection(firestore, 'forms'), where('formType', '==', 'questionnaire'));
          const querySnapshot = await getDocs(q);
          data = querySnapshot.docs
            .map((doc) => ({ id: doc.id, ...doc.data() }))
            .filter((d: any) => !d.mandatory);
        }
        setQuestionnaires(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 12, color: theme.colors.onSurfaceVariant }}>Carregando questionários…</Text>
      </View>
    );
  }

  if (questionnaires.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Nenhum questionário disponível
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={questionnaires}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, rowGap: 12 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate('QuestionnaireDetail', { id: item.id })}
          >
            <Card
              style={{
                borderRadius: 16,
                elevation: 2,
                backgroundColor: theme.colors.surface,
              }}
            >
              <Card.Content
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: theme.colors.primaryContainer,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 14,
                  }}
                >
                  <Text style={{ fontSize: 22 }}>📋</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    variant="titleSmall"
                    style={{ color: theme.colors.onSurface, fontWeight: '700' }}
                    numberOfLines={2}
                  >
                    {item.quizName || item.name || 'Questionário'}
                  </Text>
                  <Text
                    variant="bodySmall"
                    style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}
                  >
                    Toque para responder
                  </Text>
                </View>

                <Text style={{ fontSize: 20, color: theme.colors.outline, marginLeft: 8 }}>›</Text>
              </Card.Content>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default QuestionnaireListScreen;
