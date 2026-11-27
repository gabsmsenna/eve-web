import { useCallback, useEffect, useRef, useState } from "react";
import { transcribeEveVoice } from "@/lib/eve-agent";
import { eveVoiceMaxSeconds } from "@/lib/eve-agent-contract";

export type VoiceRecordingStatus = "idle" | "recording" | "transcribing";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Falha ao ler áudio."));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedMimeType() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "audio/webm";
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  return candidates.find(type => MediaRecorder.isTypeSupported(type)) ?? "audio/webm";
}

export function useEveVoice({
  onTranscript,
}: {
  onTranscript: (text: string) => void | Promise<void>;
}) {
  const [recordingStatus, setRecordingStatus] = useState<VoiceRecordingStatus>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    stopTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      cancelledRef.current = false;
      recorder.stop();
    }
  }, [stopTimer]);

  const cancelRecording = useCallback(() => {
    stopTimer();
    cancelledRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      releaseStream();
      setRecordingStatus("idle");
      setElapsedSeconds(0);
    }
  }, [releaseStream, stopTimer]);

  const startRecording = useCallback(async () => {
    setVoiceError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("Seu navegador não oferece suporte à gravação de microfone.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        stopTimer();
        releaseStream();
        recorderRef.current = null;

        if (cancelledRef.current) {
          chunksRef.current = [];
          setRecordingStatus("idle");
          setElapsedSeconds(0);
          return;
        }

        const recordedType = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: recordedType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setRecordingStatus("idle");
          setElapsedSeconds(0);
          setVoiceError("Nenhum áudio foi capturado. Tente falar novamente.");
          return;
        }

        setRecordingStatus("transcribing");
        void (async () => {
          try {
            const base64 = await blobToBase64(blob);
            const transcript = await transcribeEveVoice(base64, recordedType);
            if (!transcript.trim()) {
              setVoiceError("Não consegui entender o áudio. Tente falar novamente.");
            } else {
              await onTranscriptRef.current(transcript.trim());
            }
          } catch (error) {
            setVoiceError(error instanceof Error ? error.message : "Não foi possível transcrever o áudio.");
          } finally {
            setRecordingStatus("idle");
            setElapsedSeconds(0);
          }
        })();
      };

      recorder.start();
      setRecordingStatus("recording");
      setElapsedSeconds(0);

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds(previous => {
          const next = previous + 1;
          if (next >= eveVoiceMaxSeconds) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (error) {
      releaseStream();
      setRecordingStatus("idle");
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setVoiceError("Permissão de microfone negada. Libere o acesso ao microfone no navegador para falar com a Eve.");
      } else {
        setVoiceError("Não foi possível acessar o microfone.");
      }
    }
  }, [releaseStream, stopRecording, stopTimer]);

  useEffect(() => {
    return () => {
      stopTimer();
      releaseStream();
    };
  }, [releaseStream, stopTimer]);

  return {
    recordingStatus,
    elapsedSeconds,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
