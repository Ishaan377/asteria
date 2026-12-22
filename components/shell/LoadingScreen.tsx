"use client";

import { useEffect, useState } from "react";
import { motionOK } from "@/components/ui/motion-client";
import { LogoMark } from "@/components/brand/Logo";

/**
 * First-visit intro: the mark comes together, then gets out of the way. Shown once per tab session; a pre-paint
 * script in the layout sets html[data-intro="seen"] so repeat views never flash it.
 */
export function LoadingScreen() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    // Already seen this session: CSS (html[data-intro="seen"]) keeps it hidden; nothing to schedule.
    if (document.documentElement.dataset.intro === "seen") return;
    const reduce = !motionOK();
    const timer = window.setTimeout(() => {
      sessionStorage.setItem("asteria.seenIntro", "1");
      document.documentElement.dataset.intro = "seen";
      setGone(true);
    }, reduce ? 0 : 1100);
    return () => window.clearTimeout(timer);
  }, []);

  if (gone) return null;

  return (
    <div className="intro on-night" aria-hidden="true">
      <LogoMark size={96} animate />
      <style>{`
        .intro { position: fixed; inset: 0; z-index: 90; display: grid; place-items: center; background: var(--night); --logo-root: #63e6be; animation: introOut .35s ease .75s forwards; }
        html[data-intro="seen"] .intro { display: none; }
        .intro .logo-star { transform-origin: 24px 19px; animation: starIn .6s var(--swift) .12s backwards; }
        .intro .logo-node { transform-box: fill-box; transform-origin: center; animation: nodeIn .4s var(--swift) backwards; }
        @keyframes starIn { from { transform: scale(.1) rotate(-20deg); opacity: 0; } }
        @keyframes nodeIn { from { transform: scale(0); } }
        @keyframes introOut { to { opacity: 0; visibility: hidden; } }
      `}</style>
    </div>
  );
}
