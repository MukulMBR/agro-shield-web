/** Speak a short agricultural dose or safety summary in Telugu or Indian English when browser TTS is available. */
export function speakCropText(text: string, isTe: boolean): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = isTe ? 'te-IN' : 'en-IN';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore restricted autoplay / speech synthesis errors
  }
}
