import { useMemo, useState } from "react";
import { ArrowLeft, BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./BudgetHistory.css";

type BudgetHistoryEntry = {
  id: string;
  kind: "expense" | "bill" | "gain";
  title: string;
  amount: number;
  entry_date: string;
  category: string | null;
  consumption: number | null;
  unit: string | null;
};

type PeriodMode = "months" | "years";

const monthNames = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
const euro = (value: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);

function periodLabel(value: string, mode: PeriodMode) {
  if (mode === "years") return value;
  const [year, month] = value.split("-");
  return monthNames[Number(month) - 1] + " " + year;
}

function HistoryChart({
  title,
  description,
  data,
  loading,
  valueFormatter = euro,
  totalLabel,
}: {
  title: string;
  description: string;
  data: { period: string; label: string; amount: number }[];
  loading: boolean;
  valueFormatter?: (value: number) => string;
  totalLabel?: string;
}) {
  return (
    <section className="budget-history-panel">
      <div className="budget-history-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="budget-history-total">{valueFormatter(data.reduce((sum, item) => sum + item.amount, 0))}{totalLabel ? " · " + totalLabel : ""}</span>
      </div>
      {loading ? (
        <div className="budget-history-empty">Chargement des données…</div>
      ) : data.length === 0 || data.every((item) => item.amount === 0) ? (
        <div className="budget-history-empty">Aucune donnée pour cette sélection.</div>
      ) : (
        <div className="budget-history-chart">
          <ResponsiveContainer width="100%" height={Math.max(260, data.length * 43 + 54)}>
            <BarChart data={data} layout="vertical" margin={{ top: 8, right: 20, bottom: 8, left: 4 }} barCategoryGap="28%">
              <CartesianGrid stroke="#26334b" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fill: "#8290a8", fontSize: 10 }}
                axisLine={{ stroke: "#34415a" }}
                tickLine={false}
                tickFormatter={(value: number) => valueFormatter(value)}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={92}
                tick={{ fill: "#b9c5d9", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(167,139,250,.08)" }}
                formatter={(value) => [valueFormatter(Number(value)), totalLabel || "Montant"]}
                labelStyle={{ color: "#edf2ff" }}
                contentStyle={{ background: "#111d31", border: "1px solid #34415a", borderRadius: 9, color: "#edf2ff" }}
              />
              <Bar dataKey="amount" name="Montant" fill="#A78BFA" radius={[0, 6, 6, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default function BudgetHistory({
  entries,
  loading,
  onBack,
}: {
  entries: BudgetHistoryEntry[];
  loading: boolean;
  onBack: () => void;
}) {
  const [mode, setMode] = useState<PeriodMode>("months");
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [expenseCategory, setExpenseCategory] = useState("all");
  const [billTitle, setBillTitle] = useState("all");

  const expenses = useMemo(() => entries.filter((entry) => entry.kind === "expense"), [entries]);
  const bills = useMemo(() => entries.filter((entry) => entry.kind === "bill"), [entries]);

  const years = useMemo(() => {
    const found = new Set(entries.map((entry) => entry.entry_date.slice(0, 4)));
    found.add(String(new Date().getFullYear()));
    return Array.from(found).sort((a, b) => Number(b) - Number(a));
  }, [entries]);

  const expenseCategories = useMemo(
    () => Array.from(new Set(expenses.map((entry) => entry.category || "Autres"))).sort((a, b) => a.localeCompare(b, "fr")),
    [expenses],
  );
  const billTitles = useMemo(
    () => Array.from(new Set(bills.map((entry) => entry.title))).sort((a, b) => a.localeCompare(b, "fr")),
    [bills],
  );

  const periods = useMemo(() => {
    if (mode === "months") return Array.from({ length: 12 }, (_, index) => selectedYear + "-" + String(index + 1).padStart(2, "0"));
    const allYears = entries.map((entry) => Number(entry.entry_date.slice(0, 4)));
    if (allYears.length === 0) return [String(new Date().getFullYear())];
    const min = Math.min(...allYears);
    const max = Math.max(...allYears);
    return Array.from({ length: max - min + 1 }, (_, index) => String(min + index));
  }, [entries, mode, selectedYear]);

  const expenseChartData = useMemo(() => {
    const filtered = expenseCategory === "all" ? expenses : expenses.filter((entry) => (entry.category || "Autres") === expenseCategory);
    return periods.map((period) => {
      const total = filtered.filter((entry) => mode === "months"
        ? entry.entry_date.slice(0, 7) === period
        : entry.entry_date.slice(0, 4) === period
      ).reduce((sum, entry) => sum + Number(entry.amount), 0);
      return { period, label: periodLabel(period, mode), amount: total };
    });
  }, [expenses, expenseCategory, mode, periods]);

  const selectedBills = billTitle === "all" ? bills : bills.filter((entry) => entry.title === billTitle);
  const billUnits = Array.from(new Set(selectedBills.filter((entry) => entry.consumption != null).map((entry) => entry.unit || "unités")));
  const billConsumptionUnit = billUnits.length === 1 ? billUnits[0] : null;

  const billConsumptionChartData = useMemo(() => periods.map((period) => {
    const total = selectedBills.filter((entry) => (mode === "months" ? entry.entry_date.slice(0, 7) === period : entry.entry_date.slice(0, 4) === period) && entry.consumption != null)
      .reduce((sum, entry) => sum + Number(entry.consumption), 0);
    return { period, label: periodLabel(period, mode), amount: total };
  }), [selectedBills, mode, periods]);

  const billChartData = useMemo(() => {
    const filtered = billTitle === "all" ? bills : bills.filter((entry) => entry.title === billTitle);
    return periods.map((period) => {
      const total = filtered.filter((entry) => mode === "months"
        ? entry.entry_date.slice(0, 7) === period
        : entry.entry_date.slice(0, 4) === period
      ).reduce((sum, entry) => sum + Number(entry.amount), 0);
      return { period, label: periodLabel(period, mode), amount: total };
    });
  }, [bills, billTitle, mode, periods]);

  return (
    <div className="budget-history-page">
      <header className="budget-history-top">
        <button className="secondary-button" onClick={onBack}><ArrowLeft size={16} /> Retour au Budget</button>
        <div className="budget-history-title">
          <span className="budget-history-icon"><BarChart3 size={20} /></span>
          <div>
            <p className="eyebrow">ANALYSE DU BUDGET</p>
            <h1>Graphique historique</h1>
            <p className="muted">Compare l’évolution de tes dépenses et de tes factures.</p>
          </div>
        </div>
      </header>

      <div className="budget-history-controls">
        <div className="budget-history-mode" role="group" aria-label="Période d'analyse">
          <button className={mode === "months" ? "active" : ""} onClick={() => setMode("months")}>Mois par mois</button>
          <button className={mode === "years" ? "active" : ""} onClick={() => setMode("years")}>Année par année</button>
        </div>
        {mode === "months" && (
          <label className="budget-history-select">
            <span>Année</span>
            <select value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)}>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="budget-history-filters">
        <label className="budget-history-select">
          <span>Catégorie de dépense</span>
          <select value={expenseCategory} onChange={(event) => setExpenseCategory(event.target.value)}>
            <option value="all">Toutes les dépenses</option>
            {expenseCategories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label className="budget-history-select">
          <span>Facture à suivre</span>
          <select value={billTitle} onChange={(event) => setBillTitle(event.target.value)}>
            <option value="all">Toutes les factures</option>
            {billTitles.map((title) => <option key={title} value={title}>{title}</option>)}
          </select>
        </label>
      </div>

      <HistoryChart
        title="Évolution des dépenses"
        description={expenseCategory === "all" ? "Total de toutes les dépenses par période. Les gains et factures sont exclus." : "Évolution de la catégorie : " + expenseCategory + "."}
        data={expenseChartData}
        loading={loading}
      />
      <HistoryChart
        title="Évolution des factures"
        description={billTitle === "all" ? "Total des factures enregistrées par période, indépendamment du budget." : "Évolution de la facture : " + billTitle + "."}
        data={billChartData}
        loading={loading}
      />
      {billTitle !== "all" && billConsumptionUnit && (
        <HistoryChart
          title="Évolution de la consommation"
          description={"Consommation enregistrée pour " + billTitle + ", en " + billConsumptionUnit + "."}
          data={billConsumptionChartData}
          loading={loading}
          valueFormatter={(value) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value) + " " + billConsumptionUnit}
          totalLabel={billConsumptionUnit}
        />
      )}
      {billTitle === "all" && bills.some((entry) => entry.consumption != null) && (
        <p className="budget-history-note">Pour comparer la consommation, sélectionne une facture précise : les unités (kWh, m³, litres…) ne peuvent pas être additionnées entre elles.</p>
      )}
      {billTitle !== "all" && !billConsumptionUnit && (
        <p className="budget-history-note">Aucune consommation renseignée pour cette facture.</p>
      )}
      <p className="budget-history-note">Les graphiques utilisent uniquement les opérations déjà enregistrées dans ton Budget. Aucune donnée n’est modifiée.</p>
    </div>
  );
}
