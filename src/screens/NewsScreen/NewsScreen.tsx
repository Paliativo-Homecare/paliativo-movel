import React, { useEffect, useState } from 'react';
import { View, FlatList, Image, TouchableOpacity } from 'react-native';
import { Text, Card, ActivityIndicator, useTheme } from 'react-native-paper';
import { fetchNews } from '../../services/newsService';

const NewsScreen = ({ navigation }: { navigation: any }) => {
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<any>(null);
  const theme = useTheme();

  useEffect(() => { loadNews(); }, []);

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
    setNews((prev) => [...prev, ...newNews]);
    setLastDoc(newLastDoc);
    setLoadingMore(false);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 12, color: theme.colors.onSurfaceVariant }}>Carregando notícias…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <FlatList
        data={news}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, rowGap: 14 }}
        onEndReached={loadMoreNews}
        onEndReachedThreshold={0.1}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 16, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate('NewsDetail', { news: item })}
          >
            <Card
              style={{
                borderRadius: 16,
                elevation: 2,
                backgroundColor: theme.colors.surface,
                overflow: 'hidden',
              }}
            >
              {item.coverImage && (
                <Image
                  source={{ uri: item.coverImage }}
                  style={{ width: '100%', height: 180 }}
                  resizeMode="cover"
                />
              )}
              <Card.Content style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
                <Text
                  variant="titleSmall"
                  style={{ color: theme.colors.onSurface, fontWeight: '700', lineHeight: 20 }}
                  numberOfLines={2}
                >
                  {item.title}
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: theme.colors.onSurfaceVariant, marginTop: 6, lineHeight: 18 }}
                  numberOfLines={3}
                >
                  {item.summary}
                </Text>
                <View
                  style={{
                    marginTop: 12,
                    alignSelf: 'flex-start',
                    backgroundColor: theme.colors.primaryContainer,
                    borderRadius: 20,
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                  }}
                >
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.onPrimaryContainer, fontWeight: '600' }}
                  >
                    Ler mais →
                  </Text>
                </View>
              </Card.Content>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default NewsScreen;
