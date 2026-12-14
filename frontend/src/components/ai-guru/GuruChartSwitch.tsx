import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { GuruChart } from "@/lib/guruChart";

interface Props {
  on: boolean;
  /** undefined while loading, null when it could not be read. */
  chart: GuruChart | null | undefined;
  onChange: (on: boolean) => void;
}

/** Off unless the person switches it on. Shows exactly which calculated facts the guide is given. */
export default function GuruChartSwitch({ on, chart, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="mb-2 text-xs text-[#54202e]">
      <label className="inline-flex items-center gap-2 font-medium">
        <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
        {t("guru.chart.use")}
      </label>
      {on && (
        <div className="mt-1 text-[#6E5D4E]" role="status">
          {chart === undefined && t("guru.chart.loading")}
          {chart === null && t("guru.chart.failed")}
          {chart && !chart.available && (
            <>
              {t("guru.chart.missing")} <Link className="underline" to="/dashboard/profile">{t("guru.chart.add")}</Link>
            </>
          )}
          {chart?.available && (
            <details>
              <summary>{t("guru.chart.basis")}</summary>
              <ul className="mt-1 list-disc pl-5">{[...chart.core.map((f) => f.text), ...(chart.notes ?? [])].map((line) => <li key={line}>{line}</li>)}</ul>
              {!chart.timeKnown && <Link className="underline" to="/dashboard/profile">{t("guru.chart.add")}</Link>}
              <p className="mt-1">{t("guru.chart.privacy")}</p>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
