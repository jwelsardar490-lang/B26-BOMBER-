import React, { useEffect, useRef, useState } from 'react';

type RobotEmotion = 'idle' | 'happy' | 'surprised' | 'sleepy';

const EMOTION_CYCLE: RobotEmotion[] = ['happy', 'surprised', 'sleepy', 'idle'];
const REACTION_DURATION_MS = 1400;

export const TradingCore: React.FC = () => {
  const [emotion, setEmotion] = useState<RobotEmotion>('idle');
  const [reactionKey, setReactionKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleTap = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setReactionKey((k) => k + 1);

    setEmotion((prev) => {
      const idx = EMOTION_CYCLE.indexOf(prev);
      const nextIdx = idx < 0 ? 0 : (idx + 1) % EMOTION_CYCLE.length;
      return EMOTION_CYCLE[nextIdx];
    });

    timerRef.current = setTimeout(() => {
      setEmotion('idle');
      timerRef.current = null;
    }, REACTION_DURATION_MS);
  };

  const isLaughing = emotion === 'happy';
  const isSurprised = emotion === 'surprised';
  const isSleepy = emotion === 'sleepy';

  return (
    <button
      type="button"
      onClick={handleTap}
      aria-label="B26 BOMBER AI Bot Core — Tap to interact with Robot Emotion System"
      className="relative w-[124px] h-[124px] sm:w-[132px] sm:h-[132px] flex flex-col items-center justify-center shrink-0 select-none cursor-pointer bg-transparent border-0 p-0 appearance-none rounded-3xl focus-visible:outline-2 focus-visible:outline-cyan-400/70"
    >
      {/* Subtle Ambient Cyan & Magenta Aura behind the AI Bot */}
      <div
        aria-hidden="true"
        className="absolute inset-2 rounded-full pointer-events-none transition-all duration-300"
        style={{
          background: isSurprised
            ? 'radial-gradient(circle, rgba(250, 204, 21, 0.28) 0%, rgba(34, 211, 238, 0.2) 48%, transparent 74%)'
            : isSleepy
              ? 'radial-gradient(circle, rgba(147, 51, 234, 0.24) 0%, rgba(59, 130, 246, 0.16) 48%, transparent 74%)'
              : 'radial-gradient(circle, rgba(34, 211, 238, 0.2) 0%, rgba(168, 85, 247, 0.16) 48%, transparent 74%)',
          filter: 'blur(10px)',
        }}
      />

      {/* Tap Reaction Aura Pulse */}
      {emotion !== 'idle' && (
        <div
          key={`aura-${reactionKey}`}
          aria-hidden="true"
          className="ai-bot-laugh-aura absolute inset-1.5 rounded-full pointer-events-none"
          style={{
            background: isLaughing
              ? 'radial-gradient(circle, rgba(34, 211, 238, 0.34) 0%, rgba(244, 114, 182, 0.22) 52%, transparent 74%)'
              : isSurprised
                ? 'radial-gradient(circle, rgba(250, 204, 21, 0.4) 0%, rgba(34, 211, 238, 0.25) 52%, transparent 74%)'
                : 'radial-gradient(circle, rgba(168, 85, 247, 0.35) 0%, rgba(59, 130, 246, 0.22) 52%, transparent 74%)',
            filter: 'blur(8px)',
          }}
        />
      )}

      {/* Gentle Continuous Floating Motion + Emotion Animation Layer */}
      <div className="ai-bot-float relative z-10 flex flex-col items-center justify-center pt-1 pointer-events-none">
        <div
          key={`body-${reactionKey}-${emotion}`}
          className={
            emotion !== 'idle'
              ? 'ai-bot-laugh-bounce flex flex-col items-center'
              : 'flex flex-col items-center'
          }
        >
          {/* Animated Head & Side Ear-Cups */}
          <div className="ai-bot-head relative flex items-center justify-center">
            <div
              key={`head-${reactionKey}-${emotion}`}
              className={
                emotion !== 'idle'
                  ? 'ai-bot-laugh-head relative flex items-center justify-center'
                  : 'relative flex items-center justify-center'
              }
            >
              {/* Left Headphone Ear-Cup */}
              <div
                aria-hidden="true"
                className="w-[8px] sm:w-[9px] h-[30px] sm:h-[33px] rounded-l-full rounded-r-[4px] mr-[2px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#CBD5E1] shadow-[0_0_10px_rgba(255,255,255,0.28)]"
              />

              {/* Main Rounded White Robot Head Shell */}
              <div className="relative w-[78px] h-[64px] sm:w-[84px] sm:h-[68px] rounded-[22px] sm:rounded-[24px] bg-gradient-to-b from-[#FFFFFF] via-[#F8FAFC] to-[#E2E8F0] p-[7px] sm:p-[7.5px] flex items-center justify-center ring-1 ring-slate-900/10 shadow-[0_10px_24px_rgba(6,182,212,0.26),0_4px_14px_rgba(15,23,42,0.22),inset_0_-2px_4px_rgba(148,163,184,0.35)]">
                {/* Top Center Forehead Notch matching Video Silhouette */}
                <div
                  aria-hidden="true"
                  className="absolute -top-[0.5px] left-1/2 -translate-x-1/2 w-[20px] h-[4.5px] rounded-b-full bg-[#110B28] shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)]"
                />

                {/* Dark Recessed Obsidian Face Visor */}
                <div className="relative w-full h-full rounded-[15px] sm:rounded-[16px] bg-gradient-to-b from-[#050812] via-[#070C1A] to-[#0D1528] border border-cyan-300/20 flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.85)]">
                  {/* Subtle Curved Visor Glass Specular Glint */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-3 inset-x-2 h-6 rounded-full bg-white/[0.06] blur-[2px] pointer-events-none"
                  />

                  {/* Moving Facial Expression Plane */}
                  <div
                    className={`ai-bot-face-shift flex flex-col items-center justify-center pt-0.5 transition-all duration-200 ${
                      emotion !== 'idle' ? 'gap-[5px] sm:gap-[6px]' : 'gap-[7px] sm:gap-[8px]'
                    }`}
                  >
                    {isLaughing ? (
                      <>
                        {/* Happy Curved Laughing Eyes (^ ^) */}
                        <div
                          key={`happy-eyes-${reactionKey}`}
                          className="ai-bot-laugh-eyes flex items-center justify-center gap-[10px] sm:gap-[11px] h-[20px] sm:h-[22px]"
                        >
                          <svg
                            viewBox="0 0 20 14"
                            className="w-[15px] h-[12px] sm:w-[16px] sm:h-[13px] overflow-visible"
                            style={{
                              filter:
                                'drop-shadow(0 0 6px rgba(244, 114, 182, 0.85)) drop-shadow(0 0 8px rgba(34, 211, 238, 0.65))',
                            }}
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient id="b26HappyEyeGradL" x1="0%" y1="100%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#22D3EE" />
                                <stop offset="50%" stopColor="#C084FC" />
                                <stop offset="100%" stopColor="#F472B6" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M 2 11.5 Q 10 1.5 18 11.5"
                              fill="none"
                              stroke="url(#b26HappyEyeGradL)"
                              strokeWidth="3.6"
                              strokeLinecap="round"
                            />
                          </svg>

                          <svg
                            viewBox="0 0 20 14"
                            className="w-[15px] h-[12px] sm:w-[16px] sm:h-[13px] overflow-visible"
                            style={{
                              filter:
                                'drop-shadow(0 0 6px rgba(244, 114, 182, 0.85)) drop-shadow(0 0 8px rgba(34, 211, 238, 0.65))',
                            }}
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient id="b26HappyEyeGradR" x1="0%" y1="100%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#22D3EE" />
                                <stop offset="50%" stopColor="#C084FC" />
                                <stop offset="100%" stopColor="#F472B6" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M 2 11.5 Q 10 1.5 18 11.5"
                              fill="none"
                              stroke="url(#b26HappyEyeGradR)"
                              strokeWidth="3.6"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>

                        {/* Soft Cheek Blush + Open Chuckling Smile */}
                        <div className="relative flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className="absolute -left-2.5 top-0 w-[6px] h-[3.5px] rounded-full bg-pink-400/75 blur-[1px]"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute -right-2.5 top-0 w-[6px] h-[3.5px] rounded-full bg-pink-400/75 blur-[1px]"
                          />
                          <svg
                            key={`happy-mouth-${reactionKey}`}
                            viewBox="0 0 28 15"
                            className="ai-bot-laugh-mouth w-[23px] h-[12px] sm:w-[25px] sm:h-[13px] overflow-visible"
                            style={{
                              filter:
                                'drop-shadow(0 0 7px rgba(34, 211, 238, 0.9)) drop-shadow(0 0 12px rgba(34, 211, 238, 0.45))',
                            }}
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient id="b26LaughMouthGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#67E8F9" />
                                <stop offset="55%" stopColor="#22D3EE" />
                                <stop offset="100%" stopColor="#06B6D4" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M 3 3 Q 14 1.5 25 3 C 24 11.5 19.5 13.5 14 13.5 C 8.5 13.5 4 11.5 3 3 Z"
                              fill="url(#b26LaughMouthGrad)"
                              stroke="#A5F3FC"
                              strokeWidth="1.2"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      </>
                    ) : isSurprised ? (
                      <>
                        {/* Surprised Expression (Wide circular glowing eyes + O mouth) */}
                        <div
                          key={`surprised-eyes-${reactionKey}`}
                          className="flex items-center justify-center gap-[11px] sm:gap-[12px] h-[20px] sm:h-[22px]"
                        >
                          <div
                            className="w-[12px] h-[16px] sm:w-[13px] sm:h-[18px] rounded-full bg-gradient-to-b from-yellow-200 via-cyan-300 to-teal-400"
                            style={{
                              boxShadow: '0 0 12px rgba(250, 204, 21, 0.85), 0 0 16px rgba(34, 211, 238, 0.7)',
                            }}
                          />
                          <div
                            className="w-[12px] h-[16px] sm:w-[13px] sm:h-[18px] rounded-full bg-gradient-to-b from-yellow-200 via-cyan-300 to-teal-400"
                            style={{
                              boxShadow: '0 0 12px rgba(250, 204, 21, 0.85), 0 0 16px rgba(34, 211, 238, 0.7)',
                            }}
                          />
                        </div>

                        <div
                          key={`surprised-mouth-${reactionKey}`}
                          className="w-[11px] h-[11px] sm:w-[12px] sm:h-[12px] rounded-full bg-cyan-300 border border-white/80"
                          style={{
                            boxShadow: '0 0 10px rgba(34, 211, 238, 0.95)',
                          }}
                        />
                      </>
                    ) : isSleepy ? (
                      <>
                        {/* Sleepy Expression (Half-closed drooping eyelid lines + gentle sleepy curve) */}
                        <div
                          key={`sleepy-eyes-${reactionKey}`}
                          className="flex items-center justify-center gap-[12px] sm:gap-[14px] h-[20px] sm:h-[22px]"
                        >
                          <div className="w-[13px] h-[3px] rounded-full bg-purple-300 shadow-[0_0_8px_rgba(192,132,252,0.8)]" />
                          <div className="w-[13px] h-[3px] rounded-full bg-purple-300 shadow-[0_0_8px_rgba(192,132,252,0.8)]" />
                        </div>

                        <div
                          key={`sleepy-mouth-${reactionKey}`}
                          className="w-[16px] h-[3px] rounded-full bg-purple-400/80 shadow-[0_0_8px_rgba(168,85,247,0.7)]"
                        />
                      </>
                    ) : (
                      <>
                        {/* Original Idle Expression (Vertical Pill LED Eyes + Mouth Bar) */}
                        <div className="flex items-center justify-center gap-[11px] sm:gap-[12px]">
                          <div
                            className="ai-bot-eye-left relative w-[11px] h-[20px] sm:w-[12px] sm:h-[22px] rounded-full overflow-hidden"
                            style={{
                              background:
                                'linear-gradient(180deg, #F472B6 0%, #C084FC 48%, #22D3EE 100%)',
                              boxShadow:
                                '0 0 10px rgba(244, 114, 182, 0.72), 0 0 14px rgba(34, 211, 238, 0.58)',
                            }}
                          >
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                backgroundImage:
                                  'repeating-linear-gradient(180deg, transparent 0px, transparent 2.5px, rgba(5, 8, 18, 0.24) 2.5px, rgba(5, 8, 18, 0.24) 4px)',
                              }}
                            />
                          </div>

                          <div
                            className="ai-bot-eye-right relative w-[11px] h-[20px] sm:w-[12px] sm:h-[22px] rounded-full overflow-hidden"
                            style={{
                              background:
                                'linear-gradient(180deg, #F472B6 0%, #C084FC 48%, #22D3EE 100%)',
                              boxShadow:
                                '0 0 10px rgba(244, 114, 182, 0.72), 0 0 14px rgba(34, 211, 238, 0.58)',
                            }}
                          >
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                backgroundImage:
                                  'repeating-linear-gradient(180deg, transparent 0px, transparent 2.5px, rgba(5, 8, 18, 0.24) 2.5px, rgba(5, 8, 18, 0.24) 4px)',
                              }}
                            />
                          </div>
                        </div>

                        <div
                          className="ai-bot-mouth w-[20px] sm:w-[22px] h-[5.5px] sm:h-[6px] rounded-b-full rounded-t-[2px]"
                          style={{
                            background:
                              'linear-gradient(90deg, #06B6D4 0%, #67E8F9 50%, #22D3EE 100%)',
                            boxShadow:
                              '0 0 10px rgba(34, 211, 238, 0.9), 0 0 18px rgba(34, 211, 238, 0.45)',
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Headphone Ear-Cup */}
              <div
                aria-hidden="true"
                className="w-[8px] sm:w-[9px] h-[30px] sm:h-[33px] rounded-r-full rounded-l-[4px] ml-[2px] bg-gradient-to-b from-white via-[#F1F5F9] to-[#CBD5E1] shadow-[0_0_10px_rgba(255,255,255,0.28)]"
              />
            </div>
          </div>
        </div>

        {/* Breathing Hover Shadow Under Robot */}
        <div
          aria-hidden="true"
          className="ai-bot-shadow mt-2 w-12 h-1.5 rounded-full bg-cyan-400/30 blur-[3px]"
        />
      </div>

      {/* Subtle B26 BOMBER Micro-Branding Safely Below Robot Face */}
      <span
        className="ai-bot-wordmark relative z-10 mt-1 font-display text-[7.5px] sm:text-[8px] font-extrabold tracking-[0.18em] uppercase bg-gradient-to-r from-[#67E8F9] via-white to-[#C084FC] bg-clip-text text-transparent whitespace-nowrap pointer-events-none"
        style={{
          filter: 'drop-shadow(0 0 6px rgba(34, 211, 238, 0.45))',
        }}
      >
        B26 BOMBER
      </span>
    </button>
  );
};
