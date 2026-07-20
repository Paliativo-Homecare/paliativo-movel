// src/services/mandatoryQuestionnaires.ts
import { firestore } from "../../firebaseConfig";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  serverTimestamp,
  arrayUnion,
} from "firebase/firestore";

export type MandatoryResponseStatus = "draft" | "completed";

export type MandatoryResponseDoc = {
  formId: string;
  userId: string;
  responses: Record<string, any>;
  status: MandatoryResponseStatus;
  updatedAt?: any;
  completedAt?: any;
  onChain?: boolean;
  chainRefs?: Array<{ secretName: string; txId: string; timestamp: string }>;
  chainError?: string;
};

export type MandatoryQuestionnaireItem = {
  formId: string;
  quizName: string;
  status: "not_started" | "draft" | "completed";
  draftAnswers?: Record<string, any>;
  updatedAt?: any;
};

export const mandatoryDocId = (formId: string, userId: string) => `${formId}_${userId}`;

export async function fetchMandatoryForms(): Promise<any[]> {
  const q = query(
    collection(firestore, "forms"),
    where("formType", "==", "questionnaire"),
    where("mandatory", "==", true)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchMandatoryStatusMap(
  userId: string
): Promise<Record<string, MandatoryResponseDoc>> {
  const q = query(collection(firestore, "mandatoryResponses"), where("userId", "==", userId));
  const snap = await getDocs(q);
  const map: Record<string, MandatoryResponseDoc> = {};
  snap.forEach((d) => {
    const data = d.data() as MandatoryResponseDoc;
    map[data.formId] = data;
  });
  return map;
}

export async function fetchMandatoryDraft(
  formId: string,
  userId: string
): Promise<MandatoryResponseDoc | null> {
  const snap = await getDoc(doc(firestore, "mandatoryResponses", mandatoryDocId(formId, userId)));
  return snap.exists() ? (snap.data() as MandatoryResponseDoc) : null;
}

export async function saveMandatoryDraft(
  formId: string,
  userId: string,
  responses: Record<string, any>
) {
  await setDoc(
    doc(firestore, "mandatoryResponses", mandatoryDocId(formId, userId)),
    { formId, userId, responses, status: "draft", updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function completeMandatoryQuestionnaire(
  formId: string,
  userId: string,
  responses: Record<string, any>
) {
  await setDoc(
    doc(firestore, "mandatoryResponses", mandatoryDocId(formId, userId)),
    {
      formId,
      userId,
      responses,
      status: "completed",
      updatedAt: serverTimestamp(),
      completedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function appendMandatoryChainRef(
  formId: string,
  userId: string,
  onChain: boolean,
  chainRef?: { secretName: string; txId: string; timestamp: string },
  chainError?: string
) {
  await setDoc(
    doc(firestore, "mandatoryResponses", mandatoryDocId(formId, userId)),
    {
      onChain,
      ...(chainRef ? { chainRefs: arrayUnion(chainRef) } : {}),
      ...(chainError ? { chainError } : {}),
    },
    { merge: true }
  );
}

export function combineMandatoryStatus(
  forms: any[],
  statusMap: Record<string, MandatoryResponseDoc>
): MandatoryQuestionnaireItem[] {
  return forms.map((f) => {
    const rec = statusMap[f.id];
    return {
      formId: f.id,
      quizName: f.quizName || f.name || "Questionário",
      status: rec?.status ?? "not_started",
      draftAnswers: rec?.responses,
      updatedAt: rec?.updatedAt,
    };
  });
}
