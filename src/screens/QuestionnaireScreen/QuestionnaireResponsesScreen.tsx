// QuestionnaireResponsesScreen.tsx
import React, { useContext } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Appbar, Card, Text, List } from 'react-native-paper';
import { AuthContext } from '../../context/AuthContext';          // 👈 importamos
import { decryptDataWithCryptoJS } from '../../utils/crypto';      // 👈 importamos

export default function QuestionnaireResponsesScreen({ route, navigation }: any) {
  const { user } = useContext(AuthContext)!;                       // 👈 pegamos userId
  const { questionnaireId, responses } = route.params as {
    questionnaireId: string;
    responses: any[];
  };

  console.log('📬 route.params:', route.params);

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={`Questionário ${questionnaireId}`} />
      </Appbar.Header>

      <ScrollView style={styles.container}>
        {responses.map(item => {
          // normaliza campo não-sensível
          const nonSens = item.nonSensitiveResponses ?? item.responses ?? {};
          // raw sensíveis
          const sens = item.sensitiveResponses ?? [];

          console.log(`— Envio ${item.responseId} —`);
          console.log('   nonSensitiveResponses:', nonSens);
          console.log('   sensitiveResponses array:', sens);
          console.log('   sens.length:', sens.length);

          return (
            <Card key={item.responseId} style={styles.card}>
              <Card.Title
                title={`Envio ${item.responseId}`}
                subtitle={new Date(item.createdAt).toLocaleString()}
              />
              <Card.Content>
                <List.Section>
                  <List.Subheader>Não-sensíveis</List.Subheader>
                  {Object.entries(nonSens).map(([field, value]) => (
                    <List.Item
                      key={field}
                      title={`${field}: ${value}`}
                      left={p => <List.Icon {...p} icon="circle-small" />}
                    />
                  ))}
                </List.Section>

                {sens.length > 0 && (
                  <List.Section>
                    <List.Subheader>Sensíveis (decrypted)</List.Subheader>

                    {sens.map((sr: any, idx: number) => {
                      // 👉 Fazemos a decriptação aqui
                      let decrypted: Record<string, number> = {};
                      try {
                        decrypted = decryptDataWithCryptoJS<Record<string, number>[]>(
                          sr.encryptedPayload,
                          user.uid
                        ).reduce(
                          (acc, { fieldTag, value }) => {
                            acc[fieldTag] = value;
                            return acc;
                          },
                          {} as Record<string, number>
                        );
                      } catch (e) {
                        console.error('❌ Falha ao decrypt:', e);
                      }

                      console.log('   sr.timestamp:', sr.timestamp);
                      console.log('   decrypted object:', decrypted);

                      return (
                        <View key={sr.timestamp + idx} style={styles.block}>
                          <Text style={styles.blockTitle}>
                            Blockchain @ {new Date(sr.timestamp).toLocaleString()}
                          </Text>
                          {Object.entries(decrypted).map(([field, value]) => (
                            <Text key={field}>{`${field}: ${value}`}</Text>
                          ))}
                        </View>
                      );
                    })}

                  </List.Section>
                )}
              </Card.Content>
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  card: { marginBottom: 16 },
  block: {
    padding: 8,
    backgroundColor: '#f9f9f9',
    borderRadius: 4,
    marginVertical: 8,
  },
  blockTitle: { fontWeight: '600', marginBottom: 4 },
});
