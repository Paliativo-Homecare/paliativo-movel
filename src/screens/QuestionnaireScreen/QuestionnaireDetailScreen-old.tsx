import React, { useState, useEffect } from "react";
import { View, ScrollView, TextInput } from "react-native";
import { Text, Card, Button, Appbar, ActivityIndicator, Menu, Dialog, Portal } from "react-native-paper";
import Slider from "@react-native-community/slider";
import DateTimePicker from "@react-native-community/datetimepicker";
import { firestore } from "../../../firebaseConfig";
import { doc, getDoc, collection, addDoc } from "firebase/firestore";
import { auth } from "../../../firebaseConfig";

const QuestionnaireDetailScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const { id } = route.params;
  const [questionnaire, setQuestionnaire] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<{ [key: string]: any }>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [menuVisible, setMenuVisible] = useState(false);
  const [sliderTempValue, setSliderTempValue] = useState<number>(0); // Estado temporário do Slider
  const [showSummary, setShowSummary] = useState(false); // Estado para mostrar o resumo das respostas
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchQuestionnaire = async () => {
      try {
        const docRef = doc(firestore, "forms", id);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();

          // Conversão segura de `min` e `max` para garantir que sejam números
          if (data.fields) {
            data.fields = data.fields.map((field: any) => ({
              ...field,
              min: field.min ? Number(field.min) : 0,
              max: field.max ? Number(field.max) : 100,
            }));
          }

          setQuestionnaire(data);
        } else {
          console.error("Questionário não encontrado!");
          navigation.goBack();
        }
      } catch (error) {
        console.error("Erro ao buscar questionário:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestionnaire();
  }, [id]);

  useEffect(() => {
    // Carregar valores iniciais das respostas do usuário, caso existam
    if (questionnaire?.fields) {
      const initialAnswers: { [key: string]: any } = {};
      questionnaire.fields.forEach((field: any) => {
        if (field.type === "slider") {
          initialAnswers[field.variableName] = field.min;
        }
      });
      setAnswers(initialAnswers);
    }
  }, [questionnaire]);

  useEffect(() => {
   console.log('t[á bom',sliderTempValue);
   
  }, [sliderTempValue]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator animating size="large" />
        <Text>Carregando questionário...</Text>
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
  const currentQuestion = questions.length > 0 ? questions[currentIndex] : null;

  const handleAnswerChange = (questionId: string, value: any) => {
    console.log(`Alterando resposta: ${questionId} -> ${value}`);
    
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        setShowSummary(true); // Exibir resumo ao final
      }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const user = auth.currentUser;
    console.log('auth.currentUser', auth.currentUser?.uid);
    try {
      console.log('--->', questionnaire.quizName, user?.uid);
      await addDoc(collection(firestore, "responses"), {
        questionnaireId: id,
        questionnaireName: questionnaire.quizName,
        userId: user?.uid,
        responses: answers,
        createdAt: new Date(),
      });
     
      
      setShowSummary(false);
      alert("Respostas salvas com sucesso!");
      navigation.goBack();
    } catch (error) {
      console.error("Erro ao salvar respostas:", error);
      alert("Erro ao salvar respostas. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={questionnaire.name || "Questionário"} />
      </Appbar.Header>

      <ScrollView style={{ flex: 1, padding: 16 }}>
        {questionnaire.separatedByQuestion && currentQuestion ? (
          <Card style={{ padding: 16, marginBottom: 10 }}>
            <Text variant="titleMedium">{currentQuestion.displayText || "Pergunta"}</Text>
            <Text variant="bodySmall">{currentQuestion.label || ""}</Text>

            {/* Slider com melhor desempenho */}
            {currentQuestion.type === "slider" && (
              <View style={{ marginTop: 16 }}>
                <Text>
                    Min: {currentQuestion.min} | Max: {currentQuestion.max} | Selecionado:{" "}
                    {sliderTempValue }
                </Text>

                <Slider
                  style={{ width: "100%", height: 40 }}
                  minimumValue={currentQuestion.min}
                  maximumValue={currentQuestion.max}
                  step={1}
                  value={answers[currentQuestion.variableName] ?? currentQuestion.min}
                  onValueChange={(value) => setSliderTempValue(value)} // Armazena valor temporário para evitar re-render
                  onSlidingComplete={(value) => handleAnswerChange(currentQuestion.variableName, value)} // Apenas salva quando soltar
                  minimumTrackTintColor="#1EB1FC"
                  maximumTrackTintColor="#8B8B8B"
                  thumbTintColor="#1EB1FC"
                />
              </View>
            )}

            {/* Select Dropdown */}
            {currentQuestion.type === "select" && currentQuestion.options && (
              <View>
                <Button mode="outlined" onPress={() => setMenuVisible(true)}>
                  {answers[currentQuestion.variableName] || "Selecione uma opção"}
                </Button>
                <Menu
                  visible={menuVisible}
                  onDismiss={() => setMenuVisible(false)}
                  anchor={
                    <Button mode="outlined" onPress={() => setMenuVisible(true)}>
                      {answers[currentQuestion.variableName] || "Selecione uma opção"}
                    </Button>
                  }
                >
                  {currentQuestion.options.map((option: string, index: number) => (
                    <Menu.Item
                      key={index}
                      title={option}
                      onPress={() => {
                        handleAnswerChange(currentQuestion.variableName, option);
                        setMenuVisible(false);
                      }}
                    />
                  ))}
                </Menu>
              </View>
            )}

            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 16 }}>
              {currentIndex > 0 && <Button onPress={handlePrevious}>Anterior</Button>}
              <Button onPress={handleNext}>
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
            {Object.entries(answers).map(([question, answer], index) => (
              <Text key={index}>{`${question}: ${answer}`}</Text>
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
};

export default QuestionnaireDetailScreen;
