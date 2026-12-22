import React, { useEffect, useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Button,
  Typography,
  CircularProgress
} from "@material-ui/core";
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

const formatCurrency = (val) =>
  Number(val || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function CaptureOverviewTab({ overview, onRefresh }) {
  const [traffic, setTraffic] = useState(null);
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");

  const loadTraffic = async () => {
    setLoadingTraffic(true);
    try {
      const data = await captureService.getTrafficDashboard({
        since: since || undefined,
        until: until || undefined
      });
      setTraffic(data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar dashboard de tráfego pago.");
    } finally {
      setLoadingTraffic(false);
    }
  };

  useEffect(() => {
    loadTraffic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kpis = [
    { label: "Formulários Ativos", value: `${overview?.activeFormsCount ?? 0} / ${overview?.formsCount ?? 0}` },
    { label: "Leads Capturados", value: overview?.submissionsCount ?? 0 },
    { label: "Qualificados", value: overview?.qualifiedCount ?? 0 },
    { label: "Oportunidades CRM", value: overview?.leadsCreatedCount ?? 0 },
    { label: "Eventos CAPI Enviados", value: overview?.capiSentCount ?? 0 },
    { label: "Cliques Links UTM", value: overview?.trackingClicks ?? 0 },
    { label: "Conversas UTM", value: overview?.trackingConversations ?? 0 },
    { label: "Visitas Landing Pages", value: overview?.landingViews ?? 0 }
  ];

  const totals = traffic?.totals || {};
  const campaigns = Array.isArray(traffic?.campaigns) ? traffic.campaigns : [];

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={20}>
      <Grid container spacing={2}>
        {kpis.map((kpi) => (
          <Grid item xs={6} sm={4} md={3} key={kpi.label}>
            <Card variant="outlined" style={{ borderRadius: 12 }}>
              <CardContent style={{ padding: 16 }}>
                <Typography variant="caption" color="textSecondary">
                  {kpi.label}
                </Typography>
                <Typography variant="h5" style={{ fontWeight: 700, marginTop: 4 }}>
                  {kpi.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={12} mb={2}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Dashboard de Tráfego Pago (Meta Ads + CRM)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Investimento, CPL, leads capturados, qualificados, vendas e receita por campanha.
            </Typography>
          </Box>
          <Box display="flex" alignItems="center" gridGap={8} flexWrap="wrap">
            <TextField
              type="date"
              label="De"
              size="small"
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={since}
              onChange={(e) => setSince(e.target.value)}
            />
            <TextField
              type="date"
              label="Até"
              size="small"
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
            <Button variant="contained" color="primary" onClick={() => { loadTraffic(); onRefresh && onRefresh(); }}>
              Atualizar
            </Button>
          </Box>
        </Box>

        <Grid container spacing={2} style={{ marginBottom: 16 }}>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">Investimento</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{formatCurrency(totals.spend)}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">CPL Médio</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{formatCurrency(totals.cpl)}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">Leads</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{totals.leads ?? 0}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">Qualificados</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{totals.qualified ?? 0}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">Vendas Ganhas</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{totals.sales ?? 0}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={6} sm={4} md={2}>
            <Paper variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
              <Typography variant="caption" color="textSecondary">Receita</Typography>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{formatCurrency(totals.revenue)}</Typography>
            </Paper>
          </Grid>
        </Grid>

        {loadingTraffic ? (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Campanha</TableCell>
                  <TableCell align="right">Investimento</TableCell>
                  <TableCell align="right">Leads</TableCell>
                  <TableCell align="right">CPL</TableCell>
                  <TableCell align="right">Qualificados</TableCell>
                  <TableCell align="right">Vendas</TableCell>
                  <TableCell align="right">Receita</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {campaigns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      <Typography variant="body2" color="textSecondary" style={{ padding: 16 }}>
                        Conecte uma Conta de Anúncios na aba Meta Lead Ads / CAPI ou capture leads com UTM de campanha para acompanhar os resultados aqui.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  campaigns.map((c) => (
                    <TableRow key={c.campaignName}>
                      <TableCell>{c.campaignName}</TableCell>
                      <TableCell align="right">{formatCurrency(c.spend)}</TableCell>
                      <TableCell align="right">{c.leads}</TableCell>
                      <TableCell align="right">{formatCurrency(c.cpl)}</TableCell>
                      <TableCell align="right">{c.qualified}</TableCell>
                      <TableCell align="right">{c.sales}</TableCell>
                      <TableCell align="right">{formatCurrency(c.revenue)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
          Últimas Capturas Recebidas
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data</TableCell>
                <TableCell>Origem</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Score</TableCell>
                <TableCell align="center">Qualificado</TableCell>
                <TableCell>ID CRM</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(overview?.recentSubmissions || []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="textSecondary" style={{ padding: 12 }}>
                      Nenhuma captura registrada ainda.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                (overview?.recentSubmissions || []).map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell>{new Date(sub.createdAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{sub.sourceType}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={sub.status}
                        color={sub.status === "error" ? "secondary" : sub.status === "created" ? "primary" : "default"}
                      />
                    </TableCell>
                    <TableCell align="center">{sub.computedScore ?? sub.score ?? 0}</TableCell>
                    <TableCell align="center">{sub.qualified ? "Sim" : "Não"}</TableCell>
                    <TableCell>{sub.leadSaleId ? `Oportunidade #${sub.leadSaleId}` : sub.contactId ? `Contato #${sub.contactId}` : "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
