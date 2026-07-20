import React from "react";
import { Modal, View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, Button, IconButton, useTheme } from "react-native-paper";

interface Field {
  variableName: string;
  displayText: string;
  type: string;
}

interface Props {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: () => void;
  saving: boolean;
  answers: Record<string, any>;
  fields: Field[];
  readOnly?: boolean;
}

function formatValue(val: any): string {
  if (val === null || val === undefined || val === "") return "Não respondido";
  if (Array.isArray(val)) return val.length > 0 ? val.join(" · ") : "Não respondido";
  return String(val);
}

function isAnswered(val: any): boolean {
  if (val === null || val === undefined || val === "") return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

const SummaryModal: React.FC<Props> = ({
  visible,
  onDismiss,
  onConfirm,
  saving,
  answers,
  fields,
  readOnly = false,
}) => {
  const theme = useTheme();

  // seções são separadores visuais, não perguntas — não têm resposta e não devem contar
  // como pendência nem bloquear a confirmação
  const answerableFields = fields.filter((f) => f.type !== "section");
  const answeredCount = answerableFields.filter((f) => isAnswered(answers[f.variableName])).length;
  const totalCount = answerableFields.length;
  const allAnswered = answeredCount >= totalCount;
  const pendingCount = totalCount - answeredCount;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={["top", "bottom"]}>

        {/* ── Cabeçalho ── */}
        <View
          style={{
            backgroundColor: theme.colors.primary,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 16,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                color: "#fff",
                fontSize: 22,
                fontWeight: "700",
                letterSpacing: 0.2,
              }}
            >
              {readOnly ? "Respostas Anteriores" : "Resumo das Respostas"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 14, marginTop: 3 }}>
              {readOnly
                ? `${answeredCount} ${answeredCount === 1 ? "resposta preenchida" : "respostas preenchidas"} até agora`
                : `${answeredCount} de ${totalCount} ${totalCount === 1 ? "pergunta respondida" : "perguntas respondidas"}`}
            </Text>
          </View>
          <IconButton
            icon="close"
            iconColor="#fff"
            size={26}
            onPress={onDismiss}
            style={{ margin: 0 }}
          />
        </View>

        {/* ── Lista de respostas ── */}
        <ScrollView
          contentContainerStyle={{ padding: 16, rowGap: 14, paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
        >
          {answerableFields.map((field, index) => {
            const val = answers[field.variableName];
            const answer = formatValue(val);
            const unanswered = !isAnswered(val);

            return (
              <View
                key={field.variableName}
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 18,
                  overflow: "hidden",
                  elevation: 2,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.06,
                  shadowRadius: 4,
                  borderWidth: unanswered && !readOnly ? 1.5 : 0,
                  borderColor: unanswered && !readOnly ? "#E53935" : "transparent",
                }}
              >
                {/* Faixa de número da pergunta */}
                <View
                  style={{
                    backgroundColor: unanswered && !readOnly
                      ? "#FFEBEE"
                      : theme.colors.secondaryContainer,
                    paddingHorizontal: 16,
                    paddingVertical: 7,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: unanswered && !readOnly ? "#E53935" : theme.colors.onSurfaceVariant,
                      textTransform: "uppercase",
                      letterSpacing: 0.8,
                    }}
                  >
                    Pergunta {index + 1}
                  </Text>
                  {unanswered && !readOnly && (
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#E53935" }}>
                      ● Pendente
                    </Text>
                  )}
                </View>

                <View style={{ padding: 16 }}>
                  {/* Texto da pergunta */}
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: theme.colors.onSurface,
                      lineHeight: 24,
                      marginBottom: 12,
                    }}
                  >
                    {field.displayText || field.variableName}
                  </Text>

                  {/* Resposta destacada */}
                  <View
                    style={{
                      backgroundColor: unanswered
                        ? theme.colors.surfaceVariant
                        : theme.colors.primaryContainer,
                      borderRadius: 12,
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 18,
                        fontWeight: "700",
                        color: unanswered
                          ? theme.colors.onSurfaceVariant
                          : theme.colors.onPrimaryContainer,
                        lineHeight: 28,
                      }}
                    >
                      {answer}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {/* ── Aviso de pendências ── */}
        {!readOnly && !allAnswered && (
          <View
            style={{
              marginHorizontal: 16,
              marginTop: 8,
              backgroundColor: "#FFEBEE",
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              columnGap: 10,
            }}
          >
            <Text style={{ fontSize: 18 }}>⚠️</Text>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: "#C62828", lineHeight: 20 }}>
              {pendingCount === 1
                ? "1 pergunta ainda sem resposta. Responda todas antes de confirmar."
                : `${pendingCount} perguntas ainda sem resposta. Responda todas antes de confirmar.`}
            </Text>
          </View>
        )}

        {/* ── Rodapé com ações ── */}
        <View
          style={{
            padding: 16,
            paddingBottom: 20,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.outlineVariant,
            flexDirection: "row",
            columnGap: 12,
            marginTop: 8,
          }}
        >
          {readOnly ? (
            <Button
              mode="contained"
              onPress={onDismiss}
              style={{ flex: 1, borderRadius: 28 }}
              contentStyle={{ height: 56 }}
              labelStyle={{ fontSize: 16, fontWeight: "700" }}
            >
              Fechar
            </Button>
          ) : (
            <>
              <Button
                mode="outlined"
                onPress={onDismiss}
                disabled={saving}
                style={{ flex: 1, borderRadius: 28 }}
                contentStyle={{ height: 56 }}
                labelStyle={{ fontSize: 16 }}
              >
                ← Revisar
              </Button>
              <Button
                mode="contained"
                onPress={onConfirm}
                loading={saving}
                disabled={saving || !allAnswered}
                style={{ flex: 1, borderRadius: 28, opacity: allAnswered ? 1 : 0.45 }}
                contentStyle={{ height: 56 }}
                labelStyle={{ fontSize: 16, fontWeight: "700" }}
              >
                ✓ Confirmar
              </Button>
            </>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

export default SummaryModal;
