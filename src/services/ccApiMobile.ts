// src/services/ccApiMobile.ts
import axios from "axios";

const CC_API_BASE_URL='http://10.0.2.2:980/api/invoke'
const CC_API_QUERY_URL='http://10.0.2.2:980/api/query/search'

/** ["secret"] => Base64 = WyJzZWNyZXQiXQ== (igual ao back) */
const COLLECTIONS_B64 = "WyJzZWNyZXQiXQ==";


export type SensitivePayload = {
  userId: string;
  questionnaireId: string;
  encryptedData: string;
  timestamp: string; // ISO
};

/**
 * SUBMIT: idêntico ao back — envia o asset sensível para a coleção "secret".
 * Retorna `secretName` (compat c/ servidor). Pode inspecionar `raw` se quiser.
 */
export async function submitSensitiveMobile(
  secretName: string,
  payload: SensitivePayload
): Promise<{ secretName: string; raw?: any }> {
  const base = CC_API_BASE_URL.replace(/\/+$/,"");
  const url  = `${base}/createAsset?@collections=${COLLECTIONS_B64}`;
    console.log('url', url);

  const body = {
    "~asset": [
      {
        "@assetType": "sensitiveResponse",
        questionnaireId: payload.questionnaireId,
        respondentId: payload.userId,
        encryptedPayload: payload.encryptedData,
        timestamp: payload.timestamp,
      },
    ],
  };

  try {
  const resp = await axios.post(url, body, {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/plain, */*",
    },
    timeout: 30000,
  });

  console.log("[OK]", resp.status, resp.config?.url);
  console.log("[DATA]", typeof resp.data === "string" ? resp.data.slice(0,200) : JSON.stringify(resp.data).slice(0,200));
    return { secretName, raw: resp?.data };
} catch (err: any) {
  // axios estrutura o erro assim:
  console.log("[AXIOS ERROR] message:", err?.message);
  console.log("[AXIOS ERROR] code:", err?.code);                // p.ex. ECONNABORTED
  console.log("[AXIOS ERROR] url:", err?.config?.url);
  console.log("[AXIOS ERROR] status:", err?.response?.status);  // se chegou a responder
  console.log("[AXIOS ERROR] data:", err?.response?.data);
  return err
}
  


}

/**
 * QUERY: idêntico ao back — POST em CC_API_QUERY_URL com o seletor
 * e flatten do `result`.
 */
export type SensitiveAsset = {
  "@assetType": string;
  questionnaireId: string;
  respondentId: string;
  encryptedPayload: string;
  timestamp: string;
};

export async function getResponsesByUserMobile(
  userId: string,
  questionnaireId?: string
): Promise<SensitiveAsset[]> {
  const url = CC_API_QUERY_URL.replace(/\/+$/,"");

  const selector: any = {
    "@assetType": "sensitiveResponse",
    respondentId: userId,
  };
  if (questionnaireId) selector.questionnaireId = questionnaireId;

  const body = { query: { selector }, collection: "secret", resolve: true };

  const resp = await axios.post(url, body, {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/plain, */*",
    },
    timeout: 30000,
  });

  const raw = (resp.data as any)?.result;
  return Array.isArray(raw) && raw.length > 0 && Array.isArray(raw[0])
    ? (raw.flat() as SensitiveAsset[])
    : (raw as SensitiveAsset[]);
}
