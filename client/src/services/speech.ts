/**
 * Speech Recognition and Synthesis Service
 * Hardened against Chromium Web Speech API duplicate events, echo loops, and queue glitches.
 */

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultItem;
  };
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

// Single active instance guards
let activeRecognition: SpeechRecognitionInstance | null = null;
let silenceCommitTimer: ReturnType<typeof setTimeout> | null = null;
let speechGenerationId = 0;
let activeSpeakTimer: ReturnType<typeof setTimeout> | null = null;
let activeWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
// Retained reference prevents Chrome GC from prematurely dropping utterance `onend` events
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  );
}

/**
 * Stops any ongoing voice recognition session immediately.
 */
export function stopVoiceRecognition(): void {
  if (silenceCommitTimer) {
    clearTimeout(silenceCommitTimer);
    silenceCommitTimer = null;
  }

  if (!activeRecognition) return;
  const rec = activeRecognition;
  activeRecognition = null;
  rec.onstart = null;
  rec.onaudiostart = null;
  rec.onresult = null;
  rec.onerror = null;
  rec.onend = null;
  try {
    rec.abort();
  } catch {
    // Ignore errors when stopping an already closed session
  }
}

/**
 * Stops any currently speaking or queued Text-to-Speech output cleanly.
 */
export function stopSpeaking(): void {
  speechGenerationId += 1;

  if (activeSpeakTimer) {
    clearTimeout(activeSpeakTimer);
    activeSpeakTimer = null;
  }
  if (activeWatchdogTimer) {
    clearTimeout(activeWatchdogTimer);
    activeWatchdogTimer = null;
  }

  if (activeUtteranceRef) {
    activeUtteranceRef.onstart = null;
    activeUtteranceRef.onend = null;
    activeUtteranceRef.onerror = null;
    activeUtteranceRef = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

/**
 * Starts listening to the microphone with instant interim feedback
 * and strict single-transcript delivery.
 */
export function startVoiceRecognition(
  onFinalTranscript: (text: string) => void,
  onListeningChange: (listening: boolean) => void,
  onError: (errorMsg: string) => void,
  onInterimTranscript?: (text: string) => void,
  onAudioReady?: () => void
): () => void {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    onError(
      'Voice input is not supported in this browser. Please use Google Chrome or Microsoft Edge.'
    );
    return () => {};
  }

  // Always kill any existing microphone session & speaker audio first to prevent echo loops
  stopSpeaking();
  stopVoiceRecognition();

  const recognition = new SpeechRecognition();
  activeRecognition = recognition;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.lang = 'en-US';

  let finalized = false;
  let latestTranscript = '';

  const commitTranscript = (text: string) => {
    if (finalized) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    finalized = true;
    stopVoiceRecognition();
    onFinalTranscript(trimmed);
  };

  recognition.onstart = () => {
    if (activeRecognition !== recognition) return;
    onListeningChange(true);
  };

  recognition.onaudiostart = () => {
    if (activeRecognition !== recognition) return;
    onAudioReady?.();
  };

  recognition.onresult = (event: SpeechRecognitionResultEvent) => {
    if (activeRecognition !== recognition || finalized) return;

    let combined = '';
    let isFinalChunk = false;

    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      combined += result[0].transcript;
      if (result.isFinal) {
        isFinalChunk = true;
      }
    }

    const cleaned = combined.trim();
    if (cleaned) {
      const changed = cleaned !== latestTranscript;
      latestTranscript = cleaned;
      onInterimTranscript?.(cleaned);

      // Reset fast 650ms pause auto-commit so we don't wait 2+ seconds for Chrome's cloud VAD
      if (changed && !isFinalChunk && cleaned.length >= 3) {
        if (silenceCommitTimer) clearTimeout(silenceCommitTimer);
        silenceCommitTimer = setTimeout(() => {
          if (activeRecognition === recognition && !finalized && latestTranscript) {
            commitTranscript(latestTranscript);
          }
        }, 650);
      }
    }

    if (isFinalChunk && cleaned) {
      commitTranscript(cleaned);
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    if (activeRecognition !== recognition) return;
    stopVoiceRecognition();
    onListeningChange(false);

    if (event.error !== 'no-speech' && event.error !== 'aborted') {
      onError(`Microphone error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    if (activeRecognition !== recognition) return;
    if (silenceCommitTimer) {
      clearTimeout(silenceCommitTimer);
      silenceCommitTimer = null;
    }
    activeRecognition = null;

    if (!finalized && latestTranscript) {
      commitTranscript(latestTranscript);
      return;
    }

    if (!finalized) {
      onListeningChange(false);
    }
  };

  try {
    recognition.start();
  } catch (err) {
    stopVoiceRecognition();
    onListeningChange(false);
    onError(err instanceof Error ? err.message : 'Unable to access microphone.');
  }

  return () => {
    if (activeRecognition === recognition) {
      stopVoiceRecognition();
    }
  };
}

/**
 * Picks the clearest natural English voice, preferring local offline voices to prevent buffering glitches.
 */
function selectCleanEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  return (
    voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        v.localService &&
        (v.name.includes('Natural') || v.name.includes('Aria') || v.name.includes('Jenny') || v.name.includes('Zira') || v.name.includes('Samantha'))
    ) ||
    voices.find((v) => v.lang.startsWith('en') && v.localService) ||
    voices.find((v) => v.lang.startsWith('en')) ||
    null
  );
}

/**
 * Speaks out loud using browser Text-to-Speech without echo, overlap, or stuck playback.
 */
export function speakText(text: string, onStart?: () => void, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }

  // Strictly close microphone before speaking so speakers never trigger mic echo
  stopVoiceRecognition();
  stopSpeaking();

  const myGenId = ++speechGenerationId;

  // Tiny delay lets Chromium/Windows flush canceled speech cleanly without overlap/double triggers
  activeSpeakTimer = setTimeout(() => {
    activeSpeakTimer = null;
    if (myGenId !== speechGenerationId) return;

    const utterance = new SpeechSynthesisUtterance(text);
    activeUtteranceRef = utterance;
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    const preferredVoice = selectCleanEnglishVoice();
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      if (activeWatchdogTimer) {
        clearTimeout(activeWatchdogTimer);
        activeWatchdogTimer = null;
      }
      if (myGenId === speechGenerationId) {
        if (activeUtteranceRef) {
          activeUtteranceRef.onstart = null;
          activeUtteranceRef.onend = null;
          activeUtteranceRef.onerror = null;
          activeUtteranceRef = null;
        }
        onEnd?.();
      }
    };

    utterance.onstart = () => {
      if (myGenId !== speechGenerationId) return;
      onStart?.();
    };

    utterance.onend = finishOnce;
    utterance.onerror = finishOnce;

    // Watchdog in case browser engine skips firing `onend`
    const estimatedMs = Math.max(10000, text.length * 115);
    activeWatchdogTimer = setTimeout(finishOnce, estimatedMs);

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finishOnce();
    }
  }, 75);
}
