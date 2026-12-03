import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { goBackOr } from "@/lib/nav";
import { getSavedWords, removeSavedWord, Word } from "@/lib/store";
import { ArrowLeft, ChevronLeft, ChevronRight, Shuffle, Volume2, Play, Square, RefreshCw, Lock, Unlock, Trash2 } from "lucide-react";
import AutoPlayMark from "@/components/AutoPlayMark";
import { toast } from "sonner";
import { ttsPlayer } from "@/lib/tts";
import { stopNative } from "@/lib/nativeTts";

export default function SavedStudyMode() {
  const navigate = useNavigate();
  const location = useLocation();
  const [, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const words = getSavedWords();
  const [isRandom, setIsRandom] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isBreathing, setIsBreathing] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isAutoRandom, setIsAutoRandom] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [isScreenLocked, setIsScreenLocked] = useState(false);
  const [autoCurrentWord, setAutoCurrentWord] = useState<Word | undefined>(undefined);
  const [frontLang, setFrontLang] = useState<"id" | "ko">("id");
  const autoPlayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const isLoopingRef = useRef(false);
  const isAutoPlayingRef = useRef(false);
  // 자동재생 실행 번호 (runAutoPlay) — 멈춘 뒤 늦게 끝난 옛 읽기가 다음 카드를 예약하지 않게
  const autoRunRef = useRef(0);
  const autoRandomRef = useRef(false);

  const shuffledWords = useMemo(() => {
    if (!isRandom) return words;
    return [...words].sort(() => Math.random() - 0.5);
  }, [isRandom, words.length]);

  const displayWords = isRandom ? shuffledWords : words;
  const currentWord: Word | undefined = isAutoPlaying ? autoCurrentWord : displayWords[currentIndex];

  const requestWakeLock = async () => {
    try {
      if ("wakeLock" in navigator) { wakeLockRef.current = await (navigator as any).wakeLock.request("screen"); }
    } catch (e) {}
  };

  const releaseWakeLock = async () => {
    if (wakeLockRef.current) { try { await wakeLockRef.current.release(); } catch (e) {} wakeLockRef.current = null; }
  };

  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "visible" && isAutoPlayingRef.current) await requestWakeLock();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const handleDelete = () => {
    if (!currentWord) return;
    removeSavedWord(currentWord.id);
    toast("다시 외울 단어에서 뺐습니다");
    const newWords = getSavedWords();
    if (newWords.length === 0) { navigate("/saved"); return; }
    if (currentIndex >= newWords.length) setCurrentIndex(newWords.length - 1);
    refresh();
  };

  // 음성 통로가 없거나(AndroidTTS·speechSynthesis 둘 다 없는 웹뷰) 부르다 던지면, 예전에는 Promise 가
  // 끝나지 않아 자동재생이 그 카드에서 멈췄습니다. 실패하면 바로 끝난 것으로 칩니다(출시 전 점검 C-25).
  const speak = (text: string, lang: "id" | "ko") => {
    return new Promise<void>((resolve) => {
      try {
        const cleanText = text.replace(new RegExp("~", "g"), "무엇무엇").replace(new RegExp("\\s*/\\s*", "g"), ", ");
        if ((window as any).AndroidTTS) {
          (window as any).AndroidTTS.speak(cleanText, lang === "ko" ? "ko-KR" : "id-ID");
          setTimeout(() => resolve(), cleanText.length * 80 + 500);
          return;
        }
        if (typeof speechSynthesis === "undefined" || !speechSynthesis) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = lang === "ko" ? "ko-KR" : "id-ID";
        utterance.rate = 0.9;
        // 읽기 오류면 끝난 것으로 칩니다. 다만 멈춤(cancel)으로 끊긴 것은 예전처럼 그대로 둡니다
        // (끝난 것으로 치면 멈췄다가 곧바로 다시 재생할 때 옛 재생이 이어져 두 재생이 겹칩니다).
        const onSpeakError = (ev: any) => {
          const code = ev && ev.error;
          if (code === "canceled" || code === "interrupted") return;
          resolve();
        };
        utterance.onend = () => resolve();
        utterance.onerror = onSpeakError;
        try { speechSynthesis?.cancel?.(); } catch (e) {}
        const warmup = new SpeechSynthesisUtterance(" ");
        warmup.volume = 0; warmup.lang = utterance.lang;
        warmup.onend = () => { setTimeout(() => { try { speechSynthesis?.speak?.(utterance); } catch (e) { resolve(); } }, 100); };
        warmup.onerror = onSpeakError;
        setTimeout(() => { try { speechSynthesis?.speak?.(warmup); } catch (e) { resolve(); } }, 150);
      } catch (e) {
        resolve();
      }
    });
  };

  const getSpeakTarget = (word: Word, flipped: boolean): { text: string; lang: "id" | "ko" } => {
    if (frontLang === "id") return flipped ? { text: word.meaning, lang: "ko" } : { text: word.word, lang: "id" };
    else return flipped ? { text: word.word, lang: "id" } : { text: word.meaning, lang: "ko" };
  };

  useEffect(() => {
    if (isFlipped) { setIsBreathing(false); return; }
    const timer = setTimeout(() => setIsBreathing(true), 2000);
    return () => clearTimeout(timer);
  }, [currentIndex, isFlipped]);

  const goNext = useCallback(() => {
    if (currentIndex < displayWords.length - 1) { setIsFlipped(false); setIsBreathing(false); setCurrentIndex((i) => i + 1); }
  }, [currentIndex, displayWords.length]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) { setIsFlipped(false); setIsBreathing(false); setCurrentIndex((i) => i - 1); }
  }, [currentIndex]);

  // 재생·타이머·소리를 모두 멈춥니다(상태 변경 없음 — 화면을 떠날 때도 부릅니다, 2026-12-04 W1 B1)
  const cancelOperations = () => {
    isAutoPlayingRef.current = false;
    autoRunRef.current += 1;
    if (autoPlayRef.current) { clearTimeout(autoPlayRef.current); autoPlayRef.current = null; }
    try { speechSynthesis?.cancel?.(); } catch (e) {}
    try { (window as any).AndroidTTS?.stop?.(); } catch (e) {}
    try { stopNative(); } catch (e) {}
    try { ttsPlayer.stop(); } catch (e) {}
    releaseWakeLock();
  };

  const stopAutoPlay = useCallback(() => {
    isAutoPlayingRef.current = false;
    autoRunRef.current += 1;
    setIsAutoPlaying(false); setIsAutoRandom(false); setIsScreenLocked(false);
    if (autoPlayRef.current) { clearTimeout(autoPlayRef.current); autoPlayRef.current = null; }
    try { speechSynthesis?.cancel?.(); } catch (e) {}
    try { (window as any).AndroidTTS?.stop?.(); } catch (e) {}
    setIsFlipped(false); setCurrentIndex(0); setAutoCurrentWord(undefined);
    releaseWakeLock();
  }, []);

  // run: 이 재생의 번호(StudyMode 와 같은 방식). 번호가 바뀌면(멈춤·화면 닫힘·다시 재생) 옛 재생은 스스로 끝납니다.
  const runAutoPlay = useCallback(async (index: number, playWords: Word[], lang: "id" | "ko", run: number = autoRunRef.current) => {
    const alive = () => isAutoPlayingRef.current && run === autoRunRef.current;
    if (!alive()) return;
    if (index >= playWords.length) {
      if (isLoopingRef.current) { const nextWords = autoRandomRef.current ? [...playWords].sort(() => Math.random() - 0.5) : playWords; runAutoPlay(0, nextWords, lang, run); return; }
      isAutoPlayingRef.current = false;
      setIsAutoPlaying(false); setIsAutoRandom(false); setIsScreenLocked(false);
      setIsFlipped(false); setCurrentIndex(0); setAutoCurrentWord(undefined);
      releaseWakeLock();
      toast("자동 재생이 끝났습니다");
      return;
    }
    setIsFlipped(false); setIsBreathing(false); setCurrentIndex(index);
    await new Promise<void>((resolve) => { autoPlayRef.current = setTimeout(() => { setAutoCurrentWord(playWords[index]); resolve(); }, 650); });
    if (!alive()) return;
    await new Promise<void>((resolve) => { autoPlayRef.current = setTimeout(async () => { const frontText = lang === "id" ? playWords[index].word : playWords[index].meaning; await speak(frontText, lang); resolve(); }, 1000); });
    if (!alive()) return;
    await new Promise<void>((resolve) => { autoPlayRef.current = setTimeout(() => { setIsFlipped(true); resolve(); }, 1500); });
    if (!alive()) return;
    await new Promise<void>((resolve) => { autoPlayRef.current = setTimeout(async () => { const backLang: "id" | "ko" = lang === "id" ? "ko" : "id"; const backText = lang === "id" ? playWords[index].meaning : playWords[index].word; await speak(backText, backLang); resolve(); }, 700); });
    if (!alive()) return;
    autoPlayRef.current = setTimeout(() => { runAutoPlay(index + 1, playWords, lang, run); }, 1500);
  }, []);

  const startAutoPlay = (random: boolean) => {
    if (isAutoPlaying) { stopAutoPlay(); return; }
    const playWords = random ? [...words].sort(() => Math.random() - 0.5) : [...words];
    autoRunRef.current += 1;
    autoRandomRef.current = random; isAutoPlayingRef.current = true;
    setIsAutoRandom(random); setIsAutoPlaying(true); setCurrentIndex(0); setIsFlipped(false);
    setAutoCurrentWord(playWords[0]); requestWakeLock(); runAutoPlay(0, playWords, frontLang);
  };

  const toggleLoop = () => {
    const next = !isLooping; isLoopingRef.current = next; setIsLooping(next);
    toast(next ? "반복 재생 켜짐" : "반복 재생 꺼짐");
  };

  // 화면을 닫을 때(폰 뒤로가기 포함 — 헤더 뒤로 단추를 거치지 않음) 자동재생을 끝냅니다
  useEffect(() => {
    return () => { cancelOperations(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => { setTouchStart(e.touches[0].clientX); };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const diff = e.changedTouches[0].clientX - touchStart;
    if (Math.abs(diff) > 60) { if (diff > 0) goNext(); else goPrev(); }
    setTouchStart(null);
  };

  if (words.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background font-body px-4">
        <p className="text-muted-foreground">다시 외울 단어가 없습니다.</p>
        <button onClick={() => navigate("/saved")} className="mt-4 text-primary underline underline-offset-4">돌아가기</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col max-w-lg mx-auto">
      {isScreenLocked && (
        <div className="fixed inset-0 z-50 bg-black/50" onClick={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
          <div className="absolute left-1/2 -translate-x-1/2" style={{ top: "72px" }}>
            <button onClick={() => setIsScreenLocked(false)} className="flex items-center gap-2 px-6 py-3 rounded-full bg-white/20 border border-white/40 text-white font-body text-sm">
              <Unlock size={18} /> 잠금 해제
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between px-4 py-4">
        <button onClick={() => { cancelOperations(); goBackOr(navigate, location.key, "/saved"); }} className="text-foreground hover:text-foreground/80">
          <ArrowLeft size={20} />
        </button>
        <span className="text-sm text-foreground font-body">
          {currentIndex + 1} / {isAutoPlaying ? words.length : displayWords.length}
          {isAutoPlaying && <span className="ml-2 text-primary animate-pulse">{"\u25B6"}</span>}
        </span>
        {isAutoPlaying ? (
          <button onClick={() => setIsScreenLocked(true)} className="text-foreground hover:text-foreground/80"><Lock size={20} /></button>
        ) : (
          <div className="w-5" />
        )}
      </div>
      <div className="flex-1 flex items-center justify-center px-6" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div className="perspective w-full max-w-sm aspect-[3/4] cursor-pointer" onClick={() => !isAutoPlaying && setIsFlipped((f) => !f)}>
          <div className={`relative w-full h-full preserve-3d flip-transition ${isFlipped ? "rotate-y-180" : ""}`}>
            <div className={`absolute inset-0 backface-hidden rounded-2xl bg-card border border-border/50 flex flex-col items-center justify-center p-8 shadow-sm transition-shadow duration-1000 text-card-foreground ${isBreathing ? "animate-breathe" : ""}`}>
              <p className={`text-center leading-relaxed text-gray-900 ${frontLang === "id" ? "font-word text-2xl" : "font-body text-xl"}`}>
                {frontLang === "id" ? currentWord?.word : currentWord?.meaning}
              </p>
              {frontLang === "id" && currentWord?.example && (
                <p className="text-base text-muted-foreground font-word mt-4 text-center leading-relaxed">{currentWord.example}</p>
              )}
              {frontLang === "ko" && currentWord?.exampleMeaning && (
                <p className="text-base text-muted-foreground font-body mt-4 text-center leading-relaxed">{currentWord.exampleMeaning}</p>
              )}
            </div>
            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-card border border-border/50 flex flex-col items-center justify-center p-8 shadow-sm text-card-foreground">
              <p className={`font-normal text-center mb-3 text-gray-900 ${frontLang === "id" ? "font-body text-xl" : "font-word text-2xl"}`}>
                {frontLang === "id" ? currentWord?.meaning : currentWord?.word}
              </p>
              {frontLang === "id" && currentWord?.exampleMeaning && (
                <p className="text-base text-muted-foreground font-body text-center leading-relaxed">{currentWord.exampleMeaning}</p>
              )}
              {frontLang === "ko" && currentWord?.example && (
                <p className="text-base text-muted-foreground font-word text-center leading-relaxed">{currentWord.example}</p>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-center gap-3 py-2">
        <button onClick={handleDelete} disabled={isAutoPlaying}
          aria-label="다시 외울 단어에서 빼기" title="다시 외울 단어에서 빼기"
          className="w-12 h-12 flex items-center justify-center rounded-full transition-colors border bg-card text-destructive border-border/50 hover:border-destructive/50 disabled:opacity-30">
          <Trash2 size={20} />
        </button>
        <button onClick={() => { setIsRandom((r) => !r); setCurrentIndex(0); setIsFlipped(false); }} disabled={isAutoPlaying}
          aria-label="카드 순서 섞기" title="카드 순서 섞기" aria-pressed={isRandom}
          className={`w-12 h-12 flex items-center justify-center rounded-full transition-colors border ${isRandom ? "bg-primary text-primary-foreground border-primary" : "bg-card text-gray-900 border-border/50 hover:border-primary/50"} disabled:opacity-30`}>
          <Shuffle size={20} />
        </button>
        <button onClick={() => { if (!currentWord) return; const { text, lang } = getSpeakTarget(currentWord, isFlipped); speak(text, lang); }}
          disabled={!currentWord || isAutoPlaying}
          aria-label="듣기" title="듣기"
          className="w-12 h-12 flex items-center justify-center rounded-full transition-colors border bg-card text-gray-900 border-border/50 hover:border-primary/50 disabled:opacity-30">
          <Volume2 size={20} />
        </button>
        <button onClick={() => { if (isAutoPlaying) return; setFrontLang((l) => (l === "id" ? "ko" : "id")); setIsFlipped(false); setCurrentIndex(0); }}
          disabled={isAutoPlaying}
          aria-label="앞면 언어 바꾸기" title="앞면 언어 바꾸기"
          className={`w-12 h-12 flex items-center justify-center rounded-full text-sm font-bold font-body transition-colors border disabled:opacity-30 bg-card text-gray-900 border-border/50 hover:border-primary/50 ${frontLang === "ko" ? "border-primary" : ""}`}>
          {frontLang === "id" ? "IN" : "KO"}
        </button>
      </div>
      <div className="flex items-center justify-center gap-3 py-4">
        <button onClick={goPrev} disabled={currentIndex === 0 || isAutoPlaying}
          aria-label="이전 카드" title="이전 카드"
          className="w-12 h-12 flex items-center justify-center rounded-full bg-card border border-border/50 text-gray-900 disabled:opacity-30 transition-opacity">
          <ChevronLeft size={20} />
        </button>
        <button onClick={() => startAutoPlay(false)}
          aria-label="자동 재생" title="자동 재생"
          className={`w-12 h-12 flex items-center justify-center rounded-full transition-colors border ${isAutoPlaying && !isAutoRandom ? "bg-primary text-primary-foreground border-primary" : "bg-card text-gray-900 border-border/50 hover:border-primary/50"}`}>
          {isAutoPlaying && !isAutoRandom ? <Square size={20} /> : <Play size={20} />}
        </button>
        <button onClick={toggleLoop}
          aria-label="반복 재생" title="반복 재생" aria-pressed={isLooping}
          className={`w-12 h-12 flex items-center justify-center rounded-full transition-colors border ${isLooping ? "bg-primary text-primary-foreground border-primary" : "bg-card text-gray-900 border-border/50 hover:border-primary/50"}`}>
          <RefreshCw size={20} />
        </button>
        <button onClick={() => startAutoPlay(true)}
          aria-label="무작위 자동 재생" title="무작위 자동 재생"
          className={`relative w-12 h-12 flex items-center justify-center rounded-full transition-colors border ${isAutoPlaying && isAutoRandom ? "bg-primary text-primary-foreground border-primary" : "bg-card text-gray-900 border-border/50 hover:border-primary/50"}`}>
          {isAutoPlaying && isAutoRandom ? <Square size={20} /> : <><Shuffle size={20} /><AutoPlayMark /></>}
        </button>
        <button onClick={goNext} disabled={currentIndex === displayWords.length - 1 || isAutoPlaying}
          aria-label="다음 카드" title="다음 카드"
          className="w-12 h-12 flex items-center justify-center rounded-full bg-card border border-border/50 text-gray-900 disabled:opacity-30 transition-opacity">
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
