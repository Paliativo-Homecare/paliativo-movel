// src/services/userQuestionnairesLocal.ts
import { firestore } from "../../firebaseConfig";
import { collection, getDocs, query, where } from "firebase/firestore";
import type { UserQuestionnaire } from "../types/UserQuestionnaire";
import { getResponsesByUserMobile } from "./ccApiMobile";

/**
 * Monta a lista localmente quando useBackend=false:
 * - Lê Firestore: collection('responses').where('userId','==', userId)
 * - Para docs com onChain=true, busca na Fabric via getResponsesByUserMobile(userId, questionnaireId)
 */
export async function getUserQuestionnairesLocal(userId: string): Promise<UserQuestionnaire[]> {
  const q = query(collection(firestore, "responses"), where("userId", "==", userId));
  const snap = await getDocs(q);

  // Opcional: para não fazer consultas repetidas na Fabric, cache por (userId, questionnaireId)
  const chainCache = new Map<string, Array<{ encryptedPayload: string; timestamp: string }>>();

  const results = await Promise.all(
    snap.docs.map(async (docSnap) => {
      const data: any = docSnap.data();
      const questionnaireId: string = data.questionnaireId;
      const nonSensitiveResponses: Record<string, any> = data.responses ?? {};
      const createdAtISO: string =
        data.createdAt?.toDate?.()?.toISOString?.() ??
        (typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString());
      const onChain: boolean = !!data.onChain;

      let sensitiveResponses: Array<{ encryptedPayload: string; timestamp: string }> = [];

      if (onChain) {
        const cacheKey = `${userId}::${questionnaireId}`;
        if (chainCache.has(cacheKey)) {
          sensitiveResponses = chainCache.get(cacheKey)!;
        } else {
          try {
            const assets = await getResponsesByUserMobile(userId, questionnaireId);
            sensitiveResponses = (assets || []).map((a: any) => ({
              encryptedPayload: a.encryptedPayload,
              timestamp: a.timestamp,
            }));
            chainCache.set(cacheKey, sensitiveResponses);
          } catch (e: any) {
            console.warn("[getUserQuestionnairesLocal] Fabric query falhou:", e?.message || e);
            sensitiveResponses = []; // degrade com vazio
          }
        }
      }

      const item: UserQuestionnaire = {
        questionnaireId,
        responseId: docSnap.id,
        createdAt: createdAtISO,
        nonSensitiveResponses,
        sensitiveResponses,
      };
      return item;
    })
  );

  // ordena do mais recente para o mais antigo (como no servidor)
  results.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return results;
}
