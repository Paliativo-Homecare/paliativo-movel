import React, { useContext } from 'react';
import { View, ScrollView } from 'react-native';
import { Appbar, Card, Text, useTheme } from 'react-native-paper';
import { AuthContext } from '../../context/AuthContext';
import { decryptDataWithCryptoJS } from '../../utils/crypto';

export default function QuestionnaireResponsesScreen({ route, navigation }: any) {
  const { user } = useContext(AuthContext)!;
  const theme = useTheme();
  const { title, responses } = route.params as {
    title: string;
    questionnaireId: string;
    responses: any[];
  };

  function formatarDataBR(iso: string, tz = 'America/Sao_Paulo') {
    const d = new Date(iso);
    return `${d.toLocaleDateString('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' })} às ${d.toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })}`;
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.primary, elevation: 0 }}>
        <Appbar.BackAction iconColor="#fff" onPress={() => navigation.goBack()} />
        <Appbar.Content
          title={title || 'Respostas'}
          titleStyle={{ color: '#fff', fontWeight: '700' }}
        />
      </Appbar.Header>

      <ScrollView contentContainerStyle={{ padding: 16, rowGap: 14 }}>
        {responses.map((item) => {
          const nonSens = item.nonSensitiveResponses ?? item.responses ?? {};
          const sens = item.sensitiveResponses ?? [];

          return (
            <Card
              key={item.responseId}
              style={{ borderRadius: 16, elevation: 2, backgroundColor: theme.colors.surface, overflow: 'hidden' }}
            >
              {/* Card header stripe */}
              <View
                style={{
                  backgroundColor: theme.colors.primaryContainer,
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  columnGap: 8,
                }}
              >
                <Text style={{ fontSize: 16 }}>📅</Text>
                <Text
                  variant="labelLarge"
                  style={{ color: theme.colors.onPrimaryContainer, flex: 1 }}
                  numberOfLines={1}
                >
                  {formatarDataBR(item.createdAt)}
                </Text>
              </View>

              <Card.Content style={{ paddingTop: 14, paddingBottom: 14 }}>
                {/* Non-sensitive fields */}
                {Object.keys(nonSens).length > 0 && (
                  <>
                    <Text
                      variant="labelMedium"
                      style={{ color: theme.colors.onSurfaceVariant, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}
                    >
                      Respostas
                    </Text>
                    {Object.entries(nonSens).map(([field, value]) => (
                      <View
                        key={field}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          paddingVertical: 6,
                          borderBottomWidth: 1,
                          borderBottomColor: theme.colors.outlineVariant,
                        }}
                      >
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, flex: 1, marginRight: 8 }}>
                          {field}
                        </Text>
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurface, fontWeight: '600' }}>
                          {String(value)}
                        </Text>
                      </View>
                    ))}
                  </>
                )}

                {/* Sensitive fields */}
                {sens.length > 0 &&
                  sens.map((sr: any, idx: number) => {
                    let decrypted: Record<string, number> = {};
                    try {
                      decrypted = decryptDataWithCryptoJS<Record<string, number>[]>(
                        sr.encryptedPayload,
                        user.uid
                      ).reduce(
                        (acc, { fieldTag, value }) => { acc[fieldTag] = value; return acc; },
                        {} as Record<string, number>
                      );
                    } catch (e) {
                      console.error('❌ Falha ao decrypt:', e);
                    }

                    return (
                      <View key={sr.timestamp + idx} style={{ marginTop: 14 }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            columnGap: 6,
                            marginBottom: 8,
                          }}
                        >
                          <View
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: theme.colors.secondary,
                            }}
                          />
                          <Text
                            variant="labelMedium"
                            style={{ color: theme.colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.8 }}
                          >
                            Dados sensíveis (blockchain)
                          </Text>
                        </View>

                        {Object.entries(decrypted).map(([field, value]) => (
                          <View
                            key={field}
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              paddingVertical: 6,
                              borderBottomWidth: 1,
                              borderBottomColor: theme.colors.outlineVariant,
                            }}
                          >
                            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, flex: 1, marginRight: 8 }}>
                              {field}
                            </Text>
                            <Text variant="bodySmall" style={{ color: theme.colors.onSurface, fontWeight: '600' }}>
                              {String(value)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    );
                  })}
              </Card.Content>
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}
