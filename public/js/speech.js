/* Thin wrapper around the Web Speech API with graceful degradation */
const Speech = {
  Recognition: window.SpeechRecognition || window.webkitSpeechRecognition || null,
  get recognitionSupported() { return Boolean(this.Recognition); },
  get synthesisSupported() { return 'speechSynthesis' in window; },

  createRecognition({ onResult, onEnd, onError }) {
    if (!this.Recognition) return null;
    const rec = new this.Recognition();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;

    rec.onresult = (event) => {
      let finalText = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      onResult({ finalText, interim });
    };
    rec.onend = () => onEnd && onEnd();
    rec.onerror = (e) => onError && onError(e);
    return rec;
  },

  speak(text, enabled) {
    if (!enabled || !this.synthesisSupported || !text) return;
    const utter = new SpeechSynthesisUtterance(String(text).slice(0, 600));
    utter.rate = 1.02;
    utter.pitch = 1;
    window.speechSynthesis.speak(utter);
  },

  stopSpeaking() {
    if (this.synthesisSupported) window.speechSynthesis.cancel();
  },
};
