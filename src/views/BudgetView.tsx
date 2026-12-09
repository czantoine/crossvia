import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { FileText, Pencil, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react'
import type { BudgetCategory, BudgetGranularity, BudgetHorizonUnit, BudgetTaxMode, Liability, Project, Workspace } from '../types'

export type BudgetLabels = Record<string, string>

export type BudgetInvestmentDraft = {
  projectId: string
  label: string
  amount: string
  usefulLifeMonths: string
  startMonth: string
}

export type BudgetLiabilityDraft = {
  projectId: string
  label: string
  balance: string
  monthlyPayment: string
  annualRate: string
  linkedNoteId: string
}

interface BudgetViewProps {
  workspace: Workspace
  locale: 'en' | 'fr'
  t: BudgetLabels
  folderPaths: string[]
  budgetNotesInFolder: Workspace['notes']
  formatMoney: (amount: number) => string
  formatAxisMoney: (amount: number) => string
  openingBalance: number
  vatRate: number
  budgetProjectFilter: string
  setBudgetProjectFilter: Dispatch<SetStateAction<string>>
  budgetCategoryFilter: string
  setBudgetCategoryFilter: Dispatch<SetStateAction<string>>
  budgetCategoryLabel: Record<BudgetCategory, string>
  budgetTaxMode: BudgetTaxMode
  setBudgetTaxMode: Dispatch<SetStateAction<BudgetTaxMode>>
  budgetFolderFilter: string
  setBudgetFolderFilter: Dispatch<SetStateAction<string>>
  budgetNoteFilter: string
  setBudgetNoteFilter: Dispatch<SetStateAction<string>>
  budgetHorizon: number
  setBudgetHorizon: Dispatch<SetStateAction<number>>
  budgetHorizonUnit: BudgetHorizonUnit
  setBudgetHorizonUnit: Dispatch<SetStateAction<BudgetHorizonUnit>>
  budgetGranularity: BudgetGranularity
  setBudgetGranularity: Dispatch<SetStateAction<BudgetGranularity>>
  setWorkspace: Dispatch<SetStateAction<Workspace>>
  budgetClosingBalance: number
  budgetTotals: { revenue: number; spending: number }
  budgetPayrollTotal: number
  budgetRemainingValue: number
  budgetLiabilityTotal: number
  investmentDraft: BudgetInvestmentDraft
  setInvestmentDraft: Dispatch<SetStateAction<BudgetInvestmentDraft>>
  addInvestment: (event: FormEvent<HTMLFormElement>) => void
  investmentRows: Array<{ project: Project; investment: NonNullable<Project['investments']>[number]; monthlyAmount: number; amortizedAmount: number; remainingValue: number }>
  removeInvestment: (projectId: string, investmentId: string) => void
  budgetDaily: boolean
  budgetDateRange: string
  budgetChartWidth: number
  budgetFlowTicks: Array<{ y: number; value: number }>
  budgetCumulativeTicks: Array<{ y: number; value: number }>
  budgetChartLeft: number
  budgetChartRight: number
  budgetCumulativeY: (value: number) => number
  budgetViewForecast: Array<{ label: string; revenue: number; spending: number; amortization: number }>
  budgetMonths: string[]
  budgetChartStep: number
  budgetChartGroupWidth: number
  budgetChartBarWidth: number
  budgetChartLabelEvery: number
  budgetMaxMonthly: number
  budgetCumulativePath: string
  budgetCumulativePoints: Array<{ value: number; x: number; monthIndex: number }>
  budgetHoveredIndex: number | null
  setBudgetHoveredIndex: Dispatch<SetStateAction<number | null>>
  budgetHoveredMonth: { label: string; revenue: number; spending: number; amortization: number } | undefined
  budgetHoveredCumulative: number | undefined
  budgetActiveProjects: number
  budgetProjects: Array<{ project: Project; revenue: number; spending: number; net: number }>
  budgetMaxProject: number
  liabilityDraft: BudgetLiabilityDraft
  setLiabilityDraft: Dispatch<SetStateAction<BudgetLiabilityDraft>>
  editingLiabilityId: string
  setEditingLiabilityId: Dispatch<SetStateAction<string>>
  addLiability: (event: FormEvent<HTMLFormElement>) => void
  beginLiabilityEdit: (projectId: string, liability: Liability) => void
  removeLiability: (projectId: string, liabilityId: string) => void
  budgetRows: Array<{ id: string; label: string; category: BudgetCategory; amount: number; detail: string; project: Project; noteId?: string }>
  setSelectedProjectId: Dispatch<SetStateAction<string>>
  setSelectedNoteId: Dispatch<SetStateAction<string>>
  setView: (view: 'projects' | 'notes') => void
}

export default function BudgetView(props: BudgetViewProps) {
  const {
    workspace, locale, t, folderPaths, budgetNotesInFolder, formatMoney, formatAxisMoney,
    openingBalance, vatRate, budgetProjectFilter, setBudgetProjectFilter, budgetCategoryFilter,
    setBudgetCategoryFilter, budgetCategoryLabel, budgetTaxMode, setBudgetTaxMode,
    budgetFolderFilter, setBudgetFolderFilter, budgetNoteFilter, setBudgetNoteFilter,
    budgetHorizon, setBudgetHorizon, budgetHorizonUnit, setBudgetHorizonUnit,
    budgetGranularity, setBudgetGranularity, setWorkspace, budgetClosingBalance, budgetTotals,
    budgetPayrollTotal, budgetRemainingValue, budgetLiabilityTotal, investmentDraft,
    setInvestmentDraft, addInvestment, investmentRows, removeInvestment, budgetDaily,
    budgetDateRange, budgetChartWidth, budgetFlowTicks, budgetCumulativeTicks,
    budgetChartLeft, budgetChartRight, budgetCumulativeY, budgetViewForecast, budgetMonths,
    budgetChartStep, budgetChartGroupWidth, budgetChartBarWidth, budgetChartLabelEvery,
    budgetMaxMonthly, budgetCumulativePath, budgetCumulativePoints, budgetHoveredIndex,
    setBudgetHoveredIndex, budgetHoveredMonth, budgetHoveredCumulative, budgetActiveProjects,
    budgetProjects, budgetMaxProject, liabilityDraft, setLiabilityDraft, editingLiabilityId,
    setEditingLiabilityId, addLiability, beginLiabilityEdit, removeLiability, budgetRows,
    setSelectedProjectId, setSelectedNoteId, setView,
  } = props

  return (
    <section className="budget-page page-enter">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{t.budgetEyebrow}</p>
          <h1>{t.budget}</h1>
          <p className="page-subtitle">{t.budgetSubtitle}</p>
        </div>
        <div className="budget-filters">
          <SlidersHorizontal size={15} aria-hidden="true" />
          <label>
            <span>{t.investmentProject}</span>
            <select value={budgetProjectFilter} onChange={(event) => setBudgetProjectFilter(event.target.value)}>
              <option value="all">{t.budgetFilterProject}</option>
              {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
          <label>
            <span>{t.budgetFilterCategory}</span>
            <select value={budgetCategoryFilter} onChange={(event) => setBudgetCategoryFilter(event.target.value)}>
              <option value="all">{t.budgetFilterType}</option>
              {Object.entries(budgetCategoryLabel).map(([category, label]) => <option key={category} value={category}>{label}</option>)}
            </select>
          </label>
          <label>
            <span>{t.budgetTaxMode}</span>
            <select value={budgetTaxMode} onChange={(event) => setBudgetTaxMode(event.target.value as BudgetTaxMode)}>
              <option value="ht">{t.budgetHt}</option>
              <option value="ttc">{t.budgetTtc} ({vatRate}%)</option>
            </select>
          </label>
          <label>
            <span>{t.budgetFilterFolder}</span>
            <select value={budgetFolderFilter} onChange={(event) => {
              setBudgetFolderFilter(event.target.value);
              setBudgetNoteFilter("all");
            }}>
              <option value="all">{t.budgetAllFolders}</option>
              <option value="__unfiled__">{t.unfiled}</option>
              {folderPaths.map((folder) => <option key={folder} value={folder}>{folder}</option>)}
            </select>
          </label>
          <label>
            <span>{t.budgetFilterNote}</span>
            <select value={budgetNoteFilter} onChange={(event) => setBudgetNoteFilter(event.target.value)}>
              <option value="all">{t.budgetAllNotes}</option>
              {budgetNotesInFolder.map((note) => <option key={note.id} value={note.id}>{note.title} · {note.folder}</option>)}
            </select>
          </label>
          <label>
            <span>{t.budgetHorizon}</span>
            <span className="budget-period-controls">
              <input
                type="number"
                min="1"
                max={budgetHorizonUnit === "month" ? 120 : 10}
                step="1"
                value={budgetHorizon}
                aria-label={t.budgetHorizon}
                onChange={(event) => {
                  const maximum = budgetHorizonUnit === "month" ? 120 : 10;
                  const amount = Number(event.target.value);
                  if (Number.isFinite(amount)) setBudgetHorizon(Math.min(maximum, Math.max(1, Math.floor(amount))));
                }}
              />
              <select value={budgetHorizonUnit} aria-label={t.budgetUnit} onChange={(event) => {
                const unit = event.target.value as BudgetHorizonUnit;
                const maximum = unit === "month" ? 120 : 10;
                setBudgetHorizonUnit(unit);
                setBudgetHorizon((current) => Math.min(current, maximum));
              }}>
                <option value="month">{t.budgetMonthsUnit}</option>
                <option value="year">{t.budgetYears}</option>
              </select>
              <select value={budgetGranularity} aria-label={t.budgetGranularity} onChange={(event) => setBudgetGranularity(event.target.value as BudgetGranularity)}>
                <option value="day">{t.budgetDailyOption}</option>
                <option value="month">{t.monthly}</option>
              </select>
            </span>
          </label>
          <button type="button" className="icon-button" title={t.resetFilters} aria-label={t.resetFilters} onClick={() => { setBudgetProjectFilter("all"); setBudgetCategoryFilter("all"); setBudgetFolderFilter("all"); setBudgetNoteFilter("all"); setBudgetTaxMode("ht"); setBudgetHorizon(12); setBudgetHorizonUnit("month"); setBudgetGranularity("month"); }}><RotateCcw size={14} /></button>
        </div>
      </div>
      <section className="budget-treasury" aria-label={t.budgetOpeningBalance}>
        <label>
          <span>{t.budgetOpeningBalance}</span>
          <span className="budget-treasury-input">
            <span>{workspace.settings.currency}</span>
            <input
              type="number"
              step="0.01"
              value={workspace.settings.openingBalance ?? 0}
              aria-label={t.budgetOpeningBalance}
              onChange={(event) => {
                const amount = Number(event.target.value);
                setWorkspace((current) => ({
                  ...current,
                  settings: { ...current.settings, openingBalance: amount },
                }));
              }}
            />
          </span>
        </label>
        <div className={`budget-treasury-closing ${budgetClosingBalance < 0 ? "budget-negative" : "budget-positive"}`} aria-live="polite">
          <span>{t.budgetClosingBalance}</span>
          <strong>{formatMoney(budgetClosingBalance)}</strong>
        </div>
        <label>
          <span>{t.budgetTaxRate}</span>
          <span className="budget-treasury-input">
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={vatRate}
              aria-label={t.budgetTaxRate}
              onChange={(event) => {
                const amount = Number(event.target.value);
                if (!Number.isFinite(amount)) return;
                setWorkspace((current) => ({
                  ...current,
                  settings: { ...current.settings, vatRate: Math.min(100, Math.max(0, amount)) },
                }));
              }}
            />
            <span>%</span>
          </span>
        </label>
        <p>{t.budgetTreasuryNote}</p>
        <p>{t.budgetTaxNote}</p>
      </section>
      <div className="budget-summary statistics-summary">
        <div className="statistics-metric"><span>{t.budgetRevenue}</span><strong>{formatMoney(budgetTotals.revenue)}</strong></div>
        <div className="statistics-metric"><span>{t.budgetSpending}</span><strong>{formatMoney(budgetTotals.spending)}</strong></div>
        <div className={`statistics-metric ${budgetTotals.revenue - budgetTotals.spending < 0 ? "budget-negative" : "budget-positive"}`}><span>{t.budgetNet}</span><strong>{formatMoney(budgetTotals.revenue - budgetTotals.spending)}</strong></div>
        <div className="statistics-metric"><span>{t.budgetPayroll}</span><strong>{formatMoney(budgetPayrollTotal)}</strong></div>
        <div className="statistics-metric"><span>{t.budgetAssets}</span><strong>{formatMoney(budgetRemainingValue)}</strong></div>
        <div className="statistics-metric"><span>{t.budgetLiabilities}</span><strong>{formatMoney(budgetLiabilityTotal)}</strong></div>
        <div className={`statistics-metric ${budgetRemainingValue - budgetLiabilityTotal < 0 ? "budget-negative" : "budget-positive"}`}><span>{t.budgetNetAssets}</span><strong>{formatMoney(budgetRemainingValue - budgetLiabilityTotal)}</strong></div>
      </div>
      <section className="budget-panel investment-manager">
        <div className="budget-panel-heading">
          <div>
            <h2>{t.investments}</h2>
            <p>{t.investmentNote}</p>
          </div>
        </div>
        <form className="budget-investment-form" onSubmit={addInvestment}>
          <label>
            <span>{t.investmentLabel}</span>
            <input value={investmentDraft.label} onChange={(event) => setInvestmentDraft((current) => ({ ...current, label: event.target.value }))} placeholder={t.investmentLabel} required disabled={!workspace.projects.length} />
          </label>
          <label>
            <span>{t.investmentProject}</span>
            <select value={investmentDraft.projectId} onChange={(event) => setInvestmentDraft((current) => ({ ...current, projectId: event.target.value }))} required disabled={!workspace.projects.length}>
              <option value="">{t.investmentProject}</option>
              {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
          <label>
            <span>{t.investmentAmount}</span>
            <input type="number" min="0.01" step="0.01" value={investmentDraft.amount} onChange={(event) => setInvestmentDraft((current) => ({ ...current, amount: event.target.value }))} placeholder="0.00" required disabled={!workspace.projects.length} />
          </label>
          <label>
            <span>{t.usefulLife}</span>
            <input type="number" min="1" step="1" value={investmentDraft.usefulLifeMonths} onChange={(event) => setInvestmentDraft((current) => ({ ...current, usefulLifeMonths: event.target.value }))} required disabled={!workspace.projects.length} />
          </label>
          <label>
            <span>{t.investmentStart}</span>
            <input type="month" value={investmentDraft.startMonth} onChange={(event) => setInvestmentDraft((current) => ({ ...current, startMonth: event.target.value }))} required disabled={!workspace.projects.length} />
          </label>
          <button className="primary-button" type="submit" disabled={!workspace.projects.length}><Plus size={15} />{t.addInvestment}</button>
        </form>
        {investmentRows.length ? (
          <div className="investment-list">
            {investmentRows.map(({ project, investment, monthlyAmount, amortizedAmount, remainingValue }) => (
              <article className="investment-row" key={investment.id}>
                <div className="investment-row-heading">
                  <div>
                    <strong>{investment.label}</strong>
                    <span>{project.icon ?? "📁"} {project.name}</span>
                  </div>
                  <button type="button" className="icon-button mini-icon" title={`${t.removeInvestment}: ${investment.label}`} aria-label={`${t.removeInvestment}: ${investment.label}`} onClick={() => removeInvestment(project.id, investment.id)}><Trash2 size={14} /></button>
                </div>
                <div className="investment-values">
                  <div><span>{t.investmentAmount}</span><strong>{formatMoney(investment.amount)}</strong></div>
                  <div><span>{t.monthlyAmortization}</span><strong>{formatMoney(monthlyAmount)}</strong></div>
                  <div><span>{t.remainingValue}</span><strong>{formatMoney(remainingValue)}</strong></div>
                </div>
                <div className="investment-progress" role="img" aria-label={`${t.amortizedValue}: ${formatMoney(amortizedAmount)} / ${formatMoney(investment.amount)}`}>
                  <span style={{ width: `${amortizedAmount / investment.amount * 100}%` }} />
                </div>
                <div className="investment-row-footer">
                  <span>{t.amortizedValue}: {formatMoney(amortizedAmount)}</span>
                  <span>{t.usefulLife}: {investment.usefulLifeMonths}</span>
                  <span>{t.investmentStart}: {new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" }).format(new Date(Number(investment.startMonth.slice(0, 4)), Number(investment.startMonth.slice(5, 7)) - 1, 1))}</span>
                </div>
              </article>
            ))}
          </div>
        ) : <p className="budget-empty">{workspace.projects.length ? t.noInvestments : t.budgetNoProjects}</p>}
      </section>
      <div className="budget-grid">
        <section className="budget-panel budget-chart-panel">
          <div className="budget-panel-heading">
            <div>
              <h2>{budgetDaily ? t.budgetDaily : t.budgetMonthly}</h2>
              <p>{budgetDaily ? t.budgetDailyNote : t.budgetMonthlyNote}</p>
              <small className="budget-chart-range">{budgetDateRange}</small>
            </div>
            <div className="budget-legend">
              <span><i className="budget-legend-revenue" />{t.budgetRevenueSeries}</span>
              <span><i className="budget-legend-spending" />{t.budgetSpendingSeries}</span>
              <span><i className="budget-legend-amortization" />{t.budgetAmortization}</span>
              <span><i className="budget-legend-cumulative" />{t.budgetCumulativeNet}</span>
            </div>
          </div>
          <div className="budget-chart-scroll">
            <svg className="budget-chart" style={{ width: `${budgetChartWidth}px`, maxWidth: "none" }} viewBox={`0 0 ${budgetChartWidth} 230`} role="img" aria-labelledby="budget-chart-title budget-chart-description">
              <title id="budget-chart-title">{budgetDaily ? t.budgetDaily : t.budgetMonthly}</title>
              <desc id="budget-chart-description">{budgetDaily ? t.budgetDailyNote : t.budgetMonthlyNote}</desc>
              {budgetFlowTicks.map(({ y, value }, tickIndex) => (
                <g key={`flow-tick-${tickIndex}`}>
                  <line x1={budgetChartLeft} x2={budgetChartRight} y1={y} y2={y} className="budget-gridline" />
                  <text x={budgetChartLeft - 7} y={y + 3} className="budget-axis-label budget-axis-label-left">{formatAxisMoney(value)}</text>
                </g>
              ))}
              {budgetCumulativeTicks.map(({ y, value }, tickIndex) => (
                <text key={`cumulative-tick-${tickIndex}`} x={budgetChartRight + 7} y={y + 3} className="budget-axis-label budget-axis-label-right">{formatAxisMoney(value)}</text>
              ))}
              <line x1={budgetChartLeft} x2={budgetChartRight} y1={budgetCumulativeY(0)} y2={budgetCumulativeY(0)} className="budget-zero-line" />
              {budgetViewForecast.map((month, monthIndex) => {
                const x = budgetChartLeft + monthIndex * budgetChartStep + (budgetChartStep - budgetChartGroupWidth) / 2;
                const revenueHeight = month.revenue / budgetMaxMonthly * 135;
                const spendingHeight = month.spending / budgetMaxMonthly * 135;
                const amortizationHeight = month.amortization / budgetMaxMonthly * 135;
                return (
                  <g
                    key={`${budgetMonths[monthIndex]}-${monthIndex}`}
                    role="group"
                    tabIndex={0}
                    aria-label={`${budgetMonths[monthIndex]} · ${t.budgetRevenueSeries}: ${formatMoney(month.revenue)} · ${t.budgetSpendingSeries}: ${formatMoney(month.spending)}`}
                    onMouseEnter={() => setBudgetHoveredIndex(monthIndex)}
                    onMouseLeave={() => setBudgetHoveredIndex(null)}
                    onFocus={() => setBudgetHoveredIndex(monthIndex)}
                    onBlur={() => setBudgetHoveredIndex(null)}
                  >
                    <rect x={x} y={167 - revenueHeight} width={budgetChartBarWidth} height={revenueHeight} rx="2" className="budget-bar-revenue">
                      <title>{`${budgetMonths[monthIndex]} · ${t.budgetRevenueSeries}: ${formatMoney(month.revenue)}`}</title>
                    </rect>
                    <rect x={x + budgetChartBarWidth + 4} y={167 - spendingHeight} width={budgetChartBarWidth} height={spendingHeight} rx="2" className="budget-bar-spending">
                      <title>{`${budgetMonths[monthIndex]} · ${t.budgetSpendingSeries}: ${formatMoney(month.spending)}`}</title>
                    </rect>
                    <rect x={x + (budgetChartBarWidth + 4) * 2} y={167 - amortizationHeight} width={budgetChartBarWidth} height={amortizationHeight} rx="2" className="budget-bar-amortization">
                      <title>{`${budgetMonths[monthIndex]} · ${t.budgetAmortization}: ${formatMoney(month.amortization)}`}</title>
                    </rect>
                    {monthIndex % budgetChartLabelEvery === 0 && <text x={x + budgetChartGroupWidth / 2} y="196" className="budget-month-label">{budgetMonths[monthIndex]}</text>}
                  </g>
                );
              })}
              <path d={budgetCumulativePath} className="budget-cumulative-line" />
              {budgetCumulativePoints.map((point) => (
                <circle
                  key={point.monthIndex}
                  cx={point.x}
                  cy={budgetCumulativeY(point.value)}
                  r="3"
                  className="budget-cumulative-point"
                  tabIndex={0}
                  aria-label={`${budgetMonths[point.monthIndex]} · ${t.budgetCumulativeNet}: ${formatMoney(point.value)}`}
                  onMouseEnter={() => setBudgetHoveredIndex(point.monthIndex)}
                  onMouseLeave={() => setBudgetHoveredIndex(null)}
                  onFocus={() => setBudgetHoveredIndex(point.monthIndex)}
                  onBlur={() => setBudgetHoveredIndex(null)}
                >
                  <title>{`${budgetMonths[point.monthIndex]} · ${t.budgetCumulativeNet}: ${formatMoney(point.value)}`}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="budget-chart-readout" role="status" aria-live="polite">
            {budgetHoveredMonth && budgetHoveredIndex !== null ? (
              <>
                <strong>{budgetMonths[budgetHoveredIndex]}</strong>
                <span>{t.budgetRevenueSeries} {formatMoney(budgetHoveredMonth.revenue)}</span>
                <span>{t.budgetSpendingSeries} {formatMoney(budgetHoveredMonth.spending)}</span>
                <span>{t.budgetAmortization} {formatMoney(budgetHoveredMonth.amortization)}</span>
                <span>{t.budgetCumulativeNet} {formatMoney(budgetHoveredCumulative ?? openingBalance)}</span>
              </>
            ) : <span>{t.budgetChartHoverHint}</span>}
          </div>
          {budgetActiveProjects === 0 && <p className="budget-empty">{t.budgetNoBudget}</p>}
        </section>
        <section className="budget-panel budget-project-panel">
          <div className="budget-panel-heading">
            <div>
              <h2>{t.budgetByProject}</h2>
              <p>{formatMoney(budgetTotals.revenue)} {t.budgetRevenueSeries.toLocaleLowerCase(locale)} · {formatMoney(budgetTotals.spending)} {t.budgetSpendingSeries.toLocaleLowerCase(locale)}</p>
            </div>
          </div>
          {budgetProjects.length ? (
            <div className="budget-project-list">
              {budgetProjects.map(({ project, revenue, spending, net }) => (
                <div className="budget-project-row" key={project.id}>
                  <div className="budget-project-meta">
                    <span>{project.icon ?? "📁"} {project.name}</span>
                    <strong className={net < 0 ? "budget-negative" : "budget-positive"}>{formatMoney(net)}</strong>
                  </div>
                  <div className="budget-project-track" aria-label={`${t.budgetRevenueSeries}: ${formatMoney(revenue)}, ${t.budgetSpendingSeries}: ${formatMoney(spending)}`}>
                    <span className="budget-project-revenue" style={{ width: `${revenue / budgetMaxProject * 100}%` }} />
                    <span className="budget-project-spending" style={{ width: `${spending / budgetMaxProject * 100}%` }} />
                  </div>
                  <div className="budget-project-values">
                    <span>{t.budgetRevenueSeries} {formatMoney(revenue)}</span>
                    <span>{t.budgetSpendingSeries} {formatMoney(spending)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="budget-empty">{t.budgetNoProjects}</p>}
        </section>
      </div>
      <section className="budget-panel budget-debt-panel">
        <div className="budget-panel-heading">
          <div>
            <h2>{t.budgetLiabilities}</h2>
            <p>{t.budgetDebtBalance} · {t.budgetDebtPayment} · {t.budgetDebtRate}</p>
          </div>
        </div>
        <form className="budget-liability-form" onSubmit={addLiability}>
          <label><span>{t.budgetDebtName}</span><input value={liabilityDraft.label} onChange={(event) => setLiabilityDraft((current) => ({ ...current, label: event.target.value }))} required disabled={!workspace.projects.length} /></label>
          <label><span>{t.investmentProject}</span><select value={liabilityDraft.projectId} onChange={(event) => setLiabilityDraft((current) => ({ ...current, projectId: event.target.value }))} required disabled={!workspace.projects.length || Boolean(editingLiabilityId)}><option value="">{t.investmentProject}</option>{workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
          <label><span>{t.budgetDebtBalance}</span><input type="number" min="0.01" step="0.01" value={liabilityDraft.balance} onChange={(event) => setLiabilityDraft((current) => ({ ...current, balance: event.target.value }))} required disabled={!workspace.projects.length} /></label>
          <label><span>{t.budgetDebtPayment}</span><input type="number" min="0" step="0.01" value={liabilityDraft.monthlyPayment} onChange={(event) => setLiabilityDraft((current) => ({ ...current, monthlyPayment: event.target.value }))} disabled={!workspace.projects.length} /></label>
          <label><span>{t.budgetDebtRate}</span><input type="number" min="0" step="0.01" value={liabilityDraft.annualRate} onChange={(event) => setLiabilityDraft((current) => ({ ...current, annualRate: event.target.value }))} disabled={!workspace.projects.length} /></label>
          <label><span>{t.budgetLinkNote}</span><select value={liabilityDraft.linkedNoteId} onChange={(event) => setLiabilityDraft((current) => ({ ...current, linkedNoteId: event.target.value }))}><option value="">{t.noConnections}</option>{workspace.notes.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}</select></label>
          <div className="budget-liability-actions"><button className="primary-button" type="submit" disabled={!workspace.projects.length}>{editingLiabilityId ? <Pencil size={14} /> : <Plus size={15} />}{editingLiabilityId ? t.budgetEditDebt : t.budgetAddDebt}</button>{editingLiabilityId && <button className="secondary-button" type="button" onClick={() => { setEditingLiabilityId(""); setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" })); }}>{t.cancel}</button>}</div>
        </form>
      </section>
      <section className="budget-panel budget-register-panel">
        <div className="budget-panel-heading">
          <div><h2>{t.budgetRegister}</h2><p>{budgetRows.length} · {workspace.notes.length} {t.notes.toLocaleLowerCase(locale)}</p></div>
        </div>
        {budgetRows.length ? (
          <div className="budget-register-scroll">
            <table className="budget-register">
              <thead><tr><th>{t.budgetRegister}</th><th>{t.budgetFilterType}</th><th>{t.investmentProject}</th><th>{t.amount}</th><th>{t.budgetLinkNote}</th><th aria-label={t.remove}></th></tr></thead>
              <tbody>{budgetRows.map((row) => {
                const sourceNote = row.noteId ? workspace.notes.find((note) => note.id === row.noteId) : undefined;
                return <tr key={`${row.category}:${row.id}`}>
                  <td><strong>{row.label}</strong><small>{row.detail}</small></td>
                  <td><span className={`budget-category budget-category-${row.category}`}>{budgetCategoryLabel[row.category]}</span></td>
                  <td><button type="button" className="budget-project-link" onClick={() => { setSelectedProjectId(row.project.id); setView("projects"); }}>{row.project.name}</button></td>
                  <td className={row.category === "expense" || row.category === "salary" || row.category === "liability" ? "budget-negative" : "budget-positive"}>{formatMoney(row.amount)}</td>
                  <td>{sourceNote ? <button type="button" className="budget-source-link" title={t.budgetOpenSource} onClick={() => { setSelectedNoteId(sourceNote.id); setView("notes"); }}><FileText size={13} />{sourceNote.title}</button> : <span className="budget-unlinked">{t.noConnections}</span>}</td>
                  <td>{row.category === "liability" && (() => {
                    const liability = row.project.liabilities?.find((item) => item.id === row.id);
                    return liability && !liability.sourceNoteId ? <div className="budget-register-actions">
                      <button type="button" className="icon-button mini-icon" title={`${t.budgetEditDebt}: ${row.label}`} aria-label={`${t.budgetEditDebt}: ${row.label}`} onClick={() => beginLiabilityEdit(row.project.id, liability)}><Pencil size={13} /></button>
                      <button type="button" className="icon-button mini-icon" title={`${t.remove}: ${row.label}`} aria-label={`${t.remove}: ${row.label}`} onClick={() => removeLiability(row.project.id, row.id)}><Trash2 size={14} /></button>
                    </div> : null;
                  })()}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        ) : <p className="budget-empty">{t.budgetNoRows}</p>}
      </section>
    </section>
  )
}
