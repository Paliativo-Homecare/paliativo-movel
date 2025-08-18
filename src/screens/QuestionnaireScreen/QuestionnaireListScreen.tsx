import React, { useEffect, useState } from "react";
import { View, FlatList, TouchableOpacity } from "react-native";
import { Text, Card, ActivityIndicator } from "react-native-paper";
import API, { ensureBaseURL } from '../../services/api';
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebaseConfig";

const QuestionnaireListScreen = ({ navigation }: { navigation: any }) => {
  const [questionnaires, setQuestionnaires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log('QuestionnarieListScreen', API);
    
    const fetchData = async () => {
      try {
        await ensureBaseURL();

        const cfgRes = await API.get('/config/routing');
        const useBackend = cfgRes.data.useBackendRouting;
        let data;
        if (useBackend) {
        const res = await API.get('/forms');
          data = res.data;
        } else {
          const querySnapshot = await getDocs(collection(firestore, "forms"));
          data = querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
    return <ActivityIndicator size="large" style={{ flex: 1, justifyContent: 'center' }} />;
  }

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <FlatList
        data={questionnaires}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate("QuestionnaireDetail", { id: item.id })
            }
          >
            <Card style={{ marginBottom: 10, padding: 16 }}>
              <Text variant="titleMedium">
                {item.quizName || item.name || "Sem nome definido"}
              </Text>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default QuestionnaireListScreen;
