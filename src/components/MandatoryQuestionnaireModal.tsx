import React from "react";
import { View } from "react-native";
import { Portal, Dialog, Text, Button, useTheme } from "react-native-paper";
import { MandatoryQuestionnaireItem } from "../services/mandatoryQuestionnaires";

type Props = {
  visible: boolean;
  pending: MandatoryQuestionnaireItem[];
  onDismiss: () => void;
  onFillNow: (formId: string) => void;
};

const MAX_LISTED = 5;

export default function MandatoryQuestionnaireModal({ visible, pending, onDismiss, onFillNow }: Props) {
  const theme = useTheme();
  if (!pending.length) return null;

  const listed = pending.slice(0, MAX_LISTED);
  const extra = pending.length - listed.length;

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Questionários obrigatórios pendentes</Dialog.Title>
        <Dialog.Content>
          <Text style={{ marginBottom: 12, color: theme.colors.onSurfaceVariant }}>
            Você tem {pending.length} questionário{pending.length > 1 ? "s" : ""} obrigatório
            {pending.length > 1 ? "s" : ""} pendente{pending.length > 1 ? "s" : ""}. Deseja preencher agora?
          </Text>
          {listed.map((item) => (
            <View key={item.formId} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
              <Text style={{ marginRight: 6 }}>•</Text>
              <Text style={{ color: theme.colors.onSurface, flex: 1 }} numberOfLines={1}>
                {item.quizName}
              </Text>
            </View>
          ))}
          {extra > 0 && (
            <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
              e mais {extra}…
            </Text>
          )}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Agora não</Button>
          <Button mode="contained" onPress={() => onFillNow(pending[0].formId)}>
            Preencher agora
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
