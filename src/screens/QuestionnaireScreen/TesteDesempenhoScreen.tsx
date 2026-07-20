import React, { useEffect, useRef, useState, useCallback } from "react";
import { View, ScrollView } from "react-native";
import {
  Text, Card, Button, Appbar, ActivityIndicator, Snackbar,
  Switch, SegmentedButtons,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { firestore, auth } from "../../../firebaseConfig";
import {
  doc, getDoc, addDoc, collection, serverTimestamp, setDoc,
  getDocs, query, where, getCountFromServer, Query,
  orderBy, limit as qlimit,
} from "firebase/firestore";

import API from "../../services/api";
import { encryptDataWithCryptoJS, decryptDataWithCryptoJS } from "../../utils/crypto";
import {
  submitSensitiveMobile,
  getResponsesByUserMobile
} from "../../services/ccApiMobile";


const ECONOMY_MODE = true;
const FULL_SCAN_THRESHOLD = 500;
const MAX_IMMEDIATE_RETRIES = 2;
const YIELD_EVERY = 50;

const SCENARIO_SIZES = [100, 1000, 10000] as const;
function scenarioRunKey(hasBackend: boolean, kind: "write" | "read", size: number) {
  const mode = hasBackend ? "backend" : "local";
  return `${mode}__${kind}__N${size}`;
}

const ACTIVE_RUN_KEY = "perfTest.activeRunId";
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const yieldToUI = async () => new Promise(r => setTimeout(r, 0));

/* =========================
   Questionário fixo
========================= */
const Q = {
  id: "TEST-QST-SINT-001",
  name: "Sintomas (fixo para desempenho)",
  fields: [
    { variableName: "ansiedade",  type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "apetite",    type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "bemestar",   type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "cansaco",    type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "depressao",  type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "dor",        type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "faltadear",  type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "nauseas",    type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "sonolencia", type: "number", min: 0, max: 10, sensitive: true },
    { variableName: "obsCuidador", type: "text",  sensitive: false },
    { variableName: "medicamento", type: "text",  sensitive: false },
  ]
} as const;

const utf8Bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const b64Bytes  = (b64: string) => Math.floor((b64.length * 3) / 4);
const uuid      = () => (global as any).crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const rand5     = () => Math.random().toString(36).slice(2, 7);


const hrNow = (): number => {
  const p = (global as any)?.performance;
  if (p && typeof p.now === "function") return p.now();
  const npn = (global as any)?.nativePerformanceNow;
  if (typeof npn === "function") return npn();
  return Date.now();
};

function longText(minLen = 120): string {
  const base =
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit. " +
    "Praesent sed dictum arcu. Integer facilisis, augue sed tempus gravida, " +
    "nulla nunc luctus odio, vitae lacinia nisl metus vel sapien. ";
  let out = "";
  while (out.length < minLen) out += base + Math.random().toString(36).slice(2) + " ";
  return out.trim();
}
function genRandomAnswers() {
  const ans: Record<string, any> = {};
  for (const f of Q.fields) {
    switch (f.type) {
      case "number": {
        const mx = (f as any).max ?? 10, mn = (f as any).min ?? 0;
        ans[f.variableName] = Math.floor(Math.random() * (mx - mn + 1)) + mn;
        break;
      }
      case "text": {
        ans[f.variableName] = longText(140);
        break;
      }
      default: ans[f.variableName] = null;
    }
  }
  return ans;
}
function percentile(arr: number[], p: number) {
  if (arr.length === 0) return null;
  const a = [...arr].sort((x,y)=>x-y);
  const idx = Math.floor((p/100) * (a.length - 1));
  return a[idx];
}


let _cachedRouting: boolean | null = null;
let _cachedApiUrl: string | null = null;

async function fetchHasBackendCached(): Promise<boolean> {
  if (_cachedRouting !== null) return _cachedRouting;
  const res = await API.get("/config/routing"); // já com Bearer via interceptor
  _cachedRouting = Boolean(res.data?.useBackendRouting ?? res.data?.hasBackend);
  return _cachedRouting;
}
async function fetchBackendUrlCached(): Promise<string> {
  if (_cachedApiUrl) return _cachedApiUrl;
  const snap = await getDoc(doc(firestore, "config", "API_URL"));
  if (!snap.exists()) throw new Error("config/API_URL não encontrado");
  const url = (snap.data() as any).url as string | undefined;
  if (!url) throw new Error("Campo url ausente em config/API_URL");
  _cachedApiUrl = url.endsWith("/api") ? url : `${url}/api`;
  return _cachedApiUrl;
}


async function getChainCount(userId: string, questionnaireId: string): Promise<number> {
  const assets = await getResponsesByUserMobile(userId, questionnaireId);
  return Array.isArray(assets) ? assets.length : 0;
}
async function verifyByTimestamp(userId: string, questionnaireId: string, tsISO: string, tries = 5, delayMs = 500) {
  for (let i = 0; i < tries; i++) {
    const assets = await getResponsesByUserMobile(userId, questionnaireId);
    const ok = (assets || []).some(a => a.timestamp === tsISO);
    if (ok) return;
    await sleep(delayMs * Math.pow(2, i));
  }
  throw new Error("Blockchain não confirmou (timestamp não encontrado)");
}
async function verifyByCountIncrease(userId: string, questionnaireId: string, beforeCount: number, tries = 5, delayMs = 500) {
  for (let i = 0; i < tries; i++) {
    const after = await getChainCount(userId, questionnaireId);
    if (after > beforeCount) return;
    await sleep(delayMs * Math.pow(2, i));
  }
  throw new Error("Blockchain não confirmou (contagem não aumentou)");
}
async function submitSensitiveWithRetry(secretName: string, payload: {
  userId: string; questionnaireId: string; encryptedData: string; timestamp: string;
}) {
  let lastErr: any = null;
  for (let i = 0; i <= MAX_IMMEDIATE_RETRIES; i++) {
    try {
      if (i > 0) await sleep(500 * Math.pow(2, i - 1));
      return await submitSensitiveMobile(secretName, payload);
    } catch (e: any) { lastErr = e; }
  }
  throw lastErr;
}
async function postResponsesWithRetry(body: any) {
  let lastErr: any = null;
  for (let i = 0; i <= MAX_IMMEDIATE_RETRIES; i++) {
    try {
      if (i > 0) await sleep(500 * Math.pow(2, i - 1));
      return await API.post("/responses", body);
    } catch (e: any) { lastErr = e; }
  }
  throw lastErr;
}

async function countDocs(qry: Query) {
  const agg = await getCountFromServer(qry);
  return Number(agg.data().count || 0);
}
async function getMaxIdx(runId: string): Promise<number> {
  const qLast = query(
    collection(firestore, "runs", runId, "samples"),
    orderBy("idx", "desc"),
    qlimit(1)
  );
  const snap = await getDocs(qLast);
  if (snap.empty) return -1;
  const d = snap.docs[0].data() as any;
  const idx = typeof d?.idx === "number" ? d.idx : -1;
  return idx;
}
async function countSamplesBySuccess(runId: string): Promise<{ ok: number; errors: number }> {
  const qOk  = query(collection(firestore, "runs", runId, "samples"), where("success","==", true));
  const qErr = query(collection(firestore, "runs", runId, "samples"), where("success","==", false));
  const [aggOk, aggErr] = await Promise.all([getCountFromServer(qOk), getCountFromServer(qErr)]);
  return { ok: Number(aggOk.data().count || 0), errors: Number(aggErr.data().count || 0) };
}

type PlanStatus = "reserved" | "done" | "pending";

async function reserveScenarioRun(runKey: string, force: boolean) {
  const ref = doc(firestore, "planRuns_local", runKey);
  const snap = await getDoc(ref);
  if (snap.exists() && !force) {
    const st = (snap.data() as any)?.status as PlanStatus | undefined;
    if (st === "done") throw new Error("Cenário já executado (planRuns_local). Ative 'Forçar repetição' para rodar novamente.");
  }
  await setDoc(ref, {
    status: "reserved",
    reservedAt: serverTimestamp(),
    by: auth.currentUser?.uid ?? "-",
    activeRunId: null,
    iterations: null,
  }, { merge: true });
}
async function attachPlanRun(runKey: string, runId: string, iterations: number) {
  const ref = doc(firestore, "planRuns_local", runKey);
  await setDoc(ref, { activeRunId: runId, iterations }, { merge: true });
}
async function markScenarioDone(runKey: string) {
  const ref = doc(firestore, "planRuns_local", runKey);
  await setDoc(ref, { status: "done", finishedAt: serverTimestamp(), activeRunId: null }, { merge: true });
}


type MatrixItem = {
  status: PlanStatus;
  progress?: string;
};

export default function PerformanceTestScreenStandalone({ navigation }: { navigation: any }) {
  const isMounted = useRef(true);
  useEffect(() => () => { isMounted.current = false; }, []);


  const [loadingCfg, setLoadingCfg] = useState(true);
  const [hasBackend, setHasBackend] = useState<boolean | null>(null);
  const [endpointLabel, setEndpointLabel] = useState<string>("");
  const [cfgError, setCfgError] = useState<string | null>(null);

  const [scenarioSize, setScenarioSize] = useState<number>(SCENARIO_SIZES[0]);
  const [forceRepeat, setForceRepeat] = useState(false);
  const [matrix, setMatrix] = useState<Record<string, MatrixItem>>({});

  const [runningWrite, setRunningWrite] = useState(false);
  const [okWrite, setOkWrite] = useState(0);
  const [errWrite, setErrWrite] = useState(0);
  const [lastCryptoMs, setLastCryptoMs] = useState<number | null>(null);
  const [lastAckMs, setLastAckMs] = useState<number | null>(null);

  const [runningRead, setRunningRead] = useState(false);
  const [okRead, setOkRead] = useState(0);
  const [errRead, setErrRead] = useState(0);
  const [lastFetchMs, setLastFetchMs] = useState<number | null>(null);
  const [lastDecryptMs, setLastDecryptMs] = useState<number | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    if (!isMounted.current) return;
    setLoadingCfg(true); setCfgError(null);
    try {
      const hb = await fetchHasBackendCached();
      if (!isMounted.current) return;
      setHasBackend(hb);

      if (hb) {
        const base = await fetchBackendUrlCached();
        if (!isMounted.current) return;
        setEndpointLabel(`${base.replace(/\/+$/,"")}/responses`);
      } else {
        setEndpointLabel("Firestore + Fabric");
      }
    } catch (e: any) {
      if (!isMounted.current) return;
      setCfgError(e?.message || String(e));
      setHasBackend(false);
      setEndpointLabel("Firestore + Fabric");
    } finally {
      if (isMounted.current) setLoadingCfg(false);
    }
  }, []);
  useEffect(() => { loadConfig(); }, [loadConfig]);

  const loadPlanMatrix = useCallback(async () => {
    if (hasBackend === null) return;
    const entries: [string, MatrixItem][] = [];

    for (const kind of ["write","read"] as const) {
      for (const size of SCENARIO_SIZES) {
        const key = scenarioRunKey(hasBackend, kind, size);
        try {
          const snap = await getDoc(doc(firestore, "planRuns_local", key));
          if (!snap.exists()) {
            entries.push([key, { status: "pending" }]);
            continue;
          }
          const d = snap.data() as any;
          const st = (d?.status as PlanStatus) ?? "pending";

          if (st === "reserved" && d?.activeRunId && d?.iterations) {
            const maxIdx = await getMaxIdx(d.activeRunId);
            const doneSoFar = Math.max(0, maxIdx + 1);
            entries.push([key, { status: "reserved", progress: `${doneSoFar}/${d.iterations}` }]);
          } else {
            entries.push([key, { status: st }]);
          }
        } catch {
          entries.push([key, { status: "pending" }]);
        }
      }
    }
    if (isMounted.current) setMatrix(Object.fromEntries(entries));
  }, [hasBackend]);
  useEffect(() => { loadPlanMatrix(); }, [loadPlanMatrix]);

  useEffect(() => {
    (async () => {
      const active = await AsyncStorage.getItem(ACTIVE_RUN_KEY);      
      if (!active) return;
      console.log('active', active);
      const snap = await getDoc(doc(firestore, "runs", active));
      console.log('snap');
      
      if (!snap.exists()) { await AsyncStorage.removeItem(ACTIVE_RUN_KEY); return; }
      const d = snap.data() as any;
      if (d?.status !== "running") { await AsyncStorage.removeItem(ACTIVE_RUN_KEY); return; }
      setToast(`Retomando execução ${active}…`);
      if (d?.kind === "write") {
        console.log('opa');
        
        await continueWriteRun(active, d);
      } else if (d?.kind === "read") {
        console.log('read', active, d);
        
        await continueReadRun(active, d);
      }
    })();
  }, []);

  async function runTest() {
    if (hasBackend === null) { setToast("Config não carregada."); return; }

    const runKey = scenarioRunKey(hasBackend, "write", scenarioSize);
    try {
      await reserveScenarioRun(runKey, forceRepeat);
    } catch (e: any) { setToast(e?.message || String(e)); return; }

    const ITERATIONS_WRITE = scenarioSize;

    setRunningWrite(true);
    setOkWrite(0); setErrWrite(0); setLastAckMs(null); setLastCryptoMs(null);

    const runId = uuid();
    const runRef = await addDoc(collection(firestore, "runs"), {
      runId, kind: "write",
      questionnaireFixedId: Q.id, questionnaireName: Q.name,
      hasBackend, endpoint: endpointLabel,
      iterations: ITERATIONS_WRITE,
      scenario: { size: scenarioSize, runKey },
      status: "running",
      nextIndex: 0, ok: 0, errors: 0,
      startedAt: serverTimestamp(),
    });
    await AsyncStorage.setItem(ACTIVE_RUN_KEY, runId);
    await attachPlanRun(runKey, (runRef as any).id ?? runId, ITERATIONS_WRITE);

    await runWriteLoop(runRef, (runRef as any).id ?? runId, ITERATIONS_WRITE, runKey);

    setRunningWrite(false);
  }

  async function runReadTest() {
    if (hasBackend === null) { setToast("Config não carregada."); return; }

    const runKey = scenarioRunKey(hasBackend, "read", scenarioSize);
    try {
      await reserveScenarioRun(runKey, forceRepeat);
    } catch (e: any) { setToast(e?.message || String(e)); return; }

    const ITERATIONS_READ = scenarioSize;

    setRunningRead(true);
    setOkRead(0); setErrRead(0); setLastFetchMs(null); setLastDecryptMs(null);

    const runId = uuid();
    const runRef = await addDoc(collection(firestore, "runs"), {
      runId, kind: "read",
      hasBackend, endpoint: hasBackend ? "/users/:id/questionnaires/one" : "Firestore + Fabric",
      iterations: ITERATIONS_READ,
      scenario: { size: scenarioSize, runKey },
      economyMode: ECONOMY_MODE,
      fullScanThreshold: FULL_SCAN_THRESHOLD,
      status: "running",
      nextIndex: 0, ok: 0, errors: 0,
      startedAt: serverTimestamp(),
    });
    await AsyncStorage.setItem(ACTIVE_RUN_KEY, runId);
    await attachPlanRun(runKey, (runRef as any).id ?? runId, ITERATIONS_READ);

    await runReadLoop(runRef, (runRef as any).id ?? runId, ITERATIONS_READ, runKey);

    setRunningRead(false);
  }


  async function fetchOneBackendLatestMeasure(
    userId: string
  ): Promise<{ fetchMs: number; decryptMs: number; sensCount: number }> {
    const t0 = hrNow();
    const res = await API.get(`/users/${userId}/questionnaires/one`, {
      headers: { "Cache-Control": "no-store", "ngrok-skip-browser-warning": "true" },
    });
    const t1 = hrNow();
    const fetchMs = t1 - t0;
    
    const sensitive: Array<{ encryptedPayload: string; timestamp: string }> =
      Array.isArray(res.data?.sensitiveResponses) ? res.data.sensitiveResponses : [];

    let decryptMs = 0;
    if (sensitive.length > 0) {
      const d0 = hrNow();
      for (const it of sensitive) {
        try { decryptDataWithCryptoJS(it.encryptedPayload, userId); } catch {}
      }
      const d1 = hrNow();
      decryptMs = d1 - d0;
    }
    return { fetchMs, decryptMs, sensCount: sensitive.length };
  }


  async function fetchOneLocalLatestMeasure(
  userId: string
): Promise<{ fetchMs: number; decryptMs: number; sensCount: number }> {
  const t0 = hrNow();

  const col = collection(firestore, "responses");
  let snap: any;

  try {
    snap = await getDocs(query(col, orderBy("createdAt", "desc"), qlimit(1)));
  } catch {
    snap = await getDocs(query(col, qlimit(1)));
  }


  if (snap.empty || (snap.docs[0]?.data()?.userId !== userId)) {
    snap = await getDocs(query(col, where("userId", "==", userId), qlimit(1)));
    if (snap.empty) throw new Error("Sem questionários para ler");
  }

  const doc0 = snap.docs[0];
  const data: any = doc0.data();

  let assets: Array<{ encryptedPayload: string; timestamp: string }> = [];
    if (data?.onChain) {
      const qid = String(data?.questionnaireId ?? doc0.id);
      try {
        const res = await getResponsesByUserMobile(userId, qid);
        assets = (Array.isArray(res) ? res : [])
          .map((a: any) => ({
            encryptedPayload: String(a?.encryptedPayload ?? a?.payload ?? ""),
            timestamp: String(a?.timestamp ?? a?.ts ?? ""),
          }))
          .filter(it => it.encryptedPayload.length > 0);
      } catch {
        assets = [];
      }
    }

    const t1 = hrNow();
    const fetchMs = t1 - t0;

  
    let decryptMs = 0;
    if (assets.length > 0) {
      const d0 = hrNow();
      for (const a of assets) {
        try { decryptDataWithCryptoJS(a.encryptedPayload, userId); } catch {}
      }
      const d1 = hrNow();
      decryptMs = d1 - d0;
    }

    return { fetchMs, decryptMs, sensCount: assets.length };
  }


  async function runWriteLoop(runRef: any, runId: string, ITERATIONS_WRITE: number, runKey: string, startIndex = 0, seedOk = 0, seedErr = 0) {
    let okCount = seedOk, errCount = seedErr;
    const ackSamples: number[] = [];
    const cryptoSamples: number[] = [];
    const sampleErrors: { i: number; responseId: string; message: string }[] = [];

    for (let i = startIndex; i < ITERATIONS_WRITE; i++) {
      const correlationId = uuid();
      const responseId = `${Q.id}_${Date.now()}_${rand5()}`;

      const answers = genRandomAnswers();
      const sens: Array<{ fieldTag: string; value: any }> = [];
      const nonSens: Record<string, any> = {};
      for (const f of Q.fields) {
        const v = answers[f.variableName];
        if (f.sensitive) sens.push({ fieldTag: f.variableName, value: v });
        else nonSens[f.variableName] = v;
      }
      const sensitiveRatio = sens.length / Q.fields.length;

      const t0 = hrNow();
      const encryptedSensitive = encryptDataWithCryptoJS(sens, auth.currentUser!.uid);
      const t1 = hrNow();
      const cryptoMs = t1 - t0;
      setLastCryptoMs(cryptoMs);

      const clearBytes  = utf8Bytes(JSON.stringify(sens));
      const cipherBytes = b64Bytes(String(encryptedSensitive));

      try {
        const reqT0 = hrNow();

        if (hasBackend) {
          const beforeCount = await getChainCount(auth.currentUser!.uid, responseId);
          await postResponsesWithRetry({
            questionnaireId: responseId,
            userId: auth.currentUser!.uid,
            encryptedSensitive,
            nonSensitiveResponses: nonSens,
            meta: { clearBytes, cipherBytes, sensitiveRatio }
          });
          const ackMs = hrNow() - reqT0;
          setLastAckMs(ackMs);
          await verifyByCountIncrease(auth.currentUser!.uid, responseId, beforeCount);

          ackSamples.push(ackMs); cryptoSamples.push(cryptoMs);
          okCount++; setOkWrite(v => v + 1);

          await addDoc(collection(firestore, "runs", runId, "samples"), {
            idx: i, kind: "write", success: true,
            correlationId, responseId,
            mode: "backend", endpoint: endpointLabel,
            clearBytes, cipherBytes, sensitiveRatio,
            cryptoMs, ackMs,
            createdAt: serverTimestamp()
          });
        } else {
          await setDoc(doc(firestore, "responses", responseId), {
            questionnaireId: responseId, userId: auth.currentUser!.uid,
            responses: nonSens, createdAt: new Date(),
            onChain: false, chainRefs: [],
          }, { merge: true });

          const tsISO = new Date().toISOString();
          const secretName = `${auth.currentUser!.uid}_${responseId}_sensitive`;

          await submitSensitiveWithRetry(secretName, {
            userId: auth.currentUser!.uid, questionnaireId: responseId,
            encryptedData: encryptedSensitive, timestamp: tsISO,
          });

          const ackMs = hrNow() - reqT0;
          setLastAckMs(ackMs);
          await verifyByTimestamp(auth.currentUser!.uid, responseId, tsISO);

          await setDoc(doc(firestore, "responses", responseId), {
            onChain: true,
            chainRefs: [{ secretName, txId: "-", timestamp: tsISO }],
          }, { merge: true });

          ackSamples.push(ackMs); cryptoSamples.push(cryptoMs);
          okCount++; setOkWrite(v => v + 1);

          await addDoc(collection(firestore, "runs", runId, "samples"), {
            idx: i, kind: "write", success: true,
            correlationId, responseId,
            mode: "direct", endpoint: "Firestore + Fabric",
            clearBytes, cipherBytes, sensitiveRatio,
            cryptoMs, ackMs,
            createdAt: serverTimestamp()
          });
        }
      } catch (e: any) {
        errCount++; setErrWrite(v => v + 1);
        const msg = String(e?.message || e);
        sampleErrors.push({ i, responseId: responseId ?? `i${i}`, message: msg });

        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: i, kind: "write", success: false,
          correlationId, responseId,
          mode: hasBackend ? "backend" : "direct",
          endpoint: hasBackend ? endpointLabel : "Firestore + Fabric",
          error: msg,
          createdAt: serverTimestamp()
        });
      }

      if ((i % YIELD_EVERY) === 0 || i === ITERATIONS_WRITE - 1) {
        await setDoc(runRef, {
          nextIndex: i + 1,
          ok: okCount,
          errors: errCount,
          lastBeatAt: serverTimestamp(),
        }, { merge: true });
        await yieldToUI();

        const runDoc = await getDoc(runRef);
        const planKey = runDoc.data()?.scenario?.runKey;
        if (planKey) {
          const iterationsPlanned = Number(runDoc.data()?.iterations ?? ITERATIONS_WRITE);
          const maxIdx = await getMaxIdx(runId);
          const doneSoFar = Math.max(0, maxIdx + 1);
          setMatrix(m => ({
            ...m,
            [planKey]: { status: "reserved", progress: `${doneSoFar}/${iterationsPlanned}` }
          }));
        }
      }
    }

    const avgAck = ackSamples.length ? ackSamples.reduce((a,b)=>a+b,0)/ackSamples.length : 0;
    const avgCrypto = cryptoSamples.length ? cryptoSamples.reduce((a,b)=>a+b,0)/cryptoSamples.length : 0;
    const p50Ack = percentile(ackSamples, 50) ?? 0;
    const p95Ack = percentile(ackSamples, 95) ?? 0;
    const p99Ack = percentile(ackSamples, 99) ?? 0;
    const p50Crypto = percentile(cryptoSamples, 50) ?? 0;
    const p95Crypto = percentile(cryptoSamples, 95) ?? 0;
    const p99Crypto = percentile(cryptoSamples, 99) ?? 0;

    const metaSnap = await getDoc(runRef);
    const meta = metaSnap.data() as any;
    const iterationsPlanned = Number(meta?.iterations ?? 0);
    const maxIdx = await getMaxIdx(runId);
    const totalStepsDone = Math.max(0, maxIdx + 1);
    const { ok: okBySamples, errors: errBySamples } = await countSamplesBySuccess(runId);
    const completed = totalStepsDone >= iterationsPlanned;

    await setDoc(runRef, {
      finishedAt: serverTimestamp(),
      ok: okBySamples,
      errors: errBySamples,
      stats: {
        ack: {
          avgMs: avgAck, p50Ms: p50Ack, p95Ms: p95Ack, p99Ms: p99Ack,
          minMs: ackSamples.length ? Math.min(...ackSamples) : 0,
          maxMs: ackSamples.length ? Math.max(...ackSamples) : 0,
          n: ackSamples.length
        },
        crypto: {
          avgMs: avgCrypto, p50Ms: p50Crypto, p95Ms: p95Crypto, p99Ms: p99Crypto,
          minMs: cryptoSamples.length ? Math.min(...cryptoSamples) : 0,
          maxMs: cryptoSamples.length ? Math.max(...cryptoSamples) : 0,
          n: cryptoSamples.length
        }
      },
      sampleErrors: sampleErrors.slice(0, 20),
      status: completed ? "done" : "running",
    }, { merge: true });

    if (completed) {
      await AsyncStorage.removeItem(ACTIVE_RUN_KEY);
      await markScenarioDone(runKey);
      setMatrix(m => ({ ...m, [runKey]: { status: "done" } }));
      setToast(`Envio (N=${iterationsPlanned}): ${okBySamples} OK / ${errBySamples} erros`);
    } else {
      setToast("Envio não completou — pode retomar depois.");
    }
  }

  // ========================= LEITURA =========================
  async function runReadLoop(
    runRef: any, runId: string, ITERATIONS: number, runKey: string,
    startIndex = 0, seedOk = 0, seedErr = 0
  ) {
    let okCount = seedOk, errCount = seedErr;

    // resolve modo uma vez
    const useBackend = typeof hasBackend === 'boolean' ? hasBackend : await fetchHasBackendCached();
    const uid = auth.currentUser!.uid;

    // amostra base
    let baseFetchMs: number | null = null;
    let baseDecryptMs: number | null = null;

    if (startIndex === 0) {
      try {
        const { fetchMs, decryptMs, sensCount } = useBackend
          ? await fetchOneBackendLatestMeasure(uid)
          : await fetchOneLocalLatestMeasure(uid);

        baseFetchMs = fetchMs;
        baseDecryptMs = decryptMs;

        okCount++; setOkRead(ok => ok + 1);

        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: 0, kind: "read", success: true, isReal: true,
          mode: useBackend ? "backend" : "local",
          endpoint: useBackend ? "/users/:id/questionnaires/one" :
                   (ECONOMY_MODE ? "Firestore (countOrOne)" : "Firestore + Fabric"),
          fetchMs, decryptMs, sensCount,
          createdAt: serverTimestamp()
        });
      } catch (e: any) {
        errCount++; setErrRead(er => er + 1);
        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: 0, kind: "read", success: false, isReal: true,
          mode: useBackend ? "backend" : "local",
          endpoint: useBackend ? "/users/:id/questionnaires/one" :
                   (ECONOMY_MODE ? "Firestore (countOrOne)" : "Firestore + Fabric"),
          error: String(e?.message || e),
          createdAt: serverTimestamp()
        });
      }

      await setDoc(runRef, { baseFetchMs, baseDecryptMs }, { merge: true });
      await setDoc(runRef, {
        nextIndex: 1, ok: okCount, errors: errCount, lastBeatAt: serverTimestamp(),
      }, { merge: true });
    } else {
      const d = (await getDoc(runRef)).data() as any;
      baseFetchMs = d?.baseFetchMs ?? null;
      baseDecryptMs = d?.baseDecryptMs ?? null;
    }

   
    const fetchSamples: number[]   = baseFetchMs   != null ? [baseFetchMs]   : [];
    const decryptSamples: number[] = baseDecryptMs != null ? [baseDecryptMs] : [];

    for (let i = Math.max(1, startIndex); i < ITERATIONS; i++) {
      try {
        const { fetchMs, decryptMs, sensCount } = useBackend
          ? await fetchOneBackendLatestMeasure(uid)
          : await fetchOneLocalLatestMeasure(uid);

          fetchSamples.push(fetchMs);
          decryptSamples.push(decryptMs);

        okCount++; setOkRead(ok => ok + 1);
        setLastFetchMs(fetchMs);
        setLastDecryptMs(decryptMs);

        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: i, kind: "read", success: true, isReal: true,
          mode: useBackend ? "backend" : "local",
          endpoint: useBackend ? "/users/:id/questionnaires/one" :
                   (ECONOMY_MODE ? "Firestore (countOrOne)" : "Firestore + Fabric"),
          fetchMs, decryptMs, sensCount,
          createdAt: serverTimestamp()
        });
      } catch (e: any) {
        errCount++; setErrRead(er => er + 1);
        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: i, kind: "read", success: false, isReal: true,
          mode: useBackend ? "backend" : "local",
          endpoint: useBackend ? "/users/:id/questionnaires/one" :
                   (ECONOMY_MODE ? "Firestore (countOrOne)" : "Firestore + Fabric"),
          error: String(e?.message || e),
          createdAt: serverTimestamp()
        });
      }

      if ((i % YIELD_EVERY) === 0 || i === ITERATIONS - 1) {
        await setDoc(runRef, {
          nextIndex: i + 1,
          ok: okCount,
          errors: errCount,
          lastBeatAt: serverTimestamp(),
        }, { merge: true });

        const runDoc = await getDoc(runRef);
        const planKey = runDoc.data()?.scenario?.runKey;
        if (planKey) {
          const iterationsPlanned = Number(runDoc.data()?.iterations ?? ITERATIONS);
          const maxIdx = await getMaxIdx(runId);
          const doneSoFar = Math.max(0, maxIdx + 1);
          setMatrix(m => ({
            ...m,
            [planKey]: { status: "reserved", progress: `${doneSoFar}/${iterationsPlanned}` }
          }));
        }
        await yieldToUI();
      }
    }

    
    const statsFetch = {
      avgMs: fetchSamples.length ? fetchSamples.reduce((a,b)=>a+b,0)/fetchSamples.length : 0,
      p50Ms: percentile(fetchSamples, 50) ?? 0,
      p95Ms: percentile(fetchSamples, 95) ?? 0,
      p99Ms: percentile(fetchSamples, 99) ?? 0,
      minMs: fetchSamples.length ? Math.min(...fetchSamples) : 0,
      maxMs: fetchSamples.length ? Math.max(...fetchSamples) : 0,
      n: fetchSamples.length
    };
    const statsDecrypt = {
      avgMs: decryptSamples.length ? decryptSamples.reduce((a,b)=>a+b,0)/decryptSamples.length : 0,
      p50Ms: percentile(decryptSamples, 50) ?? 0,
      p95Ms: percentile(decryptSamples, 95) ?? 0,
      p99Ms: percentile(decryptSamples, 99) ?? 0,
      minMs: decryptSamples.length ? Math.min(...decryptSamples) : 0,
      maxMs: decryptSamples.length ? Math.max(...decryptSamples) : 0,
      n: decryptSamples.length
    };

    
    const metaSnap2 = await getDoc(runRef);
    const meta2 = metaSnap2.data() as any;
    const iterationsPlanned = Number(meta2?.iterations ?? 0);
    const maxIdx2 = await getMaxIdx(runId);
    const totalStepsDone2 = Math.max(0, maxIdx2 + 1);
    const { ok: okBySamples, errors: errBySamples } = await countSamplesBySuccess(runId);
    const completed = totalStepsDone2 >= iterationsPlanned;

    await setDoc(runRef, {
      finishedAt: serverTimestamp(),
      ok: okBySamples,
      errors: errBySamples,
      stats: { fetch: statsFetch, decrypt: statsDecrypt },
      statsBasis: "real-single-item",
      status: completed ? "done" : "running",
    }, { merge: true });

    if (completed) {
      await AsyncStorage.removeItem(ACTIVE_RUN_KEY);
      await markScenarioDone(runKey);
      setMatrix(m => ({ ...m, [runKey]: { status: "done" } }));
      setToast(`Leitura (N=${iterationsPlanned}): ${okBySamples} OK / ${errBySamples} erros`);
    } else {
      setToast("Leitura não completou — pode retomar depois.");
    }
  }


  async function continueWriteRun(runId: string, docData: any) {
    setRunningWrite(true);
    const runRef = doc(firestore, "runs", runId);

    const idxDoc = Number(docData?.nextIndex ?? 0);
    const idxBySamples = await getMaxIdx(runId);
    const startIndex = Math.max(idxDoc, idxBySamples + 1);

    await runWriteLoop(
      runRef,
      runId,
      Number(docData?.iterations ?? 0),
      docData?.scenario?.runKey ?? "",
      startIndex,
      Number(docData?.ok ?? 0),
      Number(docData?.errors ?? 0)
    );
    setRunningWrite(false);
  }

  async function continueReadRun(runId: string, docData: any) {
    setRunningRead(true);
    const runRef = doc(firestore, "runs", runId);

    const idxDoc = Number(docData?.nextIndex ?? 0);
    const idxBySamples = await getMaxIdx(runId);
    const startIndex = Math.max(idxDoc, idxBySamples + 1);

    await runReadLoop(
      runRef,
      runId,
      Number(docData?.iterations ?? 0),
      docData?.scenario?.runKey ?? "",
      startIndex,
      Number(docData?.ok ?? 0),
      Number(docData?.errors ?? 0)
    );
    setRunningRead(false);
  }


  async function syncProgress() {
    const active = await AsyncStorage.getItem(ACTIVE_RUN_KEY);
    console.log('-->', ACTIVE_RUN_KEY);
    
    if (!active) { setToast("Não há execução ativa."); return; }
    const runRef = doc(firestore, "runs", active);
    const snap = await getDoc(runRef);
    if (!snap.exists()) { setToast("Run não encontrada."); return; }
    const d = snap.data() as any;
    const iterationsPlanned = Number(d?.iterations ?? 0);

    const maxIdx = await getMaxIdx(active);
    const doneSoFar = Math.max(0, maxIdx + 1);
    const { ok, errors } = await countSamplesBySuccess(active);

    setToast(`Run ${active}: ${doneSoFar}/${iterationsPlanned} • ${ok} OK / ${errors} erros`);
  }

  async function syncFirestoreCount() {
    const qUser = query(collection(firestore, "responses"), where("userId", "==", auth.currentUser!.uid));
    const n = await countDocs(qUser);
    setToast(`Firestore (responses) para usuário: ${n} docs`);
  }
  async function syncBlockchainCount() {
    const assets = await getResponsesByUserMobile(auth.currentUser!.uid, undefined as any);
    const n = Array.isArray(assets) ? assets.length : 0;
    setToast(`Blockchain (assets) para usuário: ${n}`);
  }

  if (loadingCfg) {
    return (
      <View style={{ flex:1, justifyContent:"center", alignItems:"center" }}>
        <ActivityIndicator animating size="large" />
        <Text style={{ marginTop:8 }}>Carregando configuração…</Text>
      </View>
    );
  }

  const modeLabel = hasBackend ? "backend" : "local";

  return (
    <View style={{ flex:1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Teste de Desempenho" />
        <Appbar.Action icon="refresh" onPress={() => { _cachedRouting=null; _cachedApiUrl=null; loadConfig(); loadPlanMatrix(); }} />
        <Appbar.Action icon="sync" onPress={syncProgress} />
      </Appbar.Header>

      <ScrollView
        style={{ flex:1 }}
        contentContainerStyle={{ padding:16, rowGap:12, paddingBottom:32 }}
        keyboardShouldPersistTaps="handled"
        overScrollMode="always"
      >
        <Card style={{ padding:14 }}>
          <Text><Text style={{ fontWeight:"bold" }}>Modo:</Text> {modeLabel}</Text>
          <Text numberOfLines={1}><Text style={{ fontWeight:"bold" }}>Endpoint:</Text> {endpointLabel || "—"}</Text>
          <Text><Text style={{ fontWeight:"bold" }}>Economia:</Text> {ECONOMY_MODE ? "Ativa" : "Desativada"} • full-scan ≤ {FULL_SCAN_THRESHOLD}</Text>

          <View style={{ marginTop:10, gap:8, flexDirection:"column" }}>
            <Button mode="text" onPress={syncFirestoreCount}>Sincronizar Firestore (count)</Button>
            <Button mode="text" onPress={syncBlockchainCount}>Sincronizar Blockchain</Button>
          </View>

          {cfgError && <Text style={{ color:"#b00", marginTop:10 }}>⚠️ {cfgError}</Text>}
        </Card>

        <Card style={{ padding:14 }}>
          <Text style={{ fontWeight:"bold", marginBottom:8 }}>Cenário</Text>
          <Text style={{ marginBottom:6 }}>Tamanho (N):</Text>
          <SegmentedButtons
            value={String(scenarioSize)}
            onValueChange={v => setScenarioSize(Number(v))}
            buttons={SCENARIO_SIZES.map(n => ({ label: String(n), value: String(n) }))}
          />
          <View style={{ marginTop:12, flexDirection:"row", alignItems:"center", justifyContent:"space-between" }}>
            <Text>Forçar repetição (ignorar anti-dup)</Text>
            <Switch value={forceRepeat} onValueChange={setForceRepeat} />
          </View>
        </Card>

        <Card style={{ padding:14 }}>
          <Text style={{ fontWeight:"bold", marginBottom:8 }}>Plano de cenários ({modeLabel})</Text>
          {(["write","read"] as const).map(kind => (
            <View key={kind} style={{ marginBottom:8 }}>
              <Text style={{ marginBottom:4 }}>{kind === "write" ? "Envio" : "Leitura"}:</Text>
              <View style={{ flexDirection:"row", gap:8, flexWrap:"wrap" }}>
                {SCENARIO_SIZES.map(size => {
                  const key = scenarioRunKey(Boolean(hasBackend), kind, size);
                  const item = matrix[key] || { status: "pending" as PlanStatus };
                  const color =
                    item.status === "done" ? "#2e7d32" :
                    item.status === "reserved" ? "#f9a825" : "#777";
                  const suffix = item.status === "reserved" && item.progress ? ` • ${item.progress}` : "";
                  return (
                    <View key={key} style={{ paddingHorizontal:10, paddingVertical:6, borderRadius:10, backgroundColor:"#f3f3f3", marginBottom:6 }}>
                      <Text style={{ color }}>{size} • {item.status}{suffix}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </Card>

        <View style={{ flexDirection:"column", gap:12 }}>
          <Button
            mode="contained"
            onPress={runTest}
            disabled={(hasBackend === null) || runningWrite || (hasBackend === true && !endpointLabel)}
            loading={runningWrite}
          >
            Iniciar teste de ENVIO (N={scenarioSize})
          </Button>

          <Button
            mode="outlined"
            onPress={runReadTest}
            disabled={(hasBackend === null) || runningRead}
            loading={runningRead}
          >
            Iniciar teste de LEITURA (N={scenarioSize})
          </Button>
        </View>

        {(lastCryptoMs !== null || lastAckMs !== null) && (
          <Card style={{ padding:14 }}>
            <Text style={{ fontWeight:"bold", marginBottom:6 }}>Última amostra de ENVIO</Text>
            {lastCryptoMs !== null && <Text>Criptografia (device): {lastCryptoMs.toFixed(2)} ms</Text>}
            {lastAckMs !== null && <Text>ACK (request): {lastAckMs.toFixed(2)} ms</Text>}
            <Text style={{ marginTop:6 }}>
              Progresso: <Text style={{ fontWeight:"bold" }}>{okWrite} OK</Text> / <Text style={{ color:"#b00" }}>{errWrite} erros</Text>
            </Text>
          </Card>
        )}

        {(lastFetchMs !== null || lastDecryptMs !== null) && (
          <Card style={{ padding:14, marginBottom:8 }}>
            <Text style={{ fontWeight:"bold", marginBottom:6 }}>Última amostra de LEITURA</Text>
            {lastFetchMs !== null && <Text>Fetch total: {lastFetchMs.toFixed(2)} ms</Text>}
            {lastDecryptMs !== null && <Text>Decrypt (device): {lastDecryptMs.toFixed(2)} ms</Text>}
            <Text style={{ marginTop:6 }}>
              Progresso: <Text style={{ fontWeight:"bold" }}>{okRead} OK</Text> / <Text style={{ color:"#b00" }}>{errRead} erros</Text>
            </Text>
          </Card>
        )}
      </ScrollView>

      <Snackbar visible={!!toast} onDismiss={() => setToast(null)} duration={3500}>
        {toast}
      </Snackbar>
    </View>
  );
}
