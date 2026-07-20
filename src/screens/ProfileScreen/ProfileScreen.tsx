import React from "react";
import { View, FlatList, RefreshControl } from "react-native";
import { Text, Avatar, Card, Chip, useTheme } from "react-native-paper";
import { MandatoryQuestionnaireItem } from "../../services/mandatoryQuestionnaires";

type Props = {
  navigation: any;
  user: any;
  items: MandatoryQuestionnaireItem[];
  loading: boolean;
  onRefresh: () => Promise<any>;
};

const STATUS_LABEL: Record<MandatoryQuestionnaireItem["status"], string> = {
  not_started: "Não iniciado",
  draft: "Em andamento",
  completed: "Concluído",
};

export default function ProfileScreen({ navigation, user, items, loading, onRefresh }: Props) {
  const theme = useTheme();

  const statusColor = (status: MandatoryQuestionnaireItem["status"]) => {
    if (status === "completed") return { bg: "#DFF5E1", fg: "#1E7A2E" };
    if (status === "draft") return { bg: "#FFF3D6", fg: "#8A6100" };
    return { bg: theme.colors.surfaceVariant, fg: theme.colors.onSurfaceVariant };
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.formId}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} />}
        contentContainerStyle={{ padding: 16, rowGap: 12 }}
        ListHeaderComponent={
          <View
            style={{
              alignItems: "center",
              paddingVertical: 24,
              marginBottom: 8,
              backgroundColor: theme.colors.secondaryContainer,
              borderRadius: 20,
            }}
          >
            <Avatar.Text
              size={72}
              label={user?.name ? user.name.charAt(0).toUpperCase() : "?"}
              style={{ backgroundColor: theme.colors.primary }}
              color="#fff"
            />
            <Text
              variant="titleMedium"
              style={{ marginTop: 12, fontWeight: "700", color: theme.colors.onSurface }}
            >
              {user?.name || "Usuário"}
            </Text>
            <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 13, marginTop: 2 }}>
              {user?.email || "email@exemplo.com"}
            </Text>

            <Text
              variant="labelLarge"
              style={{ marginTop: 20, color: theme.colors.onSurfaceVariant, alignSelf: "flex-start", marginLeft: 20 }}
            >
              Questionários obrigatórios
            </Text>
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={{ alignItems: "center", paddingVertical: 32 }}>
              <Text style={{ fontSize: 32, marginBottom: 8 }}>✅</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant }}>
                Nenhum questionário obrigatório no momento.
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const colors = statusColor(item.status);
          return (
            <Card
              style={{ borderRadius: 16, elevation: 2, backgroundColor: theme.colors.surface }}
              onPress={() =>
                navigation.navigate("QuestionnaireDetail", { id: item.formId, mandatory: true })
              }
            >
              <Card.Content
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    variant="titleSmall"
                    style={{ color: theme.colors.onSurface, fontWeight: "700" }}
                    numberOfLines={2}
                  >
                    {item.quizName}
                  </Text>
                  <Chip
                    compact
                    style={{ backgroundColor: colors.bg, marginTop: 8, alignSelf: "flex-start" }}
                    textStyle={{ color: colors.fg, fontSize: 11, fontWeight: "700" }}
                  >
                    {STATUS_LABEL[item.status]}
                  </Chip>
                </View>
                <Text style={{ fontSize: 20, color: theme.colors.outline, marginLeft: 8 }}>›</Text>
              </Card.Content>
            </Card>
          );
        }}
      />
    </View>
  );
}
