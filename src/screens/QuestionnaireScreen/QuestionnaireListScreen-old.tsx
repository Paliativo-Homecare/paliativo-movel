import React, { useEffect, useState } from "react";
import { View, FlatList, TouchableOpacity } from "react-native";
import { Text, Card, ActivityIndicator } from "react-native-paper";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebaseConfig";

const QuestionnaireListScreen = ({ navigation }: { navigation: any }) => {
  const [questionnaires, setQuestionnaires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuestionnaires = async () => {
      try {
        const querySnapshot = await getDocs(collection(firestore, "forms"));
        const fetchedQuestionnaires = querySnapshot.docs
          .map((doc) => {
            const data = doc.data();
 
            return {
              id: doc.id,
              name: data.quizName|| "Sem nome definido",
              formType: data.formType || "",
            };
          })
          .filter((item) => item.formType === "questionnaire"); // Filtra apenas questionários

        setQuestionnaires(fetchedQuestionnaires);
      } catch (error) {
        console.error("Erro ao buscar questionários:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestionnaires();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator animating size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <FlatList
        data={questionnaires}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => navigation.navigate("QuestionnaireDetail", { id: item.id })}>
            <Card style={{ marginBottom: 10, padding: 16 }}>
              <Text variant="titleMedium">{item.name || "Sem nome definido"}</Text>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default QuestionnaireListScreen;
