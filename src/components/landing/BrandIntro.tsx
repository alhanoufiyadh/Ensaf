import { LogoMark } from "@/components/layout/Logo";

// Decides before the first paint whether the intro plays. It plays every time the homepage is
// opened or refreshed, only when the visitor has not turned motion off
// (Ensaf's accessibility setting, or the system setting until they choose), and any key, tap or
// scroll ends it at once. Without JavaScript nothing plays: the overlay is hidden by default.
const SCRIPT = `(function(){var d=document.documentElement;try{var a=JSON.parse(localStorage.getItem("ensaf.accessibility")||"{}");var still=typeof a.motion==="boolean"?a.motion:matchMedia("(prefers-reduced-motion: reduce)").matches;if(still)return;d.setAttribute("data-intro","play");var end=function(){d.setAttribute("data-intro","done")};setTimeout(end,2500);["pointerdown","keydown","wheel","touchstart"].forEach(function(e){addEventListener(e,end,{once:true,passive:true})})}catch(e){}})();`;

/** Full-screen brand introduction, about 2.5 seconds, every homepage opening. Decorative: hidden from assistive technology. */
export function BrandIntro({ name, subtitle }: { name: string; subtitle: string }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div className="brand-intro" aria-hidden="true">
        <div className="brand-intro-stage">
          <LogoMark className="brand-intro-mark ensaf-mark-inverted size-28 sm:size-36" />
          <p className="brand-intro-name">{name}</p>
          <p className="brand-intro-sub">{subtitle}</p>
        </div>
      </div>
    </>
  );
}
