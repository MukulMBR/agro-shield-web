import { useState } from 'react';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

export function useVoiceSearch(lang: 'en' | 'te', onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor })
          .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition)
      : undefined;

  const isSupported = Boolean(SpeechRecognitionCtor);

  const startListening = () => {
    if (!SpeechRecognitionCtor || listening) return;
    try {
      const rec = new SpeechRecognitionCtor();
      rec.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) onTranscript(spoken);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return { isSupported, listening, startListening };
}
