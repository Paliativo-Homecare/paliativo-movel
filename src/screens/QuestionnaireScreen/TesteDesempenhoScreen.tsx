// src/screens/PerformanceTestScreenStandalone.tsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import { View } from "react-native";
import { Text, Card, Button, Appbar, ActivityIndicator, Snackbar } from "react-native-paper";

import { firestore, auth } from "../../../firebaseConfig";
import { doc, getDoc, addDoc, collection, serverTimestamp, setDoc } from "firebase/firestore";
import API from "../../services/api";
import { encryptDataWithCryptoJS } from "../../utils/crypto";
import {submitSensitiveMobile} from '../../services/ccApiMobile'

// ===== Questionário fixo =====
const Q = {
  id: "QST-AVD-003-BLOCKCHAIN",
  name: "Avaliação de Desempenho (fixo)",
  fields: [
    { variableName: "Deambulacao",    type: "select",  options: ["Completa","Reduzida","Maior parte do tempo sentado ou deitado","Maior parte do tempo acamado","Totalmente acamado"], sensitive: false },
    { variableName: "Atividades",     type: "select",  options: ["Atividade normal","Atividade reduzida","Restrito a casa","Restrito a cama"], sensitive: false },
    { variableName: "Sintoma",        type: "text",    sensitive: true },
    { variableName: "Dor",            type: "number",  min: 0, max: 10, sensitive: true },
    { variableName: "Nauseas",        type: "boolean", sensitive: true },
    { variableName: "UltimaConsulta", type: "date",    sensitive: false },
    { variableName: "Apetite",        type: "select",  options: ["Normal","Reduzido","Ausente"], sensitive: true },
    { variableName: "Medicamentos",   type: "text",    sensitive: true },
    { variableName: "Sono",           type: "number",  min: 0, max: 24, sensitive: false },
    { variableName: "ObsCuidador",    type: "text",    sensitive: false },
  ]
} as const;

// ===== Utils =====
const utf8Bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const b64Bytes  = (b64: string) => Math.floor((b64.length * 3) / 4);
const uuid      = () => (global as any).crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const rand5     = () => Math.random().toString(36).slice(2, 7);
const pick      = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
function genRandomAnswers() {
  const ans: Record<string, any> = {};
  for (const f of Q.fields) {
    switch (f.type) {
      case "select":  ans[f.variableName] = pick(f.options as readonly string[]); break;
      case "text":    ans[f.variableName] = "txt_" + Math.random().toString(36).slice(2); break;
      case "number": {
        const mx = (f as any).max ?? 10, mn = (f as any).min ?? 0;
        ans[f.variableName] = Math.floor(Math.random() * (mx - mn + 1)) + mn;
        break;
      }
      case "boolean": ans[f.variableName] = Math.random() < 0.5; break;
      case "date":    ans[f.variableName] = new Date(Date.now() - Math.random()*30*86400000).toISOString().slice(0,10); break;
      default:        ans[f.variableName] = null;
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

// ===== Config fetchers =====
async function fetchHasBackend(): Promise<boolean> {
  const res = await API.get("/config/routing");
  return Boolean(res.data?.useBackendRouting ?? res.data?.hasBackend);
}
async function fetchBackendUrlOnce(): Promise<string> {
  const ref = doc(firestore, "config", "API_URL");
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("config/API_URL não encontrado no Firestore");
  const url = (snap.data() as any).url as string | undefined;
  if (!url) throw new Error("Campo url ausente em config/API_URL");
  return url.endsWith("/api") ? url : `${url}/api`;
}

// ===== Tela =====
export default function PerformanceTestScreenStandalone({ navigation }: { navigation: any }) {
  const isMounted = useRef(true);
  useEffect(() => { return () => { isMounted.current = false; }; }, []);

  // config/estado
  const [loadingCfg, setLoadingCfg] = useState(true);
  const [hasBackend, setHasBackend] = useState<boolean | null>(null);
  const [endpointLabel, setEndpointLabel] = useState<string>("");
  const [cfgError, setCfgError] = useState<string | null>(null);

  // execução
  const [running, setRunning] = useState(false);
  const [ok, setOk] = useState(0);
  const [err, setErr] = useState(0);
  const [lastCryptoMs, setLastCryptoMs] = useState<number | null>(null);
  const [lastAckMs, setLastAckMs] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const ITERATIONS = 5;

  // ⚠️ versão estável (sem deps) — não refira states aqui dentro ao log
  const loadConfig = useCallback(async () => {
    if (!isMounted.current) return;
    setLoadingCfg(true);
    setCfgError(null);
    try {
      const hb = await fetchHasBackend();
      if (!isMounted.current) return;
      setHasBackend(hb);

      if (hb) {
        const base = await fetchBackendUrlOnce();
        if (!isMounted.current) return;
        const label = `${base.replace(/\/+$/,"")}/responses`;
        setEndpointLabel(label);
        console.info("[PerfTest] Config carregada:", { hasBackend: hb, endpoint: label });
      } else {
        setEndpointLabel("Blockchain: HyperledgerFabric");
        console.info("[PerfTest] Config carregada:", { hasBackend: hb, endpoint: "Blockchain: HyperledgerFabric" });
      }
    } catch (e: any) {
      if (!isMounted.current) return;
      const msg = e?.message || String(e);
      console.error("[PerfTest] Erro ao carregar config:", msg);
      setCfgError(msg);
      setHasBackend(false);
      setEndpointLabel("Blockchain: HyperledgerFabric");
    } finally {
      if (isMounted.current) setLoadingCfg(false);
    }
  }, []); // <<<< sem dependências

  useEffect(() => { loadConfig(); }, [loadConfig]);

  async function runTest() {
    if (hasBackend === null) { setToast("Config não carregada."); return; }

    setRunning(true);
    setOk(0); setErr(0); setLastAckMs(null); setLastCryptoMs(null);

    const runId = uuid();
    const runRef = await addDoc(collection(firestore, "runs"), {
      runId,
      questionnaireFixedId: Q.id,
      questionnaireName: Q.name,
      hasBackend,
      endpoint: endpointLabel,
      iterations: ITERATIONS,
      startedAt: serverTimestamp(),
    });

    console.info("[PerfTest] Rodada iniciada:", { runId, hasBackend, endpoint: endpointLabel, iterations: ITERATIONS });

    let okCount = 0, errCount = 0;
    let sumAck = 0, sumCrypto = 0;
    const ackSamples: number[] = [];
    const cryptoSamples: number[] = [];
    const sampleErrors: { i: number; responseId: string; message: string }[] = [];


    const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
    if (hasBackend) console.debug("[PerfTest] Token presente?", Boolean(idToken));

    for (let i = 0; i < ITERATIONS; i++) {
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

      // criptografia no device
      const t0 = (global as any).performance?.now?.() ?? Date.now();
      const encryptedSensitive = encryptDataWithCryptoJS(sens, auth.currentUser!.uid);
      const t1 = (global as any).performance?.now?.() ?? Date.now();
      const cryptoMs = t1 - t0;
      setLastCryptoMs(cryptoMs);

      const clearBytes  = utf8Bytes(JSON.stringify(sens));
      const cipherBytes = b64Bytes(String(encryptedSensitive));

      console.debug("[PerfTest] Amostra", i+1, "/", ITERATIONS, {
        responseId, correlationId, clearBytes, cipherBytes,
        sensitiveRatio: Number(sensitiveRatio.toFixed(3)),
        cryptoMs: Number(cryptoMs.toFixed(2))
      });

      try {
        const reqT0 = Date.now();
        if (hasBackend) {
             console.log('=======================here=======================');
          await API.post(
            "/responses",
            {
              questionnaireId: responseId,
              userId: auth.currentUser!.uid,
              encryptedSensitive,
              nonSensitiveResponses: nonSens,
              meta: { clearBytes, cipherBytes, sensitiveRatio }
            },
            {
              headers: {
                "X-Correlation-Id": correlationId,
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
              }
            }
          );
        } else {
          await setDoc(
            doc(firestore, 'responses', responseId),
            {
              questionnaireId: responseId,
              userId: auth.currentUser!.uid,
              responses: nonSens,
              encryptedSensitive,
              createdAt: new Date(),
              onChain: false,
              chainRefs: [],
            },
            { merge: true },
          );

          // 2) envia sensível direto para a Fabric (invoke)
          const tsISO = new Date().toISOString();
          const secretName = `${auth.currentUser!.uid}_${responseId}_sensitive`;

          try {
            const { secretName: returned } = await submitSensitiveMobile(
              secretName,
              {
                userId: auth.currentUser!.uid,
                questionnaireId: responseId,
                encryptedData: encryptedSensitive,
                timestamp: tsISO,
              },
            );
            console.log('secretedName', secretName);
            

            // // 3) marca onChain=true e registra referência (compatível com seu back)
            await setDoc(
              doc(firestore, 'responses', responseId),
              {
                onChain: true,
                chainRefs: [
                  { secretName: returned, txId: '-', timestamp: tsISO },
                ],
              },
              { merge: true },
            );
          } catch (e: any) {
            console.error(
              '[Fabric] submitSensitiveMobile falhou:',
              e?.message || e,
            );
            // mantém registro da falha no próprio doc
            await setDoc(
              doc(firestore, 'responses', responseId),
              { onChain: false, chainError: String(e?.message || e) },
              { merge: true },
            );
            throw e; // repropaga pra UI (se quiser mostrar toast)
          }
        }
        const ackMs = Date.now() - reqT0;
        setLastAckMs(ackMs);

        sumAck += ackMs;
        sumCrypto += cryptoMs;
        ackSamples.push(ackMs);
        cryptoSamples.push(cryptoMs);
        okCount++;
        setOk(v => v + 1);

        // salva amostra OK
        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: i,
          success: true,
          correlationId,
          responseId,
          mode: hasBackend ? "backend" : "direct",
          endpoint: endpointLabel,
          clearBytes,
          cipherBytes,
          sensitiveRatio,
          cryptoMs,
          ackMs,
          createdAt: serverTimestamp()
        });

        console.info("[PerfTest] OK", { i, responseId, ackMs, cryptoMs });
      } catch (e: any) {
        errCount++;
        setErr(v => v + 1);
        const msg = String(e?.message || e);
        sampleErrors.push({ i, responseId, message: msg });

        // salva amostra ERROR
        await addDoc(collection(firestore, "runs", runId, "samples"), {
          idx: i,
          success: false,
          correlationId,
          responseId,
          mode: hasBackend ? "backend" : "direct",
          endpoint: endpointLabel,
          error: msg,
          createdAt: serverTimestamp()
        });

        console.error("[PerfTest] ERRO", { i, responseId, error: msg });
      }
    }

    // estatísticas
    const avgAck = okCount ? (sumAck / okCount) : null;
    const avgCrypto = okCount ? (sumCrypto / okCount) : null;
    const p50Ack = percentile(ackSamples, 50);
    const p95Ack = percentile(ackSamples, 95);
    const p99Ack = percentile(ackSamples, 99);
    const p50Crypto = percentile(cryptoSamples, 50);
    const p95Crypto = percentile(cryptoSamples, 95);
    const p99Crypto = percentile(cryptoSamples, 99);

    await setDoc(runRef, {
      finishedAt: serverTimestamp(),
      ok: okCount,
      errors: errCount,
      stats: {
        ack: {
          avgMs: avgAck,
          p50Ms: p50Ack, p95Ms: p95Ack, p99Ms: p99Ack,
          minMs: ackSamples.length ? Math.min(...ackSamples) : null,
          maxMs: ackSamples.length ? Math.max(...ackSamples) : null,
          n: ackSamples.length
        },
        crypto: {
          avgMs: avgCrypto,
          p50Ms: p50Crypto, p95Ms: p95Crypto, p99Ms: p99Crypto,
          minMs: cryptoSamples.length ? Math.min(...cryptoSamples) : null,
          maxMs: cryptoSamples.length ? Math.max(...cryptoSamples) : null,
          n: cryptoSamples.length
        }
      },
      sampleErrors: sampleErrors.slice(0, 20)
    }, { merge: true });

    console.info("[PerfTest] Rodada concluída:", {
      runId, ok: okCount, errors: errCount,
      avgAck, p95Ack, p99Ack, avgCrypto, p95Crypto, p99Crypto
    });

    setRunning(false);
    setToast(`Rodada concluída: ${okCount} OK / ${errCount} erros`);
  }

  if (loadingCfg) {
    return (
      <View style={{ flex:1, justifyContent:"center", alignItems:"center" }}>
        <ActivityIndicator animating size="large" />
        <Text style={{ marginTop:8 }}>Carregando hasBackend e URL…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex:1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Teste de Desempenho" />
        <Appbar.Action icon="refresh" onPress={loadConfig} />
      </Appbar.Header>

      <View style={{ padding:16, gap:12, flex:1 }}>
        <Card style={{ padding:14 }}>
          <Text><Text style={{ fontWeight:"bold" }}>Questionário:</Text> {Q.name} ({Q.id})</Text>
          <Text><Text style={{ fontWeight:"bold" }}>hasBackend:</Text> {String(hasBackend)}</Text>
          <Text numberOfLines={1}><Text style={{ fontWeight:"bold" }}>Endpoint:</Text> {endpointLabel || "—"}</Text>
          <Text><Text style={{ fontWeight:"bold" }}>Iterações:</Text> {ITERATIONS}</Text>
          {cfgError && <Text style={{ color:"#b00", marginTop:8 }}>⚠️ {cfgError}</Text>}
        </Card>

        <Button
          mode="contained"
          onPress={runTest}
          disabled={(hasBackend === null) || running || (hasBackend === true && !endpointLabel)}
          loading={running}
        >
          Iniciar teste
        </Button>

        {(lastCryptoMs !== null || lastAckMs !== null) && (
          <Card style={{ padding:14 }}>
            <Text style={{ fontWeight:"bold", marginBottom:6 }}>Última amostra</Text>
            {lastCryptoMs !== null && <Text>Criptografia (device): {lastCryptoMs.toFixed(1)} ms</Text>}
            {lastAckMs !== null && <Text>ACK (request): {lastAckMs} ms</Text>}
            <Text style={{ marginTop:6 }}>
              Progresso: <Text style={{ fontWeight:"bold" }}>{ok} OK</Text> / <Text style={{ color:"#b00" }}>{err} erros</Text>
            </Text>
          </Card>
        )}
      </View>

      <Snackbar visible={!!toast} onDismiss={() => setToast(null)} duration={3500}>{toast}</Snackbar>
    </View>
  );
}
