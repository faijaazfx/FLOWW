//+------------------------------------------------------------------+
//| FLOWW EA 1.6 - FLOWW by SkyRunners                               |
//| Voert de FLOWW-signalen uit die je in de app bevestigt, en       |
//| stuurt je echte saldo, equity en open trades terug naar de app.  |
//|                                                                  |
//| Wat de EA doet (alleen op dit account, alleen dit symbool):      |
//|  - nieuwe trade openen met jouw vaste lots, SL en TP             |
//|  - na TP1 de stop loss verplaatsen (winstbescherming)            |
//|  - sluiten als het signaal sluit                                 |
//| Veiligheid:                                                      |
//|  - nooit twee keer dezelfde order (commentaar FLOWW#<nummer>)    |
//|  - niet instappen als de prijs te ver van de entry ligt          |
//|  - niet instappen als de prijs al voorbij de stop loss is        |
//|  - nooit meer lots dan "Max lots per trade"                      |
//|  - nooit meer risico dan "Max risico per trade" van je saldo      |
//|  - sluit nooit trades die je zelf in MT5 opent; hun SL/TP past    |
//|    hij alleen aan als jij dat in de app doet (uit te zetten)      |
//| Je eigen MT5-trades op goud gaan (alleen lezen) naar je journal,  |
//| ook als je in MT5 de SL/TP aanpast of de trade sluit.             |
//| Live koers elke seconde naar de app (instelbaar).                 |
//| Candles van 4XC (5m t/m 1D, met spread) naar de app: grafiek,     |
//| replay en backtests op de koers van je eigen broker.              |
//|                                                                  |
//| Eenmalig nodig: Extra > Opties > Expert Advisors >               |
//|  "WebRequest toestaan voor deze URL's" met:                      |
//|  https://jeckhbbhylzbxslcnwnp.supabase.co                        |
//+------------------------------------------------------------------+
#property copyright "FLOWW by SkyRunners"
#property version   "1.60"
#property description "FLOWW EA: voert FLOWW-signalen uit die je in de app bevestigt."

#include <Trade/Trade.mqh>

input string InpKey      = "";     // Koppelcode uit de FLOWW-app
input string InpSymbol   = "";     // Symbool (leeg = symbool van deze chart)
input int    InpPxMs     = 1000;   // Live koers naar de app: elke zoveel milliseconden (min 250)
input int    InpFullSec  = 15;     // Volledige check (saldo, posities): elke zoveel seconden (min 10)
input double InpMaxLots  = 0.50;   // Veiligheid: max lots per trade
input double InpMaxRisk  = 50.0;   // Veiligheid: max risico per trade (% van saldo)
input bool   InpSyncOwn  = true;   // Eigen MT5-trades op goud naar het FLOWW-journal
input int    InpSlipPts  = 50;     // Max slippage (points)
input long   InpMagic    = 20261217; // Magic number (niet veranderen)
input bool   InpEditOwn  = true;     // SL/TP van je eigen MT5-trades aanpassen als jij dat in de app doet

#define FLOWW_URL "https://jeckhbbhylzbxslcnwnp.supabase.co/functions/v1/floww-ea"
#define FLOWW_PX  "https://jeckhbbhylzbxslcnwnp.supabase.co/rest/v1/rpc/floww_ea_px"
#define FLOWW_BARS "https://jeckhbbhylzbxslcnwnp.supabase.co/rest/v1/rpc/floww_ea_bars"
#define FLOWW_LAST "https://jeckhbbhylzbxslcnwnp.supabase.co/rest/v1/rpc/floww_ea_bars_last"
#define FLOWW_PUB "sb_publishable_nT8VAncmR7BD7_p_p_3eLw_HveSUKFx"   // openbare sleutel van de app (geen geheim)
#define FLOWW_VER "1.6"

CTrade   g_trade;
string   g_sym      = "";
string   g_mode     = "?";
double   g_maxDev   = 3.0;
string   g_err      = "";
string   g_status   = "Starten...";
datetime g_lastOk   = 0;
ulong    g_known[];          // posities van de EA bij de vorige check
string   g_closedJson = "";  // net gesloten posities die nog naar de app moeten
int      g_okCount  = 0;
ulong    g_mknown[];         // eigen (handmatige) goudposities bij de vorige check
string   g_mclosedJson = ""; // net gesloten eigen posities die nog naar de app moeten
bool     g_inPoll   = false;
ulong    g_lastPx   = 0;     // laatste keer koers verstuurd (ms)
ulong    g_lastFull = 0;     // laatste volledige check (ms)
double   g_lastBid  = 0;
int      g_pxFail   = 0;
//--- candles naar de app (grafiek, replay en backtests op de koers van 4XC)
#define NTF 6
string          g_tfName[NTF] = {"5", "15", "30", "60", "240", "D"};
ENUM_TIMEFRAMES g_tfPer[NTF]  = {PERIOD_M5, PERIOD_M15, PERIOD_M30, PERIOD_H1, PERIOD_H4, PERIOD_D1};
int             g_tfDays[NTF] = {395, 1450, 4300, 4300, 4300, 4300};   // zoveel dagen terug (als 4XC het heeft)
// per tijdvak twee stukken: eerst van de laatste candle in de app tot nu, daarna de oudere geschiedenis
datetime        g_rgFrom[2 * NTF];
datetime        g_rgTo[2 * NTF];
int             g_rgTf[2 * NTF];
int             g_rgN      = 0;
int             g_barState = 0;    // 0 = vragen wat de app al heeft, 1 = geschiedenis sturen, 2 = alleen bijwerken
int             g_barIdx   = 0;
long            g_barDone  = 0;    // seconden geschiedenis al verwerkt (voor het percentage)
long            g_barTotal = 0;
ulong           g_lastBars = 0;
ulong           g_lastLive = 0;
int             g_barFail  = 0;    // versturen mislukt
int             g_cpFail   = 0;    // MT5 had de geschiedenis nog niet klaar

string BarsStatus();
bool IsOwnGold();
void Poll();   // vooruit gedeclareerd: de snelle koers-update roept hem aan als er een opdracht klaarstaat

//--- hulpfuncties ----------------------------------------------------
string Esc(string s)
  {
   StringReplace(s, "\\", "\\\\");
   StringReplace(s, "\"", "\\\"");
   StringReplace(s, "\r", " ");
   StringReplace(s, "\n", " ");
   return s;
  }
string D(double v, int dg = 2) { return DoubleToString(v, dg); }

string ModeName(string m)
  {
   if(m == "confirm") return "Een tik in de app";
   if(m == "auto")    return "Automatisch";
   if(m == "sync")    return "Alleen saldo";
   if(m == "off")     return "Uit";
   return m;
  }

void Show()
  {
   string t = "FLOWW EA " + FLOWW_VER + "  |  " + g_sym + "\n";
   t += "Status: " + g_status + "\n";
   t += "Modus: " + ModeName(g_mode) + "\n";
   if(g_lastOk > 0) t += "Laatste verbinding: " + TimeToString(g_lastOk, TIME_SECONDS) + "\n";
   t += "Max risico per trade: " + D(InpMaxRisk, 1) + "%  |  eigen trades naar journal: " + (InpSyncOwn ? "aan" : "uit") + "\n";
   t += "Live koers: elke " + IntegerToString(InpPxMs < 250 ? 250 : InpPxMs) + " ms" + (g_pxFail > 3 ? "  (lukt nu niet)" : "") + "\n";
   t += "Candles naar de app: " + BarsStatus() + "\n";
   if(g_err != "") t += "Let op: " + g_err + "\n";
   Comment(t);
  }

//--- HTTP naar de FLOWW-app -------------------------------------------
int Http(string body, string &resp)
  {
   char data[];
   char result[];
   string rh;
   int n = StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(n > 0) ArrayResize(data, n - 1); // zonder afsluitende 0
   string headers = "Content-Type: application/json\r\nX-FLOWW-Key: " + InpKey + "\r\n";
   ResetLastError();
   int code = WebRequest("POST", FLOWW_URL, headers, 10000, data, result, rh);
   if(code == -1)
     {
      int e = GetLastError();
      if(e == 4014) resp = "WebRequest staat uit: voeg https://jeckhbbhylzbxslcnwnp.supabase.co toe bij Extra > Opties > Expert Advisors";
      else resp = "Geen verbinding (fout " + IntegerToString(e) + ")";
      return -1;
     }
   resp = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   return code;
  }

// snelle koers-update: één klein verzoek rechtstreeks naar de database (geen zware check)
bool SendPx()   // true = er is echt iets verstuurd
  {
   MqlTick tk;
   if(!SymbolInfoTick(g_sym, tk) || tk.bid <= 0) return false;
   ulong now = GetTickCount64();
   if(tk.bid == g_lastBid && now - g_lastPx < 10000) return false;   // niets veranderd: alleen elke 10 s een teken van leven
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   long age = (long)(TimeTradeServer() - tk.time);
   if(age < 0) age = 0;
   string body = "{\"p_key\":\"" + Esc(InpKey) + "\",\"p_bid\":" + D(tk.bid, dg) + ",\"p_ask\":" + D(tk.ask, dg) + ",\"p_age\":" + IntegerToString(age) + "}";
   char data[];
   char result[];
   string rh;
   int n = StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(n > 0) ArrayResize(data, n - 1);
   string headers = "Content-Type: application/json\r\napikey: " + FLOWW_PUB + "\r\n";
   ResetLastError();
   int code = WebRequest("POST", FLOWW_PX, headers, 3000, data, result, rh);
   g_lastPx = now;
   if(code != 200) { g_pxFail++; return true; }
   g_pxFail = 0;
   g_lastBid = tk.bid;
   string r = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   StringReplace(r, "\"", "");
   string f[];
   if(StringSplit(r, '|', f) >= 3 && f[0] == "OK")
     {
      g_mode = f[1];
      if(StringToInteger(f[2]) > 0) Poll();   // er staat een opdracht klaar: meteen ophalen
     }
   return true;
  }

void Report(string id, bool ok, ulong ticket, double price, double lots, string info)
  {
   string b = "{\"a\":\"report\",\"id\":" + id + ",\"ok\":" + (ok ? "true" : "false");
   if(ticket > 0) b += ",\"ticket\":\"" + IntegerToString((long)ticket) + "\"";
   if(price > 0) b += ",\"price\":" + D(price, (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS));
   if(lots > 0) b += ",\"lots\":" + D(lots);
   b += ",\"info\":\"" + Esc(info) + "\"}";
   string r;
   int code = Http(b, r);
   Print("FLOWW report #", id, " ", (ok ? "OK" : "MISLUKT"), " ", info, " -> ", code, " ", r);
  }

//--- posities van de EA ------------------------------------------------
bool IsMine()
  {
   return PositionGetString(POSITION_SYMBOL) == g_sym && PositionGetInteger(POSITION_MAGIC) == InpMagic;
  }

// positie zoeken op ticket, of anders op commentaar FLOWW#<id>
ulong FindPos(string ticket, string tag)
  {
   if(ticket != "")
     {
      ulong tk = (ulong)StringToInteger(ticket);
      if(tk > 0 && PositionSelectByTicket(tk) && IsMine()) return tk;
     }
   if(tag == "") return 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0) continue;
      if(!IsMine()) continue;
      if(PositionGetString(POSITION_COMMENT) == tag) return tk;
     }
   return 0;
  }

// is deze order al eerder geopend (ook als hij inmiddels dicht is)?
ulong OpenedBefore(string tag, double &price)
  {
   price = 0;
   if(!HistorySelect(TimeCurrent() - 14 * 86400, TimeCurrent() + 86400)) return 0;
   int n = HistoryDealsTotal();
   for(int i = n - 1; i >= 0; i--)
     {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      if(HistoryDealGetInteger(d, DEAL_MAGIC) != InpMagic) continue;
      if(HistoryDealGetInteger(d, DEAL_ENTRY) != DEAL_ENTRY_IN) continue;
      if(HistoryDealGetString(d, DEAL_COMMENT) != tag) continue;
      price = HistoryDealGetDouble(d, DEAL_PRICE);
      return (ulong)HistoryDealGetInteger(d, DEAL_POSITION_ID);
     }
   return 0;
  }

double NormLots(double lots)
  {
   double mn = SymbolInfoDouble(g_sym, SYMBOL_VOLUME_MIN);
   double mx = SymbolInfoDouble(g_sym, SYMBOL_VOLUME_MAX);
   double st = SymbolInfoDouble(g_sym, SYMBOL_VOLUME_STEP);
   if(st <= 0) st = 0.01;
   lots = MathFloor(lots / st + 1e-9) * st;
   if(lots < mn) lots = mn;
   if(lots > mx) lots = mx;
   return NormalizeDouble(lots, 2);
  }

//--- opdrachten uitvoeren ----------------------------------------------
void DoOpen(string id, string side, double lots, double entry, double sl, double tp)
  {
   string tag = "FLOWW#" + id;
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   // 1. al gedaan? (bijv. na een herstart)
   ulong tk = FindPos("", tag);
   if(tk > 0) { Report(id, true, tk, PositionGetDouble(POSITION_PRICE_OPEN), PositionGetDouble(POSITION_VOLUME), "stond al open"); return; }
   double pBefore;
   ulong was = OpenedBefore(tag, pBefore);
   if(was > 0) { Report(id, true, was, pBefore, lots, "was al geopend"); return; }
   // 2. controles
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))
     { g_err = "Algo Trading staat uit: zet de knop Algo Trading aan"; return; } // later opnieuw
   if(lots > InpMaxLots + 1e-9) { Report(id, false, 0, 0, 0, "meer lots (" + D(lots) + ") dan je maximum in de EA (" + D(InpMaxLots) + ")"); return; }
   lots = NormLots(lots);
   MqlTick tick;
   if(!SymbolInfoTick(g_sym, tick)) return;
   bool buy = (side == "BUY");
   double px = buy ? tick.ask : tick.bid;
   if(px <= 0) return;
   if(buy && sl >= px)  { Report(id, false, 0, 0, 0, "prijs (" + D(px, dg) + ") staat al onder de stop loss"); return; }
   if(!buy && sl <= px) { Report(id, false, 0, 0, 0, "prijs (" + D(px, dg) + ") staat al boven de stop loss"); return; }
   if(tp > 0 && buy && tp <= px)  { Report(id, false, 0, 0, 0, "prijs (" + D(px, dg) + ") is al voorbij TP"); return; }
   if(tp > 0 && !buy && tp >= px) { Report(id, false, 0, 0, 0, "prijs (" + D(px, dg) + ") is al voorbij TP"); return; }
   if(entry > 0 && MathAbs(px - entry) > g_maxDev)
     {
      // nog niet bij de entry: niets doen, de app biedt hem straks opnieuw aan tot hij verloopt
      g_status = "Wacht: prijs " + D(px, dg) + " ligt meer dan " + D(g_maxDev) + " van entry " + D(entry, dg);
      return;
     }
   double stopLvl = SymbolInfoInteger(g_sym, SYMBOL_TRADE_STOPS_LEVEL) * SymbolInfoDouble(g_sym, SYMBOL_POINT);
   if(MathAbs(px - sl) < stopLvl) { Report(id, false, 0, 0, 0, "stop loss te dicht bij de prijs voor de broker"); return; }
   sl = NormalizeDouble(sl, dg);
   tp = tp > 0 ? NormalizeDouble(tp, dg) : 0;
   // risico in geld (zoals de broker het rekent) tegen je saldo
   double loss = 0, bal = AccountInfoDouble(ACCOUNT_BALANCE);
   if(OrderCalcProfit(buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, g_sym, lots, px, sl, loss) && bal > 0)
     {
      double pct = -loss / bal * 100.0;
      if(pct > InpMaxRisk + 1e-9)
        {
         Report(id, false, 0, 0, 0, "risico " + D(-loss) + " " + AccountInfoString(ACCOUNT_CURRENCY) + " = " + D(pct, 1) + "% van je saldo, boven je maximum van " + D(InpMaxRisk, 1) + "% in de EA");
         return;
        }
     }
   // 3. plaatsen
   bool ok = buy ? g_trade.Buy(lots, g_sym, 0, sl, tp, tag) : g_trade.Sell(lots, g_sym, 0, sl, tp, tag);
   uint rc = g_trade.ResultRetcode();
   if(!ok || (rc != TRADE_RETCODE_DONE && rc != TRADE_RETCODE_PLACED && rc != TRADE_RETCODE_DONE_PARTIAL))
     {
      Report(id, false, 0, 0, 0, "broker weigert: " + g_trade.ResultRetcodeDescription() + " (" + IntegerToString((int)rc) + ")");
      return;
     }
   Sleep(300);
   tk = FindPos("", tag);
   double fill = g_trade.ResultPrice();
   double vol = g_trade.ResultVolume();
   if(tk > 0) { fill = PositionGetDouble(POSITION_PRICE_OPEN); vol = PositionGetDouble(POSITION_VOLUME); }
   else tk = g_trade.ResultOrder();
   Report(id, true, tk, fill, vol > 0 ? vol : lots, (buy ? "BUY " : "SELL ") + D(vol > 0 ? vol : lots) + " lot geplaatst");
   AddKnown(tk);
  }

// SL en/of TP aanpassen. Komt van de strategie (winstbescherming na TP1) of van jou in de app.
// sl of tp = 0 betekent: die laten staan.
void DoModify(string id, string ticket, string ref, double sl, double tp)
  {
   string tag = ref != "" ? "FLOWW#" + ref : "";
   ulong tk = FindPos(ticket, tag);
   bool own = false;
   if(tk == 0 && ticket != "")   // eigen MT5-trade (niet door de EA geopend)
     {
      ulong t2 = (ulong)StringToInteger(ticket);
      if(t2 > 0 && PositionSelectByTicket(t2) && IsOwnGold())
        {
         if(!InpEditOwn) { Report(id, false, t2, 0, 0, "aanpassen van eigen trades staat uit in de EA-instellingen"); return; }
         if(PositionGetString(POSITION_SYMBOL) != g_sym) { Report(id, false, t2, 0, 0, "trade staat op " + PositionGetString(POSITION_SYMBOL) + ", de EA op " + g_sym); return; }
         tk = t2; own = true;
        }
     }
   if(tk == 0) { Report(id, true, 0, 0, 0, "positie is al gesloten"); return; }
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED)) { g_err = "Algo Trading staat uit: zet de knop Algo Trading aan"; return; }
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   double pt = SymbolInfoDouble(g_sym, SYMBOL_POINT);
   bool buy = PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY;
   double curTp = PositionGetDouble(POSITION_TP);
   double curSl = PositionGetDouble(POSITION_SL);
   MqlTick tick;
   if(!SymbolInfoTick(g_sym, tick)) return;
   double px = buy ? tick.bid : tick.ask;
   double nSl = sl > 0 ? NormalizeDouble(sl, dg) : curSl;
   double nTp = tp > 0 ? NormalizeDouble(tp, dg) : curTp;
   bool slCh = MathAbs(curSl - nSl) >= pt, tpCh = MathAbs(curTp - nTp) >= pt;
   if(!slCh && !tpCh) { Report(id, true, tk, 0, 0, "SL en TP stonden al goed"); return; }
   // prijs al voorbij de nieuwe SL
   if(slCh && nSl > 0 && ((buy && px <= nSl) || (!buy && px >= nSl)))
     {
      if(own) { Report(id, false, tk, 0, 0, "nieuwe SL ligt al voorbij de prijs; je eigen trade sluit de EA niet"); return; }
      // strategie-trade: sluiten (zo houd je de winst die de strategie wilde beschermen)
      if(g_trade.PositionClose(tk, InpSlipPts)) Report(id, true, tk, g_trade.ResultPrice(), 0, "prijs al voorbij nieuwe SL: gesloten");
      else Report(id, false, tk, 0, 0, "sluiten mislukt: " + g_trade.ResultRetcodeDescription());
      return;
     }
   if(tpCh && nTp > 0 && ((buy && nTp <= px) || (!buy && nTp >= px))) { Report(id, false, tk, 0, 0, "nieuwe TP ligt al voorbij de prijs"); return; }
   double stopLvl = SymbolInfoInteger(g_sym, SYMBOL_TRADE_STOPS_LEVEL) * pt;
   if(slCh && nSl > 0 && MathAbs(px - nSl) < stopLvl) { Report(id, false, tk, 0, 0, "nieuwe SL te dicht bij de prijs voor de broker"); return; }
   if(tpCh && nTp > 0 && MathAbs(px - nTp) < stopLvl) { Report(id, false, tk, 0, 0, "nieuwe TP te dicht bij de prijs voor de broker"); return; }
   if(g_trade.PositionModify(tk, nSl, nTp))
      Report(id, true, tk, 0, 0, (slCh ? "SL naar " + D(nSl, dg) : "") + (slCh && tpCh ? ", " : "") + (tpCh ? "TP naar " + D(nTp, dg) : ""));
   else Report(id, false, tk, 0, 0, "aanpassen mislukt: " + g_trade.ResultRetcodeDescription());
  }

void DoClose(string id, string ticket, string ref)
  {
   string tag = ref != "" ? "FLOWW#" + ref : "";
   ulong tk = FindPos(ticket, tag);
   if(tk == 0) { Report(id, true, 0, 0, 0, "positie was al gesloten"); return; }
   if(!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED)) { g_err = "Algo Trading staat uit: zet de knop Algo Trading aan"; return; }
   if(g_trade.PositionClose(tk, InpSlipPts)) Report(id, true, tk, g_trade.ResultPrice(), 0, "gesloten");
   else Report(id, false, tk, 0, 0, "sluiten mislukt: " + g_trade.ResultRetcodeDescription());
  }

//--- gesloten posities opsporen -----------------------------------------
void AddKnown(ulong tk)
  {
   if(tk == 0) return;
   for(int i = 0; i < ArraySize(g_known); i++) if(g_known[i] == tk) return;
   int n = ArraySize(g_known);
   ArrayResize(g_known, n + 1);
   g_known[n] = tk;
  }

long SrvOffset() { return (long)(TimeTradeServer() - TimeGMT()); }   // brokertijd min UTC
string ClosedItem(ulong posId)
  {
   if(!HistorySelectByPosition(posId)) return "";
   double profit = 0, price = 0, open = 0, vol = 0;
   bool out = false, buy = true, byEa = false;
   datetime tIn = 0, tOut = 0;
   for(int i = 0; i < HistoryDealsTotal(); i++)
     {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      profit += HistoryDealGetDouble(d, DEAL_PROFIT) + HistoryDealGetDouble(d, DEAL_SWAP) + HistoryDealGetDouble(d, DEAL_COMMISSION);
      long en = HistoryDealGetInteger(d, DEAL_ENTRY);
      if(en == DEAL_ENTRY_IN) { byEa = HistoryDealGetInteger(d, DEAL_MAGIC) == InpMagic; open = HistoryDealGetDouble(d, DEAL_PRICE); vol = HistoryDealGetDouble(d, DEAL_VOLUME); tIn = (datetime)HistoryDealGetInteger(d, DEAL_TIME); buy = HistoryDealGetInteger(d, DEAL_TYPE) == DEAL_TYPE_BUY; }
      if(en == DEAL_ENTRY_OUT || en == DEAL_ENTRY_OUT_BY) { out = true; price = HistoryDealGetDouble(d, DEAL_PRICE); tOut = (datetime)HistoryDealGetInteger(d, DEAL_TIME); }
     }
   if(!out) return "";
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   long off = SrvOffset();
   return "{\"ticket\":\"" + IntegerToString((long)posId) + "\",\"price\":" + D(price, dg) + ",\"profit\":" + D(profit) + ",\"side\":\"" + (buy ? "BUY" : "SELL") + "\",\"lots\":" + D(vol) + ",\"open\":" + D(open, dg)
          + ",\"t_open\":" + IntegerToString((long)tIn - off) + ",\"t_close\":" + IntegerToString((long)tOut - off) + ",\"ea\":" + (byEa ? "true" : "false") + "}";
  }

bool IsOwnGold()   // eigen trade: goud op dit account, niet geopend door de FLOWW EA
  {
   return StringFind(PositionGetString(POSITION_SYMBOL), "XAU") >= 0 && PositionGetInteger(POSITION_MAGIC) != InpMagic;
  }
void CheckOwnClosed()
  {
   ulong now[];
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0 || !IsOwnGold()) continue;
      int n = ArraySize(now);
      ArrayResize(now, n + 1);
      now[n] = tk;
     }
   for(int i = 0; i < ArraySize(g_mknown); i++)
     {
      bool still = false;
      for(int j = 0; j < ArraySize(now); j++) if(now[j] == g_mknown[i]) { still = true; break; }
      if(still) continue;
      string it = ClosedItem(g_mknown[i]);
      if(it != "") g_mclosedJson += (g_mclosedJson == "" ? "" : ",") + it;
     }
   ArrayResize(g_mknown, ArraySize(now));
   for(int j = 0; j < ArraySize(now); j++) g_mknown[j] = now[j];
  }
string OwnOpenJson()
  {
   string s = "";
   long off = SrvOffset();
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0 || !IsOwnGold()) continue;
      int dg = (int)SymbolInfoInteger(PositionGetString(POSITION_SYMBOL), SYMBOL_DIGITS);
      if(s != "") s += ",";
      s += "{\"ticket\":\"" + IntegerToString((long)tk) + "\",\"side\":\"" + (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY ? "BUY" : "SELL") + "\"";
      s += ",\"lots\":" + D(PositionGetDouble(POSITION_VOLUME)) + ",\"open\":" + D(PositionGetDouble(POSITION_PRICE_OPEN), dg);
      s += ",\"sl\":" + D(PositionGetDouble(POSITION_SL), dg) + ",\"tp\":" + D(PositionGetDouble(POSITION_TP), dg);
      s += ",\"profit\":" + D(PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP)) + ",\"t_open\":" + IntegerToString((long)PositionGetInteger(POSITION_TIME) - off) + "}";
     }
   return s;
  }
void CheckClosed()
  {
   ulong now[];
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0 || !IsMine()) continue;
      int n = ArraySize(now);
      ArrayResize(now, n + 1);
      now[n] = tk;
     }
   for(int i = 0; i < ArraySize(g_known); i++)
     {
      bool still = false;
      for(int j = 0; j < ArraySize(now); j++) if(now[j] == g_known[i]) { still = true; break; }
      if(still) continue;
      string it = ClosedItem(g_known[i]);
      if(it != "") g_closedJson += (g_closedJson == "" ? "" : ",") + it;
     }
   ArrayResize(g_known, ArraySize(now));
   for(int j = 0; j < ArraySize(now); j++) g_known[j] = now[j];
  }

// bij het starten: posities van de EA die de laatste 3 dagen sloten (de app negeert wat hij al weet)
void InitClosed()
  {
   if(!HistorySelect(TimeCurrent() - 3 * 86400, TimeCurrent() + 86400)) return;
   ulong ids[];
   int n = HistoryDealsTotal();
   for(int i = 0; i < n; i++)
     {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      bool mine = HistoryDealGetInteger(d, DEAL_MAGIC) == InpMagic;
      if(!mine && (!InpSyncOwn || StringFind(HistoryDealGetString(d, DEAL_SYMBOL), "XAU") < 0)) continue;
      long en = HistoryDealGetInteger(d, DEAL_ENTRY);
      if(en != DEAL_ENTRY_OUT && en != DEAL_ENTRY_OUT_BY) continue;
      ulong pid = (ulong)HistoryDealGetInteger(d, DEAL_POSITION_ID);
      bool dup = false;
      for(int k = 0; k < ArraySize(ids); k++) if(ids[k] == pid) { dup = true; break; }
      if(dup) continue;
      int m = ArraySize(ids);
      ArrayResize(ids, m + 1);
      ids[m] = pid;
     }
   for(int k = 0; k < ArraySize(ids) && k < 30; k++)
     {
      string it = ClosedItem(ids[k]);
      if(it == "") continue;
      if(StringFind(it, "\"ea\":true") >= 0) g_closedJson += (g_closedJson == "" ? "" : ",") + it;
      else if(InpSyncOwn) g_mclosedJson += (g_mclosedJson == "" ? "" : ",") + it;
     }
  }

//--- candles van 4XC naar de app (grafiek, dagverandering, replay) ------------
int Rest(string url, string body, int timeoutMs, string &resp)
  {
   char data[];
   char result[];
   string rh;
   int n = StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(n > 0) ArrayResize(data, n - 1);
   string headers = "Content-Type: application/json\r\napikey: " + FLOWW_PUB + "\r\n";
   ResetLastError();
   int code = WebRequest("POST", url, headers, timeoutMs, data, result, rh);
   resp = code > 0 ? CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8) : "";
   StringReplace(resp, "\"", "");
   return code;
  }

long BarOff() { long o = SrvOffset(); return (long)MathRound(o / 900.0) * 900; }   // brokertijd min UTC, afgerond op een kwartier

// candle-tijd naar UTC; daycandles houden hun datum (zoals in MT5)
long BarUtc(int i, datetime t) { return g_tfPer[i] == PERIOD_D1 ? (long)t : (long)t - BarOff(); }

string BarJson(int i, MqlRates &r, int dg)
  {
   return "[\"" + g_tfName[i] + "\"," + IntegerToString(BarUtc(i, r.time)) + "," + D(r.open, dg) + "," + D(r.high, dg) + "," + D(r.low, dg) + "," + D(r.close, dg) + "," + IntegerToString(r.spread) + "]";
  }

bool SendBarJson(string arr)
  {
   string resp;
   int code = Rest(FLOWW_BARS, "{\"p_key\":\"" + Esc(InpKey) + "\",\"p_bars\":[" + arr + "]}", 20000, resp);
   if(code == 200 && StringFind(resp, "OK") == 0) { g_barFail = 0; return true; }
   g_barFail++;
   if(g_barFail == 3 || g_barFail % 20 == 0) Print("FLOWW candles: versturen lukt niet (", code, ") ", StringSubstr(resp, 0, 120));
   return false;
  }

void AddRange(int i, datetime from, datetime to)
  {
   if(to <= from || g_rgN >= 2 * NTF) return;
   g_rgFrom[g_rgN] = from; g_rgTo[g_rgN] = to; g_rgTf[g_rgN] = i; g_rgN++;
   g_barTotal += (long)(to - from);
  }

// stap 0: vragen welke candles de app al heeft (nieuwste en oudste), zodat alleen het ontbrekende wordt gestuurd
void BarsStart()
  {
   string resp;
   int code = Rest(FLOWW_LAST, "{\"p_key\":\"" + Esc(InpKey) + "\"}", 8000, resp);
   if(code != 200 || StringFind(resp, "OK") != 0) { g_barFail++; return; }
   string f[];
   int k = StringSplit(resp, '|', f);
   datetime now = TimeTradeServer();
   long mx[NTF], mn[NTF];
   for(int i = 0; i < NTF; i++) { mx[i] = 0; mn[i] = 0; }
   for(int j = 1; j < k; j++)
     {
      string kv[];
      int m = StringSplit(f[j], '=', kv);
      if(m < 2) continue;
      for(int i = 0; i < NTF; i++)
         if(kv[0] == g_tfName[i]) { mx[i] = StringToInteger(kv[1]); if(m >= 3) mn[i] = StringToInteger(kv[2]); }
     }
   g_rgN = 0; g_barTotal = 0; g_barDone = 0;
   // eerst alles van de laatste candle in de app tot nu (de grafiek is dan snel bij)
   for(int i = 0; i < NTF; i++)
     {
      int ps = PeriodSeconds(g_tfPer[i]);
      datetime want = now - (datetime)((long)g_tfDays[i] * 86400);
      datetime from = want;
      if(mx[i] > 0) { datetime srv = (datetime)(g_tfPer[i] == PERIOD_D1 ? mx[i] : mx[i] + BarOff()); if(srv - 2 * ps > from) from = srv - 2 * ps; }
      AddRange(i, from, now + ps);
     }
   // daarna de oudere geschiedenis die nog ontbreekt
   for(int i = 0; i < NTF; i++)
     {
      if(mn[i] <= 0) continue;
      int ps = PeriodSeconds(g_tfPer[i]);
      datetime want = now - (datetime)((long)g_tfDays[i] * 86400);
      datetime old = (datetime)(g_tfPer[i] == PERIOD_D1 ? mn[i] : mn[i] + BarOff());
      if(old - want > 3 * 86400) AddRange(i, want, old);
     }
   g_barIdx = 0;
   g_barState = 1;
   g_barFail = 0;
   g_cpFail = 0;
  }

// stap 1: de geschiedenis in stukjes van hooguit 1000 candles
void BarsBackfill()
  {
   if(g_barIdx >= g_rgN) { g_barState = 2; Print("FLOWW candles: geschiedenis compleet in de app"); return; }
   int r0 = g_barIdx, i = g_rgTf[r0];
   int ps = PeriodSeconds(g_tfPer[i]);
   datetime from = g_rgFrom[r0], to = g_rgTo[r0];
   // niet vragen naar wat 4XC niet heeft, of wat buiten "Max. candles in grafiek" valt
   datetime first = (datetime)SeriesInfoInteger(g_sym, g_tfPer[i], SERIES_SERVER_FIRSTDATE);
   long mb = TerminalInfoInteger(TERMINAL_MAXBARS);
   datetime lim = (mb > 0 && mb < 5000000) ? TimeTradeServer() - (datetime)(mb * (long)ps) : 0;
   if(lim > first) first = lim;
   if(first > 0 && from < first)
     {
      datetime nf = first < to ? first : to;
      g_barDone += (long)(nf - from);
      from = nf;
      g_rgFrom[r0] = nf;
      if(from >= to) { g_barIdx++; return; }
     }
   datetime wEnd = from + (datetime)(1000L * ps);
   if(wEnd > to) wEnd = to;
   MqlRates r[];
   ArraySetAsSeries(r, false);
   ResetLastError();
   int n = CopyRates(g_sym, g_tfPer[i], from, wEnd - 1, r);
   if(n < 0)
     {
      // MT5 haalt deze geschiedenis nog op bij 4XC: straks opnieuw, na 10 pogingen dit stuk overslaan
      g_cpFail++;
      if(g_cpFail <= 10) return;
      n = 0;
     }
   g_cpFail = 0;
   if(n > 0)
     {
      int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
      string arr = "";
      for(int j = 0; j < n && j < 1000; j++) arr += (j > 0 ? "," : "") + BarJson(i, r[j], dg);
      if(!SendBarJson(arr)) return;   // straks opnieuw hetzelfde stuk
     }
   g_barDone += (long)(wEnd - from);
   g_rgFrom[r0] = wEnd;
   if(wEnd >= to) g_barIdx++;
  }

// stap 2: de lopende en de vorige candle van elk tijdvak
void BarsLive()
  {
   g_lastLive = GetTickCount64();
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   string arr = "";
   for(int i = 0; i < NTF; i++)
     {
      MqlRates r[];
      ArraySetAsSeries(r, false);
      int n = CopyRates(g_sym, g_tfPer[i], 0, 2, r);
      for(int j = 0; j < n; j++) arr += (arr == "" ? "" : ",") + BarJson(i, r[j], dg);
     }
   if(arr != "") SendBarJson(arr);
  }

void SendBars()
  {
   g_lastBars = GetTickCount64();
   if(g_barState == 0) BarsStart();
   else if(g_barState == 1)
     {
      // ook tijdens het laden van de geschiedenis blijft de grafiek in de app actueel
      if(GetTickCount64() - g_lastLive >= 5000) BarsLive();
      else BarsBackfill();
     }
   else BarsLive();
  }

string BarsStatus()
  {
   if(g_barFail >= 3) return "lukt nu niet";
   if(g_barState == 0) return "starten...";
   if(g_barState == 1) return "geschiedenis laden " + IntegerToString(g_barTotal > 0 ? (int)MathMin(99.0, 100.0 * (double)g_barDone / (double)g_barTotal) : 0) + "%";
   return "bijgewerkt";
  }

//--- één check -------------------------------------------------------------
void Poll()
  {
   if(g_inPoll) return;
   g_inPoll = true;
   g_lastFull = GetTickCount64();
   CheckClosed();
   if(InpSyncOwn) CheckOwnClosed();
   int dg = (int)SymbolInfoInteger(g_sym, SYMBOL_DIGITS);
   string pos = "";
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0 || !IsMine()) continue;
      if(pos != "") pos += ",";
      pos += "{\"ticket\":\"" + IntegerToString((long)tk) + "\",\"side\":\"" + (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY ? "BUY" : "SELL") + "\"";
      pos += ",\"lots\":" + D(PositionGetDouble(POSITION_VOLUME)) + ",\"open\":" + D(PositionGetDouble(POSITION_PRICE_OPEN), dg);
      pos += ",\"sl\":" + D(PositionGetDouble(POSITION_SL), dg) + ",\"tp\":" + D(PositionGetDouble(POSITION_TP), dg);
      pos += ",\"profit\":" + D(PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP)) + ",\"comment\":\"" + Esc(PositionGetString(POSITION_COMMENT)) + "\"}";
     }
   string algo = (TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) && MQLInfoInteger(MQL_TRADE_ALLOWED)) ? "" : "Algo Trading staat uit";
   if(g_err == "" && algo != "") g_err = algo;
   string body = "{\"a\":\"poll\",\"v\":\"" + FLOWW_VER + "\",\"login\":\"" + IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)) + "\"";
   body += ",\"server\":\"" + Esc(AccountInfoString(ACCOUNT_SERVER)) + "\",\"ccy\":\"" + AccountInfoString(ACCOUNT_CURRENCY) + "\",\"symbol\":\"" + g_sym + "\"";
   body += ",\"balance\":" + D(AccountInfoDouble(ACCOUNT_BALANCE)) + ",\"equity\":" + D(AccountInfoDouble(ACCOUNT_EQUITY)) + ",\"margin_level\":" + D(AccountInfoDouble(ACCOUNT_MARGIN_LEVEL));
   MqlTick tk;
   if(SymbolInfoTick(g_sym, tk) && tk.bid > 0)
     {
      long age = (long)(TimeTradeServer() - tk.time);
      if(age < 0) age = 0;
      body += ",\"bid\":" + D(tk.bid, dg) + ",\"ask\":" + D(tk.ask, dg) + ",\"tick_age\":" + IntegerToString(age);
     }
   body += ",\"max_risk\":" + D(InpMaxRisk, 1) + ",\"sync_own\":" + (InpSyncOwn ? "true" : "false");
   if(InpSyncOwn) body += ",\"own\":[" + OwnOpenJson() + "],\"own_closed\":[" + g_mclosedJson + "]";
   body += ",\"err\":\"" + Esc(g_err) + "\",\"positions\":[" + pos + "],\"closed\":[" + g_closedJson + "]}";
   string resp;
   int code = Http(body, resp);
   if(code != 200)
     {
      g_status = (code == 401) ? "Koppelcode klopt niet: maak een nieuwe in de app" : (code == -1 ? resp : "Serverfout " + IntegerToString(code) + ": " + StringSubstr(resp, 0, 80));
      Show();
      g_inPoll = false;
      return;
     }
   g_closedJson = "";
   g_mclosedJson = "";
   g_err = "";
   g_lastOk = TimeLocal();
   g_status = "Verbonden met de FLOWW-app";
   string lines[];
   int n = StringSplit(resp, '\n', lines);
   for(int i = 0; i < n; i++)
     {
      string f[];
      int k = StringSplit(lines[i], '|', f);
      if(k >= 3 && f[0] == "OK") { g_mode = f[1]; g_maxDev = StringToDouble(f[2]); if(g_maxDev <= 0) g_maxDev = 3; continue; }
      if(k < 10 || f[0] != "O") continue;
      if(g_mode != "confirm" && g_mode != "auto") continue;
      string id = f[1], act = f[2], side = f[3], ticket = f[8], ref = (k >= 11 ? f[10] : "");
      double lots = StringToDouble(f[4]), entry = StringToDouble(f[5]), sl = StringToDouble(f[6]), tp = StringToDouble(f[7]);
      if(act == "open") DoOpen(id, side, lots, entry, sl, tp);
      else if(act == "modify_sl") DoModify(id, ticket, ref, sl, tp);
      else if(act == "close") DoClose(id, ticket, ref);
     }
   Show();
   g_inPoll = false;
  }

//--- MetaTrader-gebeurtenissen ------------------------------------------------
int OnInit()
  {
   g_sym = InpSymbol == "" ? _Symbol : InpSymbol;
   if(!SymbolSelect(g_sym, true)) { Alert("FLOWW EA: symbool ", g_sym, " niet gevonden."); return INIT_PARAMETERS_INCORRECT; }
   if(StringFind(g_sym, "XAU") < 0) { Alert("FLOWW EA: zet de EA op de XAUUSD-chart (goud), niet op ", g_sym, "."); return INIT_PARAMETERS_INCORRECT; }
   if(StringLen(InpKey) < 16) { Alert("FLOWW EA: vul de koppelcode uit de FLOWW-app in (tabblad Invoer)."); return INIT_PARAMETERS_INCORRECT; }
   g_trade.SetExpertMagicNumber(InpMagic);
   g_trade.SetDeviationInPoints(InpSlipPts);
   g_trade.SetTypeFillingBySymbol(g_sym);
   g_trade.SetAsyncMode(false);
   for(int i = PositionsTotal() - 1; i >= 0; i--) { ulong tk = PositionGetTicket(i); if(tk > 0 && IsMine()) AddKnown(tk); }
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong tk = PositionGetTicket(i);
      if(tk == 0 || !IsOwnGold()) continue;
      int n = ArraySize(g_mknown);
      ArrayResize(g_mknown, n + 1);
      g_mknown[n] = tk;
     }
   InitClosed();
   EventSetMillisecondTimer(250);
   g_status = "Verbinden...";
   Show();
   return INIT_SUCCEEDED;
  }

void OnDeinit(const int reason)
  {
   EventKillTimer();
   Comment("");
  }

void OnTimer()
  {
   ulong now = GetTickCount64();
   int pxMs = InpPxMs < 250 ? 250 : InpPxMs;
   int fullMs = (InpFullSec < 10 ? 10 : InpFullSec) * 1000;
   if(g_lastFull == 0 || now - g_lastFull >= (ulong)fullMs) { g_lastFull = now; Poll(); return; }
   if(now - g_lastPx >= (ulong)pxMs && SendPx()) return;
   // candles: geschiedenis zo snel als het kan, daarna elke 3 seconden bijwerken
   ulong barMs = g_barState == 1 ? (g_barFail > 0 ? 5000 : (g_cpFail > 0 ? 3000 : 0)) : (g_barState == 0 ? (g_barFail > 0 ? 15000 : 0) : 3000);
   if(g_barState == 2 && g_barFail >= 3) barMs = 15000;
   if(now - g_lastBars >= barMs) SendBars();
  }

void OnTick() { }

// direct bijwerken als er in MT5 een deal gebeurt (SL/TP geraakt, eigen trade geopend of gesloten)
void OnTradeTransaction(const MqlTradeTransaction &trans, const MqlTradeRequest &request, const MqlTradeResult &result)
  {
   // deal (open/sluit/SL/TP geraakt) of een aangepaste SL/TP op een positie: meteen doorgeven aan de app
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD) { Poll(); return; }
   // SL/TP aangepast: MT5 stuurt vaak meerdere meldingen kort na elkaar, dus hooguit één check per seconde
   if(trans.type == TRADE_TRANSACTION_POSITION && GetTickCount64() - g_lastFull > 1000) Poll();
  }
//+------------------------------------------------------------------+
