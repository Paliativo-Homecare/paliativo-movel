// src/screens/NewsDetailScreen.tsx
import React, { useMemo } from "react";
import { View, ScrollView, Image, useWindowDimensions } from "react-native";
import { Text, Appbar } from "react-native-paper";
import RenderHTML, {
  HTMLContentModel,
  HTMLElementModel,
} from "react-native-render-html";
import YoutubePlayer from "react-native-youtube-iframe";

// -------------------- utils --------------------

function sanitizeHtml(html: string) {
  if (!html) return "<p>Sem conteúdo disponível.</p>";
  return html
    // remove <img> sem src
    .replace(/<img(?!(?:[^>]*\s)src=)[^>]*>/gi, "")
    // remove parágrafos vazios (<p>&nbsp;</p>, <p>   </p>)
    .replace(/<p>(?:\s|&nbsp;)*<\/p>/gi, "")
    // remove <figure> vazio
    .replace(/<figure[^>]*>\s*<\/figure>/gi, "")
    // converte <oembed url="..."></oembed> -> <youtube data-url="..."></youtube>
    .replace(
      /<oembed[^>]*url="([^"]+)"[^>]*>\s*<\/oembed>/gi,
      (_m, url) => `<youtube data-url="${url}"></youtube>`
    )
    .replace(
      /<iframe[^>]*src="([^"]*youtube[^"]+)"[^>]*>.*?<\/iframe>/gi,
      (_m, url) => `<youtube data-url="${url}"></youtube>`
    );
}

function getYouTubeId(url?: string | null) {
  if (!url) return null;
  const match = url.match(
    /(?:v=|\/embed\/|\.be\/|\/v\/|shorts\/)([A-Za-z0-9_-]{11})/
  );
  return match?.[1] ?? null;
}

// -------------------- custom renderers --------------------

// Renderer de <img> que ocupa toda a largura útil e preserva proporção.
// Usa os atributos width/height do HTML (que o CKEditor insere).
const makeImgRenderer =
  (contentWidth: number) =>
  ({ tnode }: any) => {
    const src: string | undefined = tnode?.attributes?.src;
    if (!src) return null;

    const attrW = Number(tnode?.attributes?.width);
    const attrH = Number(tnode?.attributes?.height);

    // fallback se não houverem atributos (casos antigos):
    const hasSize = Number.isFinite(attrW) && Number.isFinite(attrH) && attrW > 0 && attrH > 0;
    const targetW = contentWidth;
    const targetH = hasSize ? Math.round((attrH / attrW) * targetW) : Math.round(targetW * 9/16);

    return (
      <Image
        source={{ uri: src }}
        style={{
          width: targetW,
          height: targetH,
          // evita qualquer corte:
          resizeMode: "contain",
          // centraliza e garante que não “estoure” margens
          alignSelf: "center",
        }}
      />
    );
  };

// Renderer de <youtube> (16:9) ocupando a largura útil
const makeYoutubeRenderer =
  (playerWidth: number, playerHeight: number) =>
  ({ TDefaultRenderer, tnode }: any) => {
    const url = tnode?.attributes?.["data-url"];
    const id = getYouTubeId(url);
    if (!id) return <TDefaultRenderer tnode={tnode} />;

    return (
      <View style={{ marginVertical: 8 }}>
        <YoutubePlayer width={playerWidth} height={playerHeight} videoId={id} />
      </View>
    );
  };

type Props = {
  route: { params: { news: any } };
  navigation: any;
};

const NewsDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { news } = route.params;
  const { width: screenWidth } = useWindowDimensions();

  // padding horizontal do ScrollView (16px em cada lado)
  const horizontalPadding = 16;
  const contentWidth = Math.max(0, screenWidth - horizontalPadding * 2);

  // player YouTube 16:9 ocupando toda a área de conteúdo
  const playerWidth = contentWidth;
  const playerHeight = Math.round(playerWidth * 9 / 16);

  const rawHtml = news?.content || "<p>Sem conteúdo disponível.</p>";
  
  const sanitizedSource = useMemo(
    () => ({ html: sanitizeHtml(rawHtml) }),
    [rawHtml]
  );

  const customHTMLElementModels = useMemo(
    () => ({
      youtube: HTMLElementModel.fromCustomModel({
        tagName: "youtube",
        contentModel: HTMLContentModel.block,
      }),
      figure: HTMLElementModel.fromCustomModel({
        tagName: "figure",
        contentModel: HTMLContentModel.mixed,
      }),
    }),
    []
  );

  const renderers = useMemo(
    () => ({
      img: makeImgRenderer(contentWidth),          // 👈 usamos nosso renderer de imagem
      youtube: makeYoutubeRenderer(playerWidth, playerHeight),
    }),
    [contentWidth, playerWidth, playerHeight]
  );

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={news?.title ?? "Notícia"} />
      </Appbar.Header>

      <ScrollView style={{ flex: 1, padding: 16 }}>
        {!!news?.coverImage && (
          <Image
            source={{ uri: news.coverImage }}
            style={{ width: "100%", height: 250, borderRadius: 8, marginBottom: 16 }}
            resizeMode="cover"
          />
        )}

        {!!news?.title && <Text variant="titleLarge">{news.title}</Text>}

        <Text variant="bodySmall" style={{ marginBottom: 8 }}>
          {news?.createdAt?.toDate?.()?.toLocaleDateString?.() ?? ""}
        </Text>

        {!!news?.summary && (
          <Text variant="bodyMedium" style={{ fontWeight: "bold", marginBottom: 16 }}>
            {news.summary}
          </Text>
        )}

        <RenderHTML
          contentWidth={contentWidth}
          source={sanitizedSource}
          customHTMLElementModels={customHTMLElementModels}
          renderers={renderers}
          // Protege largura máxima de qualquer mídia embutida
          computeEmbeddedMaxWidth={() => contentWidth}
          enableExperimentalMarginCollapsing
        />
      </ScrollView>
    </View>
  );
};

export default NewsDetailScreen;
