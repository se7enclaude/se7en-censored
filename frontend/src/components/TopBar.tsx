import clsx from "clsx";
import { ShieldCheck, History, ListOrdered, ScrollText, Settings as SettingsIcon } from "lucide-react";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { useT } from "../i18n";
import { Page, useApp } from "../store/app";
import { Button } from "./ui";

export function Wordmark({ size = 26, onClick }: { size?: number; onClick?: () => void }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} onClick={onClick} role={onClick ? "button" : undefined} title={onClick ? "se7en" : undefined}>
      se<span className="seven">7</span>en<span className="wordmark-sub"> censored</span>
    </span>
  );
}

/** Console clock (time + short date), refreshed every 15 s. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  return (
    <span className="topbar-clock" aria-hidden>
      <b>{time}</b>
      <small>{date}</small>
    </span>
  );
}

export const TABS: { id: Page; n: string; key: string; icon: ReactNode }[] = [
  { id: "censor", n: "01", key: "nav.censor", icon: <ShieldCheck size={14} /> },
  { id: "queue", n: "02", key: "nav.queue", icon: <ListOrdered size={14} /> },
  { id: "history", n: "03", key: "nav.history", icon: <History size={14} /> },
];

/** 64px top bar: wordmark · numbered tabs · GPU status · logs · settings (design system "Chrome"). */
export function TopBar({ onLogo }: { onLogo: () => void }) {
  const t = useT();
  const page = useApp((s) => s.page);
  const setPage = useApp((s) => s.setPage);
  const jobs = useApp((s) => s.jobs);
  const hw = useApp((s) => s.hardware);
  const connected = useApp((s) => s.connected);

  const active = useMemo(() => Object.values(jobs).filter((j) => ["waiting", "analyzing", "downloading", "processing"].includes(j.status)).length, [jobs]);
  const gpu = hw?.gpus?.[0];
  // le détecteur NudeNet (composant « aipack ») est ce qui compte ici
  const aiReady = useApp((s) => s.components.some((c) => c.id === "aipack" && c.installed));
  const status = !connected
    ? { cls: "off", text: t("app.reconnecting") }
    : gpu && aiReady
      ? { cls: "ok", text: t("top.gpuReady") }
      : gpu
        ? { cls: "warn", text: t("top.gpuNoAi") }
        : { cls: "warn", text: t("top.cpuOnly") };
  const tip = gpu
    ? `${gpu.name}\n${gpu.utilization ?? "—"}% · ${gpu.temperature ?? "—"}°C · VRAM ${gpu.vram_used_mb != null ? (gpu.vram_used_mb / 1024).toFixed(1) : "—"} / ${((gpu.vram_total_mb ?? 0) / 1024).toFixed(0)} GB`
    : undefined;

  // Console system bar (Seventh OS): power LED + wordmark, the tabs between their LB / RB keys,
  // then the engine status, the logs / settings buttons and the clock.
  return (
    <header className="topbar">
      <div className="topbar-l">
        <button className="brand-pill glass" onClick={onLogo} title="se7en">
          <span className="power" aria-hidden />
          <Wordmark size={22} />
        </button>
        <nav className="navpills glass">
          <span className="key" aria-hidden>LB</span>
          {TABS.map((tab) => {
            const on = page === tab.id;
            return (
              <button key={tab.id} className={clsx("navpill", on && "on")} onClick={() => setPage(tab.id)} aria-current={on ? "page" : undefined}>
                {tab.icon}
                <span className="navpill-label">{t(tab.key)}</span>
                {tab.id === "queue" && active > 0 && <span className="tab-badge">{active}</span>}
              </button>
            );
          })}
          <span className="key" aria-hidden>RB</span>
        </nav>
      </div>
      <div className="spacer" />
      <div className="topbar-r">
        <span className="status-pill glass" data-tip={tip}>
          <span className={`status-dot ${status.cls}`} />
          {status.text}
          {gpu && connected && <span className="topbar-extra">· {gpu.temperature ?? "—"}°C · {gpu.utilization ?? 0}%</span>}
        </span>
        <Button iconOnly size="sm" className="disc" icon={<ScrollText size={16} />} tip={t("nav.logs")} active={page === "logs"} onClick={() => setPage("logs")} />
        <Button iconOnly size="sm" className="disc" icon={<SettingsIcon size={16} />} tip={t("nav.settings")} active={page === "settings"} onClick={() => setPage("settings")} />
        <span className="sep" aria-hidden />
        <Clock />
      </div>
    </header>
  );
}
