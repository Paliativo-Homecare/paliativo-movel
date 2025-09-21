  // src/screens/QuestionnaireScreen/QuestionnaireDetailScreen.tsx

  import React, { useState, useEffect } from "react";
  import { View, ScrollView } from "react-native";
  import {
    Text,
    Card,
    Button,
    Appbar,
    ActivityIndicator,
    Portal,
    Dialog,
  } from "react-native-paper";
  import DynamicFieldRenderer from "../../components/DynamicFieldRenderer";
  import { encryptDataWithCryptoJS } from "../../utils/crypto";
  import { firestore } from "../../../firebaseConfig";
  import {
    doc,
    getDoc,
    collection,
    setDoc,
  } from "firebase/firestore";
  import API from "../../services/api";
  import { auth } from "../../../firebaseConfig";
  import {submitSensitiveMobile} from '../../services/ccApiMobile'

  type Props = {
    route: { params: { id: string } };
    navigation: any;
  };

  export default function QuestionnaireDetailScreen({ route, navigation }: Props) {
    const { id: questionnaireId } = route.params;

    // Gera um timestamp único e injeta no ID do questionário
    const timestampNum = Date.now();
    const timestampedQId = `${questionnaireId}_${timestampNum}`;

    const [questionnaire, setQuestionnaire] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [answers, setAnswers] = useState<Record<string, any>>({});
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showSummary, setShowSummary] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      (async () => {
        try {
          const cfgRes = await API.get("/config/routing");
          const useBackend = cfgRes.data.useBackendRouting;
          let data: any;

          if (useBackend) {
            const res = await API.get(`/forms/${questionnaireId}`);
            data = res.data;
          } else {
            const snap = await getDoc(
              doc(firestore, "forms", questionnaireId)
            );
            data = { id: snap.id, ...(snap.data() ?? {}) };
          }

          const fields = data.formattedFields || data.fields || [];
          setQuestionnaire({ ...data, fields });
        } catch (err) {
          console.error("❌ Erro ao buscar questionário:", err);
        } finally {
          setLoading(false);
        }
      })();
    }, [questionnaireId]);

    const handleSave = async () => {
      setSaving(true);
      try {
        const cfgRes = await API.get("/config/routing");
        const useBackend = cfgRes.data.useBackendRouting;

        // separa sensíveis / não-sensíveis
        const sensitiveItems = Object.entries(answers)
          .filter(([key]) =>
            questionnaire.fields.find(
              (f: any) => f.variableName === key && f.sensitive
            )
          )
          .map(([fieldTag, value]) => ({ fieldTag, value }));
        const nonSensitive: Record<string, any> = {};
        Object.entries(answers)
          .filter(
            ([key]) =>
              !questionnaire.fields.find(
                (f: any) => f.variableName === key && f.sensitive
              )
          )
          .forEach(([k, v]) => (nonSensitive[k] = v));
        const encryptedSensitive = encryptDataWithCryptoJS(
                  sensitiveItems,
                  auth.currentUser!.uid
                );
          if (useBackend) {
            await API.post("/responses", {
              questionnaireId: timestampedQId,
              userId: auth.currentUser!.uid,
              encryptedSensitive,
              nonSensitiveResponses: nonSensitive,
            });
          } else {            
            await setDoc(
                doc(firestore, "responses", timestampedQId),
                {
                  questionnaireId: timestampedQId,
                  userId: auth.currentUser!.uid,
                  responses: nonSensitive,
                  createdAt: new Date(),
                  onChain: false,
                  chainRefs: [],
                },
                { merge: true }
              );

              const tsISO = new Date().toISOString();
              const secretName = `${auth.currentUser!.uid}_${timestampedQId}_sensitive`;

              try {
                const { secretName: returned } = await submitSensitiveMobile(
                  secretName,
                  {
                    userId: auth.currentUser!.uid,
                    questionnaireId: timestampedQId,
                    encryptedData: encryptedSensitive,
                    timestamp: tsISO,
                  }
                );

                await setDoc(
                  doc(firestore, "responses", timestampedQId),
                  {
                    onChain: true,
                    chainRefs: [{ secretName: returned, txId: "-", timestamp: tsISO }],
                  },
                  { merge: true }
                );
              } catch (e: any) {
                console.error("[Fabric] submitSensitiveMobile falhou:", e?.message || e);
                await setDoc(
                  doc(firestore, "responses", timestampedQId),
                  { onChain: false, chainError: String(e?.message || e) },
                  { merge: true }
                );
                throw e;
              }
          }

        setShowSummary(false);

        navigation.goBack();
      } catch (err) {
        console.error("❌ Erro ao salvar respostas:", err);
      } finally {
        setSaving(false);
      }
    };

    if (loading) {
      return (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator animating size="large" />
          <Text>Carregando questionário…</Text>
        </View>
      );
    }

    if (!questionnaire) {
      return (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <Text>Erro ao carregar o questionário</Text>
        </View>
      );
    }

    const questions = questionnaire.fields || [];
    const currentQuestion = questions[currentIndex];

    return (
      <View style={{ flex: 1 }}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => navigation.goBack()} />
          <Appbar.Content title={questionnaire.name || "Questionário"} />
        </Appbar.Header>

        <ScrollView style={{ flex: 1, padding: 16 }}>
          {currentQuestion ? (
            <Card style={{ padding: 16, marginBottom: 10 }}>
              <DynamicFieldRenderer
                field={currentQuestion}
                value={answers[currentQuestion.variableName]}
                onChange={(val) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.variableName]: val,
                  }))
                }
              />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: 16,
                }}
              >
                {currentIndex > 0 && (
                  <Button onPress={() => setCurrentIndex((i) => i - 1)}>
                    Anterior
                  </Button>
                )}
                <Button
                  onPress={() => {
                    if (currentIndex < questions.length - 1) {
                      setCurrentIndex((i) => i + 1);
                    } else {
                      setShowSummary(true);
                    }
                  }}
                >
                  {currentIndex < questions.length - 1 ? "Próximo" : "Finalizar"}
                </Button>
              </View>
            </Card>
          ) : (
            <Text>Questionário sem perguntas</Text>
          )}
        </ScrollView>

        <Portal>
          <Dialog visible={showSummary} onDismiss={() => setShowSummary(false)}>
            <Dialog.Title>Resumo das Respostas</Dialog.Title>
            <Dialog.Content>
              {Object.entries(answers).map(([q, a]) => (
                <Text key={q}>{`${q}: ${a}`}</Text>
              ))}
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setShowSummary(false)}>Cancelar</Button>
              <Button loading={saving} disabled={saving} onPress={handleSave}>
                Salvar
              </Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>
      </View>
    );
  }
