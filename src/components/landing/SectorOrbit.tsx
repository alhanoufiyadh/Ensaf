"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Droplets, Landmark, PlaneTakeoff, ShoppingBag, Smartphone, Zap } from "lucide-react";
import { useTranslator } from "@/components/layout/Preferences";
import { LinkButton } from "@/components/ui/Button";
import { SECTORS, SECTOR_LABELS, type Sector } from "@/lib/constants";
import { sectorComplaintHref } from "@/lib/complaint-sector";

const details = {
  TELECOM: { icon: Smartphone, en: "Telecom", description: ["خدمات الاتصال والإنترنت من مقدمي الخدمة المرخّصين.", "Phone and internet services from licensed providers."], examples: [["انقطاع الإنترنت", "Internet outages"], ["رسوم باقة غير متوقعة", "Unexpected plan charges"]] },
  ENERGY: { icon: Zap, en: "Energy", description: ["خدمات الكهرباء والطاقة المقدمة للمشتركين.", "Electricity and energy services for subscribers."], examples: [["انقطاع الكهرباء", "Power outages"], ["اعتراض على قراءة العداد", "Disputed meter readings"]] },
  WATER: { icon: Droplets, en: "Water", description: ["خدمات توصيل المياه والفوترة وجودة الخدمة.", "Water supply, billing, and service quality."], examples: [["انقطاع التزويد بالمياه", "Water supply outages"], ["فاتورة استهلاك غير معتادة", "Unusual water bills"]] },
  TRANSPORT: { icon: PlaneTakeoff, en: "Transport", description: ["خدمات النقل المقدّمة للمسافرين والعملاء.", "Transport services for passengers and customers."], examples: [["إلغاء رحلة", "Cancelled trips"], ["تأخر استرداد قيمة الحجز", "Delayed booking refunds"]] },
  ECOMMERCE: { icon: ShoppingBag, en: "Online shops", description: ["الطلبات والمدفوعات والتسليم في المتاجر الإلكترونية.", "Orders, payments, and delivery from online retailers."], examples: [["عدم تسليم طلب مدفوع", "Paid orders not delivered"], ["تأخر استرداد المبلغ", "Delayed refunds"]] },
  BANKING: { icon: Landmark, en: "Banking", description: ["الخدمات المصرفية والعمليات والرسوم المرتبطة بها.", "Banking services, transactions, and associated charges."], examples: [["خصم مبلغ مرتين", "Duplicate charges"], ["اعتراض على رسوم البطاقة", "Disputed card fees"]] },
} satisfies Record<Sector, { icon: typeof Smartphone; en: string; description: [string, string]; examples: [string, string][] }>;

export function SectorOrbit() {
  const t = useTranslator();
  const [selected, setSelected] = useState<Sector | null>(null);
  const orbit = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLLIElement | null)[]>([]);
  const phase = useRef(0);
  const coordinates = useRef(SECTORS.map(() => ({ x: 0, y: 0, ready: false })));
  const selectedIndex = selected ? SECTORS.indexOf(selected) : -1;

  useEffect(() => {
    const frame = orbit.current;
    if (!frame) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = frame.clientWidth;
    let height = frame.clientHeight;
    let visible = false;
    let lastTime = 0;
    let frameId = 0;
    const positions = coordinates.current;
    const resize = new ResizeObserver(() => {
      width = frame.clientWidth;
      height = frame.clientHeight;
    });
    resize.observe(frame);
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    visibility.observe(frame);

    const draw = (now: number) => {
      const delta = lastTime ? Math.min(now - lastTime, 48) : 0;
      lastTime = now;
      const reduced = motion.matches || document.documentElement.dataset.reduceMotion === "true";
      // Motion is switched off from the accessibility panel (or by the system setting).
      const frozen = selectedIndex >= 0 || Boolean(frame.querySelector(".sector-trigger:hover, .sector-trigger:focus-visible"));
      if (visible && !reduced && !frozen) phase.current = (phase.current + delta * 2 * Math.PI / 40000) % (2 * Math.PI);
      const bubble = Math.min(96, Math.max(56, width * 0.19));
      const radius = Math.min((width - bubble) / 2 - 8, (height - bubble) / 2 - 10);
      frame.style.setProperty("--sector-size", `${bubble}px`);
      frame.style.setProperty("--sector-radius", `${radius}px`);
      nodes.current.forEach((element, index) => {
        if (!element) return;
        const angle = phase.current + index * Math.PI / 3 - Math.PI / 2;
        let x = Math.cos(angle) * radius;
        let y = Math.sin(angle) * radius;
        if (selectedIndex >= 0) {
          const slot = index < selectedIndex ? index : index - 1;
          x = index === selectedIndex ? 0 : (slot - 2) * ((width - bubble - 12) / 4);
          y = index === selectedIndex ? height * 0.26 : -height * 0.27 - (2 - Math.abs(slot - 2)) * 13;
        }
        const pos = positions[index];
        const easing = reduced || !pos.ready ? 1 : 1 - Math.exp(-delta / 72);
        pos.x += (x - pos.x) * easing;
        pos.y += (y - pos.y) * easing;
        pos.ready = true;
        element.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      });
      frameId = requestAnimationFrame(draw);
    };
    frameId = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frameId); resize.disconnect(); visibility.disconnect(); };
  }, [selectedIndex]);

  useEffect(() => {
    if (!selected) return;
    function dismiss(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && !target.closest(".sector-bubble")) setSelected(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setSelected(null);
      nodes.current[SECTORS.indexOf(selected!)]?.querySelector("button")?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [selected]);

  return (
    <section id="sectors" aria-labelledby="sector-title" className="landing-section border-y border-line bg-canvas px-3 py-7 sm:py-10">
      <div ref={orbit} className="sector-orbit mx-auto" data-expanded={selected !== null}>
        <div className="sector-track" aria-hidden />
        <h2 id="sector-title" className="sector-orbit-center text-base font-bold leading-tight text-brand-700 sm:text-xl">{t("القطاعات المشمولة", "Covered sectors")}</h2>
        <ul className="sector-orbit-list">
          {SECTORS.map((sector, index) => {
            const content = details[sector];
            const Icon = content.icon;
            const open = selected === sector;
            return <li key={sector} ref={(node) => { nodes.current[index] = node; }} className="sector-orbit-item" data-open={open} style={{ "--sector-start": `${index * 60 - 90}deg` } as CSSProperties}>
              <div className="sector-bubble">
                <button type="button" aria-expanded={open} aria-controls={`sector-detail-${sector}`}
                  className="sector-trigger" onClick={() => setSelected(open ? null : sector)}>
                  <Icon className="size-4 shrink-0 text-brand-700 sm:size-5" strokeWidth={1.7} aria-hidden />
                  <span>{t(SECTOR_LABELS[sector], content.en)}</span>
                </button>
                <div id={`sector-detail-${sector}`} className="sector-detail" inert={!open} aria-hidden={!open}>
                  <p className="text-sm leading-6 text-ink-700">{t(...content.description)}</p>
                  <p className="text-xs leading-6 text-ink-600">{content.examples.map(([ar, en]) => t(ar, en)).join(" · ")}</p>
                  <LinkButton href={sectorComplaintHref(sector)} size="sm" variant="subtle" className="mt-2">{t("تقديم شكوى", "Submit a complaint")}</LinkButton>
                </div>
              </div>
            </li>;
          })}
        </ul>
      </div>
    </section>
  );
}
