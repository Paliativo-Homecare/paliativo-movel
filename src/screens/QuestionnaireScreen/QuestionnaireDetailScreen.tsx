import React, { useState, useEffect } from "react";
import { View, ScrollView, TouchableOpacity } from "react-native";
import {
  Text,
  Card,
  Button,
  Appbar,
  ActivityIndicator,
  ProgressBar,
  useTheme,
} from "react-native-paper";
import DynamicFieldRenderer from "../../components/DynamicFieldRenderer";
import SummaryModal from "../../components/SummaryModal";
import { encryptDataWithCryptoJS } from "../../utils/crypto";
import { firestore } from "../../../firebaseConfig";
import { doc, getDoc, collection, setDoc } from "firebase/firestore";
import API from "../../services/api";
import { auth } from "../../../firebaseConfig";
import { submitSensitiveMobile } from "../../services/ccApiMobile";
import {
  fetchMandatoryDraft,
  saveMandatoryDraft,
  completeMandatoryQuestionnaire,
  appendMandatoryChainRef,
} from "../../services/mandatoryQuestionnaires";
import { computeQuestionnairePages } from "../../utils/pagination";

type Props = {
  route: { params: { id: string; mandatory?: boolean } };
  navigation: any;
};

// espelha FONT_SIZE_MAP do web (src/components/MobilePreview.tsx)
const FONT_SIZE_MAP: Record<string, number> = {
  small: 13,
  medium: 15,
  large: 18,
  xlarge: 22,
};

function hasBranchMap(field: any): boolean {
  return !!(field?.branchMap && Object.keys(field.branchMap).length > 0);
}

function isUnanswered(v: any): boolean {
  return v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
}

// reconstrói o histórico de branching a partir de respostas já salvas (rascunho obrigatório)
//
// LIMITAÇÃO CONHECIDA E ACEITA: se a pergunta reconstruída aqui foi respondida escolhendo
// uma opção de "campo livre" (freeTextOptions), `ans` é o texto digitado, não o label da
// opção — a chave não bate em `branchMap` e cai no fallback "__next__" em vez do desvio
// configurado. Isso só acontece ao RETOMAR um rascunho de questionário obrigatório (a
// resolução de branch ao vivo, em handleBranchNext, já rastreia o label corretamente via
// `selectedOptionLabels`). Não persistimos qual opção foi escolhida no rascunho de propósito,
// pra não poluir o dataset de respostas real (Object.entries(answers) vira nonSensitive) com
// uma chave auxiliar — o gap fica restrito a essa combinação estreita (obrigatório + branching
// + campo livre com alvo != "__next__" + app fechado antes de terminar) e nunca trava, só
// segue sequencialmente em vez de pular.
function buildBranchHistory(fields: any[], responses: Record<string, any>): string[] {
  if (!fields[0]?.variableName) return [];
  const history: string[] = [fields[0].variableName];
  let current = fields[0];
  while (true) {
    const ans = responses[current.variableName];
    if (isUnanswered(ans)) break;
    const key = Array.isArray(ans) ? String(ans[0] ?? "") : String(ans);
    const target = current.branchMap?.[key] ?? "__next__";
    if (target === "__end__") break;
    const idx = fields.findIndex((f: any) => f.variableName === current.variableName);
    const nextField = target === "__next__" ? fields[idx + 1] : fields.find((f: any) => f.variableName === target);
    if (!nextField) break;
    history.push(nextField.variableName);
    current = nextField;
  }
  return history;
}

export default function QuestionnaireDetailScreen({ route, navigation }: Props) {
  const { id: questionnaireId, mandatory } = route.params;
  const timestampNum = Date.now();
  const timestampedQId = `${questionnaireId}_${timestampNum}`;
  const theme = useTheme();

  const [questionnaire, setQuestionnaire] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryReadOnly, setSummaryReadOnly] = useState(false);
  const [saving, setSaving] = useState(false);

  // 3a — branching: histórico de perguntas visitadas, chaveado por variableName
  const [branchHistory, setBranchHistory] = useState<string[]>([]);

  // rastreia qual opção foi selecionada por pergunta (efêmero, não persistido) — usado pra
  // resolver o branchMap mesmo quando a opção escolhida é de "campo livre" e a resposta final
  // vira o texto digitado em vez do label da opção
  const [selectedOptionLabels, setSelectedOptionLabels] = useState<Record<string, string>>({});

  // 2a — intro page
  const [showIntro, setShowIntro] = useState(false);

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
          const snap = await getDoc(doc(firestore, "forms", questionnaireId));
          data = { id: snap.id, ...(snap.data() ?? {}) };
        }
        const fields = data.formattedFields || data.fields || [];
        setQuestionnaire({ ...data, fields });

        if (fields.some(hasBranchMap) && fields[0]?.variableName) {
          setBranchHistory([fields[0].variableName]);
        }
        if (data.introPage?.title || data.introPage?.content) {
          setShowIntro(true);
        }

        if (mandatory && auth.currentUser) {
          const draft = await fetchMandatoryDraft(questionnaireId, auth.currentUser.uid);
          if (draft?.responses && Object.keys(draft.responses).length) {
            setAnswers(draft.responses);
            if (fields.some(hasBranchMap)) {
              setBranchHistory(buildBranchHistory(fields, draft.responses));
            } else {
              // traduz "primeiro campo sem resposta" pra "em qual página ele está" — currentIndex
              // aqui é índice de página, não de campo; `data` (não `questionnaire`, que ainda não
              // foi commitado neste mesmo efeito) já tem isPaginated/legado pra computar as páginas
              const localPages = computeQuestionnairePages(fields, data);
              const fieldToPage = new Map<string, number>();
              localPages.forEach((group: any[], pIdx: number) =>
                group.forEach((f: any) => fieldToPage.set(f.variableName, pIdx))
              );
              const firstUnansweredField = fields.find((f: any) => isUnanswered(draft.responses[f.variableName]));
              const resumePageIdx = firstUnansweredField
                ? (fieldToPage.get(firstUnansweredField.variableName) ?? 0)
                : Math.max(localPages.length - 1, 0);
              setCurrentIndex(resumePageIdx);
            }
          }
        }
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

      const sensitiveItems = Object.entries(answers)
        .filter(([key]) => questionnaire.fields.find((f: any) => f.variableName === key && f.sensitive))
        .map(([fieldTag, value]) => ({ fieldTag, value }));
      const nonSensitive: Record<string, any> = {};
      Object.entries(answers)
        .filter(([key]) => !questionnaire.fields.find((f: any) => f.variableName === key && f.sensitive))
        .forEach(([k, v]) => (nonSensitive[k] = v));
      const encryptedSensitive = encryptDataWithCryptoJS(sensitiveItems, auth.currentUser!.uid);

      if (mandatory) {
        await completeMandatoryQuestionnaire(questionnaireId, auth.currentUser!.uid, nonSensitive);

        const tsISO = new Date().toISOString();
        const secretName = `${auth.currentUser!.uid}_${questionnaireId}_${timestampNum}_mandatory_sensitive`;
        try {
          const { secretName: returned } = await submitSensitiveMobile(secretName, {
            userId: auth.currentUser!.uid,
            questionnaireId,
            encryptedData: encryptedSensitive,
            timestamp: tsISO,
          });
          await appendMandatoryChainRef(questionnaireId, auth.currentUser!.uid, true, {
            secretName: returned,
            txId: "-",
            timestamp: tsISO,
          });
        } catch (e: any) {
          // não bloqueia a navegação: um questionário obrigatório não pode ficar impossível
          // de concluir só porque a etapa blockchain falhou
          console.error("[Fabric] submitSensitiveMobile falhou (obrigatório):", e?.message || e);
          await appendMandatoryChainRef(
            questionnaireId,
            auth.currentUser!.uid,
            false,
            undefined,
            String(e?.message || e)
          );
        }
      } else if (useBackend) {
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
            questionnaireBaseId: questionnaireId,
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
          const { secretName: returned } = await submitSensitiveMobile(secretName, {
            userId: auth.currentUser!.uid,
            questionnaireId: timestampedQId,
            encryptedData: encryptedSensitive,
            timestamp: tsISO,
          });
          await setDoc(
            doc(firestore, "responses", timestampedQId),
            { onChain: true, chainRefs: [{ secretName: returned, txId: "-", timestamp: tsISO }] },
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
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
        <ActivityIndicator animating size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 12, color: theme.colors.onSurfaceVariant }}>
          Carregando questionário…
        </Text>
      </View>
    );
  }

  if (!questionnaire) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.background }}>
        <Text style={{ fontSize: 40, marginBottom: 12 }}>⚠️</Text>
        <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Erro ao carregar o questionário
        </Text>
      </View>
    );
  }

  const questions = questionnaire.fields || [];
  const hasBranching = questions.some(hasBranchMap);
  const pages = computeQuestionnairePages(questions, questionnaire);

  // currentQuestion: só faz sentido no modo branching (pergunta única via branchHistory,
  // igual sempre foi — branching nunca agrupa, independente de paginação).
  const currentQuestion = hasBranching
    ? questions.find((f: any) => f.variableName === branchHistory[branchHistory.length - 1])
    : undefined;

  // currentPageFields: o que de fato é renderizado. No branching é sempre [currentQuestion]
  // (ou [] se não encontrado) — reproduz exatamente o comportamento de sempre. Fora do
  // branching é pages[currentIndex]: [umCampo] quando o questionário não é paginado (idêntico
  // a hoje), ou um grupo de vários campos quando é paginado com quebras reais.
  const currentPageFields: any[] = hasBranching
    ? (currentQuestion ? [currentQuestion] : [])
    : (pages[currentIndex] ?? []);

  const isStepChoice = currentPageFields.length === 1 && currentPageFields[0]?.type === "step_choice";
  const baseSize = FONT_SIZE_MAP[questionnaire.fontSize] ?? FONT_SIZE_MAP.medium;

  const totalUnits = hasBranching ? questions.length : pages.length;
  const usesPageLabel = !hasBranching && pages.some((p: any[]) => p.length > 1);
  const progress = totalUnits > 0
    ? (hasBranching ? branchHistory.length : currentIndex + 1) / totalUnits
    : 0;

  const answeredCount = Object.values(answers).filter(
    (v) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0)
  ).length;

  const openReview = () => { setSummaryReadOnly(true); setShowSummary(true); };
  const openSave   = () => { setSummaryReadOnly(false); setShowSummary(true); };

  const headerBg = isStepChoice ? "#EBF5F5" : theme.colors.primary;
  const progressBarColor = isStepChoice ? theme.colors.primary : "#fff";
  const progressTrackColor = isStepChoice ? theme.colors.primaryContainer : "rgba(255,255,255,0.3)";
  const badgeBg = isStepChoice ? theme.colors.primary : "rgba(255,255,255,0.2)";
  const badgeText = "#fff";
  const backIconColor = isStepChoice ? theme.colors.onSurface : "#fff";

  // 3a — resolve o alvo do branching pra pergunta atual, dada a resposta corrente
  const currentAnswer = currentQuestion ? answers[currentQuestion.variableName] : undefined;
  const currentAnswerKey =
    selectedOptionLabels[currentQuestion?.variableName ?? ""] ??
    (Array.isArray(currentAnswer) ? String(currentAnswer[0] ?? "") : String(currentAnswer ?? ""));
  const branchTarget = hasBranching && currentQuestion
    ? (currentQuestion.branchMap?.[currentAnswerKey] ?? "__next__")
    : undefined;
  const currentQIdx = currentQuestion ? questions.findIndex((f: any) => f.variableName === currentQuestion.variableName) : -1;
  const isBranchEnd = branchTarget === "__end__" || (branchTarget === "__next__" && currentQIdx >= questions.length - 1);

  const handleBranchBack = () => {
    if (branchHistory.length <= 1) { navigation.goBack(); return; }
    setBranchHistory((prev) => prev.slice(0, -1));
  };

  const handleBranchNext = () => {
    if (!currentQuestion) return;
    if (branchTarget === "__end__") { openSave(); return; }

    const nextField = branchTarget === "__next__"
      ? questions[currentQIdx + 1]
      : questions.find((f: any) => f.variableName === branchTarget);

    if (!nextField) { openSave(); return; }
    setBranchHistory((prev) => [...prev, nextField.variableName]);
  };

  // salvamento parcial (rascunho) do questionário obrigatório a cada mudança de pergunta
  const persistDraftIfMandatory = () => {
    if (mandatory && auth.currentUser) {
      saveMandatoryDraft(questionnaireId, auth.currentUser.uid, answers).catch((e) =>
        console.error("Erro ao salvar rascunho do questionário obrigatório:", e)
      );
    }
  };

  const handleBack = () => {
    persistDraftIfMandatory();
    if (hasBranching) { handleBranchBack(); return; }
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
    else navigation.goBack();
  };

  const handleNext = () => {
    persistDraftIfMandatory();
    if (hasBranching) { handleBranchNext(); return; }
    if (currentIndex < pages.length - 1) setCurrentIndex((i) => i + 1);
    else openSave();
  };

  const isLast = hasBranching ? isBranchEnd : currentIndex >= pages.length - 1;
  const canGoBack = hasBranching ? branchHistory.length > 1 : currentIndex > 0;

  // ── tela de intro (2a) ──────────────────────────────────────────────────
  if (showIntro) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <Appbar.Header style={{ backgroundColor: theme.colors.primary, elevation: 0 }}>
          <Appbar.Content
            title={questionnaire.name || questionnaire.quizName || "Questionário"}
            titleStyle={{ color: "#fff", fontWeight: "700", fontSize: 18 }}
          />
        </Appbar.Header>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
          {questionnaire.introPage?.title ? (
            <Text style={{ fontSize: baseSize + 6, fontWeight: "700", color: theme.colors.onSurface, marginBottom: 16 }}>
              {questionnaire.introPage.title}
            </Text>
          ) : null}
          {questionnaire.introPage?.content ? (
            <Text style={{ fontSize: baseSize, color: theme.colors.onSurface, lineHeight: baseSize + 10 }}>
              {questionnaire.introPage.content}
            </Text>
          ) : null}
        </ScrollView>
        <View style={{ padding: 20, backgroundColor: theme.colors.surface, borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant }}>
          <Button
            mode="contained"
            onPress={() => setShowIntro(false)}
            style={{ borderRadius: 24 }}
            contentStyle={{ height: 48 }}
            labelStyle={{ fontWeight: "700", fontSize: 15 }}
          >
            Começar
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: isStepChoice ? "#EBF5F5" : theme.colors.background }}>

      {/* Header + progress integrados */}
      <View style={{ backgroundColor: headerBg }}>
        <Appbar.Header style={{ backgroundColor: "transparent", elevation: 0 }}>
          <Appbar.BackAction iconColor={backIconColor} onPress={handleBack} />
          <Appbar.Content
            title={isStepChoice ? "" : (questionnaire.name || "Questionário")}
            titleStyle={{ color: "#fff", fontWeight: "700", fontSize: 18 }}
          />

          {/* Botão de revisitar a intro, quando showAlways */}
          {questionnaire.introPage?.showAlways && (questionnaire.introPage?.title || questionnaire.introPage?.content) ? (
            <TouchableOpacity
              onPress={() => setShowIntro(true)}
              accessibilityLabel="Ver instruções"
              style={{ paddingHorizontal: 8, paddingVertical: 6 }}
            >
              <Text style={{ fontSize: 20 }}>ℹ️</Text>
            </TouchableOpacity>
          ) : null}

          {/* Botão "Ver respostas anteriores" — sempre no canto superior direito */}
          <TouchableOpacity
            onPress={openReview}
            disabled={answeredCount === 0}
            style={{
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 12,
              paddingVertical: 6,
              opacity: answeredCount > 0 ? 1 : 0,
            }}
            accessibilityLabel="Ver respostas anteriores"
          >
            {/* Ícone com badge de contagem */}
            <View style={{ position: "relative" }}>
              <Text style={{ fontSize: 22, lineHeight: 26 }}>📋</Text>
              <View style={{
                position: "absolute",
                top: -5,
                right: -8,
                backgroundColor: "#E53935",
                borderRadius: 9,
                minWidth: 18,
                height: 18,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 3,
                borderWidth: 1.5,
                borderColor: headerBg,
              }}>
                <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800", lineHeight: 14 }}>
                  {answeredCount}
                </Text>
              </View>
            </View>
            <Text style={{
              color: backIconColor,
              fontSize: 9,
              fontWeight: "700",
              marginTop: 1,
              letterSpacing: 0.3,
              opacity: 0.9,
            }}>
              Respostas
            </Text>
          </TouchableOpacity>
        </Appbar.Header>

        {/* Barra de progresso com contador de duas linhas */}
        <View style={{ paddingHorizontal: 20, paddingBottom: 18, flexDirection: "row", alignItems: "center", columnGap: 12 }}>
          <ProgressBar
            progress={progress}
            color={progressBarColor}
            style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: progressTrackColor }}
          />
          <View style={{
            backgroundColor: badgeBg,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 7,
            alignItems: "center",
            minWidth: 72,
          }}>
            <Text style={{
              color: badgeText,
              fontSize: 9,
              fontWeight: "700",
              textTransform: "uppercase",
              letterSpacing: 0.8,
              opacity: 0.8,
            }}>
              {usesPageLabel ? "Página" : "Questão"}
            </Text>
            <Text style={{
              color: badgeText,
              fontSize: 15,
              fontWeight: "800",
              lineHeight: 18,
              marginTop: 1,
            }}>
              {(hasBranching ? branchHistory.length : currentIndex + 1)} de {totalUnits}
            </Text>
          </View>
        </View>
      </View>

      {/* Conteúdo */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={
          currentPageFields.length === 1 && currentPageFields[0]?.type === "section"
            ? { flexGrow: 1, padding: 20, paddingBottom: 8, justifyContent: "center" }
            : { padding: 20, paddingBottom: 8 }
        }
        keyboardShouldPersistTaps="handled"
      >
        {currentPageFields.length > 0 ? (
          currentPageFields.map((qField: any) => {
            const onChange = (val: any) =>
              setAnswers((prev) => ({ ...prev, [qField.variableName]: val }));
            const onOptionSelect = (label: string) =>
              setSelectedOptionLabels((prev) => ({ ...prev, [qField.variableName]: label }));

            if (qField.type === "step_choice") {
              return (
                <DynamicFieldRenderer
                  key={qField.variableName}
                  field={qField}
                  value={answers[qField.variableName]}
                  onChange={onChange}
                  onOptionSelect={onOptionSelect}
                  onAutoAdvance={handleNext}
                  baseSize={baseSize}
                />
              );
            }
            if (qField.type === "section") {
              return (
                <View key={qField.variableName} style={{ marginBottom: currentPageFields.length > 1 ? 16 : 0 }}>
                  <DynamicFieldRenderer
                    field={qField}
                    value={answers[qField.variableName]}
                    onChange={onChange}
                    onOptionSelect={onOptionSelect}
                    baseSize={baseSize}
                    compact={currentPageFields.length > 1}
                  />
                </View>
              );
            }
            return (
              <Card
                key={qField.variableName}
                style={{
                  borderRadius: 20,
                  elevation: 3,
                  backgroundColor: theme.colors.surface,
                  marginBottom: currentPageFields.length > 1 ? 16 : 0,
                }}
              >
                <Card.Content style={{ padding: 20 }}>
                  <DynamicFieldRenderer
                    field={qField}
                    value={answers[qField.variableName]}
                    onChange={onChange}
                    onOptionSelect={onOptionSelect}
                    baseSize={baseSize}
                  />
                </Card.Content>
              </Card>
            );
          })
        ) : (
          <Text style={{ color: theme.colors.onSurfaceVariant, textAlign: "center", marginTop: 32 }}>
            Questionário sem perguntas
          </Text>
        )}
      </ScrollView>

      {/* Botões de navegação fixos no rodapé (apenas para não step_choice) */}
      {!isStepChoice && currentPageFields.length > 0 && (
        <View style={{
          flexDirection: "row",
          paddingHorizontal: 20,
          paddingVertical: 16,
          paddingBottom: 24,
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.outlineVariant,
          columnGap: 12,
        }}>
          {canGoBack && (
            <Button
              mode="outlined"
              onPress={handleBack}
              style={{ flex: 1, borderRadius: 24 }}
              contentStyle={{ height: 48 }}
            >
              ← Anterior
            </Button>
          )}
          <Button
            mode="contained"
            onPress={handleNext}
            style={{ flex: canGoBack ? 1 : undefined, borderRadius: 24, alignSelf: "stretch" }}
            contentStyle={{ height: 48, paddingHorizontal: canGoBack ? 0 : 32 }}
            labelStyle={{ fontWeight: "700", fontSize: 15 }}
          >
            {!isLast ? "Próximo →" : "✓ Finalizar"}
          </Button>
        </View>
      )}

      {/* Modal de resumo em tela cheia */}
      <SummaryModal
        visible={showSummary}
        onDismiss={() => setShowSummary(false)}
        onConfirm={handleSave}
        saving={saving}
        answers={answers}
        fields={questions}
      />
    </View>
  );
}
