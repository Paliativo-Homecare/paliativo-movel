import { firestore } from "../../firebaseConfig";
import { collection, getDocs, query, orderBy, limit, startAfter } from "firebase/firestore";

// Função para buscar as notícias com paginação
export const fetchNews = async (lastDoc: any = null) => {
  try {
    let newsQuery = query(
      collection(firestore, "posts"),
      orderBy("createdAt", "desc"),
      limit(5)
    );

    if (lastDoc) {
      newsQuery = query(newsQuery, startAfter(lastDoc));
    }

    const querySnapshot = await getDocs(newsQuery);
    const news = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return { news, lastDoc: querySnapshot.docs[querySnapshot.docs.length - 1] };
  } catch (error) {
    console.error("Erro ao buscar notícias:", error);
    return { news: [], lastDoc: null };
  }
};
