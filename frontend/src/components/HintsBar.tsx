import { useT } from "../i18n";
import { useApp } from "../store/app";

/** Bottom bar of the console: the keys (gamepad first, keyboard in the tooltips) and what they do here. */
export function HintsBar({ pad, onHelp }: { pad: boolean; onHelp: () => void }) {
  const t = useT();
  const page = useApp((s) => s.page);
  const where = t(`nav.${page}`);
  return (
    <footer className="hints-bar">
      {pad ? <span className="pad">{t("hints.pad")}</span> : null}
      <span className="grow">{where}</span>
      <span className="h opt" data-tip={t("hints.moveTip")}>
        <span className="key">✛</span>
        {t("hints.move")}
      </span>
      <span className="h" data-tip={t("hints.okTip")}>
        <span className="key round a">A</span>
        {t("hints.ok")}
      </span>
      <span className="h" data-tip={t("hints.backTip")}>
        <span className="key round">B</span>
        {t("hints.back")}
      </span>
      <span className="h" data-tip={t("hints.tabsTip")}>
        <span className="key">LB</span>
        <span className="key">RB</span>
        {t("hints.tabs")}
      </span>
      <button type="button" className="h" onClick={onHelp} data-tip={t("hints.helpTip")}>
        <span className="key">?</span>
        {t("hints.help")}
      </button>
    </footer>
  );
}
