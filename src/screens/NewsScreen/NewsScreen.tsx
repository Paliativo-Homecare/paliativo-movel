import React, { useEffect, useState } from "react";
import { View, FlatList, Image, TouchableOpacity } from "react-native";
import { Text, Card, ActivityIndicator } from "react-native-paper";
import { fetchNews } from "../../services/newsService";

const NewsScreen = ({ navigation }: { navigation: any }) => {
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<any>(null);

  useEffect(() => {
    loadNews();
  }, []);

  const loadNews = async () => {
    setLoading(true);
    const { news: newNews, lastDoc: newLastDoc } = await fetchNews();
    setNews(newNews);
    setLastDoc(newLastDoc);
    setLoading(false);
  };

  const loadMoreNews = async () => {
    if (!lastDoc || loadingMore) return;

    setLoadingMore(true);
    const { news: newNews, lastDoc: newLastDoc } = await fetchNews(lastDoc);
    setNews((prevNews) => [...prevNews, ...newNews]);
    setLastDoc(newLastDoc);
    setLoadingMore(false);
  };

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
        data={news}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => navigation.navigate("NewsDetail", { news: item })}>
            <Card style={{ marginBottom: 10 }}>
              {/* Exibe a imagem de capa se houver */}
              {item.coverImage && (
                <Image
                  source={{ uri: item.coverImage }}
                  style={{ width: "100%", height: 200, borderRadius: 8 }}
                />
              )}
              <Card.Content>
                <Text variant="titleMedium">{item.title}</Text>
                <Text variant="bodySmall" numberOfLines={3}>{item.summary}</Text>
              </Card.Content>
            </Card>
          </TouchableOpacity>
        )}
        onEndReached={loadMoreNews}
        onEndReachedThreshold={0.1}
        ListFooterComponent={loadingMore ? <ActivityIndicator animating size="small" /> : null}
      />
    </View>
  );
};

export default NewsScreen;
