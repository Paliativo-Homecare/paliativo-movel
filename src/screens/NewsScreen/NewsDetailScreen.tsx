import React from "react";
import { View, ScrollView, Image, useWindowDimensions } from "react-native";
import { Text, Appbar } from "react-native-paper";
import RenderHtml, { defaultSystemFonts } from "react-native-render-html";

const NewsDetailScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const { news } = route.params;
  const { width } = useWindowDimensions(); // ✅ Ajuste para evitar problemas de largura


  const htmlContent = news.content || "<p>Sem conteúdo disponível.</p>";


  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={news.title} />
      </Appbar.Header>

      <ScrollView style={{ flex: 1, padding: 16 }}>
        {/* Exibe a imagem de capa se houver */}
        {news.coverImage && (
          <Image
            source={{ uri: news.coverImage }}
            style={{ width: "100%", height: 250, borderRadius: 8, marginBottom: 16 }}
          />
        )}

        <Text variant="titleLarge">{news.title}</Text>
        <Text variant="bodySmall" style={{ marginBottom: 8 }}>
          {news.createdAt.toDate().toLocaleDateString()}
        </Text>
        <Text variant="bodyMedium" style={{ fontWeight: "bold", marginBottom: 16 }}>
          {news.summary}
        </Text>

        {/* ✅ Corrigido para evitar erros de defaultProps */}
        <RenderHtml
          contentWidth={width}
          source={{ html: htmlContent }}
          systemFonts={[...defaultSystemFonts, "Arial"]}
          enableExperimentalMarginCollapsing={true} // 🔹 Adiciona suporte para melhor renderização
        />
      </ScrollView>
    </View>
  );
};

export default NewsDetailScreen;
