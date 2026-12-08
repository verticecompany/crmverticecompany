import React, { useMemo } from "react";
import { makeStyles } from "@material-ui/core/styles";
import clsx from "clsx";

/**
 * Faixa de KPIs da Início (visual Cemdash): título + "•••", valor grande,
 * selo de variação (quando há dado real para calcular) e legenda.
 * Espelha fielmente o `kpi()` do modelo de referência (dashhome.js),
 * só que alimentado pelos dados reais do CRM.
 */
const useStyles = makeStyles((theme) => ({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 12,
    margin: theme.spacing(0, 2, 1.5),
    [theme.breakpoints.down("sm")]: {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    },
    [theme.breakpoints.down("xs")]: {
      gridTemplateColumns: "1fr",
    },
  },
  tile: {
    background: theme.palette.background.paper,
    border: `1px solid ${theme.palette.hairline || theme.palette.divider}`,
    borderRadius: 14,
    padding: "14px 16px",
    boxShadow: "none",
    minWidth: 0,
  },
  head: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  title: {
    fontSize: 12.5,
    fontWeight: 500,
    color: theme.palette.mutedText || theme.palette.text.secondary,
    letterSpacing: "-0.005em",
  },
  dots: {
    fontSize: 13,
    color: theme.palette.mutedText || theme.palette.text.secondary,
    lineHeight: 1,
  },
  value: {
    fontSize: 24,
    fontWeight: 600,
    letterSpacing: "-0.01em",
    color: theme.palette.text.primary,
    display: "block",
    marginBottom: 4,
    fontVariantNumeric: "tabular-nums",
  },
  delta: {
    display: "inline-flex",
    alignItems: "center",
    gap: 3,
    fontSize: 12,
    fontWeight: 600,
    padding: "1px 6px",
    borderRadius: 6,
    marginRight: 6,
  },
  deltaUp: {
    color: theme.palette.statusOk,
    backgroundColor: theme.palette.statusOkSoft,
  },
  deltaDown: {
    color: theme.palette.statusBad,
    backgroundColor: theme.palette.statusBadSoft,
  },
  caption: {
    fontSize: 11.5,
    color: theme.palette.mutedText || theme.palette.text.secondary,
  },
}));

function Tile({ classes, title, value, delta }) {
  const hasDelta = delta != null && Number.isFinite(delta.pct) && delta.pct !== 0;
  return (
    <div className={classes.tile}>
      <div className={classes.head}>
        <span className={classes.title}>{title}</span>
        <span className={classes.dots} aria-hidden>•••</span>
      </div>
      <span className={classes.value}>{value}</span>
      <div>
        {hasDelta && (
          <span
            className={clsx(classes.delta, delta.pct > 0 ? classes.deltaUp : classes.deltaDown)}
          >
            {delta.pct > 0 ? "↗" : "↘"} {Math.abs(delta.pct)}%
          </span>
        )}
        <span className={classes.caption}>
          {hasDelta ? "Em relação à semana passada" : " "}
        </span>
      </div>
    </div>
  );
}

function currencyBRL(n) {
  return (Number(n) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

function weekOverWeekPct(dates) {
  const now = moment0();
  const start7 = now.clone().subtract(7, "days");
  const start14 = now.clone().subtract(14, "days");
  let thisWeek = 0;
  let lastWeek = 0;
  dates.forEach((d) => {
    if (!d) return;
    const m = moment0(d);
    if (!m.isValid()) return;
    if (m.isAfter(start7)) thisWeek += 1;
    else if (m.isAfter(start14)) lastWeek += 1;
  });
  if (!lastWeek) return null;
  return Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
}

// moment já é dependência do projeto (usado no restante do Dashboard);
// importar aqui de forma isolada evita acoplar este arquivo ao index.js.
import moment from "moment";
function moment0(d) {
  return d ? moment(d) : moment();
}

export default function KpiHome({ leadsSales, leadsLoading, atividadesAbertas, atendimentosAbertos }) {
  const classes = useStyles();

  const { valorFunil, leadsFunil, valorDelta, leadsDelta } = useMemo(() => {
    const arr = Array.isArray(leadsSales) ? leadsSales : [];
    const valor = arr.reduce((sum, l) => sum + (Number(l.value) || 0), 0);
    const dates = arr.map((l) => l.createdAt || l.createdat || l.created_at);
    const pct = weekOverWeekPct(dates);
    return {
      valorFunil: valor,
      leadsFunil: arr.length,
      valorDelta: pct != null ? { pct } : null,
      leadsDelta: pct != null ? { pct } : null,
    };
  }, [leadsSales]);

  return (
    <div className={classes.grid}>
      <Tile
        classes={classes}
        title="Valor no funil"
        value={leadsLoading ? "—" : currencyBRL(valorFunil)}
        delta={valorDelta}
      />
      <Tile
        classes={classes}
        title="Leads no funil"
        value={leadsLoading ? "—" : String(leadsFunil)}
        delta={leadsDelta}
      />
      <Tile
        classes={classes}
        title="Atividades em aberto"
        value={String(atividadesAbertas ?? 0)}
        delta={null}
      />
      <Tile
        classes={classes}
        title="Atendimentos abertos"
        value={String(atendimentosAbertos ?? 0)}
        delta={null}
      />
    </div>
  );
}
