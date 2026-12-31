import { useEffect, useState } from "react";
import Card from "./ui/Card";
import LoadingSpinner from "./ui/LoadingSpinner";
import { api } from "../lib/api";

interface MonthlyActivity {
  month: string;
  salesAmount: string;
  referralsSubmitted: number;
  referralsConverted: number;
}

interface MonthlyActivityResponse {
  associate: { id: string; name: string; memberCode: string };
  months: MonthlyActivity[];
}

type ActivityView = "all" | "sales" | "referrals";

interface ChartSeries {
  key: "salesAmount" | "referralsSubmitted" | "referralsConverted";
  label: string;
  color: string;
  format: (value: number) => string;
}

const currency = (value: number) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

function monthLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(
    new Date(`${value}-01T00:00:00Z`)
  );
}

function BarChart({
  rows,
  series,
  label,
}: {
  rows: MonthlyActivity[];
  series: ChartSeries[];
  label: string;
}) {
  const width = 720;
  const height = 238;
  const chartTop = 18;
  const baseline = 188;
  const chartHeight = baseline - chartTop;
  const categoryWidth = width / Math.max(rows.length, 1);
  const max = Math.max(1, ...rows.flatMap((row) => series.map((item) => Number(row[item.key]))));
  const groupWidth = series.length === 1 ? 28 : 38;
  const barWidth = series.length === 1 ? 28 : 16;

  return (
    <div className="overflow-x-auto">
      <svg
        className="h-auto min-w-[620px] w-full"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
      >
        {[0, 0.5, 1].map((fraction) => {
          const y = baseline - chartHeight * fraction;
          return (
            <line
              key={fraction}
              x1="24"
              x2={width - 8}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="4 5"
            />
          );
        })}
        {rows.map((row, index) => {
          const center = categoryWidth * index + categoryWidth / 2;
          return (
            <g key={row.month}>
              {series.map((item, seriesIndex) => {
                const value = Number(row[item.key]) || 0;
                const barHeight = (value / max) * chartHeight;
                const x = center - groupWidth / 2 + seriesIndex * (barWidth + 5);
                return (
                  <rect
                    key={item.key}
                    x={x}
                    y={baseline - barHeight}
                    width={barWidth}
                    height={Math.max(barHeight, value > 0 ? 2 : 0)}
                    rx="4"
                    fill={item.color}
                  >
                    <title>{`${monthLabel(row.month)}: ${item.format(value)}`}</title>
                  </rect>
                );
              })}
              <text x={center} y="214" textAnchor="middle" fill="#64748b" fontSize="12">
                {monthLabel(row.month)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2 text-xs text-charcoal/65">
        {series.map((item) => (
          <span key={item.key} className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function AssociateMonthlyActivity({
  memberId,
  adminView = false,
  view = "all",
}: {
  memberId: string;
  adminView?: boolean;
  view?: ActivityView;
}) {
  const [activity, setActivity] = useState<MonthlyActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api
      .get<MonthlyActivityResponse>(
        adminView
          ? "/dashboard/monthly-associate-activity"
          : "/dashboard/my-monthly-associate-activity",
        {
          ...(adminView ? { params: { memberId } } : {}),
          signal: controller.signal,
        }
      )
      .then(({ data }) => active && setActivity(data))
      .catch(() => active && setError("Unable to load monthly associate activity."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      controller.abort();
    };
  }, [adminView, memberId]);

  const salesSeries: ChartSeries[] = [
    { key: "salesAmount", label: "Sales amount", color: "#c49a45", format: currency },
  ];
  const referralSeries: ChartSeries[] = [
    {
      key: "referralsSubmitted",
      label: "Submitted",
      color: "#2563eb",
      format: (value) => `${value} referrals`,
    },
    {
      key: "referralsConverted",
      label: "Converted",
      color: "#059669",
      format: (value) => `${value} referrals`,
    },
  ];
  const showSales = view !== "referrals";
  const showReferrals = view !== "sales";
  const heading = view === "sales" ? "Monthly sales amount" : view === "referrals" ? "Monthly referrals" : "Monthly associate activity";

  return (
    <section className="mb-6" aria-label={heading}>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-navy">{heading}</h2>
        <p className="mt-1 text-sm text-charcoal/55">
          {activity
            ? `${activity.associate.memberCode} · ${activity.associate.name} · Last 12 months`
            : "Monthly activity for the last 12 months."}
        </p>
      </div>
      {loading ? (
        <Card className="py-8">
          <LoadingSpinner label="Loading monthly activity..." />
        </Card>
      ) : error ? (
        <Card>
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        </Card>
      ) : activity ? (
        <div className={`grid gap-4 ${view === "all" ? "xl:grid-cols-2" : "grid-cols-1"}`}>
          {showSales && (
            <Card>
              <section aria-label="Monthly sales graph">
                <h3 className="mb-3 text-sm font-semibold text-navy">Sales amount by month</h3>
                <BarChart
                  rows={activity.months}
                  series={salesSeries}
                  label="Monthly sales amount in rupees"
                />
              </section>
            </Card>
          )}
          {showReferrals && (
            <Card>
              <section aria-label="Monthly referrals graph">
                <h3 className="mb-3 text-sm font-semibold text-navy">Referrals by month</h3>
                <BarChart
                  rows={activity.months}
                  series={referralSeries}
                  label="Monthly referrals submitted and converted"
                />
              </section>
            </Card>
          )}
        </div>
      ) : null}
    </section>
  );
}
